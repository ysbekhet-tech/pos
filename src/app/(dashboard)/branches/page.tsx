'use client';

// ============================================
// صفحة إدارة الفروع
// عرض وإضافة وتعديل وحذف الفروع
// ============================================

import { useState, useEffect, useCallback } from 'react';

// نوع الفرع
interface Branch {
  id: string;
  name: string;
  address: string | null;
  phone: string | null;
  email: string | null;
  isMain: boolean;
  isActive: boolean;
  createdAt: string;
  _count: {
    users: number;
    inventory: number;
    sales: number;
  };
}

export default function BranchesPage() {
  const [branches, setBranches] = useState<Branch[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingBranch, setEditingBranch] = useState<Branch | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // حقول النموذج
  const [formName, setFormName] = useState('');
  const [formAddress, setFormAddress] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formEmail, setFormEmail] = useState('');

  // جلب الفروع
  const fetchBranches = useCallback(async () => {
    try {
      const token = localStorage.getItem('accessToken');
      const response = await fetch('/api/branches', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      if (data.success) {
        setBranches(data.data);
      }
    } catch (error) {
      setErrorMessage('حدث خطأ في تحميل الفروع');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchBranches();
  }, [fetchBranches]);

  // إخفاء الرسائل تلقائياً
  useEffect(() => {
    if (successMessage) {
      const timer = setTimeout(() => setSuccessMessage(''), 3000);
      return () => clearTimeout(timer);
    }
  }, [successMessage]);

  // فتح نموذج إضافة
  const openAddForm = () => {
    setEditingBranch(null);
    setFormName('');
    setFormAddress('');
    setFormPhone('');
    setFormEmail('');
    setErrorMessage('');
    setShowForm(true);
  };

  // فتح نموذج تعديل
  const openEditForm = (branch: Branch) => {
    setEditingBranch(branch);
    setFormName(branch.name);
    setFormAddress(branch.address || '');
    setFormPhone(branch.phone || '');
    setFormEmail(branch.email || '');
    setErrorMessage('');
    setShowForm(true);
  };

  // إرسال النموذج (إضافة أو تعديل)
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setIsSubmitting(true);

    try {
      const token = localStorage.getItem('accessToken');
      const url = editingBranch ? '/api/branches' : '/api/branches';
      const method = editingBranch ? 'PUT' : 'POST';
      const body = editingBranch
        ? { id: editingBranch.id, name: formName, address: formAddress, phone: formPhone, email: formEmail }
        : { name: formName, address: formAddress, phone: formPhone, email: formEmail };

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(body),
      });

      const data = await response.json();

      if (data.success) {
        setSuccessMessage(editingBranch ? 'تم تحديث الفرع بنجاح' : 'تم إضافة الفرع بنجاح');
        setShowForm(false);
        fetchBranches();
      } else {
        setErrorMessage(data.message);
      }
    } catch {
      setErrorMessage('حدث خطأ في الاتصال بالخادم');
    } finally {
      setIsSubmitting(false);
    }
  };

  // حذف فرع
  const handleDelete = async (branch: Branch) => {
    if (!confirm(`هل أنت متأكد من حذف فرع "${branch.name}"؟`)) return;

    try {
      const token = localStorage.getItem('accessToken');
      const response = await fetch(`/api/branches?id=${branch.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();

      if (data.success) {
        setSuccessMessage('تم حذف الفرع بنجاح');
        fetchBranches();
      } else {
        setErrorMessage(data.message);
      }
    } catch {
      setErrorMessage('حدث خطأ في الاتصال بالخادم');
    }
  };

  // تبديل حالة التفعيل
  const handleToggleActive = async (branch: Branch) => {
    try {
      const token = localStorage.getItem('accessToken');
      const response = await fetch('/api/branches', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ id: branch.id, isActive: !branch.isActive }),
      });
      const data = await response.json();
      if (data.success) {
        fetchBranches();
      } else {
        setErrorMessage(data.message);
      }
    } catch {
      setErrorMessage('حدث خطأ في الاتصال بالخادم');
    }
  };

  return (
    <div className="animate-fade-in">
      {/* العنوان والأزرار */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-surface-900">إدارة الفروع</h1>
          <p className="text-surface-500 text-sm mt-1">إضافة وتعديل وإدارة فروع الشركة</p>
        </div>
        <button onClick={openAddForm} className="btn-primary flex items-center gap-2">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          إضافة فرع
        </button>
      </div>

      {/* الرسائل */}
      {errorMessage && (
        <div className="bg-danger-50 border border-danger-200 rounded-lg p-3 mb-4 animate-fade-in">
          <p className="text-danger-700 text-sm">{errorMessage}</p>
        </div>
      )}
      {successMessage && (
        <div className="bg-success-50 border border-success-200 rounded-lg p-3 mb-4 animate-fade-in">
          <p className="text-success-700 text-sm">{successMessage}</p>
        </div>
      )}

      {/* نموذج الإضافة/التعديل */}
      {showForm && (
        <div className="card mb-6 border-2 border-primary-200 animate-fade-in">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold text-surface-900">
              {editingBranch ? 'تعديل الفرع' : 'إضافة فرع جديد'}
            </h2>
            <button
              onClick={() => setShowForm(false)}
              className="text-surface-400 hover:text-surface-600 transition-colors"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="input-label">اسم الفرع <span className="text-danger-500">*</span></label>
              <input
                type="text"
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                className="input-field"
                placeholder="مثال: فرع جدة"
                required
              />
            </div>
            <div>
              <label className="input-label">رقم الهاتف</label>
              <input
                type="tel"
                value={formPhone}
                onChange={(e) => setFormPhone(e.target.value)}
                className="input-field"
                placeholder="مثال: 0512345678"
                dir="ltr"
              />
            </div>
            <div>
              <label className="input-label">البريد الإلكتروني</label>
              <input
                type="email"
                value={formEmail}
                onChange={(e) => setFormEmail(e.target.value)}
                className="input-field"
                placeholder="مثال: branch@company.com"
                dir="ltr"
              />
            </div>
            <div>
              <label className="input-label">العنوان</label>
              <input
                type="text"
                value={formAddress}
                onChange={(e) => setFormAddress(e.target.value)}
                className="input-field"
                placeholder="مثال: شارع الملك فهد، جدة"
              />
            </div>
            <div className="md:col-span-2 flex items-center gap-3 pt-2">
              <button type="submit" disabled={isSubmitting} className="btn-primary">
                {isSubmitting ? (
                  <span className="flex items-center gap-2">
                    <div className="spinner border-white border-t-transparent" />
                    جاري الحفظ...
                  </span>
                ) : editingBranch ? (
                  'حفظ التعديلات'
                ) : (
                  'إضافة الفرع'
                )}
              </button>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="btn-secondary"
              >
                إلغاء
              </button>
            </div>
          </form>
        </div>
      )}

      {/* جدول الفروع */}
      {isLoading ? (
        <div className="card flex items-center justify-center py-12">
          <div className="spinner w-8 h-8 border-4 border-primary-600 border-t-transparent" />
        </div>
      ) : branches.length === 0 ? (
        <div className="card text-center py-12">
          <div className="text-5xl mb-4">🏢</div>
          <p className="text-surface-500 text-lg">لا توجد فروع أخرى</p>
          <p className="text-surface-400 text-sm mt-1">الفرع الرئيسي مُنشئ تلقائياً</p>
        </div>
      ) : (
        <div className="table-container">
          <table>
            <thead className="table-header">
              <tr>
                <th>اسم الفرع</th>
                <th>الهاتف</th>
                <th>الموظفين</th>
                <th>المبيعات</th>
                <th>الحالة</th>
                <th>النوع</th>
                <th>الإجراءات</th>
              </tr>
            </thead>
            <tbody>
              {branches.map((branch) => (
                <tr key={branch.id}>
                  <td>
                    <div>
                      <p className="font-medium text-surface-900">{branch.name}</p>
                      {branch.address && (
                        <p className="text-xs text-surface-400">{branch.address}</p>
                      )}
                    </div>
                  </td>
                  <td className="text-surface-600" dir="ltr">{branch.phone || '—'}</td>
                  <td className="text-surface-600 text-center">{branch._count.users}</td>
                  <td className="text-surface-600 text-center">{branch._count.sales}</td>
                  <td>
                    {branch.isActive ? (
                      <span className="badge-success">نشط</span>
                    ) : (
                      <span className="badge-danger">معطّل</span>
                    )}
                  </td>
                  <td>
                    {branch.isMain ? (
                      <span className="badge-info">رئيسي</span>
                    ) : (
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-surface-100 text-surface-600">
                        عادي
                      </span>
                    )}
                  </td>
                  <td>
                    <div className="flex items-center gap-1">
                      {!branch.isMain && (
                        <>
                          <button
                            onClick={() => handleToggleActive(branch)}
                            className={`p-1.5 rounded-lg transition-colors ${
                              branch.isActive
                                ? 'text-warning-600 hover:bg-warning-50'
                                : 'text-success-600 hover:bg-success-50'
                            }`}
                            title={branch.isActive ? 'تعطيل' : 'تفعيل'}
                          >
                            {branch.isActive ? (
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
                              </svg>
                            ) : (
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                              </svg>
                            )}
                          </button>
                          <button
                            onClick={() => openEditForm(branch)}
                            className="p-1.5 rounded-lg text-primary-600 hover:bg-primary-50 transition-colors"
                            title="تعديل"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                            </svg>
                          </button>
                          <button
                            onClick={() => handleDelete(branch)}
                            className="p-1.5 rounded-lg text-danger-600 hover:bg-danger-50 transition-colors"
                            title="حذف"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                            </svg>
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}