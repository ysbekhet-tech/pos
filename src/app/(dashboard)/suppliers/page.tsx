'use client';

// ============================================
// صفحة الموردين - إدارة قائمة الموردين
// ============================================

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';

interface Supplier {
  id: string;
  supplierCode: string | null;
  name: string;
  phone: string | null;
  email: string | null;
  taxNumber: string | null;
  balance: number;
  totalPurchases: number;
  isActive: boolean;
  createdAt: string;
}

const formatCurrency = (n: number) =>
  n.toFixed(2) + ' ج.م';

const emptyForm = { name: '', phone: '', email: '', address: '', taxNumber: '', supplierCode: '' };

export default function SuppliersPage() {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const limit = 20;

  // حالة المودالات
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // جلب الكود التالي
  const [nextCodeLoading, setNextCodeLoading] = useState(false);

  const fetchSuppliers = useCallback(async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('accessToken');
      const params = new URLSearchParams({ page: String(page), limit: String(limit), search });
      const res = await fetch(`/api/suppliers?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (json.success) {
        setSuppliers(json.data.suppliers || []);
        setTotal(json.data.total || 0);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  useEffect(() => { fetchSuppliers(); }, [fetchSuppliers]);

  useEffect(() => {
    if (successMsg) {
      const t = setTimeout(() => setSuccessMsg(''), 3000);
      return () => clearTimeout(t);
    }
  }, [successMsg]);

  const fetchNextCode = async () => {
    setNextCodeLoading(true);
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch('/api/suppliers/next-code', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (json.success) {
        setForm((prev) => ({ ...prev, supplierCode: json.data.code }));
      }
    } catch (e) {
      console.error(e);
    } finally {
      setNextCodeLoading(false);
    }
  };

  const openAdd = async () => {
    setEditingSupplier(null);
    setForm(emptyForm);
    setErrorMsg('');
    setIsAddModalOpen(true);
    // جلب الكود التالي تلقائياً
    await fetchNextCode();
  };

  const openEdit = (s: Supplier) => {
    setEditingSupplier(s);
    setForm({
      name: s.name,
      phone: s.phone || '',
      email: s.email || '',
      address: '',
      taxNumber: s.taxNumber || '',
      supplierCode: s.supplierCode || '',
    });
    setErrorMsg('');
    setIsAddModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setErrorMsg('');
    try {
      const token = localStorage.getItem('accessToken');
      const method = editingSupplier ? 'PUT' : 'POST';
      const body = editingSupplier
        ? { id: editingSupplier.id, ...form }
        : form;

      const res = await fetch('/api/suppliers', {
        method,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (json.success) {
        setIsAddModalOpen(false);
        setForm(emptyForm);
        setEditingSupplier(null);
        setSuccessMsg(editingSupplier ? 'تم تحديث بيانات المورد' : 'تمت إضافة المورد بنجاح');
        fetchSuppliers();
      } else {
        setErrorMsg(json.message);
      }
    } catch {
      setErrorMsg('حدث خطأ في الاتصال بالخادم');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (s: Supplier) => {
    if (!confirm(`حذف المورد "${s.name}"؟ هذا الإجراء لا يمكن التراجع عنه.`)) return;
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch(`/api/suppliers?id=${s.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (json.success) {
        setSuccessMsg('تم حذف المورد');
        fetchSuppliers();
      } else {
        alert(json.message);
      }
    } catch {
      alert('حدث خطأ في الاتصال بالخادم');
    }
  };

  const totalPages = Math.ceil(total / limit);

  return (
    <div className="animate-fade-in space-y-6" dir="rtl">
      {/* رأس الصفحة */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-surface-900">🚚 الموردين</h1>
          <p className="text-surface-500 text-sm mt-1">إدارة بيانات الموردين وأرصدتهم</p>
        </div>
        <button onClick={openAdd} className="btn-primary flex items-center gap-2">
          <span>＋</span>
          <span>إضافة مورد جديد</span>
        </button>
      </div>

      {/* رسائل */}
      {successMsg && (
        <div className="bg-success-50 border border-success-200 rounded-lg p-3 animate-fade-in">
          <p className="text-success-700 text-sm">✅ {successMsg}</p>
        </div>
      )}

      {/* مودال الإضافة / التعديل */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden" dir="rtl">
            <div className="p-6 border-b border-surface-100">
              <h2 className="text-xl font-bold text-surface-900">
                {editingSupplier ? 'تعديل بيانات المورد' : 'إضافة مورد جديد'}
              </h2>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              {errorMsg && (
                <div className="bg-danger-50 border border-danger-200 rounded-lg p-3">
                  <p className="text-danger-700 text-sm">{errorMsg}</p>
                </div>
              )}

              {/* كود المورد */}
              <div>
                <label className="block text-sm font-medium text-surface-700 mb-1">كود المورد</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={form.supplierCode}
                    onChange={(e) => setForm({ ...form, supplierCode: e.target.value })}
                    className="input-field flex-1"
                    dir="ltr"
                    placeholder="مثال: SUP-001"
                  />
                  {!editingSupplier && (
                    <button
                      type="button"
                      onClick={fetchNextCode}
                      disabled={nextCodeLoading}
                      className="btn-secondary text-xs px-3 whitespace-nowrap"
                      title="تجديد الكود"
                    >
                      {nextCodeLoading ? '...' : '🔄 تجديد'}
                    </button>
                  )}
                </div>
                <p className="text-xs text-surface-400 mt-0.5">يُولّد تلقائياً — يمكن تعديله</p>
              </div>

              {/* اسم المورد */}
              <div>
                <label className="block text-sm font-medium text-surface-700 mb-1">
                  اسم المورد <span className="text-danger-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="input-field w-full"
                  placeholder="مثال: شركة النور"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-surface-700 mb-1">رقم الهاتف</label>
                  <input
                    type="text"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="input-field w-full text-right"
                    dir="ltr"
                    placeholder="01xxxxxxxxx"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-surface-700 mb-1">الرقم الضريبي</label>
                  <input
                    type="text"
                    value={form.taxNumber}
                    onChange={(e) => setForm({ ...form, taxNumber: e.target.value })}
                    className="input-field w-full"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-surface-700 mb-1">البريد الإلكتروني</label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="input-field w-full text-right"
                  dir="ltr"
                  placeholder="info@example.com"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-surface-700 mb-1">العنوان</label>
                <input
                  type="text"
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  className="input-field w-full"
                  placeholder="عنوان المورد"
                />
              </div>

              <div className="pt-4 flex items-center gap-3">
                <button type="submit" disabled={isSubmitting} className="btn-primary flex-1">
                  {isSubmitting ? 'جاري الحفظ...' : editingSupplier ? 'حفظ التعديلات' : 'إضافة المورد'}
                </button>
                <button
                  type="button"
                  onClick={() => { setIsAddModalOpen(false); setEditingSupplier(null); }}
                  disabled={isSubmitting}
                  className="btn-secondary flex-1"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* بحث */}
      <div className="card">
        <input
          type="text"
          placeholder="🔍 بحث باسم المورد أو الكود أو رقم الهاتف..."
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          className="input-field w-full"
        />
      </div>

      {/* جدول الموردين */}
      <div className="card p-0 overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center h-48">
            <div className="spinner w-8 h-8 border-4 border-primary-600 border-t-transparent" />
          </div>
        ) : suppliers.length === 0 ? (
          <div className="text-center py-16">
            <p className="text-4xl mb-3">🚚</p>
            <p className="text-lg font-semibold text-surface-700">لا يوجد موردين</p>
            <p className="text-surface-400 mt-1 text-sm">لم يتم العثور على أي موردين</p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-surface-50 border-b border-surface-200">
                  <tr>
                    {['الكود', 'الاسم', 'رقم الهاتف', 'البريد الإلكتروني', 'الرقم الضريبي', 'إجمالي المشتريات', 'الرصيد', 'الحالة', 'إجراءات'].map((h) => (
                      <th key={h} className="text-right py-3 px-4 text-surface-500 font-medium whitespace-nowrap">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {suppliers.map((supplier) => (
                    <tr key={supplier.id} className="border-b border-surface-100 hover:bg-surface-50 transition-colors">
                      <td className="py-3 px-4">
                        {supplier.supplierCode ? (
                          <span className="bg-surface-100 text-surface-700 px-2 py-0.5 rounded font-mono text-xs">
                            {supplier.supplierCode}
                          </span>
                        ) : (
                          <span className="text-surface-300">—</span>
                        )}
                      </td>
                      <td className="py-3 px-4 font-semibold text-surface-800">{supplier.name}</td>
                      <td className="py-3 px-4 text-surface-600 font-mono text-xs">{supplier.phone || '-'}</td>
                      <td className="py-3 px-4 text-surface-600">{supplier.email || '-'}</td>
                      <td className="py-3 px-4 text-surface-600">{supplier.taxNumber || '-'}</td>
                      <td className="py-3 px-4 text-surface-700">{formatCurrency(supplier.totalPurchases)}</td>
                      <td className="py-3 px-4">
                        <span className={`font-bold ${supplier.balance > 0 ? 'text-danger-600' : supplier.balance < 0 ? 'text-success-600' : 'text-surface-600'}`}>
                          {formatCurrency(supplier.balance)}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        {supplier.isActive ? (
                          <span className="badge-success">نشط</span>
                        ) : (
                          <span className="badge-danger">موقوف</span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => openEdit(supplier)}
                            className="p-1.5 rounded-lg text-primary-600 hover:bg-primary-50"
                            title="تعديل"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                            </svg>
                          </button>
                          <Link
                            href={`/suppliers/${supplier.id}/statement`}
                            className="text-primary-600 hover:text-primary-800 font-bold text-xs whitespace-nowrap"
                          >
                            كشف الحساب &rarr;
                          </Link>
                          <button
                            onClick={() => handleDelete(supplier)}
                            className="p-1.5 rounded-lg text-danger-600 hover:bg-danger-50"
                            title="حذف"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                            </svg>
                          </button>
                        </div>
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
                  إجمالي: <span className="font-semibold">{total}</span> مورد
                </p>
                <div className="flex gap-2">
                  <button
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={page === 1}
                    className="btn-secondary px-3 py-1 text-sm disabled:opacity-40"
                  >
                    السابق
                  </button>
                  <span className="px-3 py-1 text-sm text-surface-600">{page} / {totalPages}</span>
                  <button
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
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
