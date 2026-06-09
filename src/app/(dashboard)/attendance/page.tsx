'use client';

import { useState, useEffect, useCallback } from 'react';

interface Employee {
  id: string;
  fullName: string;
  employeeNumber: string;
  position: string | null;
}

interface AttendanceRecord {
  id: string;
  date: string;
  checkIn: string | null;
  checkOut: string | null;
  status: string;
  notes: string | null;
  employee: {
    id: string;
    fullName: string;
    employeeNumber: string;
    position: string | null;
  };
  branch: { id: string; name: string } | null;
}

const STATUS_LABELS: Record<string, { label: string; class: string }> = {
  present: { label: 'حاضر', class: 'badge-success' },
  absent: { label: 'غائب', class: 'badge-danger' },
  leave: { label: 'إجازة', class: 'badge-info' },
  holiday: { label: 'عطلة', class: 'bg-surface-100 text-surface-600 px-2.5 py-0.5 rounded-full text-xs font-medium' },
};

export default function AttendancePage() {
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingRecord, setEditingRecord] = useState<AttendanceRecord | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // فلاتر
  const today = new Date();
  const [filterMonth, setFilterMonth] = useState(String(today.getMonth() + 1));
  const [filterYear, setFilterYear] = useState(String(today.getFullYear()));
  const [filterEmployee, setFilterEmployee] = useState('');

  // حقول النموذج
  const [formEmployeeId, setFormEmployeeId] = useState('');
  const [formDate, setFormDate] = useState(today.toISOString().split('T')[0]);
  const [formCheckIn, setFormCheckIn] = useState('');
  const [formCheckOut, setFormCheckOut] = useState('');
  const [formStatus, setFormStatus] = useState('present');
  const [formNotes, setFormNotes] = useState('');

  const token = typeof window !== 'undefined' ? localStorage.getItem('accessToken') : '';

  const fetchRecords = useCallback(async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams({
        month: filterMonth,
        year: filterYear,
        ...(filterEmployee ? { employeeId: filterEmployee } : {}),
      });
      const res = await fetch(`/api/attendance?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) setRecords(data.data);
    } catch {
      setErrorMessage('حدث خطأ في تحميل سجلات الحضور');
    } finally {
      setIsLoading(false);
    }
  }, [token, filterMonth, filterYear, filterEmployee]);

  const fetchEmployees = useCallback(async () => {
    try {
      const res = await fetch('/api/employees', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success)
        setEmployees(data.data.filter((e: Employee & { isActive: boolean }) => e.isActive));
    } catch {}
  }, [token]);

  useEffect(() => {
    fetchRecords();
    fetchEmployees();
  }, [fetchRecords, fetchEmployees]);

  useEffect(() => {
    if (successMessage) {
      const t = setTimeout(() => setSuccessMessage(''), 3000);
      return () => clearTimeout(t);
    }
  }, [successMessage]);

  const resetForm = () => {
    setFormEmployeeId('');
    setFormDate(today.toISOString().split('T')[0]);
    setFormCheckIn('');
    setFormCheckOut('');
    setFormStatus('present');
    setFormNotes('');
    setErrorMessage('');
  };

  const openAddForm = () => {
    setEditingRecord(null);
    resetForm();
    setShowForm(true);
  };

  const openEditForm = (record: AttendanceRecord) => {
    setEditingRecord(record);
    setFormEmployeeId(record.employee.id);
    setFormDate(record.date.split('T')[0]);
    setFormCheckIn(record.checkIn ? new Date(record.checkIn).toTimeString().slice(0, 5) : '');
    setFormCheckOut(record.checkOut ? new Date(record.checkOut).toTimeString().slice(0, 5) : '');
    setFormStatus(record.status);
    setFormNotes(record.notes || '');
    setErrorMessage('');
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setIsSubmitting(true);

    try {
      // تحويل الوقت إلى datetime كامل
      const dateObj = new Date(formDate);
      const checkInDateTime = formCheckIn
        ? new Date(`${formDate}T${formCheckIn}:00`).toISOString()
        : null;
      const checkOutDateTime = formCheckOut
        ? new Date(`${formDate}T${formCheckOut}:00`).toISOString()
        : null;

      const method = editingRecord ? 'PUT' : 'POST';
      const body = editingRecord
        ? {
            id: editingRecord.id,
            checkIn: checkInDateTime,
            checkOut: checkOutDateTime,
            status: formStatus,
            notes: formNotes,
          }
        : {
            employeeId: formEmployeeId,
            date: dateObj.toISOString(),
            checkIn: checkInDateTime,
            checkOut: checkOutDateTime,
            status: formStatus,
            notes: formNotes,
          };

      const res = await fetch('/api/attendance', {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(body),
      });

      const data = await res.json();
      if (data.success) {
        setSuccessMessage(editingRecord ? 'تم تحديث السجل بنجاح' : 'تم تسجيل الحضور بنجاح');
        setShowForm(false);
        fetchRecords();
      } else {
        setErrorMessage(data.message);
      }
    } catch {
      setErrorMessage('حدث خطأ في الاتصال بالخادم');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (record: AttendanceRecord) => {
    if (!confirm('هل أنت متأكد من حذف هذا السجل؟')) return;
    try {
      const res = await fetch(`/api/attendance?id=${record.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) {
        setSuccessMessage('تم حذف السجل بنجاح');
        fetchRecords();
      } else {
        setErrorMessage(data.message);
      }
    } catch {
      setErrorMessage('حدث خطأ في الاتصال بالخادم');
    }
  };

  // حساب مدة العمل
  const calcDuration = (checkIn: string | null, checkOut: string | null) => {
    if (!checkIn || !checkOut) return '—';
    const diff = new Date(checkOut).getTime() - new Date(checkIn).getTime();
    const hours = Math.floor(diff / 3600000);
    const minutes = Math.floor((diff % 3600000) / 60000);
    return `${hours}س ${minutes}د`;
  };

  // إحصائيات الشهر
  const stats = {
    present: records.filter((r) => r.status === 'present').length,
    absent: records.filter((r) => r.status === 'absent').length,
    late: records.filter((r) => r.status === 'late').length,
    leave: records.filter((r) => r.status === 'leave').length,
  };

  const months = [
    'يناير','فبراير','مارس','أبريل','مايو','يونيو',
    'يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر',
  ];

  return (
    <div className="animate-fade-in">
      {/* العنوان */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-surface-900">سجل الحضور والانصراف</h1>
          <p className="text-surface-500 text-sm mt-1">
            {months[parseInt(filterMonth) - 1]} {filterYear}
          </p>
        </div>
        <button onClick={openAddForm} className="btn-primary flex items-center gap-2">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          تسجيل حضور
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

      {/* إحصائيات سريعة */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        {[
          { label: 'حاضر', value: stats.present, color: 'text-success-600', bg: 'bg-success-50' },
          { label: 'غائب', value: stats.absent, color: 'text-danger-600', bg: 'bg-danger-50' },
          { label: 'متأخر', value: stats.late, color: 'text-warning-600', bg: 'bg-warning-50' },
          { label: 'إجازة', value: stats.leave, color: 'text-primary-600', bg: 'bg-primary-50' },
        ].map((stat) => (
          <div key={stat.label} className={`card ${stat.bg} border-0`}>
            <p className="text-surface-500 text-sm">{stat.label}</p>
            <p className={`text-3xl font-bold ${stat.color} mt-1`}>{stat.value}</p>
          </div>
        ))}
      </div>

      {/* نموذج التسجيل */}
      {showForm && (
        <div className="card mb-6 border-2 border-primary-200 animate-fade-in">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold text-surface-900">
              {editingRecord ? 'تعديل سجل الحضور' : 'تسجيل حضور جديد'}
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

          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {!editingRecord && (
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
                    <option key={emp.id} value={emp.id}>
                      {emp.fullName} ({emp.employeeNumber})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {!editingRecord && (
              <div>
                <label className="input-label">التاريخ <span className="text-danger-500">*</span></label>
                <input
                  type="date"
                  value={formDate}
                  onChange={(e) => setFormDate(e.target.value)}
                  className="input-field"
                  required
                />
              </div>
            )}

            <div>
              <label className="input-label">الحالة</label>
              <select
                value={formStatus}
                onChange={(e) => setFormStatus(e.target.value)}
                className="input-field"
              >
                <option value="present">حاضر</option>
                <option value="absent">غائب</option>
                <option value="late">متأخر</option>
                <option value="leave">إجازة</option>
                <option value="holiday">عطلة</option>
              </select>
            </div>

            <div>
              <label className="input-label">وقت الحضور</label>
              <input
                type="time"
                value={formCheckIn}
                onChange={(e) => setFormCheckIn(e.target.value)}
                className="input-field"
                dir="ltr"
              />
            </div>

            <div>
              <label className="input-label">وقت الانصراف</label>
              <input
                type="time"
                value={formCheckOut}
                onChange={(e) => setFormCheckOut(e.target.value)}
                className="input-field"
                dir="ltr"
              />
            </div>

            <div>
              <label className="input-label">ملاحظات</label>
              <input
                type="text"
                value={formNotes}
                onChange={(e) => setFormNotes(e.target.value)}
                className="input-field"
                placeholder="اختياري"
              />
            </div>

            <div className="md:col-span-3 flex items-center gap-3 pt-2">
              <button type="submit" disabled={isSubmitting} className="btn-primary">
                {isSubmitting ? (
                  <span className="flex items-center gap-2">
                    <div className="spinner border-white border-t-transparent" />
                    جاري الحفظ...
                  </span>
                ) : editingRecord ? 'حفظ التعديلات' : 'تسجيل الحضور'}
              </button>
              <button type="button" onClick={() => setShowForm(false)} className="btn-secondary">
                إلغاء
              </button>
            </div>
          </form>
        </div>
      )}

      {/* فلاتر البحث */}
      <div className="card mb-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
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
          <div>
            <label className="input-label">الموظف</label>
            <select
              value={filterEmployee}
              onChange={(e) => setFilterEmployee(e.target.value)}
              className="input-field"
            >
              <option value="">كل الموظفين</option>
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.fullName}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* جدول الحضور */}
      {isLoading ? (
        <div className="card flex items-center justify-center py-12">
          <div className="spinner w-8 h-8 border-4 border-primary-600 border-t-transparent" />
        </div>
      ) : records.length === 0 ? (
        <div className="card text-center py-12">
          <div className="text-5xl mb-4">📋</div>
          <p className="text-surface-500 text-lg">لا توجد سجلات حضور</p>
          <p className="text-surface-400 text-sm mt-1">اضغط "تسجيل حضور" للبدء</p>
        </div>
      ) : (
        <div className="table-container">
          <table>
            <thead className="table-header">
              <tr>
                <th>الموظف</th>
                <th>التاريخ</th>
                <th>وقت الحضور</th>
                <th>وقت الانصراف</th>
                <th>مدة العمل</th>
                <th>الحالة</th>
                <th>ملاحظات</th>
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
                    </div>
                  </td>
                  <td className="text-surface-600">
                    {new Date(record.date).toLocaleDateString('ar-SA')}
                  </td>
                  <td className="text-surface-600" dir="ltr">
                    {record.checkIn
                      ? new Date(record.checkIn).toLocaleTimeString('ar-SA', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })
                      : '—'}
                  </td>
                  <td className="text-surface-600" dir="ltr">
                    {record.checkOut
                      ? new Date(record.checkOut).toLocaleTimeString('ar-SA', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })
                      : '—'}
                  </td>
                  <td className="text-surface-600">
                    {calcDuration(record.checkIn, record.checkOut)}
                  </td>
                  <td>
                    <span className={STATUS_LABELS[record.status]?.class || 'badge-info'}>
                      {STATUS_LABELS[record.status]?.label || record.status}
                    </span>
                  </td>
                  <td className="text-surface-500 text-sm">{record.notes || '—'}</td>
                  <td>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => openEditForm(record)}
                        className="p-1.5 rounded-lg text-primary-600 hover:bg-primary-50 transition-colors"
                        title="تعديل"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                            d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                        </svg>
                      </button>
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