'use client';

// ============================================
// صفحة المشتريات - عرض فواتير الشراء
// ============================================

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';

interface Purchase {
  id: string;
  invoiceNumber: string;
  supplierInvoice: string | null;
  supplier: { name: string } | null;
  user: { fullName: string };
  branch: { name: string };
  status: string;
  totalAmount: number;
  paidAmount: number;
  remainingAmount: number;
  _count: { items: number };
  createdAt: string;
}

const formatCurrency = (n: number) =>
  n.toFixed(2) + ' ج.م';

const statusMap: Record<string, { label: string; class: string }> = {
  paid: { label: 'مدفوعة', class: 'badge-success' },
  partial: { label: 'مدفوعة جزئياً', class: 'badge-warning' },
  unpaid: { label: 'غير مدفوعة', class: 'badge-danger' },
  pending: { label: 'معلقة', class: 'bg-surface-100 text-surface-600' },
};

export default function PurchasesPage() {
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const limit = 20;

  const fetchPurchases = useCallback(async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('accessToken');
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
        search,
      });
      const res = await fetch(`/api/purchases?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (json.success) {
        setPurchases(json.data.purchases || []);
        setTotal(json.data.total || 0);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  useEffect(() => {
    fetchPurchases();
  }, [fetchPurchases]);

  const totalPages = Math.ceil(total / limit);

  return (
    <div className="animate-fade-in space-y-6" dir="rtl">
      {/* رأس الصفحة */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-surface-900">🛒 المشتريات</h1>
          <p className="text-surface-500 text-sm mt-1">إدارة فواتير الشراء وحسابات الموردين</p>
        </div>
        <Link href="/purchases/new" className="btn-primary flex items-center gap-2">
          <span>＋</span>
          <span>فاتورة مشتريات جديدة</span>
        </Link>
      </div>

      {/* بحث */}
      <div className="card">
        <input
          type="text"
          placeholder="🔍 بحث برقم الفاتورة أو اسم المورد..."
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          className="input-field w-full"
        />
      </div>

      {/* جدول المشتريات */}
      <div className="card p-0 overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center h-48">
            <div className="spinner w-8 h-8 border-4 border-primary-600 border-t-transparent" />
          </div>
        ) : purchases.length === 0 ? (
          <div className="text-center py-16">
            <p className="text-4xl mb-3">🛒</p>
            <p className="text-lg font-semibold text-surface-700">لا توجد مشتريات</p>
            <p className="text-surface-400 mt-1 text-sm">لم يتم العثور على أي فواتير شراء</p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-surface-50 border-b border-surface-200">
                  <tr>
                    {['رقم الفاتورة','رقم فاتورة المورد','المورد','الفرع','المستخدم','المنتجات','الإجمالي','الحالة','التاريخ','إجراءات'].map(h => (
                      <th key={h} className="text-right py-3 px-4 text-surface-500 font-medium whitespace-nowrap">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {purchases.map((purchase) => (
                    <tr key={purchase.id} className="border-b border-surface-100 hover:bg-surface-50 transition-colors">
                      <td className="py-3 px-4 font-mono text-xs text-primary-700 font-semibold">{purchase.invoiceNumber}</td>
                      <td className="py-3 px-4 font-mono text-xs text-surface-600">{purchase.supplierInvoice || '-'}</td>
                      <td className="py-3 px-4 text-surface-700">{purchase.supplier?.name || 'مورد عام'}</td>
                      <td className="py-3 px-4 text-surface-600">{purchase.branch.name}</td>
                      <td className="py-3 px-4 text-surface-600">{purchase.user.fullName}</td>
                      <td className="py-3 px-4 text-center">
                        <span className="badge-info">{purchase._count.items}</span>
                      </td>
                      <td className="py-3 px-4 font-bold text-success-600">{formatCurrency(purchase.totalAmount)}</td>
                      <td className="py-3 px-4">
                        <span className={statusMap[purchase.status]?.class || 'badge-info'}>
                          {statusMap[purchase.status]?.label || purchase.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-surface-500 text-xs whitespace-nowrap">
                        {new Date(purchase.createdAt).toLocaleDateString('ar-EG', {
                          year: 'numeric', month: 'short', day: 'numeric',
                        })}
                      </td>
                      <td className="py-3 px-4 text-center">
                         <Link href={`/purchases/${purchase.id}`} className="text-primary-600 hover:text-primary-800 font-bold text-xs">
                           التفاصيل &rarr;
                         </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between p-4 border-t border-surface-100">
                <p className="text-sm text-surface-500">
                  إجمالي: <span className="font-semibold">{total}</span> فاتورة
                </p>
                <div className="flex gap-2">
                  <button
                    onClick={() => setPage(p => Math.max(1, p - 1))}
                    disabled={page === 1}
                    className="btn-secondary px-3 py-1 text-sm disabled:opacity-40"
                  >
                    السابق
                  </button>
                  <span className="px-3 py-1 text-sm text-surface-600">
                    {page} / {totalPages}
                  </span>
                  <button
                    onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                    disabled={page === totalPages}
                    className="btn-secondary px-3 py-1 text-sm disabled:opacity-40"
                  >
                    التالي
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
