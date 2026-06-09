'use client';

// ============================================
// صفحة سجل المراجعة (Audit Logs) - مراقبة نشاط النظام
// ============================================

import { useEffect, useState, useCallback } from 'react';

interface AuditLog {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  details: any;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
  user: { fullName: string; email: string } | null;
}

const actionMap: Record<string, { label: string; class: string }> = {
  create: { label: 'إنشاء', class: 'badge-success' },
  update: { label: 'تحديث', class: 'badge-warning' },
  delete: { label: 'حذف', class: 'badge-danger' },
  login: { label: 'تسجيل دخول', class: 'badge-info' },
  logout: { label: 'تسجيل خروج', class: 'text-surface-600 bg-surface-100 px-2 py-1 rounded-full text-xs font-medium' },
};

const entityMap: Record<string, string> = {
  sale: 'مبيعات',
  purchase: 'مشتريات',
  product: 'منتج',
  inventory: 'مخزون',
  user: 'مستخدم',
  customer: 'عميل',
  supplier: 'مورد',
  attendance: 'حضور',
  payroll: 'راتب',
};

export default function AuditLogsPage() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const limit = 30;

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('accessToken');
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
        search,
      });
      const res = await fetch(`/api/audit-logs?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (json.success) {
        setLogs(json.data.logs || []);
        setTotal(json.data.total || 0);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const totalPages = Math.ceil(total / limit);

  return (
    <div className="animate-fade-in space-y-6" dir="rtl">
      {/* رأس الصفحة */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-surface-900">📝 سجل المراجعة (Audit Logs)</h1>
          <p className="text-surface-500 text-sm mt-1">مراقبة وتتبع جميع الحركات والتغييرات في النظام</p>
        </div>
      </div>

      {/* بحث */}
      <div className="card">
        <input
          type="text"
          placeholder="🔍 بحث باسم المستخدم، الحدث، أو النوع..."
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          className="input-field w-full"
        />
      </div>

      {/* جدول السجلات */}
      <div className="card p-0 overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center h-48">
            <div className="spinner w-8 h-8 border-4 border-primary-600 border-t-transparent" />
          </div>
        ) : logs.length === 0 ? (
          <div className="text-center py-16">
            <p className="text-4xl mb-3">📝</p>
            <p className="text-lg font-semibold text-surface-700">لا توجد سجلات</p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-surface-50 border-b border-surface-200">
                  <tr>
                    {['التاريخ','المستخدم','الحدث','القسم','رقم المعرف (ID)','تفاصيل (IP)'].map(h => (
                      <th key={h} className="text-right py-3 px-4 text-surface-500 font-medium whitespace-nowrap">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {logs.map((log) => (
                    <tr key={log.id} className="border-b border-surface-100 hover:bg-surface-50 transition-colors">
                      <td className="py-3 px-4 text-surface-700 text-xs whitespace-nowrap font-mono">
                        {new Date(log.createdAt).toLocaleString('ar-EG', {
                          year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit'
                        })}
                      </td>
                      <td className="py-3 px-4">
                        {log.user ? (
                          <div>
                            <p className="font-semibold text-surface-800">{log.user.fullName}</p>
                            <p className="text-xs text-surface-500">{log.user.email}</p>
                          </div>
                        ) : (
                          <span className="text-surface-400">النظام</span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <span className={actionMap[log.action]?.class || 'badge-info'}>
                          {actionMap[log.action]?.label || log.action}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-surface-700 font-medium">
                        {entityMap[log.entityType] || log.entityType}
                      </td>
                      <td className="py-3 px-4 text-surface-500 font-mono text-xs">
                        {log.entityId}
                      </td>
                      <td className="py-3 px-4 text-surface-500 text-xs font-mono">
                        {log.ipAddress || 'غير معروف'}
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
                  إجمالي: <span className="font-semibold">{total}</span> سجل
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
