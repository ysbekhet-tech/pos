'use client';

// ============================================
// صفحة المستخدمين - إدارة النظام والصلاحيات
// ============================================

import { useEffect, useState, useCallback } from 'react';

interface User {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  role: { name: string };
  branch: { name: string } | null;
}

interface Role {
  id: string;
  name: string;
}

export default function UsersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const limit = 20;

  // حالة المودال
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [newUser, setNewUser] = useState({ employeeId: '', phone: '', password: '', roleId: '' });

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('accessToken');
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
        search,
      });
      const res = await fetch(`/api/users?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (json.success) {
        setUsers(json.data.users || []);
        setTotal(json.data.total || 0);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  const fetchRoles = async () => {
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch('/api/roles', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (json.success) {
        setRoles(json.data || []);
        if (json.data.length > 0 && !newUser.roleId) {
          setNewUser(prev => ({ ...prev, roleId: json.data[0].id }));
        }
      }
    } catch (e) {
      console.error(e);
    }
  };

  const fetchEmployees = async () => {
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch('/api/employees', { headers: { Authorization: `Bearer ${token}` } });
      const json = await res.json();
      if (json.success) setEmployees(json.data);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    fetchUsers();
    fetchRoles();
    fetchEmployees();
  }, [fetchUsers]);

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch('/api/users', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(newUser),
      });
      const json = await res.json();
      if (json.success) {
        setIsAddModalOpen(false);
        setNewUser({ employeeId: '', phone: '', password: '', roleId: roles[0]?.id || '' });
        fetchUsers();
        fetchEmployees();
      } else {
        alert(json.message);
      }
    } catch (e) {
      alert('حدث خطأ في الاتصال بالخادم');
    } finally {
      setIsSubmitting(false);
    }
  };

  const totalPages = Math.ceil(total / limit);

  return (
    <div className="animate-fade-in space-y-6" dir="rtl">
      {/* رأس الصفحة */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-surface-900">🔐 المستخدمين</h1>
          <p className="text-surface-500 text-sm mt-1">إدارة حسابات مستخدمي النظام والصلاحيات</p>
        </div>
        <button
          onClick={() => setIsAddModalOpen(true)}
          className="btn-primary flex items-center gap-2"
        >
          <span>＋</span>
          <span>إضافة مستخدم جديد</span>
        </button>
      </div>

      {/* مودال إضافة مستخدم */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden" dir="rtl">
            <div className="p-6 border-b border-surface-100">
              <h2 className="text-xl font-bold text-surface-900">إضافة مستخدم جديد</h2>
            </div>
            <form onSubmit={handleAddUser} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-surface-700 mb-1">الموظف *</label>
                <select
                  required
                  value={newUser.employeeId}
                  onChange={(e) => {
                    const empId = e.target.value;
                    const emp = employees.find(e => e.id === empId);
                    setNewUser({ ...newUser, employeeId: empId, phone: emp?.phone || '' });
                  }}
                  className="input-field w-full"
                >
                  <option value="">اختر الموظف لإنشاء حساب له...</option>
                  {employees.map(emp => (
                    <option key={emp.id} value={emp.id}>
                      {emp.employeeNumber} - {emp.fullName}
                    </option>
                  ))}
                </select>
                {newUser.employeeId && employees.find(e => e.id === newUser.employeeId)?.user && (
                  <p className="text-danger-600 text-xs mt-1 font-bold">⚠️ هذا الموظف لديه حساب مستخدم بالفعل! لا يمكنك المتابعة.</p>
                )}
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-surface-700 mb-1">رقم الهاتف</label>
                  <input
                    type="text"
                    value={newUser.phone}
                    onChange={(e) => setNewUser({ ...newUser, phone: e.target.value })}
                    className="input-field w-full text-right"
                    dir="ltr"
                    placeholder="01xxxxxxxxx"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-surface-700 mb-1">كلمة المرور *</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newUser.password}
                    onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                    className="input-field w-full text-right"
                    dir="ltr"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-surface-700 mb-1">الدور والصلاحيات *</label>
                  <select
                    required
                    value={newUser.roleId}
                    onChange={(e) => setNewUser({ ...newUser, roleId: e.target.value })}
                    className="input-field w-full"
                  >
                    <option value="">اختر الدور...</option>
                    {roles.map(role => (
                      <option key={role.id} value={role.id}>{role.name}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="pt-4 flex items-center gap-3">
                <button 
                  type="submit" 
                  disabled={isSubmitting || !newUser.employeeId || !!employees.find(e => e.id === newUser.employeeId)?.user} 
                  className="btn-primary flex-1 disabled:opacity-50"
                >
                  {isSubmitting ? 'جاري الحفظ...' : 'حفظ'}
                </button>
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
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
          placeholder="🔍 بحث باسم المستخدم أو البريد الإلكتروني..."
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          className="input-field w-full"
        />
      </div>

      {/* جدول المستخدمين */}
      <div className="card p-0 overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center h-48">
            <div className="spinner w-8 h-8 border-4 border-primary-600 border-t-transparent" />
          </div>
        ) : users.length === 0 ? (
          <div className="text-center py-16">
            <p className="text-4xl mb-3">🔐</p>
            <p className="text-lg font-semibold text-surface-700">لا يوجد مستخدمين</p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-surface-50 border-b border-surface-200">
                  <tr>
                    {['الاسم','البريد الإلكتروني','رقم الهاتف','الدور','الفرع','الحالة','آخر تسجيل دخول','تاريخ الإنشاء'].map(h => (
                      <th key={h} className="text-right py-3 px-4 text-surface-500 font-medium whitespace-nowrap">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {users.map((user) => (
                    <tr key={user.id} className="border-b border-surface-100 hover:bg-surface-50 transition-colors">
                      <td className="py-3 px-4 font-semibold text-surface-800">{user.fullName}</td>
                      <td className="py-3 px-4 text-surface-600 text-xs">{user.email}</td>
                      <td className="py-3 px-4 text-surface-600 font-mono text-xs">{user.phone || '-'}</td>
                      <td className="py-3 px-4 text-primary-700 font-medium bg-primary-50 rounded-lg px-2 py-1 inline-block mt-2 ml-4">
                        {user.role?.name || '-'}
                      </td>
                      <td className="py-3 px-4 text-surface-700">{user.branch?.name || 'كل الفروع'}</td>
                      <td className="py-3 px-4">
                        {user.isActive ? (
                          <span className="badge-success">نشط</span>
                        ) : (
                          <span className="badge-danger">موقوف</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-surface-500 text-xs whitespace-nowrap">
                        {user.lastLoginAt ? new Date(user.lastLoginAt).toLocaleDateString('ar-EG', {
                          year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
                        }) : '-'}
                      </td>
                      <td className="py-3 px-4 text-surface-500 text-xs whitespace-nowrap">
                        {new Date(user.createdAt).toLocaleDateString('ar-EG', {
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
                  إجمالي: <span className="font-semibold">{total}</span> مستخدم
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
