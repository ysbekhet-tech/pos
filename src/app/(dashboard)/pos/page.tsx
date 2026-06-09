'use client';

// ============================================
// صفحة نقاط البيع الرئيسية
// تحتوي على: بحث + شبكة منتجات + سلة مشتريات
// ============================================

import { useState, useEffect, useCallback, useRef } from 'react';
import CartPanel, { CartItem } from '@/components/pos/CartPanel';
import PaymentModal from '@/components/pos/PaymentModal';
import SaleInvoiceModal, { SaleInvoiceData } from '@/components/pos/SaleInvoiceModal';
import QuickCheckinModal from '@/components/pos/QuickCheckinModal';
import OpenShiftModal from '@/components/pos/OpenShiftModal';
import CloseShiftModal from '@/components/pos/CloseShiftModal';
import { mapSaleToInvoiceData } from '@/lib/sales/mapSale';

// أنواع
interface POSProduct {
  id: string;
  name: string;
  sku: string;
  barcode: string | null;
  sellingPrice: string;
  taxRate: string;
  unitType: string;
  category: { id: string; name: string } | null;
  stock: number;
}

interface Category {
  id: string;
  name: string;
  parentId: string | null;
}

interface PaymentMethod {
  id: string;
  name: string;
  type: string;
}

// مفتاح فريد لكل عنصر في السلة
let cartIdCounter = 0;
function generateCartId() {
  cartIdCounter++;
  return `cart-${Date.now()}-${cartIdCounter}`;
}

export default function POSPage() {
  // حالة المنتجات والبحث
  const [products, setProducts] = useState<POSProduct[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([]);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [isSearching, setIsSearching] = useState(false);

  // حالة السلة
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [discountType, setDiscountType] = useState<'percentage' | 'fixed' | null>(null);
  const [discountValue, setDiscountValue] = useState(0);

  // حالة الدفع
  const [showPayment, setShowPayment] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showInvoice, setShowInvoice] = useState(false);
  const [invoiceMode, setInvoiceMode] = useState<'success' | 'view'>('success');
  const [invoiceData, setInvoiceData] = useState<SaleInvoiceData | null>(null);
  const [invoiceSearch, setInvoiceSearch] = useState('');
  const [isLoadingInvoice, setIsLoadingInvoice] = useState(false);

  // حالة Quick Checkin
  const [showQuickCheckin, setShowQuickCheckin] = useState(false);
  const [branchId, setBranchId] = useState('');

  // === المتغيرات الجديدة للشيفت ===
  const [activeShift, setActiveShift] = useState<any>(null);
  const [showShiftModal, setShowShiftModal] = useState(false);
  const [showCloseShift, setShowCloseShift] = useState(false);
  const [cashRegisters, setCashRegisters] = useState<any[]>([]);

  // === مصروف سريع ===
  const [showQuickExpense, setShowQuickExpense] = useState(false);
  const [quickExpense, setQuickExpense] = useState({ amount: '', description: '' });
  const [isSubmittingExpense, setIsSubmittingExpense] = useState(false);

  // === جرد الخزنة ===
  const [showCashCount, setShowCashCount] = useState(false);
  const [cashCountData, setCashCountData] = useState({ actualCash: '', notes: '' });
  const [cashCountResult, setCashCountResult] = useState<any>(null);
  const [isCounting, setIsCounting] = useState(false);

  // === ملخص مبيعات الشيفت ===
  const [shiftSummary, setShiftSummary] = useState<{ totalSales: number; totalPayments: number; totalExpenses: number; byMethod: { name: string; type: string; total: number }[] } | null>(null);

  // جلب ملخص مبيعات الشيفت الحالي
  const fetchShiftSummary = useCallback(async () => {
    if (!activeShift?.id) return;
    try {
      const token = localStorage.getItem('accessToken');
      const shiftStart = activeShift.startTime
        ? `&dateFrom=${new Date(activeShift.startTime).toISOString()}&dateTo=${new Date().toISOString()}`
        : '';

      const [salesRes, expensesRes] = await Promise.all([
        fetch(`/api/sales?shiftId=${activeShift.id}&limit=1000`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch(`/api/expenses?registerId=${activeShift.cashRegisterId}&limit=1000${shiftStart}`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
      ]);
      const salesJson = await salesRes.json();
      const expensesJson = await expensesRes.json();

      const sales = salesJson.success ? (salesJson.data?.sales || []) : [];
      const expenses = expensesJson.success ? (expensesJson.data?.expenses || []) : [];

      const totalSales = sales.reduce((sum: number, s: any) => sum + Number(s.totalAmount || 0), 0);
      const totalPayments = sales.reduce((sum: number, s: any) => sum + Number(s.paidAmount || 0), 0);
      const totalExpenses = expenses.reduce((sum: number, e: any) => sum + Number(e.amount || 0), 0);

      const methodMap: Record<string, { name: string; type: string; total: number }> = {};
      for (const sale of sales) {
        if (sale.payments) {
          for (const pay of sale.payments) {
            const methodName = pay.paymentMethod?.name || pay.paymentMethod?.type || 'غير معروف';
            const methodType = pay.paymentMethod?.type || 'unknown';
            if (!methodMap[methodName]) {
              methodMap[methodName] = { name: methodName, type: methodType, total: 0 };
            }
            methodMap[methodName].total += Number(pay.amount || 0);
          }
        }
      }

      setShiftSummary({
        totalSales,
        totalPayments,
        totalExpenses,
        byMethod: Object.values(methodMap),
      });
    } catch {
      setShiftSummary({ totalSales: 0, totalPayments: 0, totalExpenses: 0, byMethod: [] });
    }
  }, [activeShift?.id, activeShift?.cashRegisterId]);
  // مرجع حقل البحث
  const searchRef = useRef<HTMLInputElement>(null);

  // تحميل branchId من بيانات المستخدم
  useEffect(() => {
    const userData = localStorage.getItem('user');
    if (userData) {
      try {
        const user = JSON.parse(userData);
        setBranchId(user.branchId || '');
      } catch { /* تجاهل */ }
    }
  }, []);

  // تحميل حالة الشيفت والخزائن عند فتح الصفحة
  useEffect(() => {
    const checkShift = async () => {
      try {
        const token = localStorage.getItem('accessToken');

        // جلب الخزائن
        const resReg = await fetch('/api/cash-registers', {
          headers: { Authorization: `Bearer ${token}` },
        });
        const dataReg = await resReg.json();
        if (dataReg.success) setCashRegisters(dataReg.data);

        // جلب الشيفت الحالي
        const res = await fetch('/api/shifts', {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json();
        if (data.success && data.data) {
          setActiveShift(data.data);
        } else {
          setActiveShift(null);
        }
      } catch { /* تجاهل */ }
    };
    checkShift();
  }, []);

  const applySaleUpdate = (sale: Parameters<typeof mapSaleToInvoiceData>[0]) => {
    const mapped = mapSaleToInvoiceData(sale);
    setInvoiceData(mapped);
    sessionStorage.setItem('lastSaleId', sale.id);
    return mapped;
  };

  const fetchSaleById = async (saleId: string, mode: 'success' | 'view' = 'view') => {
    setIsLoadingInvoice(true);
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch(`/api/sales/${saleId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) {
        applySaleUpdate(data.data);
        setInvoiceMode(mode);
        setShowInvoice(true);
        return true;
      }
      alert(data.message);
      return false;
    } catch {
      alert('حدث خطأ في الاتصال');
      return false;
    } finally {
      setIsLoadingInvoice(false);
    }
  };

  const openLastSale = async () => {
    const lastId = sessionStorage.getItem('lastSaleId');
    if (lastId) {
      await fetchSaleById(lastId, 'view');
      return;
    }
    setIsLoadingInvoice(true);
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch('/api/sales?latest=1', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success && data.data) {
        applySaleUpdate(data.data);
        setInvoiceMode('view');
        setShowInvoice(true);
      } else {
        alert('لا توجد عمليات بيع سابقة');
      }
    } catch {
      alert('حدث خطأ في الاتصال');
    } finally {
      setIsLoadingInvoice(false);
    }
  };

  const searchInvoice = async () => {
    if (!invoiceSearch.trim()) return;
    setIsLoadingInvoice(true);
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch(`/api/sales?search=${encodeURIComponent(invoiceSearch.trim())}&limit=1`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      const sale = data.data?.sales?.[0];
      if (data.success && sale) {
        await fetchSaleById(sale.id, 'view');
      } else {
        alert('الفاتورة غير موجودة');
      }
    } catch {
      alert('حدث خطأ في الاتصال');
    } finally {
      setIsLoadingInvoice(false);
    }
  };

  const saleEditRequest = async (body: Record<string, unknown>) => {
    if (!invoiceData) return false;
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch(`/api/sales/${invoiceData.invoiceId}/edit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (data.success) {
        applySaleUpdate(data.data);
        return true;
      }
      alert(data.message);
      return false;
    } catch {
      alert('حدث خطأ في الاتصال');
      return false;
    }
  };

  const handleUpdatePayment = async (saleId: string, paymentMethodId: string, referenceNumber?: string) => {
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch('/api/sales/payment', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ saleId, paymentMethodId, referenceNumber }),
      });
      const data = await res.json();
      if (data.success) {
        const refresh = await fetch(`/api/sales/${saleId}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const refreshed = await refresh.json();
        if (refreshed.success) applySaleUpdate(refreshed.data);
        return true;
      }
      alert(data.message);
      return false;
    } catch {
      alert('حدث خطأ في الاتصال');
      return false;
    }
  };

  const handleAddItem = async (saleId: string, productId: string, quantity: number) =>
    saleEditRequest({ action: 'add_item', productId, quantity });

  const handleReturnItem = async (saleId: string, saleItemId: string, quantity: number, reason?: string) =>
    saleEditRequest({ action: 'return_item', saleItemId, quantity, reason });

  const handleCancelSale = async (saleId: string, reason: string) =>
    saleEditRequest({ action: 'cancel', reason });

  // جلب المنتجات
  const fetchProducts = useCallback(async () => {
    setIsSearching(true);
    try {
      const token = localStorage.getItem('accessToken');
      let url = '/api/pos?limit=100';
      if (search) url += `&search=${encodeURIComponent(search)}`;
      if (selectedCategory) url += `&categoryId=${selectedCategory}`;

      const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      if (data.success) setProducts(data.data);
    } catch { /* تجاهل */ }
    finally { setIsSearching(false); }
  }, [search, selectedCategory]);

  // جلب التصنيفات
  const fetchCategories = useCallback(async () => {
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch('/api/categories', { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      if (data.success) setCategories(data.data);
    } catch { /* تجاهل */ }
  }, []);

  // جلب طرق الدفع
  const fetchPaymentMethods = useCallback(async () => {
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch('/api/payment-methods', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) setPaymentMethods(data.data);
    } catch { /* تجاهل */ }
  }, []);

  useEffect(() => {
    fetchCategories();
    fetchPaymentMethods();
  }, [fetchCategories, fetchPaymentMethods]);

  useEffect(() => {
    const timer = setTimeout(() => fetchProducts(), search ? 300 : 0);
    return () => clearTimeout(timer);
  }, [fetchProducts, search]);

  // إضافة منتج للسلة
  const addToCart = (product: POSProduct) => {
    setCartItems((prev) => {
      const existingIndex = prev.findIndex((item) => item.productId === product.id);
      if (existingIndex >= 0) {
        const updated = [...prev];
        updated[existingIndex] = {
          ...updated[existingIndex],
          quantity: updated[existingIndex].quantity + 1,
        };
        return updated;
      }

      return [
        ...prev,
        {
          id: generateCartId(),
          productId: product.id,
          productName: product.name,
          sku: product.sku,
          price: parseFloat(product.sellingPrice),
          quantity: 1,
          taxRate: parseFloat(product.taxRate),
          discountAmount: 0,
        },
      ];
    });
  };

  // تحديث كمية منتج في السلة
  const updateQuantity = (id: string, quantity: number) => {
    if (quantity <= 0) {
      removeFromCart(id);
      return;
    }
    setCartItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, quantity } : item))
    );
  };

  // حذف منتج من السلة
  const removeFromCart = (id: string) => {
    setCartItems((prev) => prev.filter((item) => item.id !== id));
  };

  // خصم على منتج
  const handleItemDiscount = (id: string, amount: number) => {
    setCartItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, discountAmount: amount } : item))
    );
  };

  // إفراغ السلة
  const clearCart = () => {
    setCartItems([]);
    setDiscountType(null);
    setDiscountValue(0);
  };

  // حساب الإجمالي
  const getCartTotal = () => {
    const subtotal = cartItems.reduce((sum, item) => {
      return sum + (item.price * item.quantity) - item.discountAmount;
    }, 0);

    let generalDiscount = 0;
    if (discountType === 'percentage' && discountValue) {
      generalDiscount = (subtotal * discountValue) / 100;
    } else if (discountType === 'fixed' && discountValue) {
      generalDiscount = discountValue;
    }

    const afterDiscount = subtotal - generalDiscount;
    const totalTax = cartItems.reduce((sum, item) => {
      const itemTotal = (item.price * item.quantity) - item.discountAmount;
      return sum + (itemTotal * item.taxRate / 100);
    }, 0);

    return afterDiscount + totalTax;
  };

  // === دالة فتح الشيفت ===
  const handleOpenShift = async (cashRegisterId: string, startCash: number) => {
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch('/api/shifts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ cashRegisterId, startCash }),
      });
      const data = await res.json();
      if (data.success) {
        setActiveShift(data.data);
        setShowShiftModal(false);
      } else {
        alert(data.message);
      }
    } catch {
      alert('خطأ في فتح الخزنة');
    }
  };

  // فتح نافذة الدفع (مع التحقق من الشيفت)
  const handleCheckout = () => {
    if (!activeShift) {
      alert('⚠️ لا يمكن البيع! يجب فتح الخزنة أولاً.');
      setShowShiftModal(true);
      return;
    }
    setShowPayment(true);
  };

  // تأكيد الدفع
  const handleConfirmPayment = async (payments: { paymentMethodId: string; amount: number; referenceNumber?: string }[]) => {
    setIsSubmitting(true);
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch('/api/pos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          items: cartItems.map((item) => ({
            productId: item.productId,
            quantity: item.quantity,
            price: item.price,
            discountAmount: item.discountAmount,
            taxRate: item.taxRate,
          })),
          discountType: discountType,
          discountAmount: discountValue,
          payments: payments.map((p) => ({
            paymentMethodId: p.paymentMethodId,
            amount: p.amount,
            referenceNumber: p.referenceNumber,
          })),
        }),
      });

      const data = await res.json();

      if (data.success) {
        setShowPayment(false);
        applySaleUpdate(data.data);
        setInvoiceMode('success');
        setShowInvoice(true);
        clearCart();
      } else {
        alert(data.message);
      }
    } catch (err) {
      console.error('خطأ في تأكيد الدفع:', err);
      alert('حدث خطأ في الاتصال بالخادم');
    } finally {
      setIsSubmitting(false);
    }
  };

  // بيع جديد
  const handleNewSale = () => {
    setShowInvoice(false);
    setSearch('');
    if (searchRef.current) searchRef.current.focus();
  };

  // معالجة مسح الباركود
  const handleSearchKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && search.trim()) {
      if (products.length === 1) {
        addToCart(products[0]);
        setSearch('');
      }
    }
  };

  // === دالة المصروف السريع من خزنة الكاشير ===
  const handleQuickExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeShift?.cashRegisterId) {
      alert('لا توجد خزنة مفتوحة');
      return;
    }
    setIsSubmittingExpense(true);
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch('/api/expenses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          amount: parseFloat(quickExpense.amount),
          description: quickExpense.description,
          registerId: activeShift.cashRegisterId,
          expenseDate: new Date().toISOString().split('T')[0],
        }),
      });
      const json = await res.json();
      if (json.success) {
        setShowQuickExpense(false);
        setQuickExpense({ amount: '', description: '' });
        alert('✅ تم تسجيل المصروف وخصمه من الخزنة');
      } else {
        alert(json.message);
      }
    } catch {
      alert('خطأ في الاتصال');
    } finally {
      setIsSubmittingExpense(false);
    }
  };

  // === دالة جرد الخزنة ===
  const handleCashCount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeShift?.cashRegisterId) {
      alert('لا توجد خزنة مفتوحة');
      return;
    }
    setIsCounting(true);
    setCashCountResult(null);
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch('/api/treasury/cash-count', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          registerId: activeShift.cashRegisterId,
          actualCash: parseFloat(cashCountData.actualCash),
          notes: cashCountData.notes || undefined,
        }),
      });
      const json = await res.json();
      if (json.success) {
        setCashCountResult(json.data);
      } else {
        alert(json.message);
      }
    } catch {
      alert('خطأ في الاتصال');
    } finally {
      setIsCounting(false);
    }
  };

  // تصنيفات بدون أب فقط
  const mainCategories = categories.filter((c) => !c.parentId);

  return (
    <div className="h-[calc(100vh-4rem)] flex flex-col -m-6 animate-fade-in">
      {/* الشريط العلوي للبحث والتصنيفات */}
      <div className="bg-white border-b border-surface-200 px-4 py-3 flex-shrink-0">
        <div className="flex items-center gap-3">
          {/* حقل البحث */}
          <div className="flex-1 relative">
            <svg className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-surface-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              ref={searchRef}
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={handleSearchKeyDown}
              className="input-field pr-10 text-base py-2.5"
              placeholder="ابحث بالاسم أو الباركود أو الكود..."
              autoFocus
            />
          </div>

          {/* فتح آخر فاتورة / بحث فاتورة */}
          <button
            onClick={openLastSale}
            disabled={isLoadingInvoice}
            className="btn-secondary py-2 px-3 text-sm whitespace-nowrap flex items-center gap-1.5"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            آخر فاتورة
          </button>

          {/* زر تسجيل الدخول السريع */}
          <button
            onClick={() => setShowQuickCheckin(true)}
            className="btn-primary py-2 px-3 text-sm whitespace-nowrap flex items-center gap-1.5"
            title="تسجيل دخول/خروج الموظفين"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
            </svg>
            تسجيل حضور
          </button>

          {/* مؤشر حالة الخزنة */}
          {activeShift ? (
            <div className="flex items-center gap-2 bg-success-50 text-success-700 px-3 py-1.5 rounded-lg border border-success-200 font-bold text-sm">
              <span className="w-2 h-2 bg-success-500 rounded-full animate-pulse"></span>
              الخزنة مفتوحة ({Number(activeShift.startCash || 0).toFixed(2)})
            </div>
          ) : (
            <button
              onClick={() => setShowShiftModal(true)}
              className="btn-danger py-2 px-3 text-sm whitespace-nowrap flex items-center gap-1.5"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
              </svg>
              فتح خزنة
            </button>
          )}

          {/* زرار قفل الوردية - بيظهر بس لما فيه شيفت مفتوح */}
          {activeShift && (
            <button
              onClick={() => { setShowCloseShift(true); fetchShiftSummary(); }}
              className="btn-danger py-2 px-3 text-sm whitespace-nowrap flex items-center gap-1.5"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
              </svg>
              قفل الوردية
            </button>
          )}

          {/* زر المصروف السريع */}
          {activeShift && (
            <button
              onClick={() => setShowQuickExpense(true)}
              className="btn-danger py-2 px-3 text-sm whitespace-nowrap flex items-center gap-1.5"
              title="تسجيل مصروف سريع من الخزنة"
            >
              💸 مصروف
            </button>
          )}

          {/* زر جرد الخزنة */}
          {activeShift && (
            <button
              onClick={() => { setShowCashCount(true); setCashCountData({ actualCash: '', notes: '' }); setCashCountResult(null); fetchShiftSummary(); }}
              className="btn-info py-2 px-3 text-sm whitespace-nowrap flex items-center gap-1.5"
              title="جرد الخزنة بدون إغلاق الشيفت"
            >
              🧾 جرد
            </button>
          )}

          <div className="flex items-center gap-1">
            <input
              type="text"
              value={invoiceSearch}
              onChange={(e) => setInvoiceSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && searchInvoice()}
              className="input-field py-2 text-sm w-36"
              placeholder="رقم الفاتورة..."
              dir="ltr"
            />
            <button
              onClick={searchInvoice}
              disabled={isLoadingInvoice || !invoiceSearch.trim()}
              className="btn-secondary py-2 px-3 text-sm"
            >
              فتح
            </button>
          </div>

          {/* أزرار التصنيفات */}
          <div className="flex items-center gap-1 overflow-x-auto scrollbar-hidden">
            <button
              onClick={() => setSelectedCategory('')}
              className={`px-3 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
                !selectedCategory
                  ? 'bg-primary-100 text-primary-700'
                  : 'text-surface-500 hover:bg-surface-100'
              }`}
            >
              الكل
            </button>
            {mainCategories.map((cat) => (
              <button
                key={cat.id}
                onClick={() => setSelectedCategory(cat.id === selectedCategory ? '' : cat.id)}
                className={`px-3 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
                  selectedCategory === cat.id
                    ? 'bg-primary-100 text-primary-700'
                    : 'text-surface-500 hover:bg-surface-100'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* المحتوى الرئيسي: منتجات + سلة */}
      <div className="flex flex-1 overflow-hidden">
        {/* شبكة المنتجات */}
        <div className="flex-1 overflow-y-auto p-4 bg-surface-50">
          {isSearching ? (
            <div className="flex items-center justify-center h-32">
              <div className="spinner w-8 h-8 border-4 border-primary-600 border-t-transparent" />
            </div>
          ) : products.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-surface-400">
              <svg className="w-16 h-16 mb-3 text-surface-200" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10L4 7m8 4v10M4 7v10l8 4m8-4v10M4 7l-8-4m8 4v10" />
              </svg>
              <p className="text-lg">لا توجد منتجات</p>
              {search && <p className="text-sm mt-1">جرّب كلمة بحث مختلفة</p>}
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
              {products.map((product) => {
                const inCart = cartItems.find((item) => item.productId === product.id);
                const isLowStock = product.stock <= 0;

                return (
                  <button
                    key={product.id}
                    onClick={() => !isLowStock && addToCart(product)}
                    disabled={isLowStock}
                    className={`bg-white rounded-xl p-3 text-right transition-all duration-200 border-2 ${
                      inCart
                        ? 'border-primary-300 shadow-md'
                        : isLowStock
                        ? 'border-surface-100 opacity-50 cursor-not-allowed'
                        : 'border-transparent hover:border-primary-200 hover:shadow-card'
                    }`}
                  >
                    {/* صورة/أيقونة المنتج */}
                    <div className={`w-full aspect-square rounded-lg flex items-center justify-center mb-2 ${
                      isLowStock ? 'bg-surface-100' : 'bg-surface-50'
                    }`}>
                      <span className="text-3xl">
                        {product.category?.name === 'مشروبات' ? '🥤' :
                         product.category?.name === 'معجنات' ? '🥐' :
                         product.category?.name === 'ألبان' ? '🥛' :
                         product.category?.name === 'حلويات' ? '🍰' :
                         '📦'}
                      </span>
                    </div>

                    {/* اسم المنتج */}
                    <p className="text-sm font-medium text-surface-900 truncate">{product.name}</p>
                    <p className="text-xs text-surface-400 truncate" dir="ltr">{product.sku}</p>

                    {/* السعر والكمية */}
                    <div className="flex items-center justify-between mt-2">
                      <p className="text-sm font-bold text-primary-700" dir="ltr">
                        {parseFloat(product.sellingPrice).toFixed(2)}
                      </p>
                      <div className="flex items-center gap-1">
                        {inCart && (
                          <span className="w-5 h-5 bg-primary-600 text-white text-xs rounded-full flex items-center justify-center">
                            {inCart.quantity}
                          </span>
                        )}
                        <span className={`text-xs ${isLowStock ? 'text-danger-500' : 'text-surface-400'}`}>
                          {product.stock > 0 ? `${product.stock}` : 'نفذ'}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* سلة المشتريات */}
        <div className="w-96 flex-shrink-0">
          <CartPanel
            items={cartItems}
            onUpdateQuantity={updateQuantity}
            onRemoveItem={removeFromCart}
            onItemDiscount={handleItemDiscount}
            onClearCart={clearCart}
            discountType={discountType}
            discountValue={discountValue}
            onDiscountChange={setDiscountType}
            onCheckout={handleCheckout}
            isSubmitting={isSubmitting}
          />
        </div>
      </div>

      {/* نافذة الدفع */}
      {showPayment && (
        <PaymentModal
          totalAmount={getCartTotal()}
          paymentMethods={paymentMethods}
          onConfirm={handleConfirmPayment}
          onCancel={() => setShowPayment(false)}
        />
      )}

      {showInvoice && invoiceData && (
        <SaleInvoiceModal
          data={invoiceData}
          mode={invoiceMode}
          paymentMethods={paymentMethods}
          onNewSale={invoiceMode === 'success' ? handleNewSale : undefined}
          onClose={() => setShowInvoice(false)}
          onUpdatePayment={handleUpdatePayment}
          onAddItem={handleAddItem}
          onReturnItem={handleReturnItem}
          onCancelSale={handleCancelSale}
        />
      )}

      {/* نافذة تسجيل الحضور السريع */}
      <QuickCheckinModal
        isOpen={showQuickCheckin}
        onClose={() => setShowQuickCheckin(false)}
        branchId={branchId}
      />

      {/* مودال فتح الخزنة */}
      {showShiftModal && (
        <OpenShiftModal
          cashRegisters={cashRegisters}
          onConfirm={handleOpenShift}
          onClose={() => setShowShiftModal(false)}
        />
      )}

          {/* مودال قفل الوردية */}
          {showCloseShift && activeShift && (
            <CloseShiftModal
              shiftId={activeShift.id}
              startCash={Number(activeShift.startCash)}
              shiftSummary={shiftSummary}
              onClose={() => setShowCloseShift(false)}
              onConfirm={() => {
                setActiveShift(null);
                setShowCloseShift(false);
                setShiftSummary(null);
              }}
            />
          )}

      {/* ═══════════════════════════════════════ */}
      {/* نافذة جرد الخزنة */}
      {/* ═══════════════════════════════════════ */}
      {showCashCount && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl w-full max-w-sm shadow-2xl overflow-hidden animate-scale-up">
            <div className="p-4 border-b border-surface-100 flex justify-between items-center bg-blue-50">
              <h2 className="font-bold text-lg text-blue-800">🧾 جرد الخزنة</h2>
              <button type="button" onClick={() => { setShowCashCount(false); setCashCountResult(null); }} className="text-surface-400 hover:text-danger-500 text-xl">✕</button>
            </div>

            {!cashCountResult ? (
              <form onSubmit={handleCashCount} className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
                {/* ═══════ ملخص مبيعات الوردية ═══════ */}
                {shiftSummary && shiftSummary.byMethod.length > 0 && (
                  <div className="bg-primary-50 rounded-xl p-4 space-y-2 border border-primary-200">
                    <h3 className="font-bold text-primary-800 text-center mb-3">📊 ملخص مبيعات الوردية</h3>
                    {shiftSummary.byMethod.map((m, i) => (
                      <div key={i} className="flex justify-between items-center">
                        <span className="text-surface-700 text-sm">
                          {m.type === 'cash' ? '💵' : m.type === 'card' ? '💳' : m.type === 'mobile_wallet' ? '📱' : '💰'} {m.name}
                        </span>
                        <span className="font-bold text-surface-900 text-sm">{m.total.toFixed(2)} ج.م</span>
                      </div>
                    ))}
                    <div className="border-t border-primary-200 pt-2 mt-2">
                      <div className="flex justify-between items-center font-bold">
                        <span className="text-primary-800 text-sm">🧾 إجمالي المبيعات</span>
                        <span className="text-primary-800 text-sm">{shiftSummary.totalSales.toFixed(2)} ج.م</span>
                      </div>
                      <div className="flex justify-between items-center font-bold text-xs mt-1">
                        <span className="text-primary-700">💵 المدفوع فعلياً</span>
                        <span className="text-primary-700">{shiftSummary.totalPayments.toFixed(2)} ج.م</span>
                      </div>
                    </div>
                  </div>
                )}

                <div className="bg-blue-50 rounded-lg p-3 space-y-1.5">
                  <div className="text-center text-sm text-blue-700 font-bold pb-1 border-b border-blue-200">
                    الخزنة الحالية: {activeShift?.cashRegister?.name || 'خزنة الشيفت'}
                  </div>
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-blue-600">💵 المبلغ المبدئي:</span>
                    <span className="font-bold text-blue-800">{Number(activeShift?.startCash || 0).toFixed(2)} ج.م</span>
                  </div>
                  {shiftSummary && (() => {
                    const cashMethod = shiftSummary.byMethod.find((m) => m.type === 'cash');
                    const cashSales = cashMethod?.total || 0;
                    const startCash = Number(activeShift?.startCash || 0);
                    const expectedCash = startCash + cashSales - (shiftSummary?.totalExpenses || 0);
                    return (
                      <>
                        <div className="flex justify-between items-center text-sm">
                          <span className="text-blue-600">💰 مبيعات نقدية:</span>
                          <span className="font-bold text-blue-800">+ {cashSales.toFixed(2)} ج.م</span>
                        </div>
                        {(shiftSummary?.totalExpenses || 0) > 0 && (
  <div className="flex justify-between items-center text-sm">
    <span className="text-danger-600">💸 مصروفات:</span>
    <span className="font-bold text-danger-700">- {(shiftSummary?.totalExpenses || 0).toFixed(2)} ج.م</span>
  </div>
)}
<div className="flex justify-between items-center text-sm pt-1.5 border-t border-blue-200">
  <span className="text-blue-700 font-bold">🧮 إجمالي الكاش المتوقع:</span>
  <span className="font-bold text-lg text-blue-900">{expectedCash.toFixed(2)} ج.م</span>
</div>
                      </>
                    );
                  })()}
                </div>
                <div>
                  <label className="block text-sm mb-1 text-surface-600 font-bold">العدد الفعلي (اللي لقيته)</label>
                  <input required type="number" min="0" step="0.01" className="input-field w-full text-xl font-bold text-center text-blue-700" value={cashCountData.actualCash} onChange={(e) => setCashCountData({ ...cashCountData, actualCash: e.target.value })} placeholder="0.00" autoFocus />
                </div>
                <div>
                  <label className="block text-sm mb-1 text-surface-600 font-bold">ملاحظات (اختياري)</label>
                  <input type="text" className="input-field w-full" value={cashCountData.notes} onChange={(e) => setCashCountData({ ...cashCountData, notes: e.target.value })} placeholder="مثال: جرد منتصف اليوم" />
                </div>
                <p className="text-xs text-surface-400 text-center">
                  ⚠️ الجرد لا يغلق الشيفت - يسجل الفرق للمراجعة
                </p>
                <div className="flex gap-2">
                  <button type="submit" disabled={isCounting} className="btn-primary flex-1 font-bold disabled:opacity-50">
                    {isCounting ? 'جاري...' : '🧾 تسجيل الجرد'}
                  </button>
                  <button type="button" onClick={() => { setShowCashCount(false); setCashCountResult(null); }} className="btn-secondary flex-1">إلغاء</button>
                </div>
              </form>
            ) : (
              <div className="p-6 space-y-4">
                <div className="text-center">
                  <p className="text-4xl mb-2">
                    {cashCountResult.status === 'exact' ? '✅' : cashCountResult.status === 'surplus' ? '📈' : '📉'}
                  </p>
                  <h3 className="text-lg font-bold text-surface-900">نتيجة الجرد</h3>
                </div>
                <div className="space-y-2">
                  <div className="flex justify-between items-center bg-surface-50 rounded-lg px-4 py-2">
                    <span className="text-sm text-surface-600">المتوقع بالنظام</span>
                    <span className="font-bold">{Number(cashCountResult.expectedCash).toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between items-center bg-surface-50 rounded-lg px-4 py-2">
                    <span className="text-sm text-surface-600">الفعلي</span>
                    <span className="font-bold">{Number(cashCountResult.actualCash).toFixed(2)}</span>
                  </div>
                  <div className={`flex justify-between items-center rounded-lg px-4 py-3 ${
                    cashCountResult.status === 'exact' ? 'bg-success-50' : cashCountResult.status === 'surplus' ? 'bg-blue-50' : 'bg-danger-50'
                  }`}>
                    <span className={`text-sm font-bold ${cashCountResult.status === 'exact' ? 'text-success-700' : cashCountResult.status === 'surplus' ? 'text-blue-700' : 'text-danger-700'}`}>
                      الفرق
                    </span>
                    <span className={`text-lg font-bold ${cashCountResult.status === 'exact' ? 'text-success-700' : cashCountResult.status === 'surplus' ? 'text-blue-700' : 'text-danger-700'}`}>
                      {cashCountResult.difference >= 0 ? '+' : ''}{Number(cashCountResult.difference).toFixed(2)}
                    </span>
                  </div>
                </div>
                <button onClick={() => { setShowCashCount(false); setCashCountResult(null); }} className="btn-primary w-full">إغلاق</button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════ */}
      {/* نافذة المصروف السريع من خزنة الكاشير */}
      {/* ═══════════════════════════════════════ */}
      {showQuickExpense && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <form onSubmit={handleQuickExpense} className="bg-white rounded-2xl w-full max-w-sm shadow-2xl overflow-hidden animate-scale-up">
            <div className="p-4 border-b border-surface-100 flex justify-between items-center bg-danger-50">
              <h2 className="font-bold text-lg text-danger-800">💸 مصروف سريع</h2>
              <button type="button" onClick={() => setShowQuickExpense(false)} className="text-surface-400 hover:text-danger-500 text-xl">✕</button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm mb-1 text-surface-600 font-bold">المبلغ</label>
                <input required type="number" min="0.01" step="0.01" className="input-field w-full text-xl font-bold text-center text-danger-600" value={quickExpense.amount} onChange={(e) => setQuickExpense({ ...quickExpense, amount: e.target.value })} placeholder="0.00" autoFocus />
              </div>
              <div>
                <label className="block text-sm mb-1 text-surface-600 font-bold">البيان</label>
                <input required type="text" className="input-field w-full" value={quickExpense.description} onChange={(e) => setQuickExpense({ ...quickExpense, description: e.target.value })} placeholder="مثال: فاتورة مياه" />
              </div>
              <p className="text-xs text-surface-400 text-center">
                سيتم الخصم من خزنة الكاشير المرتبطة بالشيفت الحالي
              </p>
            </div>
            <div className="p-4 border-t border-surface-100 bg-surface-50 flex gap-2">
              <button type="submit" disabled={isSubmittingExpense || !quickExpense.amount || !quickExpense.description} className="btn-danger flex-1 font-bold disabled:opacity-50">
                {isSubmittingExpense ? 'جاري الحفظ...' : '💸 تسجيل المصروف'}
              </button>
              <button type="button" onClick={() => setShowQuickExpense(false)} className="btn-secondary flex-1">إلغاء</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
