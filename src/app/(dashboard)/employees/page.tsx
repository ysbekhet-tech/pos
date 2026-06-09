'use client';

import { useState, useEffect, useCallback } from 'react';

interface Branch {
  id: string;
  name: string;
}

interface Employee {
  id: string;
  employeeNumber: string;
  fullName: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  position: string | null;
  department: string | null;
  hireDate: string;
  baseSalary: number;
  housingAllowance: number;
  transportAllowance: number;
  otherAllowances: number;
  workStartTime: string;
  workEndTime: string;
  workHoursPerDay: number;
  lateDeductionPerHour: number;
  isActive: boolean;
  branch: { id: string; name: string } | null;
  _count: { attendance: number; payroll: number; advances: number };
}

export default function EmployeesPage() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  // حقول النموذج
  const [formEmployeeNumber, setFormEmployeeNumber] = useState('');
  const [formFullName, setFormFullName] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formAddress, setFormAddress] = useState('');
  const [formPosition, setFormPosition] = useState('');
  const [formDepartment, setFormDepartment] = useState('');
  const [formBranchId, setFormBranchId] = useState('');
  const [formHireDate, setFormHireDate] = useState('');
  const [formBaseSalary, setFormBaseSalary] = useState('');
  const [formHousingAllowance, setFormHousingAllowance] = useState('0');
  const [formTransportAllowance, setFormTransportAllowance] = useState('0');
  const [formOtherAllowances, setFormOtherAllowances] = useState('0');
  const [formWorkStartTime, setFormWorkStartTime] = useState('08:00');
  const [formWorkEndTime, setFormWorkEndTime] = useState('17:00');
  const [formWorkHoursPerDay, setFormWorkHoursPerDay] = useState('8');
  const [formLateDeductionPerHour, setFormLateDeductionPerHour] = useState('0');

  const token = typeof window !== 'undefined' ? localStorage.getItem('accessToken') : '';

  const fetchEmployees = useCallback(async () => {
    try {
      const res = await fetch('/api/employees', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) setEmployees(data.data);
    } catch {
      setErrorMessage('حدث خطأ في تحميل الموظفين');
    } finally {
      setIsLoading(false);
    }
  }, [token]);

  const fetchBranches = useCallback(async () => {
    try {
      const res = await fetch('/api/branches', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) setBranches(data.data);
    } catch {}
  }, [token]);

  useEffect(() => {
    fetchEmployees();
    fetchBranches();
  }, [fetchEmployees, fetchBranches]);

  useEffect(() => {
    if (successMessage) {
      const t = setTimeout(() => setSuccessMessage(''), 3000);
      return () => clearTimeout(t);
    }
  }, [successMessage]);

  const resetForm = () => {
    setFormEmployeeNumber('');
    setFormFullName('');
    setFormPhone('');
    setFormEmail('');
    setFormAddress('');
    setFormPosition('');
    setFormDepartment('');
    setFormBranchId('');
    setFormHireDate('');
    setFormBaseSalary('');
    setFormHousingAllowance('0');
    setFormTransportAllowance('0');
    setFormOtherAllowances('0');
    setFormWorkStartTime('08:00');
    setFormWorkEndTime('17:00');
    setFormWorkHoursPerDay('8');
    setFormLateDeductionPerHour('0');
    setErrorMessage('');
  };

  const openAddForm = async () => {
    setEditingEmployee(null);
    resetForm();
    try {
      const res = await fetch('/api/employees/next-number', {
        headers: { Authorization: `Bearer ${typeof window !== 'undefined' ? localStorage.getItem('accessToken') : ''}` }
      });
      const data = await res.json();
      if (data.success) {
        setFormEmployeeNumber(data.data.nextNumber);
      }
    } catch (e) {
      console.error(e);
    }
    setShowForm(true);
  };

  const openEditForm = (emp: Employee) => {
    setEditingEmployee(emp);
    setFormEmployeeNumber(emp.employeeNumber);
    setFormFullName(emp.fullName);
    setFormPhone(emp.phone || '');
    setFormEmail(emp.email || '');
    setFormAddress(emp.address || '');
    setFormPosition(emp.position || '');
    setFormDepartment(emp.department || '');
    setFormBranchId(emp.branch?.id || '');
    setFormHireDate(emp.hireDate.split('T')[0]);
    setFormBaseSalary(String(emp.baseSalary));
    setFormHousingAllowance(String(emp.housingAllowance));
    setFormTransportAllowance(String(emp.transportAllowance));
    setFormOtherAllowances(String(emp.otherAllowances));
    setFormWorkStartTime(emp.workStartTime || '08:00');
    setFormWorkEndTime(emp.workEndTime || '17:00');
    setFormWorkHoursPerDay(String(emp.workHoursPerDay) || '8');
    setFormLateDeductionPerHour(String(emp.lateDeductionPerHour) || '0');
    setErrorMessage('');
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setIsSubmitting(true);

    try {
      const method = editingEmployee ? 'PUT' : 'POST';
      const body = {
        ...(editingEmployee ? { id: editingEmployee.id } : {}),
        employeeNumber: formEmployeeNumber,
        fullName: formFullName,
        phone: formPhone,
        email: formEmail,
        address: formAddress,
        position: formPosition,
        department: formDepartment,
        branchId: formBranchId || null,
        hireDate: formHireDate,
        baseSalary: formBaseSalary,
        housingAllowance: formHousingAllowance,
        transportAllowance: formTransportAllowance,
        otherAllowances: formOtherAllowances,
        workStartTime: formWorkStartTime,
        workEndTime: formWorkEndTime,
        workHoursPerDay: formWorkHoursPerDay,
        lateDeductionPerHour: formLateDeductionPerHour,
      };

      const res = await fetch('/api/employees', {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(body),
      });

      const data = await res.json();
      if (data.success) {
        setSuccessMessage(editingEmployee ? 'تم تحديث الموظف بنجاح' : 'تم إضافة الموظف بنجاح');
        setShowForm(false);
        fetchEmployees();
      } else {
        setErrorMessage(data.message);
      }
    } catch {
      setErrorMessage('حدث خطأ في الاتصال بالخادم');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleActive = async (emp: Employee) => {
    try {
      const res = await fetch('/api/employees', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ id: emp.id, isActive: !emp.isActive }),
      });
      const data = await res.json();
      if (data.success) fetchEmployees();
      else setErrorMessage(data.message);
    } catch {
      setErrorMessage('حدث خطأ في الاتصال بالخادم');
    }
  };

  const handleDelete = async (emp: Employee) => {
    if (!confirm(`هل أنت متأكد من حذف الموظف "${emp.fullName}"؟`)) return;
    try {
      const res = await fetch(`/api/employees?id=${emp.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) {
        setSuccessMessage('تم حذف الموظف بنجاح');
        fetchEmployees();
      } else {
        setErrorMessage(data.message);
      }
    } catch {
      setErrorMessage('حدث خطأ في الاتصال بالخادم');
    }
  };

  // حساب إجمالي الراتب
  const totalSalary = (emp: Employee) =>
    Number(emp.baseSalary) +
    Number(emp.housingAllowance) +
    Number(emp.transportAllowance) +
    Number(emp.otherAllowances);

  // فلترة البحث
  const filtered = employees.filter(
    (e) =>
      e.fullName.includes(searchQuery) ||
      e.employeeNumber.includes(searchQuery) ||
      (e.position && e.position.includes(searchQuery)) ||
      (e.department && e.department.includes(searchQuery))
  );

  return (
    <div className="animate-fade-in">
      {/* العنوان والأزرار */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-surface-900">إدارة الموظفين</h1>
          <p className="text-surface-500 text-sm mt-1">
            إجمالي الموظفين: {employees.length} | النشطون:{' '}
            {employees.filter((e) => e.isActive).length}
          </p>
        </div>
        <button onClick={openAddForm} className="btn-primary flex items-center gap-2">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          إضافة موظف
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
              {editingEmployee ? 'تعديل موظف' : 'إضافة موظف جديد'}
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

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* البيانات الأساسية */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="input-label">كود الموظف</label>
                <input
                  type="text"
                  value={formEmployeeNumber}
                  className="input-field bg-surface-100 font-bold text-center"
                  readOnly
                  dir="ltr"
                />
              </div>
              <div>
                <label className="input-label">الاسم الكامل <span className="text-danger-500">*</span></label>
                <input
                  type="text"
                  value={formFullName}
                  onChange={(e) => setFormFullName(e.target.value)}
                  className="input-field"
                  placeholder="مثال: محمد أحمد"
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
                  placeholder="مثال: emp@company.com"
                  dir="ltr"
                />
              </div>
              <div>
                <label className="input-label">المسمى الوظيفي</label>
                <input
                  type="text"
                  value={formPosition}
                  onChange={(e) => setFormPosition(e.target.value)}
                  className="input-field"
                  placeholder="مثال: محاسب"
                />
              </div>
              <div>
                <label className="input-label">القسم</label>
                <input
                  type="text"
                  value={formDepartment}
                  onChange={(e) => setFormDepartment(e.target.value)}
                  className="input-field"
                  placeholder="مثال: المحاسبة"
                />
              </div>
              <div>
                <label className="input-label">الفرع</label>
                <select
                  value={formBranchId}
                  onChange={(e) => setFormBranchId(e.target.value)}
                  className="input-field"
                >
                  <option value="">-- اختر الفرع --</option>
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="input-label">تاريخ التعيين <span className="text-danger-500">*</span></label>
                <input
                  type="date"
                  value={formHireDate}
                  onChange={(e) => setFormHireDate(e.target.value)}
                  className="input-field"
                  required
                />
              </div>
              <div className="md:col-span-2">
                <label className="input-label">العنوان</label>
                <input
                  type="text"
                  value={formAddress}
                  onChange={(e) => setFormAddress(e.target.value)}
                  className="input-field"
                  placeholder="مثال: الرياض، حي النزهة"
                />
              </div>
            </div>

            {/* الراتب والبدلات */}
            <div className="border-t border-surface-200 pt-4">
              <h3 className="font-semibold text-surface-700 mb-3">💰 الراتب والبدلات</h3>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div>
                  <label className="input-label">الراتب الأساسي <span className="text-danger-500">*</span></label>
                  <input
                    type="number"
                    value={formBaseSalary}
                    onChange={(e) => setFormBaseSalary(e.target.value)}
                    className="input-field"
                    placeholder="0.00"
                    min="0"
                    step="0.01"
                    required
                  />
                </div>
                <div>
                  <label className="input-label">بدل السكن</label>
                  <input
                    type="number"
                    value={formHousingAllowance}
                    onChange={(e) => setFormHousingAllowance(e.target.value)}
                    className="input-field"
                    placeholder="0.00"
                    min="0"
                    step="0.01"
                  />
                </div>
                <div>
                  <label className="input-label">بدل المواصلات</label>
                  <input
                    type="number"
                    value={formTransportAllowance}
                    onChange={(e) => setFormTransportAllowance(e.target.value)}
                    className="input-field"
                    placeholder="0.00"
                    min="0"
                    step="0.01"
                  />
                </div>
                <div>
                  <label className="input-label">بدلات أخرى</label>
                  <input
                    type="number"
                    value={formOtherAllowances}
                    onChange={(e) => setFormOtherAllowances(e.target.value)}
                    className="input-field"
                    placeholder="0.00"
                    min="0"
                    step="0.01"
                  />
                </div>
              </div>
              {/* إجمالي الراتب */}
              {formBaseSalary && (
                <div className="mt-3 bg-primary-50 rounded-lg p-3">
                  <p className="text-primary-700 font-medium">
                    إجمالي الراتب:{' '}
                    <span className="text-lg font-bold">
                      {(
                        parseFloat(formBaseSalary || '0') +
                        parseFloat(formHousingAllowance || '0') +
                        parseFloat(formTransportAllowance || '0') +
                        parseFloat(formOtherAllowances || '0')
                      ).toFixed(2)}{' '}
                      ر.س
                    </span>
                  </p>
                </div>
              )}
            </div>

            {/* حقول ساعات العمل */}
            <div className="bg-surface-50 rounded-lg p-4 mt-6 border border-surface-200">
              <h3 className="font-semibold text-surface-900 mb-4 flex items-center gap-2">
                <svg className="w-5 h-5 text-primary-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                إعدادات ساعات العمل
              </h3>
              
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="input-label">وقت البداية <span className="text-danger-500">*</span></label>
                  <input
                    type="time"
                    value={formWorkStartTime}
                    onChange={(e) => setFormWorkStartTime(e.target.value)}
                    className="input-field"
                    required
                  />
                  <p className="text-xs text-surface-500 mt-1">متى يبدأ العامل عمله؟</p>
                </div>
                <div>
                  <label className="input-label">وقت النهاية <span className="text-danger-500">*</span></label>
                  <input
                    type="time"
                    value={formWorkEndTime}
                    onChange={(e) => setFormWorkEndTime(e.target.value)}
                    className="input-field"
                    required
                  />
                  <p className="text-xs text-surface-500 mt-1">متى ينهي العامل عمله؟</p>
                </div>
                <div>
                  <label className="input-label">ساعات العمل اليومية <span className="text-danger-500">*</span></label>
                  <input
                    type="number"
                    value={formWorkHoursPerDay}
                    onChange={(e) => setFormWorkHoursPerDay(e.target.value)}
                    className="input-field"
                    placeholder="8"
                    min="1"
                    step="0.5"
                    required
                  />
                  <p className="text-xs text-surface-500 mt-1">مثل: 8، 7.5، 9</p>
                </div>
                <div>
                  <label className="input-label">خصم التأخير بالساعة</label>
                  <input
                    type="number"
                    value={formLateDeductionPerHour}
                    onChange={(e) => setFormLateDeductionPerHour(e.target.value)}
                    className="input-field"
                    placeholder="0.00"
                    min="0"
                    step="0.01"
                  />
                  <p className="text-xs text-surface-500 mt-1">مثل: 10 ريال لكل ساعة تأخير</p>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3 pt-4">
              <button type="submit" disabled={isSubmitting} className="btn-primary">
                {isSubmitting ? (
                  <span className="flex items-center gap-2">
                    <div className="spinner border-white border-t-transparent" />
                    جاري الحفظ...
                  </span>
                ) : editingEmployee ? 'حفظ التعديلات' : 'إضافة الموظف'}
              </button>
              <button type="button" onClick={() => setShowForm(false)} className="btn-secondary">
                إلغاء
              </button>
            </div>
          </form>
        </div>
      )}

      {/* بحث */}
      <div className="card mb-4">
        <div className="relative">
          <svg
            className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-surface-400"
            fill="none" stroke="currentColor" viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
              d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0" />
          </svg>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="input-field pr-10"
            placeholder="بحث بالاسم أو الرقم الوظيفي أو المسمى..."
          />
        </div>
      </div>

      {/* جدول الموظفين */}
      {isLoading ? (
        <div className="card flex items-center justify-center py-12">
          <div className="spinner w-8 h-8 border-4 border-primary-600 border-t-transparent" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="card text-center py-12">
          <div className="text-5xl mb-4">👥</div>
          <p className="text-surface-500 text-lg">لا يوجد موظفون</p>
          <p className="text-surface-400 text-sm mt-1">اضغط "إضافة موظف" للبدء</p>
        </div>
      ) : (
        <div className="table-container">
          <table>
            <thead className="table-header">
              <tr>
                <th>الموظف</th>
                <th>المسمى / القسم</th>
                <th>الفرع</th>
                <th>تاريخ التعيين</th>
                <th>الراتب الإجمالي</th>
                <th>الحالة</th>
                <th>الإجراءات</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((emp) => (
                <tr key={emp.id}>
                  <td>
                    <div>
                      <p className="font-medium text-surface-900">{emp.fullName}</p>
                      <p className="text-xs text-surface-400">{emp.employeeNumber}</p>
                      {emp.phone && (
                        <p className="text-xs text-surface-400" dir="ltr">{emp.phone}</p>
                      )}
                    </div>
                  </td>
                  <td>
                    <div>
                      <p className="text-surface-700">{emp.position || '—'}</p>
                      <p className="text-xs text-surface-400">{emp.department || '—'}</p>
                    </div>
                  </td>
                  <td className="text-surface-600">
                    {emp.branch?.name || '—'}
                  </td>
                  <td className="text-surface-600">
                    {new Date(emp.hireDate).toLocaleDateString('ar-SA')}
                  </td>
                  <td>
                    <div>
                      <p className="font-medium text-surface-900">
                        {totalSalary(emp).toFixed(2)} ر.س
                      </p>
                      <p className="text-xs text-surface-400">
                        أساسي: {Number(emp.baseSalary).toFixed(2)}
                      </p>
                    </div>
                  </td>
                  <td>
                    {emp.isActive ? (
                      <span className="badge-success">نشط</span>
                    ) : (
                      <span className="badge-danger">موقوف</span>
                    )}
                  </td>
                  <td>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => handleToggleActive(emp)}
                        className={`p-1.5 rounded-lg transition-colors ${
                          emp.isActive
                            ? 'text-warning-600 hover:bg-warning-50'
                            : 'text-success-600 hover:bg-success-50'
                        }`}
                        title={emp.isActive ? 'إيقاف' : 'تفعيل'}
                      >
                        {emp.isActive ? (
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                              d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
                          </svg>
                        ) : (
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                              d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                        )}
                      </button>
                      <button
                        onClick={() => openEditForm(emp)}
                        className="p-1.5 rounded-lg text-primary-600 hover:bg-primary-50 transition-colors"
                        title="تعديل"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                            d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                        </svg>
                      </button>
                      <button
                        onClick={() => handleDelete(emp)}
                        className="p-1.5 rounded-lg text-danger-600 hover:bg-danger-50 transition-colors"
                        title="حذف"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                            d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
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
  );
}