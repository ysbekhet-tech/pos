'use client';

// ============================================
// صفحة المرتجعات المحسّنة
// تبويبين: مرتجعات المبيعات / مرتجعات المشتريات
// + عرض رقم الفاتورة الأصلية + modal التفاصيل
// ============================================

import { useEffect, useState, useCallback } from 'react';

interface ReturnItem {
  id: string;
  productName: string;
  quantity: number;
  price: number;
  total: number;
}

interface ReturnData {
  id: string;
  returnNumber: string;
  referenceId: string;
  invoiceNumber: string;
  type: string;
  status: string;
  totalAmount: number;
  refundAmount: number;
  createdAt: string;
  customer: { name: string } | null;
  supplier: { name: string } | null;
  user: { fullName: string };
  branch: { name: string };
  _count: { items: number };
  items: ReturnItem[];
}

const formatCurrency = (n: number) =>
  n.toFixed(2) + ' ج.م';

const statusMap: Record<string, { label: string; cls: string }> = {
  completed: { label: 'مكتملة', cls: 'badge-success' },
  pending: { label: 'معلقة', cls: 'badge-warning' },
  cancelled: { label: 'ملغية', cls: 'badge-danger' },
};

const typeMap: Record<string, string> = {
  sale_return: 'مرتجع مبيعات',
  purchase_return: 'مرتجع مشتريات',
};

export default function ReturnsPage() {
  const [returns, setReturns] = useState<ReturnData[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [activeTab, setActiveTab] = useState<'all' | 'sale' | 'purchase'>('all');
  const [selectedReturn, setSelectedReturn] = useState<ReturnData | null>(null);
  const limit = 20;

  const fetchReturns = useCallback(async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('accessToken');
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
        search,
      });
      const res = await fetch(`/api/returns?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (json.success) {
        setReturns(json.data.returns || []);
        setTotal(json.data.total || 0);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  useEffect(() => {
    fetchReturns();
  }, [fetchReturns]);

  const totalPages = Math.ceil(total / limit);

  // فلترة حسب التبويب
  const filteredReturns = returns.filter((r) => {
    if (activeTab === 'sale') return r.type === 'sale_return';
    if (activeTab === 'purchase') return r.type === 'purchase_return';
    return true;
  });

  return (
    <div className="animate-fade-in space-y-6" dir="rtl">
      {/* رأس الصفحة */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-surface-900">↩️ المرتجعات</h1>
          <p className="text-surface-500 text-sm mt-1">إدارة مرتجعات المبيعات والمشتريات</p>
        </div>
        <button className="btn-primary flex items-center gap-2">
          <span>＋</span>
          <span>حركة مرتجع جديدة</span>
        </button>
      </div>

      {/* بحث */}
      <div className="card">
        <input
          type="text"
          placeholder="🔍 بحث برقم المرتجع أو الفاتورة الأصلية..."
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          className="input-field w-full"
        />
      </div>

      {/* التبويبات */}
      <div className="flex gap-2 border-b border-surface-200">
        {[
          { key: 'all', label: '↩️ الكل' },
          { key: 'sale', label: '💰 مرتجعات المبيعات' },
          { key: 'purchase', label: '🛒 مرتجعات المشتريات' },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key as typeof activeTab)}
            className={`px-4 py-3 text-sm font-medium whitespace-nowrap border-b-2 transition-colors duration-200 ${
              activeTab === tab.key
                ? 'border-primary-600 text-primary-700'
                : 'border-transparent text-surface-500 hover:text-surface-700'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* جدول المرتجعات */}
      <div className="card p-0 overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center h-48">
            <div className="spinner w-8 h-8 border-4 border-primary-600 border-t-transparent" />
          </div>
        ) : filteredReturns.length === 0 ? (
          <div className="text-center py-16">
            <p className="text-4xl mb-3">↩️</p>
            <p className="text-lg font-semibold text-surface-700">لا توجد مرتجعات</p>
            <p className="text-surface-400 mt-1 text-sm">لم يتم العثور على أي حركات مرتجعة</p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-surface-50 border-b border-surface-200">
                  <tr>
                    {['رقم المرتجع','رقم الفاتورة الأصلية','النوع','العميل / المورد','الفرع','الإجمالي','الحالة','التاريخ','التفاصيل'].map((h) => (
                      <th key={h} className="text-right py-3 px-4 text-surface-500 font-medium whitespace-nowrap">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filteredReturns.map((item) => (
                    <tr key={item.id} className="border-b border-surface-100 hover:bg-surface-50 transition-colors">
                      <td className="py-3 px-4 font-mono text-xs text-primary-700 font-semibold">{item.returnNumber}</td>
                      <td className="py-3 px-4 font-mono text-xs text-success-700 font-semibold">{item.invoiceNumber}</td>
                      <td className="py-3 px-4 text-surface-700">{typeMap[item.type] || item.type}</td>
                      <td className="py-3 px-4 text-surface-700">{item.customer?.name || item.supplier?.name || '—'}</td>
                      <td className="py-3 px-4 text-surface-600">{item.branch.name}</td>
                      <td className="py-3 px-4 font-bold text-danger-600">{formatCurrency(item.totalAmount)}</td>
                      <td className="py-3 px-4">
                        <span className={statusMap[item.status]?.cls || 'badge-info'}>
                          {statusMap[item.status]?.label || item.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-surface-500 text-xs whitespace-nowrap">
                        {new Date(item.createdAt).toLocaleDateString('ar-EG', {
                          year: 'numeric', month: 'short', day: 'numeric',
                        })}
                      </td>
                      <td className="py-3 px-4">
                        <button
                          onClick={() => setSelectedReturn(item)}
                          className="px-3 py-1.5 text-xs bg-primary-50 text-primary-700 border border-primary-200 rounded-lg hover:bg-primary-100 transition-colors"
                        >
                          عرض التفاصيل
                        </button>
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
                  إجمالي: <span className="font-semibold">{total}</span> مرتجع
                </p>
                <div className="flex gap-2">
                  <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1} className="btn-secondary px-3 py-1 text-sm disabled:opacity-40">السابق</button>
                  <span className="px-3 py-1 text-sm text-surface-600">{page} / {totalPages}</span>
                  <button onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page === totalPages} className="btn-secondary px-3 py-1 text-sm disabled:opacity-40">التالي</button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Modal تفاصيل المرتجع */}
      {selectedReturn && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50" onClick={() => setSelectedReturn(null)} />
          <div
            className="relative bg-white rounded-2xl shadow-modal w-full max-w-lg max-h-[90vh] flex flex-col animate-fade-in"
            dir="rtl"
          >
            {/* رأس المودال */}
            <div className="px-6 pt-6 pb-4 border-b border-surface-100 flex-shrink-0">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-surface-900">تفاصيل المرتجع</h2>
                <button
                  onClick={() => setSelectedReturn(null)}
                  className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-surface-100 transition-colors"
                >
                  <svg className="w-4 h-4 text-surface-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            </div>

            {/* محتوى */}
            <div className="overflow-y-auto flex-1 p-6 space-y-4">
              {/* معلومات أساسية */}
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-surface-50 rounded-xl p-3">
                  <p className="text-xs text-surface-500">رقم المرتجع</p>
                  <p className="font-mono text-sm font-bold text-primary-700 mt-0.5">{selectedReturn.returnNumber}</p>
                </div>
                <div className="bg-surface-50 rounded-xl p-3">
                  <p className="text-xs text-surface-500">رقم الفاتورة الأصلية</p>
                  <p className="font-mono text-sm font-bold text-success-700 mt-0.5">{selectedReturn.invoiceNumber}</p>
                </div>
                <div className="bg-surface-50 rounded-xl p-3">
                  <p className="text-xs text-surface-500">النوع</p>
                  <p className="text-sm font-medium text-surface-800 mt-0.5">{typeMap[selectedReturn.type] || selectedReturn.type}</p>
                </div>
                <div className="bg-surface-50 rounded-xl p-3">
                  <p className="text-xs text-surface-500">الحالة</p>
                  <span className={`inline-block mt-0.5 text-xs ${statusMap[selectedReturn.status]?.cls || 'badge-info'}`}>
                    {statusMap[selectedReturn.status]?.label || selectedReturn.status}
                  </span>
                </div>
                <div className="bg-surface-50 rounded-xl p-3">
                  <p className="text-xs text-surface-500">الموظف</p>
                  <p className="text-sm text-surface-800 mt-0.5">{selectedReturn.user.fullName}</p>
                </div>
                <div className="bg-surface-50 rounded-xl p-3">
                  <p className="text-xs text-surface-500">الفرع</p>
                  <p className="text-sm text-surface-800 mt-0.5">{selectedReturn.branch.name}</p>
                </div>
                {(selectedReturn.customer || selectedReturn.supplier) && (
                  <div className="col-span-2 bg-surface-50 rounded-xl p-3">
                    <p className="text-xs text-surface-500">
                      {selectedReturn.customer ? 'العميل' : 'المورد'}
                    </p>
                    <p className="text-sm text-surface-800 mt-0.5">
                      {selectedReturn.customer?.name || selectedReturn.supplier?.name}
                    </p>
                  </div>
                )}
              </div>

              {/* بنود المرتجع */}
              {selectedReturn.items.length > 0 && (
                <div>
                  <h3 className="text-sm font-semibold text-surface-700 mb-2">بنود المرتجع</h3>
                  <div className="border border-surface-200 rounded-xl overflow-hidden">
                    <table className="w-full text-sm">
                      <thead className="bg-surface-50">
                        <tr>
                          <th className="text-right py-2 px-3 text-xs text-surface-500 font-medium">المنتج</th>
                          <th className="text-center py-2 px-3 text-xs text-surface-500 font-medium">الكمية</th>
                          <th className="text-left py-2 px-3 text-xs text-surface-500 font-medium">الإجمالي</th>
                        </tr>
                      </thead>
                      <tbody>
                        {selectedReturn.items.map((item) => (
                          <tr key={item.id} className="border-t border-surface-100">
                            <td className="py-2 px-3 text-surface-800">{item.productName}</td>
                            <td className="py-2 px-3 text-center text-surface-600">{item.quantity}</td>
                            <td className="py-2 px-3 text-left text-success-700 font-medium" dir="ltr">
                              {formatCurrency(item.total)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* الإجمالي */}
              <div className="border-t border-surface-200 pt-3 space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-surface-500">المبلغ الإجمالي</span>
                  <span className="font-bold text-danger-600">{formatCurrency(selectedReturn.totalAmount)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-surface-500">المبلغ المسترد</span>
                  <span className="font-bold text-success-600">{formatCurrency(selectedReturn.refundAmount)}</span>
                </div>
                <div className="flex justify-between text-xs text-surface-400">
                  <span>التاريخ</span>
                  <span>
                    {new Date(selectedReturn.createdAt).toLocaleDateString('ar-EG', {
                      year: 'numeric', month: 'long', day: 'numeric',
                      hour: '2-digit', minute: '2-digit',
                    })}
                  </span>
                </div>
              </div>
            </div>

            <div className="px-6 pb-5 flex-shrink-0 border-t border-surface-100 pt-4">
              <button onClick={() => setSelectedReturn(null)} className="btn-secondary w-full py-2.5">
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
