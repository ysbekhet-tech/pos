  'use client';

// ============================================
// صفحة إدارة الشيكات
// ============================================

import { useEffect, useState, useCallback } from 'react';

interface Cheque {
  id: string;
  chequeNumber: string;
  bankName: string;
  amount: number;
  dueDate: string;
  type: 'received' | 'issued';
  status: 'pending' | 'cleared' | 'bounced' | 'cancelled';
  notes: string | null;
  account: { id: string; name: string } | null;
  createdAt: string;
}

const formatCurrency = (n: number) =>
  n.toFixed(2) + ' ج.م';

const statusMap: Record<string, { label: string; cls: string }> = {
  pending: { label: 'قيد الانتظار', cls: 'badge-warning' },
  cleared: { label: 'تم الصرف', cls: 'badge-success' },
  bounced: { label: 'مرتجع', cls: 'badge-danger' },
  cancelled: { label: 'ملغي', cls: 'badge-info' },
};

const typeMap: Record<string, { label: string; cls: string }> = {
  received: { label: '📥 مستلم', cls: 'text-success-700' },
  issued: { label: '📤 صادر', cls: 'text-primary-700' },
};

const emptyForm = {
  chequeNumber: '',
  bankName: '',
  amount: '',
  dueDate: '',
  type: 'received' as 'received' | 'issued',
  notes: '',
};

export default function ChequesPage() {
  const [cheques, setCheques] = useState<Cheque[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [search, setSearch] = useState('');

  // نموذج الإضافة
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  // تغيير الحالة
  const [changingStatus, setChangingStatus] = useState<string | null>(null);

  const limit = 20;

  const fetchCheques = useCallback(async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('accessToken');
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
        ...(statusFilter && { status: statusFilter }),
        ...(typeFilter && { type: typeFilter }),
        ...(search && { search }),
      });
      const res = await fetch(`/api/cheques?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (json.success) {
        setCheques(json.data.cheques);
        setTotal(json.data.total);
        setTotalPages(json.data.totalPages);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, typeFilter, search]);

  useEffect(() => {
    fetchCheques();
  }, [fetchCheques]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setSaving(true);
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch('/api/cheques', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          ...form,
          amount: parseFloat(form.amount),
        }),
      });
      const json = await res.json();
      if (json.success) {
        setShowModal(false);
        setForm(emptyForm);
        fetchCheques();
      } else {
        setFormError(json.message || 'حدث خطأ أثناء الحفظ');
      }
    } catch {
      setFormError('تعذر الاتصال بالخادم');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (id: string, newStatus: string) => {
    setChangingStatus(id);
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch('/api/cheques', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ id, status: newStatus }),
      });
      const json = await res.json();
      if (json.success) {
        setCheques((prev) =>
          prev.map((c) => (c.id === id ? { ...c, status: newStatus as Cheque['status'] } : c))
        );
      }
    } catch {
      /* تجاهل */
    } finally {
      setChangingStatus(null);
    }
  };

  // إجماليات
  const totalReceived = cheques.filter((c) => c.type === 'received' && c.status !== 'cancelled').reduce((s, c) => s + c.amount, 0);
  const totalIssued = cheques.filter((c) => c.type === 'issued' && c.status !== 'cancelled').reduce((s, c) => s + c.amount, 0);

  return (
    <div className="animate-fade-in space-y-6" dir="rtl">
      {/* رأس الصفحة */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-surface-900">🏦 إدارة الشيكات</h1>
          <p className="text-surface-500 text-sm mt-1">متابعة الشيكات المستلمة والصادرة</p>
        </div>
        <button
          onClick={() => { setShowModal(true); setFormError(''); setForm(emptyForm); }}
          className="btn-primary flex items-center gap-2"
        >
          <span>＋</span>
          <span>شيك جديد</span>
        </button>
      </div>

      {/* بطاقات ملخص */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="card text-center">
          <p className="text-sm text-surface-500 mb-1">إجمالي الشيكات المستلمة</p>
          <p className="text-2xl font-bold text-success-600">{formatCurrency(totalReceived)}</p>
        </div>
        <div className="card text-center">
          <p className="text-sm text-surface-500 mb-1">إجمالي الشيكات الصادرة</p>
          <p className="text-2xl font-bold text-danger-600">{formatCurrency(totalIssued)}</p>
        </div>
      </div>

      {/* فلاتر */}
      <div className="card">
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="text"
            placeholder="🔍 بحث برقم الشيك أو البنك..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            className="input-field flex-1 min-w-[180px]"
          />
          <select
            value={typeFilter}
            onChange={(e) => { setTypeFilter(e.target.value); setPage(1); }}
            className="input-field w-auto"
          >
            <option value="">كل الأنواع</option>
            <option value="received">مستلم</option>
            <option value="issued">صادر</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
            className="input-field w-auto"
          >
            <option value="">كل الحالات</option>
            <option value="pending">قيد الانتظار</option>
            <option value="cleared">تم الصرف</option>
            <option value="bounced">مرتجع</option>
            <option value="cancelled">ملغي</option>
          </select>
        </div>
      </div>

      {/* الجدول */}
      <div className="card p-0 overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center h-48">
            <div className="spinner w-8 h-8 border-4 border-primary-600 border-t-transparent" />
          </div>
        ) : cheques.length === 0 ? (
          <div className="text-center py-16">
            <p className="text-4xl mb-3">🏦</p>
            <p className="text-lg font-semibold text-surface-700">لا توجد شيكات</p>
            <p className="text-surface-400 mt-1 text-sm">لم يتم العثور على أي شيكات</p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-surface-50 border-b border-surface-200">
                  <tr>
                    {['رقم الشيك','البنك','النوع','المبلغ','تاريخ الاستحقاق','الحالة','ملاحظات','الإجراءات'].map((h) => (
                      <th key={h} className="text-right py-3 px-4 text-surface-500 font-medium whitespace-nowrap">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {cheques.map((c) => (
                    <tr key={c.id} className="border-b border-surface-100 hover:bg-surface-50 transition-colors">
                      <td className="py-3 px-4 font-mono text-xs font-semibold text-primary-700">{c.chequeNumber}</td>
                      <td className="py-3 px-4 text-surface-700">{c.bankName}</td>
                      <td className={`py-3 px-4 font-medium text-sm ${typeMap[c.type]?.cls}`}>
                        {typeMap[c.type]?.label || c.type}
                      </td>
                      <td className="py-3 px-4 font-bold text-surface-800">{formatCurrency(c.amount)}</td>
                      <td className="py-3 px-4 text-surface-600 whitespace-nowrap">
                        {new Date(c.dueDate).toLocaleDateString('ar-EG', { year: 'numeric', month: 'short', day: 'numeric' })}
                      </td>
                      <td className="py-3 px-4">
                        <span className={statusMap[c.status]?.cls || 'badge-info'}>
                          {statusMap[c.status]?.label || c.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-surface-500 text-xs max-w-[120px] truncate">
                        {c.notes || '—'}
                      </td>
                      <td className="py-3 px-4">
                        {c.status === 'pending' && (
                          <div className="flex gap-1">
                            <button
                              onClick={() => handleStatusChange(c.id, 'cleared')}
                              disabled={changingStatus === c.id}
                              className="px-2 py-1 text-xs bg-success-50 text-success-700 border border-success-200 rounded hover:bg-success-100 disabled:opacity-50"
                            >
                              صُرف
                            </button>
                            <button
                              onClick={() => handleStatusChange(c.id, 'bounced')}
                              disabled={changingStatus === c.id}
                              className="px-2 py-1 text-xs bg-danger-50 text-danger-700 border border-danger-200 rounded hover:bg-danger-100 disabled:opacity-50"
                            >
                              مرتجع
                            </button>
                            <button
                              onClick={() => handleStatusChange(c.id, 'cancelled')}
                              disabled={changingStatus === c.id}
                              className="px-2 py-1 text-xs bg-surface-100 text-surface-600 border border-surface-200 rounded hover:bg-surface-200 disabled:opacity-50"
                            >
                              إلغاء
                            </button>
                          </div>
                        )}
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
                  إجمالي: <span className="font-semibold">{total}</span> شيك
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

      {/* Modal إضافة شيك جديد */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50" onClick={() => setShowModal(false)} />
          <div className="relative bg-white rounded-2xl shadow-modal w-full max-w-md animate-fade-in" dir="rtl">
            <div className="px-6 pt-6 pb-4 border-b border-surface-100">
              <h2 className="text-lg font-bold text-surface-900">إضافة شيك جديد</h2>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-4">
              {formError && (
                <div className="bg-danger-50 border border-danger-200 rounded-lg p-3 text-danger-700 text-sm">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2">
                  <label className="block text-sm font-medium text-surface-700 mb-1">
                    رقم الشيك <span className="text-danger-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={form.chequeNumber}
                    onChange={(e) => setForm((p) => ({ ...p, chequeNumber: e.target.value }))}
                    className="input-field"
                    placeholder="مثال: 123456"
                    dir="ltr"
                    required
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-sm font-medium text-surface-700 mb-1">
                    اسم البنك <span className="text-danger-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={form.bankName}
                    onChange={(e) => setForm((p) => ({ ...p, bankName: e.target.value }))}
                    className="input-field"
                    placeholder="مثال: البنك الأهلي"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-surface-700 mb-1">
                    المبلغ <span className="text-danger-500">*</span>
                  </label>
                  <input
                    type="number"
                    value={form.amount}
                    onChange={(e) => setForm((p) => ({ ...p, amount: e.target.value }))}
                    className="input-field"
                    placeholder="0.00"
                    dir="ltr"
                    min="0.01"
                    step="0.01"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-surface-700 mb-1">
                    تاريخ الاستحقاق <span className="text-danger-500">*</span>
                  </label>
                  <input
                    type="date"
                    value={form.dueDate}
                    onChange={(e) => setForm((p) => ({ ...p, dueDate: e.target.value }))}
                    className="input-field"
                    dir="ltr"
                    required
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-sm font-medium text-surface-700 mb-1">
                    النوع <span className="text-danger-500">*</span>
                  </label>
                  <div className="flex gap-3">
                    {[
                      { val: 'received', label: '📥 مستلم من عميل' },
                      { val: 'issued', label: '📤 صادر لمورد' },
                    ].map((opt) => (
                      <label
                        key={opt.val}
                        className={`flex-1 flex items-center gap-2 p-3 border-2 rounded-xl cursor-pointer transition-colors ${
                          form.type === opt.val ? 'border-primary-400 bg-primary-50' : 'border-surface-200 hover:border-surface-300'
                        }`}
                      >
                        <input
                          type="radio"
                          name="chequeType"
                          value={opt.val}
                          checked={form.type === opt.val}
                          onChange={() => setForm((p) => ({ ...p, type: opt.val as 'received' | 'issued' }))}
                          className="sr-only"
                        />
                        <span className="text-sm font-medium">{opt.label}</span>
                      </label>
                    ))}
                  </div>
                </div>
                <div className="col-span-2">
                  <label className="block text-sm font-medium text-surface-700 mb-1">ملاحظات</label>
                  <textarea
                    value={form.notes}
                    onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
                    className="input-field min-h-[70px]"
                    placeholder="ملاحظات إضافية..."
                  />
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <button type="submit" disabled={saving} className="btn-primary flex-1 flex items-center justify-center gap-2">
                  {saving ? <><div className="spinner w-4 h-4 border-2 border-white border-t-transparent" />حفظ...</> : 'حفظ الشيك'}
                </button>
                <button type="button" onClick={() => setShowModal(false)} className="btn-secondary px-6">إلغاء</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
