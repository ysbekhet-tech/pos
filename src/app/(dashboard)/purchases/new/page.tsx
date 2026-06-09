'use client';

// ============================================
// شاشة إنشاء فاتورة مشتريات جديدة
// ============================================

import { useEffect, useState, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';

// -------- الأنواع (Types) --------
interface Supplier {
  id: string;
  name: string;
  phone: string | null;
  balance: number;
}

interface ProductResult {
  id: string;
  name: string;
  barcode: string | null;
  sku: string;
  costPrice: number;
  sellingPrice: number;
  taxRate: number;
  stock: number;
}

interface InvoiceItem {
  productId: string;
  productName: string;
  barcode: string | null;
  quantity: number;
  costPrice: number;
  taxRate: number;
  taxAmount: number;
  total: number;
}

interface PaymentMethod {
  id: string;
  name: string;
  type: string;
}

// -------- دالة تنسيق العملة --------
const formatCurrency = (n: number) =>
  n.toFixed(2) + ' ج.م';

// -------- المكون الرئيسي --------
export default function NewPurchasePage() {
  const router = useRouter();
  const productSearchRef = useRef<HTMLInputElement>(null);

  // حالة المورد
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [supplierSearch, setSupplierSearch] = useState('');
  const [selectedSupplier, setSelectedSupplier] = useState<Supplier | null>(null);
  const [showSupplierDropdown, setShowSupplierDropdown] = useState(false);

  // حالة البحث عن المنتجات
  const [productQuery, setProductQuery] = useState('');
  const [productResults, setProductResults] = useState<ProductResult[]>([]);
  const [showProductDropdown, setShowProductDropdown] = useState(false);
  const [productLoading, setProductLoading] = useState(false);

  // عناصر الفاتورة
  const [items, setItems] = useState<InvoiceItem[]>([]);

  // بيانات الفاتورة
  const [supplierInvoice, setSupplierInvoice] = useState('');
  const [notes, setNotes] = useState('');
  const [discountAmount, setDiscountAmount] = useState(0);

  // الدفع
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([]);
  const [selectedPaymentMethodId, setSelectedPaymentMethodId] = useState('');
  const [paidAmount, setPaidAmount] = useState(0);

  // الحالة العامة
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // -------- الحسابات التلقائية --------
  const subtotal = items.reduce((sum, item) => sum + item.costPrice * item.quantity, 0);
  const totalTax = items.reduce((sum, item) => sum + item.taxAmount, 0);
  const totalAmount = subtotal + totalTax - discountAmount;
  const remainingAmount = totalAmount - paidAmount;

  // -------- تحميل الموردين --------
  const fetchSuppliers = useCallback(async (search: string) => {
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch(`/api/suppliers?search=${encodeURIComponent(search)}&limit=10`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (json.success) {
        setSuppliers(json.data.suppliers || json.data || []);
      }
    } catch (e) {
      console.error('خطأ في تحميل الموردين:', e);
    }
  }, []);

  // -------- تحميل طرق الدفع --------
  useEffect(() => {
    const loadPaymentMethods = async () => {
      try {
        const token = localStorage.getItem('accessToken');
        const res = await fetch('/api/payment-methods?target=purchase', {
          headers: { Authorization: `Bearer ${token}` },
        });
        const json = await res.json();
        if (json.success) {
          const methods = json.data || [];
          setPaymentMethods(methods);
          if (methods.length > 0) {
            setSelectedPaymentMethodId(methods[0].id);
          }
        }
      } catch (e) {
        console.error('خطأ في تحميل طرق الدفع:', e);
      }
    };
    loadPaymentMethods();
  }, []);

  // -------- البحث عن الموردين --------
  useEffect(() => {
    if (supplierSearch.length >= 1) {
      const timer = setTimeout(() => {
        fetchSuppliers(supplierSearch);
        setShowSupplierDropdown(true);
      }, 300);
      return () => clearTimeout(timer);
    } else {
      setSuppliers([]);
      setShowSupplierDropdown(false);
    }
  }, [supplierSearch, fetchSuppliers]);

  // -------- البحث عن المنتجات --------
  useEffect(() => {
    if (productQuery.length >= 2) {
      setProductLoading(true);
      const timer = setTimeout(async () => {
        try {
          const token = localStorage.getItem('accessToken');
          const res = await fetch(`/api/products/search?q=${encodeURIComponent(productQuery)}&limit=8`, {
            headers: { Authorization: `Bearer ${token}` },
          });
          const json = await res.json();
          if (json.success) {
            setProductResults(json.data || []);
            setShowProductDropdown(true);
          }
        } catch (e) {
          console.error(e);
        } finally {
          setProductLoading(false);
        }
      }, 300);
      return () => clearTimeout(timer);
    } else {
      setProductResults([]);
      setShowProductDropdown(false);
      setProductLoading(false);
    }
  }, [productQuery]);

  // -------- إضافة منتج للفاتورة --------
  const addProduct = (product: ProductResult) => {
    // التأكد أن المنتج مش موجود بالفعل
    const existing = items.find((i) => i.productId === product.id);
    if (existing) {
      // زيادة الكمية لو موجود
      setItems(
        items.map((i) =>
          i.productId === product.id
            ? {
                ...i,
                quantity: i.quantity + 1,
                taxAmount: (i.costPrice * (i.quantity + 1) * i.taxRate) / 100,
                total: i.costPrice * (i.quantity + 1) + (i.costPrice * (i.quantity + 1) * i.taxRate) / 100,
              }
            : i
        )
      );
    } else {
      const taxAmount = (product.costPrice * 1 * product.taxRate) / 100;
      setItems([
        ...items,
        {
          productId: product.id,
          productName: product.name,
          barcode: product.barcode,
          quantity: 1,
          costPrice: product.costPrice,
          taxRate: product.taxRate,
          taxAmount,
          total: product.costPrice + taxAmount,
        },
      ]);
    }
    setProductQuery('');
    setShowProductDropdown(false);
    productSearchRef.current?.focus();
  };

  // -------- تعديل كمية منتج --------
  const updateQuantity = (productId: string, newQty: number) => {
    if (newQty < 1) return;
    setItems(
      items.map((i) =>
        i.productId === productId
          ? {
              ...i,
              quantity: newQty,
              taxAmount: (i.costPrice * newQty * i.taxRate) / 100,
              total: i.costPrice * newQty + (i.costPrice * newQty * i.taxRate) / 100,
            }
          : i
      )
    );
  };

  // -------- تعديل سعر التكلفة --------
  const updateCostPrice = (productId: string, newPrice: number) => {
    if (newPrice < 0) return;
    setItems(
      items.map((i) =>
        i.productId === productId
          ? {
              ...i,
              costPrice: newPrice,
              taxAmount: (newPrice * i.quantity * i.taxRate) / 100,
              total: newPrice * i.quantity + (newPrice * i.quantity * i.taxRate) / 100,
            }
          : i
      )
    );
  };

  // -------- حذف منتج --------
  const removeItem = (productId: string) => {
    setItems(items.filter((i) => i.productId !== productId));
  };

  // -------- حفظ الفاتورة --------
  const handleSave = async () => {
    setError('');
    setSuccess('');

    if (items.length === 0) {
      setError('يجب إضافة منتج واحد على الأقل!');
      return;
    }

    setSaving(true);
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch('/api/purchases', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          supplierId: selectedSupplier?.id || null,
          supplierInvoice: supplierInvoice || null,
          items: items.map((item) => ({
            productId: item.productId,
            productName: item.productName,
            quantity: item.quantity,
            costPrice: item.costPrice,
            total: item.total,
          })),
          subtotal,
          discountAmount,
          taxAmount: totalTax,
          totalAmount,
          paidAmount,
          paymentMethodId: paidAmount > 0 ? selectedPaymentMethodId : null,
          notes: notes || null,
        }),
      });

      const json = await res.json();
      if (json.success) {
        setSuccess('✅ تم حفظ فاتورة المشتريات بنجاح! جارى التوجيه...');
        setTimeout(() => router.push('/purchases'), 1500);
      } else {
        setError(json.message || 'حدث خطأ أثناء حفظ الفاتورة');
      }
    } catch (e) {
      console.error(e);
      setError('حدث خطأ أثناء الاتصال بالخادم');
    } finally {
      setSaving(false);
    }
  };

  // -------- إغلاق القوائم المنسدلة عند الضغط خارجها --------
  useEffect(() => {
    const handleClickOutside = () => {
      setShowSupplierDropdown(false);
      setShowProductDropdown(false);
    };
    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, []);

  return (
    <div className="animate-fade-in space-y-6" dir="rtl">
      {/* رأس الصفحة */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-surface-900">📝 فاتورة مشتريات جديدة</h1>
          <p className="text-surface-500 text-sm mt-1">أضف المنتجات واختار المورد لحفظ الفاتورة</p>
        </div>
        <button
          onClick={() => router.push('/purchases')}
          className="btn-secondary flex items-center gap-2"
        >
          <span>←</span>
          <span>العودة للقائمة</span>
        </button>
      </div>

      {/* رسائل الخطأ والنجاح */}
      {error && (
        <div className="bg-danger-50 border border-danger-200 text-danger-700 px-4 py-3 rounded-xl flex items-center gap-2">
          <span>❌</span> {error}
        </div>
      )}
      {success && (
        <div className="bg-success-50 border border-success-200 text-success-700 px-4 py-3 rounded-xl flex items-center gap-2">
          <span>✅</span> {success}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* ====== العمود الأيسر: بيانات الفاتورة ====== */}
        <div className="lg:col-span-2 space-y-6">
          {/* بيانات المورد */}
          <div className="card space-y-4">
            <h2 className="text-lg font-semibold text-surface-800 flex items-center gap-2">
              <span>🏭</span> بيانات المورد
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* اختيار المورد */}
              <div className="relative" onClick={(e) => e.stopPropagation()}>
                <label className="block text-sm font-medium text-surface-600 mb-1">المورد</label>
                {selectedSupplier ? (
                  <div className="flex items-center justify-between bg-primary-50 border border-primary-200 rounded-xl px-4 py-2.5">
                    <div>
                      <p className="font-semibold text-primary-800">{selectedSupplier.name}</p>
                      <p className="text-xs text-primary-600">
                        الرصيد: {formatCurrency(selectedSupplier.balance)}
                      </p>
                    </div>
                    <button
                      onClick={() => {
                        setSelectedSupplier(null);
                        setSupplierSearch('');
                      }}
                      className="text-danger-500 hover:text-danger-700 transition-colors text-lg"
                      title="إزالة المورد"
                    >
                      ✕
                    </button>
                  </div>
                ) : (
                  <>
                    <input
                      type="text"
                      placeholder="ابحث عن مورد بالاسم أو الرقم..."
                      value={supplierSearch}
                      onChange={(e) => setSupplierSearch(e.target.value)}
                      className="input-field w-full"
                    />
                    {showSupplierDropdown && suppliers.length > 0 && (
                      <div className="absolute z-20 top-full mt-1 w-full bg-white border border-surface-200 rounded-xl shadow-lg max-h-48 overflow-y-auto">
                        {suppliers.map((s) => (
                          <button
                            key={s.id}
                            onClick={() => {
                              setSelectedSupplier(s);
                              setShowSupplierDropdown(false);
                              setSupplierSearch('');
                            }}
                            className="w-full text-right px-4 py-2.5 hover:bg-primary-50 transition-colors border-b border-surface-100 last:border-b-0"
                          >
                            <p className="font-medium text-surface-800">{s.name}</p>
                            <p className="text-xs text-surface-500">
                              {s.phone || '-'} | رصيد: {formatCurrency(s.balance)}
                            </p>
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* رقم فاتورة المورد */}
              <div>
                <label className="block text-sm font-medium text-surface-600 mb-1">
                  رقم فاتورة المورد (اختياري)
                </label>
                <input
                  type="text"
                  placeholder="رقم الفاتورة الأصلي من المورد"
                  value={supplierInvoice}
                  onChange={(e) => setSupplierInvoice(e.target.value)}
                  className="input-field w-full"
                />
              </div>
            </div>
          </div>

          {/* إضافة المنتجات */}
          <div className="card space-y-4">
            <h2 className="text-lg font-semibold text-surface-800 flex items-center gap-2">
              <span>📦</span> المنتجات
            </h2>

            {/* حقل البحث */}
            <div className="relative" onClick={(e) => e.stopPropagation()}>
              <input
                ref={productSearchRef}
                type="text"
                placeholder="🔍 ابحث عن منتج بالاسم أو الباركود أو SKU..."
                value={productQuery}
                onChange={(e) => setProductQuery(e.target.value)}
                className="input-field w-full text-lg py-3"
              />
              {productLoading && (
                <div className="absolute left-4 top-1/2 -translate-y-1/2">
                  <div className="spinner w-5 h-5 border-2 border-primary-600 border-t-transparent" />
                </div>
              )}
              {showProductDropdown && productResults.length > 0 && (
                <div className="absolute z-20 top-full mt-1 w-full bg-white border border-surface-200 rounded-xl shadow-lg max-h-64 overflow-y-auto">
                  {productResults.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => addProduct(p)}
                      className="w-full text-right px-4 py-3 hover:bg-primary-50 transition-colors border-b border-surface-100 last:border-b-0 flex items-center justify-between"
                    >
                      <div>
                        <p className="font-medium text-surface-800">{p.name}</p>
                        <p className="text-xs text-surface-500">
                          {p.barcode || p.sku} | مخزون: {p.stock} | ضريبة: {p.taxRate}%
                        </p>
                      </div>
                      <div className="text-left">
                        <p className="font-bold text-primary-700">{formatCurrency(p.costPrice)}</p>
                        <p className="text-xs text-surface-400">سعر التكلفة</p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
              {showProductDropdown && productResults.length === 0 && productQuery.length >= 2 && !productLoading && (
                <div className="absolute z-20 top-full mt-1 w-full bg-white border border-surface-200 rounded-xl shadow-lg p-4 text-center text-surface-500">
                  لا توجد منتجات مطابقة
                </div>
              )}
            </div>

            {/* جدول المنتجات */}
            {items.length === 0 ? (
              <div className="text-center py-12 bg-surface-50 rounded-xl border-2 border-dashed border-surface-200">
                <p className="text-4xl mb-3">📦</p>
                <p className="text-lg font-semibold text-surface-600">لا توجد منتجات</p>
                <p className="text-surface-400 text-sm mt-1">ابحث عن منتج وأضفه للفاتورة</p>
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-surface-200">
                <table className="w-full text-sm">
                  <thead className="bg-surface-50 border-b border-surface-200">
                    <tr>
                      {['#', 'المنتج', 'الكمية', 'سعر التكلفة', 'الضريبة', 'الإجمالي', ''].map((h) => (
                        <th key={h} className="text-right py-3 px-3 text-surface-500 font-medium whitespace-nowrap">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((item, idx) => (
                      <tr key={item.productId} className="border-b border-surface-100 hover:bg-surface-50 transition-colors">
                        <td className="py-3 px-3 text-surface-400 font-mono text-xs">{idx + 1}</td>
                        <td className="py-3 px-3">
                          <p className="font-medium text-surface-800">{item.productName}</p>
                          <p className="text-xs text-surface-400">{item.barcode || '-'}</p>
                        </td>
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-1">
                            <button
                              onClick={() => updateQuantity(item.productId, item.quantity - 1)}
                              className="w-7 h-7 rounded-lg bg-surface-100 hover:bg-surface-200 text-surface-600 font-bold transition-colors flex items-center justify-center"
                            >
                              −
                            </button>
                            <input
                              type="number"
                              min="1"
                              value={item.quantity}
                              onChange={(e) => updateQuantity(item.productId, parseInt(e.target.value) || 1)}
                              className="w-14 text-center border border-surface-200 rounded-lg py-1 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-primary-400"
                            />
                            <button
                              onClick={() => updateQuantity(item.productId, item.quantity + 1)}
                              className="w-7 h-7 rounded-lg bg-surface-100 hover:bg-surface-200 text-surface-600 font-bold transition-colors flex items-center justify-center"
                            >
                              +
                            </button>
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={item.costPrice}
                            onChange={(e) => updateCostPrice(item.productId, parseFloat(e.target.value) || 0)}
                            className="w-24 border border-surface-200 rounded-lg py-1 px-2 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-primary-400"
                          />
                        </td>
                        <td className="py-3 px-3 text-surface-500 text-xs">
                          <span>{item.taxRate}%</span>
                          <br />
                          <span className="text-surface-400">{formatCurrency(item.taxAmount)}</span>
                        </td>
                        <td className="py-3 px-3 font-bold text-success-700">{formatCurrency(item.total)}</td>
                        <td className="py-3 px-3">
                          <button
                            onClick={() => removeItem(item.productId)}
                            className="w-7 h-7 rounded-lg bg-danger-50 hover:bg-danger-100 text-danger-600 transition-colors flex items-center justify-center"
                            title="حذف المنتج"
                          >
                            🗑
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* ملاحظات */}
          <div className="card">
            <label className="block text-sm font-medium text-surface-600 mb-2">📝 ملاحظات (اختياري)</label>
            <textarea
              rows={3}
              placeholder="أي ملاحظات إضافية على الفاتورة..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="input-field w-full resize-none"
            />
          </div>
        </div>

        {/* ====== العمود الأيمن: ملخص الفاتورة ====== */}
        <div className="space-y-6">
          {/* ملخص الحسابات */}
          <div className="card space-y-4 sticky top-6">
            <h2 className="text-lg font-semibold text-surface-800 flex items-center gap-2">
              <span>💰</span> ملخص الفاتورة
            </h2>

            <div className="space-y-3">
              <div className="flex justify-between text-surface-600">
                <span>المجموع الفرعي:</span>
                <span className="font-semibold">{formatCurrency(subtotal)}</span>
              </div>
              <div className="flex justify-between text-surface-600">
                <span>الضرائب:</span>
                <span className="font-semibold text-amber-600">{formatCurrency(totalTax)}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-surface-600">الخصم:</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={discountAmount}
                  onChange={(e) => setDiscountAmount(parseFloat(e.target.value) || 0)}
                  className="w-28 border border-surface-200 rounded-lg py-1 px-2 text-sm text-left font-semibold focus:outline-none focus:ring-2 focus:ring-primary-400"
                />
              </div>

              <hr className="border-surface-200" />

              <div className="flex justify-between text-lg font-bold text-surface-900">
                <span>الإجمالي:</span>
                <span className="text-primary-700">{formatCurrency(totalAmount)}</span>
              </div>
            </div>

            {/* الدفع */}
            <div className="space-y-3 pt-4 border-t border-surface-200">
              <h3 className="font-semibold text-surface-700 flex items-center gap-2">
                <span>💳</span> الدفع
              </h3>

              <div>
                <label className="block text-sm text-surface-600 mb-1">طريقة الدفع</label>
                <select
                  value={selectedPaymentMethodId}
                  onChange={(e) => setSelectedPaymentMethodId(e.target.value)}
                  className="input-field w-full"
                >
                  {paymentMethods.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm text-surface-600 mb-1">المبلغ المدفوع</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={paidAmount}
                  onChange={(e) => setPaidAmount(parseFloat(e.target.value) || 0)}
                  className="input-field w-full text-lg font-bold"
                />
              </div>

              {/* زرار دفع المبلغ كامل */}
              <button
                onClick={() => setPaidAmount(totalAmount > 0 ? totalAmount : 0)}
                className="w-full text-sm py-2 rounded-lg bg-surface-100 hover:bg-surface-200 text-surface-700 transition-colors font-medium"
              >
                دفع المبلغ كاملاً
              </button>

              <div className="flex justify-between text-surface-600">
                <span>المتبقي:</span>
                <span
                  className={`font-bold text-lg ${
                    remainingAmount > 0 ? 'text-danger-600' : 'text-success-600'
                  }`}
                >
                  {formatCurrency(remainingAmount > 0 ? remainingAmount : 0)}
                </span>
              </div>

              {remainingAmount > 0 && selectedSupplier && (
                <div className="bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 text-xs text-amber-700">
                  ⚠️ سيتم إضافة المبلغ المتبقي كمديونية على المورد "{selectedSupplier.name}"
                </div>
              )}
              {remainingAmount > 0 && !selectedSupplier && (
                <div className="bg-danger-50 border border-danger-200 rounded-lg px-3 py-2 text-xs text-danger-700">
                  ⚠️ لديك مبلغ متبقي! اختر مورد لتسجيل المديونية أو ادفع المبلغ كاملاً
                </div>
              )}
            </div>

            {/* زرار الحفظ */}
            <button
              onClick={handleSave}
              disabled={saving || items.length === 0}
              className="btn-primary w-full py-3 text-lg font-bold flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {saving ? (
                <>
                  <div className="spinner w-5 h-5 border-2 border-white border-t-transparent" />
                  <span>جارى الحفظ...</span>
                </>
              ) : (
                <>
                  <span>💾</span>
                  <span>حفظ الفاتورة</span>
                </>
              )}
            </button>

            {/* إحصائيات سريعة */}
            <div className="grid grid-cols-2 gap-3 pt-4 border-t border-surface-200">
              <div className="bg-surface-50 rounded-xl p-3 text-center">
                <p className="text-2xl font-bold text-primary-700">{items.length}</p>
                <p className="text-xs text-surface-500">عدد الأصناف</p>
              </div>
              <div className="bg-surface-50 rounded-xl p-3 text-center">
                <p className="text-2xl font-bold text-primary-700">
                  {items.reduce((sum, i) => sum + i.quantity, 0)}
                </p>
                <p className="text-xs text-surface-500">إجمالي القطع</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
