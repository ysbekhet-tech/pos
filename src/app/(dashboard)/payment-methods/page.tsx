'use client';

// ============================================
// صفحة إدارة طرق الدفع
// ============================================

import { useEffect, useState, useCallback } from 'react';

interface PaymentMethod {
  id: string;
  name: string;
  type: string;
  target: string;
  isActive: boolean;
  createdAt: string;
}

const TARGET_LABELS: Record<string, string> = {
  all: 'كل الفواتير',
  sale: 'فواتير البيع فقط',
  purchase: 'فواتير الشراء فقط',
};

const TARGET_BADGE_CLASS: Record<string, string> = {
  all: 'badge-success',
  sale: 'badge-info',
  purchase: 'badge-warning',
};

const emptyForm = { name: '', type: 'cash', target: 'all' };

export default function PaymentMethodsPage() {
  const [methods, setMethods] = useState<PaymentMethod[]>([]);
  const [loading, setLoading] = useState(true);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingMethod, setEditingMethod] = useState<PaymentMethod | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const fetchMethods = useCallback(async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('accessToken');
      // جلب الكل بدون فلتر target لعرضها في صفحة الإدارة
      const res = await fetch('/api/payment-methods', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (json.success) {
        setMethods(json.data || []);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMethods();
  }, [fetchMethods]);

  useEffect(() => {
    if (successMsg) {
      const t = setTimeout(() => setSuccessMsg(''), 3000);
      return () => clearTimeout(t);
    }
  }, [successMsg]);

  const openAdd = () => {
    setEditingMethod(null);
    setForm(emptyForm);
    setErrorMsg('');
    setIsModalOpen(true);
  };

  const openEdit = (m: PaymentMethod) => {
    setEditingMethod(m);
    setForm({ name: m.name, type: m.type, target: m.target });
    setErrorMsg('');
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setIsSubmitting(true);
    try {
      const token = localStorage.getItem('accessToken');
      const method = editingMethod ? 'PUT' : 'POST';
      const body = editingMethod
        ? { id: editingMethod.id, ...form }
        : form;

      const res = await fetch('/api/payment-methods', {
        method,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (json.success) {
        setIsModalOpen(false);
        setSuccessMsg(editingMethod ? 'تم تحديث طريقة الدفع' : 'تمت إضافة طريقة الدفع');
        fetchMethods();
      } else {
        setErrorMsg(json.message);
      }
    } catch {
      setErrorMsg('حدث خطأ في الاتصال بالخادم');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (m: PaymentMethod) => {
    if (!confirm(`حذف طريقة الدفع "${m.name}"؟`)) return;
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch(`/api/payment-methods?id=${m.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (json.success) {
        setSuccessMsg('تم حذف طريقة الدفع');
        fetchMethods();
      } else {
        alert(json.message);
      }
    } catch {
      alert('حدث خطأ في الاتصال بالخادم');
    }
  };

  const handleToggleActive = async (m: PaymentMethod) => {
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch('/api/payment-methods', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ id: m.id, isActive: !m.isActive }),
      });
      const json = await res.json();
      if (json.success) {
        fetchMethods();
      } else {
        alert(json.message);
      }
    } catch {
      alert('حدث خطأ في الاتصال بالخادم');
    }
  };

  return (
    <div className="animate-fade-in space-y-6" dir="rtl">
      {/* رأس الصفحة */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-surface-900">💳 طرق الدفع</h1>
          <p className="text-surface-500 text-sm mt-1">إدارة طرق الدفع المتاحة في فواتير البيع والشراء</p>
        </div>
        <button onClick={openAdd} className="btn-primary flex items-center gap-2">
          <span>＋</span>
          <span>إضافة طريقة دفع</span>
        </button>
      </div>

      {/* رسائل */}
      {successMsg && (
        <div className="bg-success-50 border border-success-200 rounded-lg p-3 animate-fade-in">
          <p className="text-success-700 text-sm">✅ {successMsg}</p>
        </div>
      )}

      {/* مودال الإضافة / التعديل */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden" dir="rtl">
            <div className="p-6 border-b border-surface-100">
              <h2 className="text-xl font-bold text-surface-900">
                {editingMethod ? 'تعديل طريقة الدفع' : 'إضافة طريقة دفع جديدة'}
              </h2>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              {errorMsg && (
                <div className="bg-danger-50 border border-danger-200 rounded-lg p-3">
                  <p className="text-danger-700 text-sm">{errorMsg}</p>
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-surface-700 mb-1">
                  اسم طريقة الدفع <span className="text-danger-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="input-field w-full"
                  placeholder="مثال: نقد، فيزا، تحويل بنكي"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-surface-700 mb-1">
                  نوع طريقة الدفع <span className="text-danger-500">*</span>
                </label>
                <select
                  value={form.type}
                  onChange={(e) => setForm({ ...form, type: e.target.value })}
                  className="input-field w-full"
                >
                  <option value="cash">نقد</option>
                  <option value="card">بطاقة بنكية</option>
                  <option value="bank_transfer">تحويل بنكي</option>
                  <option value="cheque">شيك</option>
                  <option value="wallet">محفظة إلكترونية</option>
                  <option value="credit">آجل</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-surface-700 mb-1">
                  يُستخدم في
                </label>
                <select
                  value={form.target}
                  onChange={(e) => setForm({ ...form, target: e.target.value })}
                  className="input-field w-full"
                >
                  <option value="all">كل الفواتير</option>
                  <option value="sale">فواتير البيع فقط</option>
                  <option value="purchase">فواتير الشراء فقط</option>
                </select>
              </div>

              <div className="pt-4 flex items-center gap-3">
                <button type="submit" disabled={isSubmitting} className="btn-primary flex-1">
                  {isSubmitting ? 'جاري الحفظ...' : editingMethod ? 'حفظ التعديلات' : 'إضافة'}
                </button>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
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

      {/* جدول طرق الدفع */}
      <div className="card p-0 overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center h-48">
            <div className="spinner w-8 h-8 border-4 border-primary-600 border-t-transparent" />
          </div>
        ) : methods.length === 0 ? (
          <div className="text-center py-16">
            <p className="text-4xl mb-3">💳</p>
            <p className="text-lg font-semibold text-surface-700">لا توجد طرق دفع</p>
            <p className="text-surface-400 mt-1 text-sm">أضف أول طريقة دفع للبدء</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-surface-50 border-b border-surface-200">
                <tr>
                  {['الاسم', 'النوع', 'يُستخدم في', 'الحالة', 'إجراءات'].map((h) => (
                    <th key={h} className="text-right py-3 px-4 text-surface-500 font-medium whitespace-nowrap">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {methods.map((m) => (
                  <tr key={m.id} className="border-b border-surface-100 hover:bg-surface-50 transition-colors">
                    <td className="py-3 px-4 font-semibold text-surface-800">{m.name}</td>
                    <td className="py-3 px-4 text-surface-600 text-xs">
                      {{
                        cash: 'نقد',
                        card: 'بطاقة بنكية',
                        bank_transfer: 'تحويل بنكي',
                        cheque: 'شيك',
                        wallet: 'محفظة إلكترونية',
                        credit: 'آجل',
                      }[m.type] || m.type}
                    </td>
                    <td className="py-3 px-4">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                        m.target === 'all'
                          ? 'bg-success-100 text-success-700'
                          : m.target === 'sale'
                          ? 'bg-primary-100 text-primary-700'
                          : 'bg-amber-100 text-amber-700'
                      }`}>
                        {TARGET_LABELS[m.target] || m.target}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <button
                        onClick={() => handleToggleActive(m)}
                        className={`px-2 py-0.5 rounded-full text-xs font-medium cursor-pointer transition-colors ${
                          m.isActive
                            ? 'bg-success-100 text-success-700 hover:bg-success-200'
                            : 'bg-danger-100 text-danger-700 hover:bg-danger-200'
                        }`}
                      >
                        {m.isActive ? 'نشط' : 'معطّل'}
                      </button>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => openEdit(m)}
                          className="p-1.5 rounded-lg text-primary-600 hover:bg-primary-50"
                          title="تعديل"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                          </svg>
                        </button>
                        <button
                          onClick={() => handleDelete(m)}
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
        )}
      </div>
    </div>
  );
}
