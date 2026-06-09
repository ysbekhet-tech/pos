'use client';

// ============================================
// صفحة المبيعات - عرض كل الفواتير
// ============================================

import { useEffect, useState, useCallback } from 'react';

interface Sale {
  id: string;
  invoiceNumber: string;
  status: string;
  totalAmount: number;
  paidAmount: number;
  remainingAmount: number;
  createdAt: string;
  customer: { name: string } | null;
  user: { fullName: string };
  branch: { name: string };
  _count: { items: number };
}

const formatCurrency = (n: number) =>
  n.toFixed(2) + ' ج.م';

const statusMap: Record<string, { label: string; class: string }> = {
  completed: { label: 'مكتملة', class: 'badge-success' },
  pending: { label: 'معلقة', class: 'badge-warning' },
  cancelled: { label: 'ملغية', class: 'badge-danger' },
  refunded: { label: 'مرتجعة', class: 'badge-info' },
};

export default function SalesPage() {
  const [sales, setSales] = useState<Sale[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const limit = 20;

  const fetchSales = useCallback(async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('accessToken');
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
        search,
      });
      const res = await fetch(`/api/sales?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (json.success) {
        setSales(json.data.sales || []);
        setTotal(json.data.total || 0);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  useEffect(() => {
    fetchSales();
  }, [fetchSales]);

  const totalPages = Math.ceil(total / limit);

  return (
    <div className="animate-fade-in space-y-6" dir="rtl">
      {/* رأس الصفحة */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-surface-900">💰 المبيعات</h1>
          <p className="text-surface-500 text-sm mt-1">عرض جميع فواتير البيع</p>
        </div>
        <a
          href="/pos"
          className="btn-primary flex items-center gap-2"
        >
          <span>＋</span>
          <span>فاتورة جديدة</span>
        </a>
      </div>

      {/* بحث */}
      <div className="card">
        <input
          type="text"
          placeholder="🔍 بحث برقم الفاتورة أو اسم العميل..."
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          className="input-field w-full"
        />
      </div>

      {/* جدول المبيعات */}
      <div className="card p-0 overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center h-48">
            <div className="spinner w-8 h-8 border-4 border-primary-600 border-t-transparent" />
          </div>
        ) : sales.length === 0 ? (
          <div className="text-center py-16">
            <p className="text-4xl mb-3">🧾</p>
            <p className="text-lg font-semibold text-surface-700">لا توجد مبيعات</p>
            <p className="text-surface-400 mt-1 text-sm">ابدأ بإنشاء فاتورة جديدة من شاشة نقاط البيع</p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-surface-50 border-b border-surface-200">
                  <tr>
                    {['رقم الفاتورة','العميل','الفرع','الكاشير','المنتجات','الإجمالي','المدفوع','الحالة','التاريخ'].map(h => (
                      <th key={h} className="text-right py-3 px-4 text-surface-500 font-medium whitespace-nowrap">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {sales.map((sale) => (
                    <tr key={sale.id} className="border-b border-surface-100 hover:bg-surface-50 transition-colors">
                      <td className="py-3 px-4 font-mono text-xs text-primary-700 font-semibold">{sale.invoiceNumber}</td>
                      <td className="py-3 px-4 text-surface-700">{sale.customer?.name || 'عميل نقدي'}</td>
                      <td className="py-3 px-4 text-surface-600">{sale.branch.name}</td>
                      <td className="py-3 px-4 text-surface-600">{sale.user.fullName}</td>
                      <td className="py-3 px-4 text-center">
                        <span className="badge-info">{sale._count.items}</span>
                      </td>
                      <td className="py-3 px-4 font-bold text-success-600">{formatCurrency(sale.totalAmount)}</td>
                      <td className="py-3 px-4 text-surface-700">{formatCurrency(sale.paidAmount)}</td>
                      <td className="py-3 px-4">
                        <span className={statusMap[sale.status]?.class || 'badge-info'}>
                          {statusMap[sale.status]?.label || sale.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-surface-500 text-xs whitespace-nowrap">
                        {new Date(sale.createdAt).toLocaleDateString('ar-EG', {
                          year: 'numeric', month: 'short', day: 'numeric',
                        })}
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
