'use client';

import { useState, useEffect, useCallback } from 'react';

interface Employee {
  id: string;
  fullName: string;
  employeeNumber: string;
  position: string | null;
  department: string | null;
}

interface PayrollRecord {
  id: string;
  month: number;
  year: number;
  baseSalary: number;
  housingAllowance: number;
  transportAllowance: number;
  otherAllowances: number;
  totalEarnings: number;
  deductions: number;
  advanceDeductions: number;
  totalDeductions: number;
  netSalary: number;
  status: string;
  paidAt: string | null;
  notes: string | null;
  employee: {
    id: string;
    fullName: string;
    employeeNumber: string;
    position: string | null;
    department: string | null;
    branch: { id: string; name: string } | null;
  };
}

const STATUS_LABELS: Record<string, { label: string; class: string }> = {
  pending: { label: 'معلق', class: 'badge-warning' },
  paid: { label: 'مصروف', class: 'badge-success' },
  cancelled: { label: 'ملغي', class: 'badge-danger' },
};

const months = [
  'يناير','فبراير','مارس','أبريل','مايو','يونيو',
  'يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر',
];

interface FinancialAccount {
  id: string;
  name: string;
  type: string;
  balance: number;
}

export default function PayrollPage() {
  const [records, setRecords] = useState<PayrollRecord[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [accounts, setAccounts] = useState<FinancialAccount[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showGenerateForm, setShowGenerateForm] = useState(false);
  const [showDetailsModal, setShowDetailsModal] = useState<PayrollRecord | null>(null);
  const [showPayModal, setShowPayModal] = useState<PayrollRecord | null>(null);
  const [selectedAccountId, setSelectedAccountId] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // فلاتر
  const today = new Date();
  const [filterMonth, setFilterMonth] = useState(String(today.getMonth() + 1));
  const [filterYear, setFilterYear] = useState(String(today.getFullYear()));

  // حقول نموذج الإنشاء
  const [genMonth, setGenMonth] = useState(String(today.getMonth() + 1));
  const [genYear, setGenYear] = useState(String(today.getFullYear()));
  const [genEmployeeIds, setGenEmployeeIds] = useState<string[]>([]);

  const token = typeof window !== 'undefined' ? localStorage.getItem('accessToken') : '';

  // لا نحتاج fetchRecords/fetchEmployees/fetchAccounts بعد الآن لأننا نستخدم useEffect مباشرة


  useEffect(() => {
    (async () => {
      // جلب الرواتب
      setIsLoading(true);
      try {
        const params = new URLSearchParams({
          month: filterMonth,
          year: filterYear,
        });
        const res = await fetch(`/api/payroll?${params}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json();
        if (data.success) setRecords(data.data);
      } catch {
        setErrorMessage('حدث خطأ في تحميل الرواتب');
      } finally {
        setIsLoading(false);
      }

      // جلب الموظفين
      try {
        const res = await fetch('/api/employees', {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json();
        if (data.success)
          setEmployees(data.data.filter((e: Employee & { isActive: boolean }) => e.isActive));
      } catch {}

      // جلب الحسابات المالية
      try {
        const res = await fetch('/api/treasury/accounts', {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json();
        if (data.success) setAccounts(data.data.accounts);
      } catch {}
    })();
  }, [filterMonth, filterYear, token]);

  useEffect(() => {
    if (successMessage) {
      const t = setTimeout(() => setSuccessMessage(''), 4000);
      return () => clearTimeout(t);
    }
  }, [successMessage]);

  // إنشاء مسير الرواتب
  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setIsSubmitting(true);

    try {
      const res = await fetch('/api/payroll', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          month: parseInt(genMonth),
          year: parseInt(genYear),
          employeeIds: genEmployeeIds.length > 0 ? genEmployeeIds : undefined,
        }),
      });

      const data = await res.json();
      if (data.success) {
        const { created, errors } = data.data;
        let msg = `تم إنشاء ${created.length} مسير راتب بنجاح`;
        if (errors.length > 0) msg += ` | تحذيرات: ${errors.length}`;
        setSuccessMessage(msg);
        setShowGenerateForm(false);
        // تحديث الفلاتر - سيؤدي إلى استدعاء fetchRecords تلقائياً عبر useEffect
        setFilterMonth(genMonth);
        setFilterYear(genYear);
      } else {
        setErrorMessage(data.message);
      }
    } catch {
      setErrorMessage('حدث خطأ في الاتصال بالخادم');
    } finally {
      setIsSubmitting(false);
    }
  };

  // تغيير حالة الراتب
  const handleStatusChange = async (record: PayrollRecord, newStatus: string, accountId?: string) => {
    if (newStatus === 'paid') {
      // فتح مودال اختيار الخزينة
      setShowPayModal(record);
      setSelectedAccountId('');
      return;
    }

    const confirmMsg = `هل تأكد إلغاء راتب "${record.employee.fullName}"؟`;
    if (!confirm(confirmMsg)) return;

    try {
      const res = await fetch('/api/payroll', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ id: record.id, status: newStatus }),
      });

      const data = await res.json();
      if (data.success) {
        setSuccessMessage('تم إلغاء الراتب');
        // إعادة تحميل البيانات
        const params = new URLSearchParams({
          month: filterMonth,
          year: filterYear,
        });
        const reloadRes = await fetch(`/api/payroll?${params}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const reloadData = await reloadRes.json();
        if (reloadData.success) setRecords(reloadData.data);
        // تحديث الحسابات المالية
        try {
          const accountRes = await fetch('/api/treasury/accounts', {
            headers: { Authorization: `Bearer ${token}` },
          });
          const accountData = await accountRes.json();
          if (accountData.success) setAccounts(accountData.data.accounts);
        } catch {}
      } else {
        setErrorMessage(data.message);
      }
    } catch {
      setErrorMessage('حدث خطأ في الاتصال بالخادم');
    }
  };

  // صرف الراتب مع خصم من الخزينة
  const handlePaySalary = async () => {
    if (!showPayModal || !selectedAccountId) return;
    setIsSubmitting(true);
    setErrorMessage('');

    try {
      const res = await fetch('/api/payroll', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ id: showPayModal.id, status: 'paid', accountId: selectedAccountId }),
      });

      const data = await res.json();
      if (data.success) {
        setSuccessMessage('تم صرف الراتب وخصمه من الخزينة بنجاح');
        setShowPayModal(null);
        // إعادة تحميل البيانات
        const params = new URLSearchParams({
          month: filterMonth,
          year: filterYear,
        });
        const reloadRes = await fetch(`/api/payroll?${params}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const reloadData = await reloadRes.json();
        if (reloadData.success) setRecords(reloadData.data);
        // تحديث الحسابات المالية
        try {
          const accountRes = await fetch('/api/treasury/accounts', {
            headers: { Authorization: `Bearer ${token}` },
          });
          const accountData = await accountRes.json();
          if (accountData.success) setAccounts(accountData.data.accounts);
        } catch {}
      } else {
        setErrorMessage(data.message);
      }
    } catch {
      setErrorMessage('حدث خطأ في الاتصال بالخادم');
    } finally {
      setIsSubmitting(false);
    }
  };

  // صرف جميع الرواتب المعلقة
  const handlePayAll = async () => {
    if (totals.pending === 0) return;
    setShowPayModal({ id: '__all__' } as any);
    setSelectedAccountId('');
  };

  const handlePayAllConfirm = async () => {
    if (!selectedAccountId) return;
    setIsSubmitting(true);
    setErrorMessage('');
    const pendingRecords = records.filter(r => r.status === 'pending');
    let successCount = 0;
    const errors: string[] = [];

    for (const record of pendingRecords) {
      try {
        const res = await fetch('/api/payroll', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ id: record.id, status: 'paid', accountId: selectedAccountId }),
        });

        const data = await res.json();
        if (data.success) {
          successCount++;
        } else {
          errors.push(`${record.employee.fullName}: ${data.message}`);
        }
      } catch {
        errors.push(`${record.employee.fullName}: خطأ في الاتصال`);
      }
    }

    setShowPayModal(null);
    // إعادة تحميل البيانات
    const params = new URLSearchParams({
      month: filterMonth,
      year: filterYear,
    });
    const reloadRes = await fetch(`/api/payroll?${params}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const reloadData = await reloadRes.json();
    if (reloadData.success) setRecords(reloadData.data);
    // تحديث الحسابات المالية
    try {
      const accountRes = await fetch('/api/treasury/accounts', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const accountData = await accountRes.json();
      if (accountData.success) setAccounts(accountData.data.accounts);
    } catch {}
    setIsSubmitting(false);

    if (successCount > 0) {
      setSuccessMessage(`تم صرف ${successCount} راتب بنجاح`);
    }
    if (errors.length > 0) {
      setErrorMessage(errors.join(' | '));
    }
  };

  // حذف مسير
  const handleDelete = async (record: PayrollRecord) => {
    if (!confirm(`هل تأكد من حذف مسير راتب "${record.employee.fullName}"؟`)) return;
    try {
      const res = await fetch(`/api/payroll?id=${encodeURIComponent(record.id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) {
        setSuccessMessage('تم حذف المسير بنجاح');
        // إعادة تحميل البيانات الحالية بعد الحذف
        const params = new URLSearchParams({
          month: filterMonth,
          year: filterYear,
        });
        const reloadRes = await fetch(`/api/payroll?${params}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const reloadData = await reloadRes.json();
        if (reloadData.success) setRecords(reloadData.data);
      } else {
        setErrorMessage(data.message);
      }
    } catch {
      setErrorMessage('حدث خطأ في الاتصال بالخادم');
    }
  };

  // إجماليات
  const totals = {
    earnings: records.reduce((s, r) => s + Number(r.totalEarnings), 0),
    deductions: records.reduce((s, r) => s + Number(r.totalDeductions), 0),
    net: records.reduce((s, r) => s + Number(r.netSalary), 0),
    paid: records.filter((r) => r.status === 'paid').length,
    pending: records.filter((r) => r.status === 'pending').length,
  };

  return (
    <div className="animate-fade-in">
      {/* العنوان */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-surface-900">مسير الرواتب</h1>
          <p className="text-surface-500 text-sm mt-1">
            {months[parseInt(filterMonth) - 1]} {filterYear}
          </p>
        </div>
      <div className="flex items-center gap-3">
          {totals.pending > 0 && (
            <button
              onClick={handlePayAll}
              className="btn-secondary flex items-center gap-2 !text-success-700 !border-success-200 hover:!bg-success-50"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
              </svg>
              صرف الكل ({totals.pending})
            </button>
          )}
          <button
            onClick={() => setShowGenerateForm(true)}
            className="btn-primary flex items-center gap-2"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 11h.01M12 11h.01M15 11h.01M4 19h16a2 2 0 002-2V7a2 2 0 00-2-2H4a2 2 0 00-2 2v10a2 2 0 002 2z" />
            </svg>
            إنشاء مسير رواتب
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

      {/* إحصائيات */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
        {[
          { label: 'إجمالي الاستحقاقات', value: totals.earnings.toFixed(2) + ' ر.س', color: 'text-primary-600', bg: 'bg-primary-50' },
          { label: 'إجمالي الخصومات', value: totals.deductions.toFixed(2) + ' ر.س', color: 'text-danger-600', bg: 'bg-danger-50' },
          { label: 'صافي الرواتب', value: totals.net.toFixed(2) + ' ر.س', color: 'text-success-600', bg: 'bg-success-50' },
          { label: 'تم الصرف', value: String(totals.paid), color: 'text-success-600', bg: 'bg-success-50' },
          { label: 'معلق', value: String(totals.pending), color: 'text-warning-600', bg: 'bg-warning-50' },
        ].map((stat) => (
          <div key={stat.label} className={`card ${stat.bg} border-0`}>
            <p className="text-surface-500 text-xs">{stat.label}</p>
            <p className={`text-xl font-bold ${stat.color} mt-1`}>{stat.value}</p>
          </div>
        ))}
      </div>

      {/* نموذج إنشاء المسير */}
      {showGenerateForm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg animate-fade-in">
            <div className="p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold text-surface-900">إنشاء مسير رواتب</h2>
                <button
                  onClick={() => setShowGenerateForm(false)}
                  className="text-surface-400 hover:text-surface-600"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              <form onSubmit={handleGenerate} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="input-label">الشهر <span className="text-danger-500">*</span></label>
                    <select
                      value={genMonth}
                      onChange={(e) => setGenMonth(e.target.value)}
                      className="input-field"
                      required
                    >
                      {months.map((m, i) => (
                        <option key={i} value={String(i + 1)}>{m}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="input-label">السنة <span className="text-danger-500">*</span></label>
                    <select
                      value={genYear}
                      onChange={(e) => setGenYear(e.target.value)}
                      className="input-field"
                      required
                    >
                      {[2024, 2025, 2026].map((y) => (
                        <option key={y} value={String(y)}>{y}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="input-label">
                    الموظفون (اتركه فارغاً لكل الموظفين)
                  </label>
                  <div className="border border-surface-200 rounded-lg p-3 max-h-48 overflow-y-auto space-y-2">
                    {employees.map((emp) => (
                      <label key={emp.id} className="flex items-center gap-2 cursor-pointer hover:bg-surface-50 p-1 rounded">
                        <input
                          type="checkbox"
                          checked={genEmployeeIds.includes(emp.id)}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setGenEmployeeIds([...genEmployeeIds, emp.id]);
                            } else {
                              setGenEmployeeIds(genEmployeeIds.filter((id) => id !== emp.id));
                            }
                          }}
                          className="w-4 h-4 text-primary-600"
                        />
                        <span className="text-sm text-surface-700">
                          {emp.fullName}
                          <span className="text-surface-400 text-xs mr-1">({emp.employeeNumber})</span>
                        </span>
                      </label>
                    ))}
                  </div>
                  {genEmployeeIds.length > 0 && (
                    <p className="text-xs text-primary-600 mt-1">
                      تم اختيار {genEmployeeIds.length} موظف
                    </p>
                  )}
                </div>

                <div className="bg-warning-50 rounded-lg p-3">
                  <p className="text-warning-700 text-sm">
                    ⚠️ سيتم حساب الرواتب تلقائياً مع خصم أيام الغياب والسلف المعتمدة
                  </p>
                </div>

                <div className="flex items-center gap-3 pt-2">
                  <button type="submit" disabled={isSubmitting} className="btn-primary flex-1">
                    {isSubmitting ? (
                      <span className="flex items-center justify-center gap-2">
                        <div className="spinner border-white border-t-transparent" />
                        جاري الإنشاء...
                      </span>
                    ) : 'إنشاء المسير'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowGenerateForm(false)}
                    className="btn-secondary"
                  >
                    إلغاء
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* مودال التفاصيل */}
      {showDetailsModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md animate-fade-in">
            <div className="p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold text-surface-900">تفاصيل الراتب</h2>
                <button
                  onClick={() => setShowDetailsModal(null)}
                  className="text-surface-400 hover:text-surface-600"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              <div className="space-y-3">
                <div className="bg-surface-50 rounded-lg p-3">
                  <p className="font-bold text-surface-900">{showDetailsModal.employee.fullName}</p>
                  <p className="text-sm text-surface-500">{showDetailsModal.employee.employeeNumber}</p>
                  <p className="text-sm text-surface-500">{showDetailsModal.employee.position || '—'}</p>
                </div>

                <div className="space-y-2">
                  <p className="font-semibold text-surface-700">الاستحقاقات</p>
                  {[
                    { label: 'الراتب الأساسي', value: showDetailsModal.baseSalary },
                    { label: 'بدل السكن', value: showDetailsModal.housingAllowance },
                    { label: 'بدل المواصلات', value: showDetailsModal.transportAllowance },
                    { label: 'بدلات أخرى', value: showDetailsModal.otherAllowances },
                  ].map((item) => (
                    <div key={item.label} className="flex justify-between text-sm">
                      <span className="text-surface-600">{item.label}</span>
                      <span className="font-medium">{Number(item.value).toFixed(2)} ر.س</span>
                    </div>
                  ))}
                  <div className="flex justify-between text-sm font-bold border-t border-surface-200 pt-2">
                    <span className="text-primary-700">إجمالي الاستحقاقات</span>
                    <span className="text-primary-700">{Number(showDetailsModal.totalEarnings).toFixed(2)} ر.س</span>
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="font-semibold text-surface-700">الخصومات</p>
                  {[
                    { label: 'خصم الغياب', value: showDetailsModal.deductions },
                    { label: 'خصم السلف', value: showDetailsModal.advanceDeductions },
                  ].map((item) => (
                    <div key={item.label} className="flex justify-between text-sm">
                      <span className="text-surface-600">{item.label}</span>
                      <span className="font-medium text-danger-600">- {Number(item.value).toFixed(2)} ر.س</span>
                    </div>
                  ))}
                  <div className="flex justify-between text-sm font-bold border-t border-surface-200 pt-2">
                    <span className="text-danger-700">إجمالي الخصومات</span>
                    <span className="text-danger-700">- {Number(showDetailsModal.totalDeductions).toFixed(2)} ر.س</span>
                  </div>
                </div>

                <div className="bg-success-50 rounded-lg p-3 flex justify-between items-center">
                  <span className="font-bold text-success-700">صافي الراتب</span>
                  <span className="text-xl font-bold text-success-700">
                    {Number(showDetailsModal.netSalary).toFixed(2)} ر.س
                  </span>
                </div>

                {showDetailsModal.notes && (
                  <div className="bg-warning-50 rounded-lg p-3">
                    <p className="text-warning-700 text-sm">📝 {showDetailsModal.notes}</p>
                  </div>
                )}
              </div>

              <button
                onClick={() => setShowDetailsModal(null)}
                className="btn-secondary w-full mt-4"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}

      {/* مودال صرف الراتب من الخزينة */}
      {showPayModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md animate-fade-in">
            <div className="p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold text-surface-900">
                  {(showPayModal as any).id === '__all__' ? '💰 صرف جميع الرواتب المعلقة' : `💰 صرف راتب ${showPayModal.employee?.fullName}`}
                </h2>
                <button
                  onClick={() => setShowPayModal(null)}
                  className="text-surface-400 hover:text-surface-600"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              <div className="space-y-4">
                {(showPayModal as any).id !== '__all__' && (
                  <div className="bg-surface-50 rounded-lg p-3">
                    <div className="flex justify-between text-sm">
                      <span className="text-surface-600">صافي الراتب المستحق</span>
                      <span className="font-bold text-success-600 text-lg">
                        {Number(showPayModal.netSalary).toFixed(2)} ر.س
                      </span>
                    </div>
                  </div>
                )}

                {(showPayModal as any).id === '__all__' && (
                  <div className="bg-surface-50 rounded-lg p-3">
                    <div className="flex justify-between text-sm">
                      <span className="text-surface-600">إجمالي الرواتب المعلقة</span>
                      <span className="font-bold text-success-600 text-lg">
                        {records.filter(r => r.status === 'pending').reduce((s, r) => s + Number(r.netSalary), 0).toFixed(2)} ر.س
                      </span>
                    </div>
                    <p className="text-xs text-surface-400 mt-1">
                      عدد الرواتب: {records.filter(r => r.status === 'pending').length}
                    </p>
                  </div>
                )}

                <div>
                  <label className="input-label">الخزينة / الحساب البنكي <span className="text-danger-500">*</span></label>
                  {accounts.length === 0 ? (
                    <div className="bg-warning-50 rounded-lg p-3">
                      <p className="text-warning-700 text-sm">⚠️ لا توجد حسابات مالية. يرجى إنشاء خزينة أولاً من صفحة الخزائن والبنوك.</p>
                    </div>
                  ) : (
                    <div className="space-y-2">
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
                              <p className="text-xs text-surface-400">
                                {acc.type === 'cash' ? 'نقدي' : acc.type === 'bank' ? 'بنكي' : 'محفظة'}
                              </p>
                            </div>
                          </div>
                          <span className={`font-bold text-sm ${
                            acc.balance > 0 ? 'text-success-600' : 'text-danger-600'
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
                    onClick={(showPayModal as any).id === '__all__' ? handlePayAllConfirm : handlePaySalary}
                    disabled={isSubmitting || !selectedAccountId}
                    className="btn-primary flex-1 !bg-success-600 hover:!bg-success-700 disabled:opacity-50"
                  >
                    {isSubmitting ? (
                      <span className="flex items-center justify-center gap-2">
                        <div className="spinner border-white border-t-transparent" />
                        جاري الصرف...
                      </span>
                    ) : (showPayModal as any).id === '__all__' ? 'صرف جميع الرواتب' : 'تأكيد الصرف'}
                  </button>
                  <button
                    onClick={() => setShowPayModal(null)}
                    className="btn-secondary"
                  >
                    إلغاء
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}


      {/* فلاتر */}
      <div className="card mb-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="input-label">الشهر</label>
            <select
              value={filterMonth}
              onChange={(e) => setFilterMonth(e.target.value)}
              className="input-field"
            >
              {months.map((m, i) => (
                <option key={i} value={String(i + 1)}>{m}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="input-label">السنة</label>
            <select
              value={filterYear}
              onChange={(e) => setFilterYear(e.target.value)}
              className="input-field"
            >
              {[2024, 2025, 2026].map((y) => (
                <option key={y} value={String(y)}>{y}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* جدول الرواتب */}
      {isLoading ? (
        <div className="card flex items-center justify-center py-12">
          <div className="spinner w-8 h-8 border-4 border-primary-600 border-t-transparent" />
        </div>
      ) : records.length === 0 ? (
        <div className="card text-center py-12">
          <div className="text-5xl mb-4">💰</div>
          <p className="text-surface-500 text-lg">لا يوجد مسير رواتب لهذا الشهر</p>
          <p className="text-surface-400 text-sm mt-1">اضغط "إنشاء مسير رواتب" للبدء</p>
        </div>
      ) : (
        <div className="table-container">
          <table>
            <thead className="table-header">
              <tr>
                <th>الموظف</th>
                <th>الاستحقاقات</th>
                <th>الخصومات</th>
                <th>صافي الراتب</th>
                <th>الحالة</th>
                <th>تاريخ الصرف</th>
                <th>الإجراءات</th>
              </tr>
            </thead>
            <tbody>
              {records.map((record) => (
                <tr key={record.id}>
                  <td>
                    <div>
                      <p className="font-medium text-surface-900">{record.employee.fullName}</p>
                      <p className="text-xs text-surface-400">{record.employee.employeeNumber}</p>
                      <p className="text-xs text-surface-400">{record.employee.position || '—'}</p>
                    </div>
                  </td>
                  <td>
                    <p className="font-medium text-surface-900">
                      {Number(record.totalEarnings).toFixed(2)} ر.س
                    </p>
                  </td>
                  <td>
                    <p className="font-medium text-danger-600">
                      - {Number(record.totalDeductions).toFixed(2)} ر.س
                    </p>
                    {Number(record.advanceDeductions) > 0 && (
                      <p className="text-xs text-surface-400">
                        سلف: {Number(record.advanceDeductions).toFixed(2)}
                      </p>
                    )}
                  </td>
                  <td>
                    <p className="text-lg font-bold text-success-600">
                      {Number(record.netSalary).toFixed(2)} ر.س
                    </p>
                  </td>
                  <td>
                    <span className={STATUS_LABELS[record.status]?.class || 'badge-info'}>
                      {STATUS_LABELS[record.status]?.label || record.status}
                    </span>
                  </td>
                  <td className="text-surface-600 text-sm">
                    {record.paidAt
                      ? new Date(record.paidAt).toLocaleDateString('ar-SA')
                      : '—'}
                  </td>
                  <td>
                    <div className="flex items-center gap-1">
                      {/* تفاصيل */}
                      <button
                        onClick={() => setShowDetailsModal(record)}
                        className="p-1.5 rounded-lg text-primary-600 hover:bg-primary-50 transition-colors"
                        title="تفاصيل"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                            d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                            d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                        </svg>
                      </button>

                      {/* صرف */}
                      {record.status === 'pending' && (
                        <button
                          onClick={() => handleStatusChange(record, 'paid')}
                          className="p-1.5 rounded-lg text-success-600 hover:bg-success-50 transition-colors"
                          title="صرف الراتب"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                              d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                        </button>
                      )}

                      {/* إلغاء */}
                      {record.status === 'pending' && (
                        <button
                          onClick={() => handleStatusChange(record, 'cancelled')}
                          className="p-1.5 rounded-lg text-warning-600 hover:bg-warning-50 transition-colors"
                          title="إلغاء"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                              d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
                          </svg>
                        </button>
                      )}

                      {/* حذف */}
                      {record.status !== 'paid' && (
                        <button
                          onClick={() => handleDelete(record)}
                          className="p-1.5 rounded-lg text-danger-600 hover:bg-danger-50 transition-colors"
                          title="حذف"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                              d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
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