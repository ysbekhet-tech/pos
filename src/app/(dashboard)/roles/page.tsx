'use client';

// ============================================
// صفحة إدارة الأدوار والصلاحيات
// إنشاء وتعديل الأدوار مع تحديد الصلاحيات لكل دور
// ============================================

import { useState, useEffect, useCallback } from 'react';

// أنواع البيانات
interface Permission {
  id: string;
  name: string;
  module: string;
  action: string;
  description: string;
}

interface PermissionGroup {
  module: string;
  moduleName: string;
  permissions: Permission[];
}

interface Role {
  id: string;
  name: string;
  description: string | null;
  isSystem: boolean;
  usersCount: number;
  permissions: Permission[];
  permissionNames: string[];
}

export default function RolesPage() {
  const [roles, setRoles] = useState<Role[]>([]);
  const [permissionGroups, setPermissionGroups] = useState<PermissionGroup[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingRole, setEditingRole] = useState<Role | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [isSeeding, setIsSeeding] = useState(false);

  // حقول النموذج
  const [formName, setFormName] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [selectedPermissions, setSelectedPermissions] = useState<Set<string>>(new Set());

  // جلب الأدوار
  const fetchRoles = useCallback(async () => {
    try {
      const token = localStorage.getItem('accessToken');
      const response = await fetch('/api/roles', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      if (data.success) {
        setRoles(data.data);
      }
    } catch {
      setErrorMessage('حدث خطأ في تحميل الأدوار');
    } finally {
      setIsLoading(false);
    }
  }, []);

  // جلب الصلاحيات المتاحة
  const fetchPermissions = useCallback(async () => {
    try {
      const token = localStorage.getItem('accessToken');
      const response = await fetch('/api/roles/permissions', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      if (data.success) {
        setPermissionGroups(data.data);
      }
    } catch {
      // الصلاحيات قد لا تكون مُنشأة بعد
    }
  }, []);

  useEffect(() => {
    fetchRoles();
    fetchPermissions();
  }, [fetchRoles, fetchPermissions]);

  // إخفاء الرسائل
  useEffect(() => {
    if (successMessage) {
      const timer = setTimeout(() => setSuccessMessage(''), 3000);
      return () => clearTimeout(timer);
    }
  }, [successMessage]);

  // إنشاء الصلاحيات الافتراضية
  const handleSeedPermissions = async () => {
    setIsSeeding(true);
    try {
      const token = localStorage.getItem('accessToken');
      const response = await fetch('/api/roles/seed', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      if (data.success) {
        setSuccessMessage(data.message);
        fetchPermissions();
        fetchRoles();
      } else {
        setErrorMessage(data.message);
      }
    } catch {
      setErrorMessage('حدث خطأ في الاتصال بالخادم');
    } finally {
      setIsSeeding(false);
    }
  };

  // فتح نموذج إضافة
  const openAddForm = () => {
    setEditingRole(null);
    setFormName('');
    setFormDescription('');
    setSelectedPermissions(new Set());
    setErrorMessage('');
    setShowForm(true);
  };

  // فتح نموذج تعديل
  const openEditForm = (role: Role) => {
    setEditingRole(role);
    setFormName(role.name);
    setFormDescription(role.description || '');
    setSelectedPermissions(new Set(role.permissionNames));
    setErrorMessage('');
    setShowForm(true);
  };

  // تبديل صلاحية
  const togglePermission = (permName: string) => {
    setSelectedPermissions((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(permName)) {
        newSet.delete(permName);
      } else {
        newSet.add(permName);
      }
      return newSet;
    });
  };

  // تحديد كل صلاحيات وحدة معينة
  const toggleGroup = (group: PermissionGroup) => {
    const allSelected = group.permissions.every((p) => selectedPermissions.has(p.name));
    setSelectedPermissions((prev) => {
      const newSet = new Set(prev);
      group.permissions.forEach((p) => {
        if (allSelected) {
          newSet.delete(p.name);
        } else {
          newSet.add(p.name);
        }
      });
      return newSet;
    });
  };

  // إرسال النموذج
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setIsSubmitting(true);

    try {
      const token = localStorage.getItem('accessToken');

      // الحصول على معرّفات الصلاحيات المحددة
      const selectedIds = permissionGroups
        .flatMap((g) => g.permissions)
        .filter((p) => selectedPermissions.has(p.name))
        .map((p) => p.id);

      const url = editingRole ? '/api/roles' : '/api/roles';
      const method = editingRole ? 'PUT' : 'POST';
      const body = editingRole
        ? { id: editingRole.id, name: formName, description: formDescription, permissionIds: selectedIds }
        : { name: formName, description: formDescription, permissionIds: selectedIds };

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
        setSuccessMessage(editingRole ? 'تم تحديث الدور بنجاح' : 'تم إضافة الدور بنجاح');
        setShowForm(false);
        fetchRoles();
      } else {
        setErrorMessage(data.message);
      }
    } catch {
      setErrorMessage('حدث خطأ في الاتصال بالخادم');
    } finally {
      setIsSubmitting(false);
    }
  };

  // حذف دور
  const handleDelete = async (role: Role) => {
    if (!confirm(`هل أنت متأكد من حذف دور "${role.name}"؟`)) return;

    try {
      const token = localStorage.getItem('accessToken');
      const response = await fetch(`/api/roles?id=${role.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();

      if (data.success) {
        setSuccessMessage('تم حذف الدور بنجاح');
        fetchRoles();
      } else {
        setErrorMessage(data.message);
      }
    } catch {
      setErrorMessage('حدث خطأ في الاتصال بالخادم');
    }
  };

  return (
    <div className="animate-fade-in">
      {/* العنوان */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-surface-900">إدارة الأدوار والصلاحيات</h1>
          <p className="text-surface-500 text-sm mt-1">تحديد صلاحيات كل دور في النظام</p>
        </div>
        <div className="flex items-center gap-3">
          {permissionGroups.length === 0 && (
            <button
              onClick={handleSeedPermissions}
              disabled={isSeeding}
              className="btn-secondary flex items-center gap-2"
            >
              {isSeeding ? (
                <div className="spinner border-surface-400 border-t-transparent" />
              ) : (
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
              )}
              تهيئة الصلاحيات
            </button>
          )}
          <button onClick={openAddForm} className="btn-primary flex items-center gap-2">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            إضافة دور
          </button>
        </div>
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
              {editingRole ? 'تعديل الدور' : 'إضافة دور جديد'}
            </h2>
            <button onClick={() => setShowForm(false)} className="text-surface-400 hover:text-surface-600">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          <form onSubmit={handleSubmit}>
            {/* حقول الدور */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
              <div>
                <label className="input-label">اسم الدور <span className="text-danger-500">*</span></label>
                <input
                  type="text"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  className="input-field"
                  placeholder="مثال: محاسب"
                  required
                />
              </div>
              <div>
                <label className="input-label">الوصف</label>
                <input
                  type="text"
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  className="input-field"
                  placeholder="وصف مختصر للدور"
                />
              </div>
            </div>

            {/* الصلاحيات */}
            {permissionGroups.length > 0 ? (
              <div className="mb-6">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-bold text-surface-700">الصلاحيات</h3>
                  <p className="text-xs text-surface-400">
                    تم تحديد {selectedPermissions.size} صلاحية
                  </p>
                </div>

                <div className="space-y-3 max-h-96 overflow-y-auto scrollbar-hidden border border-surface-200 rounded-lg p-4">
                  {permissionGroups.map((group) => {
                    const allSelected = group.permissions.every((p) => selectedPermissions.has(p.name));
                    const someSelected = group.permissions.some((p) => selectedPermissions.has(p.name));

                    return (
                      <div key={group.module} className="bg-surface-50 rounded-lg p-3">
                        {/* عنوان الوحدة */}
                        <button
                          type="button"
                          onClick={() => toggleGroup(group)}
                          className="w-full flex items-center justify-between mb-2"
                        >
                          <span className="text-sm font-bold text-surface-800">{group.moduleName}</span>
                          <div className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-colors ${
                            allSelected
                              ? 'bg-primary-600 border-primary-600'
                              : someSelected
                              ? 'border-primary-400 bg-primary-100'
                              : 'border-surface-300'
                          }`}>
                            {allSelected && (
                              <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                              </svg>
                            )}
                            {someSelected && !allSelected && (
                              <div className="w-2 h-2 rounded-full bg-primary-400" />
                            )}
                          </div>
                        </button>

                        {/* صلاحيات الوحدة */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-1 mr-6">
                          {group.permissions.map((perm) => (
                            <label
                              key={perm.id}
                              className="flex items-center gap-2 py-1 px-2 rounded hover:bg-surface-100 cursor-pointer transition-colors"
                            >
                              <input
                                type="checkbox"
                                checked={selectedPermissions.has(perm.name)}
                                onChange={() => togglePermission(perm.name)}
                                className="w-4 h-4 text-primary-600 border-surface-300 rounded focus:ring-primary-500"
                              />
                              <span className="text-sm text-surface-600">{perm.description}</span>
                            </label>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="bg-warning-50 border border-warning-200 rounded-lg p-4 mb-6 text-center">
                <p className="text-warning-700 text-sm">
                  لم يتم تهيئة الصلاحيات بعد. اضغط زر &quot;تهيئة الصلاحيات&quot; أولاً.
                </p>
              </div>
            )}

            {/* أزرار النموذج */}
            <div className="flex items-center gap-3">
              <button type="submit" disabled={isSubmitting} className="btn-primary">
                {isSubmitting ? (
                  <span className="flex items-center gap-2">
                    <div className="spinner border-white border-t-transparent" />
                    جاري الحفظ...
                  </span>
                ) : editingRole ? (
                  'حفظ التعديلات'
                ) : (
                  'إضافة الدور'
                )}
              </button>
              <button type="button" onClick={() => setShowForm(false)} className="btn-secondary">
                إلغاء
              </button>
            </div>
          </form>
        </div>
      )}

      {/* جدول الأدوار */}
      {isLoading ? (
        <div className="card flex items-center justify-center py-12">
          <div className="spinner w-8 h-8 border-4 border-primary-600 border-t-transparent" />
        </div>
      ) : roles.length === 0 ? (
        <div className="card text-center py-12">
          <div className="text-5xl mb-4">🛡️</div>
          <p className="text-surface-500 text-lg">لا توجد أدوار بعد</p>
          <p className="text-surface-400 text-sm mt-1">أضف أول دور أو نبّه الصلاحيات أولاً</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {roles.map((role) => (
            <div key={role.id} className="card hover:shadow-card-hover transition-shadow">
              {/* رأس البطاقة */}
              <div className="flex items-start justify-between mb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-surface-900">{role.name}</h3>
                    {role.isSystem && <span className="badge-info">نظام</span>}
                  </div>
                  {role.description && (
                    <p className="text-xs text-surface-400 mt-1">{role.description}</p>
                  )}
                </div>
                {!role.isSystem && (
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => openEditForm(role)}
                      className="p-1.5 rounded-lg text-primary-600 hover:bg-primary-50 transition-colors"
                      title="تعديل"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                      </svg>
                    </button>
                    <button
                      onClick={() => handleDelete(role)}
                      className="p-1.5 rounded-lg text-danger-600 hover:bg-danger-50 transition-colors"
                      title="حذف"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                    </button>
                  </div>
                )}
              </div>

              {/* عدد الصلاحيات والمستخدمين */}
              <div className="flex items-center gap-4 text-xs text-surface-500">
                <span>{role.permissions.length} صلاحية</span>
                <span>{role.usersCount} مستخدم</span>
              </div>

              {/* شريط تقدم الصلاحيات */}
              <div className="mt-3">
                <div className="w-full bg-surface-100 rounded-full h-1.5">
                  <div
                    className="bg-primary-600 h-1.5 rounded-full transition-all duration-500"
                    style={{
                      width: `${permissionGroups.length > 0
                        ? (role.permissions.length / permissionGroups.reduce((sum, g) => sum + g.permissions.length, 0)) * 100
                        : 0
                      }%`,
                    }}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}