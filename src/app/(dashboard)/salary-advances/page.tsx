'use client';

import { useState, useEffect, useCallback } from 'react';

interface Employee {
  id: string;
  fullName: string;
  employeeNumber: string;
}

interface FinancialAccount {
  id: string;
  name: string;
  type: string;
  balance: number;
}

interface SalaryAdvance {
  id: string;
  amount: number;
  remainingAmount: number;
  monthlyDeduction: number;
  status: string;
  requestDate: string;
  approvedAt: string | null;
  notes: string | null;
  employee: Employee;
}

const STATUS_LABELS: Record<string, { label: string; class: string }> = {
  pending: { label: 'معلق', class: 'badge-warning' },
  approved: { label: 'معتمد (تم الصرف)', class: 'badge-success' },
  rejected: { label: 'مرفوض', class: 'badge-danger' },
};

export default function SalaryAdvancesPage() {
  const [advances, setAdvances] = useState<SalaryAdvance[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [accounts, setAccounts] = useState<FinancialAccount[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);
  const [showApproveModal, setShowApproveModal] = useState<SalaryAdvance | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // حقول نموذج الإضافة
  const [formEmployeeId, setFormEmployeeId] = useState('');
  const [formAmount, setFormAmount] = useState('');
  const [formMonthlyDeduction, setFormMonthlyDeduction] = useState('');
  const [formNotes, setFormNotes] = useState('');

  // حقول نموذج الاعتماد
  const [selectedAccountId, setSelectedAccountId] = useState('');

  const token = typeof window !== 'undefined' ? localStorage.getItem('accessToken') : '';

  const fetchAdvances = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/salary-advances', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) setAdvances(data.data);
    } catch {
      setErrorMessage('حدث خطأ في تحميل السلف');
    } finally {
      setIsLoading(false);
    }
  }, [token]);

  const fetchEmployees = useCallback(async () => {
    try {
      const res = await fetch('/api/employees', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) {
        setEmployees(data.data.filter((e: any) => e.isActive));
      }
    } catch {}
  }, [token]);

  const fetchAccounts = useCallback(async () => {
    try {
      const res = await fetch('/api/treasury/accounts', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) setAccounts(data.data.accounts);
    } catch {}
  }, [token]);

  useEffect(() => {
    fetchAdvances();
    fetchEmployees();
    fetchAccounts();
  }, [fetchAdvances, fetchEmployees, fetchAccounts]);

  useEffect(() => {
    if (successMessage) {
      const t = setTimeout(() => setSuccessMessage(''), 4000);
      return () => clearTimeout(t);
    }
  }, [successMessage]);

  const resetForm = () => {
    setFormEmployeeId('');
    setFormAmount('');
    setFormMonthlyDeduction('');
    setFormNotes('');
    setErrorMessage('');
  };

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setIsSubmitting(true);

    try {
      const res = await fetch('/api/salary-advances', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          employeeId: formEmployeeId,
          amount: parseFloat(formAmount),
          monthlyDeduction: parseFloat(formMonthlyDeduction),
          notes: formNotes,
        }),
      });

      const data = await res.json();
      if (data.success) {
        setSuccessMessage('تم تقديم طلب السلفة بنجاح');
        setShowAddForm(false);
        resetForm();
        fetchAdvances();
      } else {
        setErrorMessage(data.message);
      }
    } catch {
      setErrorMessage('حدث خطأ في الاتصال بالخادم');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleApprove = async () => {
    if (!showApproveModal || !selectedAccountId) return;
    setIsSubmitting(true);
    setErrorMessage('');

    try {
      const res = await fetch('/api/salary-advances', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          id: showApproveModal.id,
          action: 'approve',
          accountId: selectedAccountId,
        }),
      });

      const data = await res.json();
      if (data.success) {
        setSuccessMessage('تم اعتماد السلفة وصرفها من الخزينة بنجاح');
        setShowApproveModal(null);
        setSelectedAccountId('');
        fetchAdvances();
        fetchAccounts();
      } else {
        setErrorMessage(data.message);
      }
    } catch {
      setErrorMessage('حدث خطأ في الاتصال بالخادم');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReject = async (advance: SalaryAdvance) => {
    if (!confirm(`هل تأكد من رفض سلفة الموظف ${advance.employee.fullName}؟`)) return;

    try {
      const res = await fetch('/api/salary-advances', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ id: advance.id, action: 'reject' }),
      });

      const data = await res.json();
      if (data.success) {
        setSuccessMessage('تم رفض السلفة');
        fetchAdvances();
      } else {
        setErrorMessage(data.message);
      }
    } catch {
      setErrorMessage('حدث خطأ في الاتصال بالخادم');
    }
  };

  const handleDelete = async (advance: SalaryAdvance) => {
    if (!confirm('هل تأكد من حذف هذا الطلب؟')) return;
    try {
      const res = await fetch(`/api/salary-advances?id=${advance.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) {
        setSuccessMessage('تم الحذف بنجاح');
        fetchAdvances();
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
          <h1 className="text-2xl font-bold text-surface-900">سلف الموظفين</h1>
          <p className="text-surface-500 text-sm mt-1">إدارة واعتماد السلف والخصومات الشهرية</p>
        </div>
        <button onClick={() => setShowAddForm(true)} className="btn-primary flex items-center gap-2">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          طلب سلفة جديد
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

      {/* نموذج إضافة سلفة */}
      {showAddForm && (
        <div className="card mb-6 border-2 border-primary-200 animate-fade-in">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold text-surface-900">تقديم طلب سلفة</h2>
            <button onClick={() => setShowAddForm(false)} className="text-surface-400 hover:text-surface-600">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          <form onSubmit={handleAddSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="input-label">الموظف <span className="text-danger-500">*</span></label>
                <select
                  value={formEmployeeId}
                  onChange={(e) => setFormEmployeeId(e.target.value)}
                  className="input-field"
                  required
                >
                  <option value="">-- اختر الموظف --</option>
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>{emp.fullName}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="input-label">مبلغ السلفة <span className="text-danger-500">*</span></label>
                <input
                  type="number"
                  value={formAmount}
                  onChange={(e) => setFormAmount(e.target.value)}
                  className="input-field"
                  min="1"
                  step="0.01"
                  required
                />
              </div>
              <div>
                <label className="input-label">القسط الشهري <span className="text-danger-500">*</span></label>
                <input
                  type="number"
                  value={formMonthlyDeduction}
                  onChange={(e) => setFormMonthlyDeduction(e.target.value)}
                  className="input-field"
                  min="1"
                  step="0.01"
                  required
                />
              </div>
              <div className="md:col-span-3">
                <label className="input-label">ملاحظات أو سبب السلفة</label>
                <input
                  type="text"
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  className="input-field"
                />
              </div>
            </div>
            <div className="flex items-center gap-3 pt-2">
              <button type="submit" disabled={isSubmitting} className="btn-primary">
                {isSubmitting ? 'جاري الحفظ...' : 'تقديم الطلب'}
              </button>
              <button type="button" onClick={() => setShowAddForm(false)} className="btn-secondary">إلغاء</button>
            </div>
          </form>
        </div>
      )}

      {/* مودال الاعتماد وصرف السلفة من الخزينة */}
      {showApproveModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md animate-fade-in">
            <div className="p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold text-surface-900">اعتماد وصرف السلفة</h2>
                <button
                  onClick={() => setShowApproveModal(null)}
                  className="text-surface-400 hover:text-surface-600"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              <div className="space-y-4">
                <div className="bg-surface-50 rounded-lg p-3">
                  <p className="text-surface-500 text-sm">الموظف</p>
                  <p className="font-bold text-surface-900">{showApproveModal.employee.fullName}</p>
                  <div className="mt-2 flex justify-between">
                    <span className="text-surface-500 text-sm">مبلغ السلفة:</span>
                    <span className="font-bold text-primary-600">
                      {showApproveModal.amount.toFixed(2)} ر.س
                    </span>
                  </div>
                </div>

                <div>
                  <label className="input-label">صرف من الخزينة / الحساب البنكي <span className="text-danger-500">*</span></label>
                  {accounts.length === 0 ? (
                    <div className="bg-warning-50 rounded-lg p-3">
                      <p className="text-warning-700 text-sm">⚠️ لا توجد حسابات مالية لصرف السلفة.</p>
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                      {accounts.map((acc) => (
                        <label
                          key={acc.id}
                          className={`flex items-center justify-between p-3 border rounded-lg cursor-pointer transition-all ${
                            selectedAccountId === acc.id
                              ? 'border-primary-500 bg-primary-50 ring-2 ring-primary-200'
                              : 'border-surface-200 hover:border-surface-300 hover:bg-surface-50'
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <input
                              type="radio"
                              name="payAccount"
                              value={acc.id}
                              checked={selectedAccountId === acc.id}
                              onChange={() => setSelectedAccountId(acc.id)}
                              className="w-4 h-4 text-primary-600"
                            />
                            <div>
                              <p className="font-medium text-surface-900">
                                {acc.type === 'cash' ? '💵' : acc.type === 'bank' ? '🏦' : '📱'} {acc.name}
                              </p>
                            </div>
                          </div>
                          <span className={`font-bold text-sm ${
                            acc.balance >= showApproveModal.amount ? 'text-success-600' : 'text-danger-600'
                          }`}>
                            {acc.balance.toFixed(2)} ر.س
                          </span>
                        </label>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-3 pt-2">
                  <button
                    onClick={handleApprove}
                    disabled={isSubmitting || !selectedAccountId}
                    className="btn-primary flex-1 !bg-success-600 hover:!bg-success-700 disabled:opacity-50"
                  >
                    {isSubmitting ? 'جاري الاعتماد...' : 'تأكيد واعتماد'}
                  </button>
                  <button onClick={() => setShowApproveModal(null)} className="btn-secondary">
                    إلغاء
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* جدول السلف */}
      {isLoading ? (
        <div className="card flex items-center justify-center py-12">
          <div className="spinner w-8 h-8 border-4 border-primary-600 border-t-transparent" />
        </div>
      ) : advances.length === 0 ? (
        <div className="card text-center py-12">
          <div className="text-5xl mb-4">💸</div>
          <p className="text-surface-500 text-lg">لا يوجد طلبات سلف</p>
        </div>
      ) : (
        <div className="table-container">
          <table>
            <thead className="table-header">
              <tr>
                <th>الموظف</th>
                <th>التاريخ</th>
                <th>المبلغ الإجمالي</th>
                <th>المتبقي للسداد</th>
                <th>القسط الشهري</th>
                <th>الحالة</th>
                <th>الإجراءات</th>
              </tr>
            </thead>
            <tbody>
              {advances.map((advance) => (
                <tr key={advance.id}>
                  <td>
                    <p className="font-medium text-surface-900">{advance.employee.fullName}</p>
                    <p className="text-xs text-surface-400">{advance.employee.employeeNumber}</p>
                  </td>
                  <td className="text-surface-600 text-sm">
                    {new Date(advance.requestDate).toLocaleDateString('ar-SA')}
                  </td>
                  <td>
                    <p className="font-bold text-surface-900">
                      {advance.amount.toFixed(2)} ر.س
                    </p>
                  </td>
                  <td>
                    <p className="font-bold text-danger-600">
                      {advance.remainingAmount.toFixed(2)} ر.س
                    </p>
                  </td>
                  <td>
                    <p className="text-surface-600">
                      {advance.monthlyDeduction.toFixed(2)} ر.س
                    </p>
                  </td>
                  <td>
                    <span className={STATUS_LABELS[advance.status]?.class || 'badge-info'}>
                      {STATUS_LABELS[advance.status]?.label || advance.status}
                    </span>
                  </td>
                  <td>
                    <div className="flex items-center gap-1">
                      {advance.status === 'pending' && (
                        <>
                          <button
                            onClick={() => setShowApproveModal(advance)}
                            className="p-1.5 rounded-lg text-success-600 hover:bg-success-50 transition-colors"
                            title="اعتماد وصرف"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                            </svg>
                          </button>
                          <button
                            onClick={() => handleReject(advance)}
                            className="p-1.5 rounded-lg text-warning-600 hover:bg-warning-50 transition-colors"
                            title="رفض"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                            </svg>
                          </button>
                        </>
                      )}
                      {(advance.status === 'pending' || advance.status === 'rejected' || advance.remainingAmount === advance.amount) && (
                        <button
                          onClick={() => handleDelete(advance)}
                          className="p-1.5 rounded-lg text-danger-600 hover:bg-danger-50 transition-colors"
                          title="حذف"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                        </button>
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
