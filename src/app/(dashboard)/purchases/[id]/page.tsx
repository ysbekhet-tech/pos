'use client';

// ============================================
// شاشة تفاصيل فاتورة المشتريات
// ============================================

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';

interface PurchaseItem {
  id: string;
  productName: string;
  quantity: number;
  price: number;
  total: number;
  product?: {
    sku: string;
    unitType: string;
  };
}

interface Payment {
  id: string;
  amount: number;
  createdAt: string;
  paymentMethod: {
    name: string;
    type: string;
  };
}

interface Purchase {
  id: string;
  invoiceNumber: string;
  supplierInvoice: string | null;
  status: string;
  totalAmount: number;
  paidAmount: number;
  remainingAmount: number;
  subtotal: number;
  taxAmount: number;
  discountAmount: number;
  createdAt: string;
  notes: string | null;
  supplier: { id: string; name: string; phone: string | null } | null;
  user: { fullName: string };
  branch: { name: string };
  items: PurchaseItem[];
  payments: Payment[];
}

const formatCurrency = (n: number) =>
  n.toFixed(2) + ' ج.م';

export default function PurchaseDetailsPage() {
  const params = useParams();
  const router = useRouter();
  const [purchase, setPurchase] = useState<Purchase | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchPurchase = async () => {
      try {
        const token = localStorage.getItem('accessToken');
        const res = await fetch(`/api/purchases/${params.id}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        const json = await res.json();
        if (json.success) {
          setPurchase(json.data);
        } else {
          alert('تعذر تحميل الفاتورة');
          router.push('/purchases');
        }
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
      }
    };

    if (params.id) {
      fetchPurchase();
    }
  }, [params.id, router]);

  if (loading) {
    return <div className="flex justify-center p-12"><div className="spinner w-8 h-8 border-4 border-primary-600 border-t-transparent" /></div>;
  }

  if (!purchase) return null;

  return (
    <div className="animate-fade-in space-y-6" dir="rtl">
      {/* رأس الصفحة وأزرار الإجراءات */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <Link href="/purchases" className="text-surface-400 hover:text-surface-600">
              <svg className="w-6 h-6 rotate-180" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </Link>
            <h1 className="text-2xl font-bold text-surface-900">فاتورة مشتريات #{purchase.invoiceNumber}</h1>
            <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${
              purchase.status === 'paid' ? 'bg-success-100 text-success-700' :
              purchase.status === 'partial' ? 'bg-warning-100 text-warning-700' :
              'bg-danger-100 text-danger-700'
            }`}>
              {purchase.status === 'paid' ? 'مدفوعة' : purchase.status === 'partial' ? 'مدفوعة جزئياً' : 'غير مدفوعة'}
            </span>
          </div>
          <p className="text-surface-500 text-sm mt-1 mr-9">
            تاريخ الفاتورة: {new Date(purchase.createdAt).toLocaleString('ar-EG')}
          </p>
        </div>
        <div className="flex gap-2">
          <button className="btn-secondary flex items-center gap-2" onClick={() => window.print()}>
            <span>🖨️</span> طباعة الفاتورة
          </button>
          {purchase.remainingAmount > 0 && purchase.supplier && (
            <Link href={`/suppliers/${purchase.supplier.id}/statement`} className="btn-primary flex items-center gap-2">
              <span>💰</span> سداد الباقي للمورد
            </Link>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* العمود الأول (التفاصيل والمنتجات) */}
        <div className="lg:col-span-2 space-y-6">
          {/* بيانات المورد والفرع */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="card">
              <h3 className="text-surface-500 text-xs font-bold uppercase tracking-wider mb-2">بيانات المورد</h3>
              {purchase.supplier ? (
                <>
                  <p className="font-bold text-lg text-surface-900">{purchase.supplier.name}</p>
                  <p className="text-surface-600 text-sm">{purchase.supplier.phone || 'بدون هاتف'}</p>
                  {purchase.supplierInvoice && (
                    <p className="text-surface-500 text-xs mt-2 border-t pt-2">
                      فاتورة المورد: <span className="font-bold">{purchase.supplierInvoice}</span>
                    </p>
                  )}
                </>
              ) : (
                <p className="font-bold text-surface-700 italic">مورد عام (نقدي)</p>
              )}
            </div>
            <div className="card">
              <h3 className="text-surface-500 text-xs font-bold uppercase tracking-wider mb-2">بيانات الفرع والمستخدم</h3>
              <p className="font-bold text-surface-900">{purchase.branch.name}</p>
              <p className="text-surface-600 text-sm">المستخدم: {purchase.user.fullName}</p>
            </div>
          </div>

          {/* المنتجات */}
          <div className="card p-0 overflow-hidden">
            <div className="bg-surface-50 p-4 border-b border-surface-100">
              <h3 className="font-bold text-surface-900">المنتجات المشتراة</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-surface-50 border-b border-surface-200">
                    <th className="py-3 px-4 text-right font-medium text-surface-500">المنتج</th>
                    <th className="py-3 px-4 text-center font-medium text-surface-500">الكمية</th>
                    <th className="py-3 px-4 text-left font-medium text-surface-500">سعر الوحدة</th>
                    <th className="py-3 px-4 text-left font-medium text-surface-500">الإجمالي</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-100">
                  {purchase.items.map((item) => (
                    <tr key={item.id} className="hover:bg-surface-50 transition-colors">
                      <td className="py-3 px-4">
                        <p className="font-bold text-surface-900">{item.productName}</p>
                        {item.product?.sku && <p className="text-xs text-surface-400">SKU: {item.product.sku}</p>}
                      </td>
                      <td className="py-3 px-4 text-center font-bold">
                        {item.quantity} <span className="text-xs text-surface-400 font-normal">{item.product?.unitType || 'قطعة'}</span>
                      </td>
                      <td className="py-3 px-4 text-left">{formatCurrency(item.price)}</td>
                      <td className="py-3 px-4 text-left font-bold text-primary-700">{formatCurrency(item.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* الملاحظات */}
          {purchase.notes && (
            <div className="card bg-surface-50">
              <h3 className="text-surface-500 text-xs font-bold uppercase tracking-wider mb-2">ملاحظات الفاتورة</h3>
              <p className="text-surface-700 text-sm whitespace-pre-wrap">{purchase.notes}</p>
            </div>
          )}
        </div>

        {/* العمود الثاني (الحسابات والمدفوعات) */}
        <div className="space-y-6">
          {/* ملخص الحسابات */}
          <div className="card bg-gradient-to-br from-surface-900 to-surface-800 text-white">
            <h3 className="text-surface-300 text-xs font-bold uppercase tracking-wider mb-4">ملخص الحسابات</h3>
            <div className="space-y-3 text-sm">
              <div className="flex justify-between items-center text-surface-300">
                <span>المجموع الفرعي</span>
                <span>{formatCurrency(purchase.subtotal)}</span>
              </div>
              <div className="flex justify-between items-center text-surface-300">
                <span>الخصم</span>
                <span>{formatCurrency(purchase.discountAmount)}</span>
              </div>
              <div className="flex justify-between items-center text-surface-300">
                <span>الضريبة</span>
                <span>{formatCurrency(purchase.taxAmount)}</span>
              </div>
              <div className="pt-3 border-t border-surface-700 flex justify-between items-center font-bold text-lg text-white">
                <span>الإجمالي الكلي</span>
                <span>{formatCurrency(purchase.totalAmount)}</span>
              </div>
              <div className="flex justify-between items-center text-success-400 pt-2">
                <span>المدفوع</span>
                <span>{formatCurrency(purchase.paidAmount)}</span>
              </div>
              <div className="flex justify-between items-center text-danger-400">
                <span>المتبقي</span>
                <span>{formatCurrency(purchase.remainingAmount)}</span>
              </div>
            </div>
          </div>

          {/* سجل المدفوعات */}
          {purchase.payments.length > 0 && (
            <div className="card p-0 overflow-hidden">
              <div className="bg-surface-50 p-4 border-b border-surface-100">
                <h3 className="font-bold text-surface-900">سجل المدفوعات</h3>
              </div>
              <div className="divide-y divide-surface-100">
                {purchase.payments.map(payment => (
                  <div key={payment.id} className="p-4 flex items-center justify-between">
                    <div>
                      <p className="font-bold text-surface-900">{payment.paymentMethod.name}</p>
                      <p className="text-xs text-surface-500">{new Date(payment.createdAt).toLocaleString('ar-EG')}</p>
                    </div>
                    <div className="font-bold text-success-600 bg-success-50 px-2 py-1 rounded-lg">
                      {formatCurrency(payment.amount)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
