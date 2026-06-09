'use client';

import { useState, useEffect } from 'react';

interface Employee {
  id: string;
  fullName: string;
  employeeNumber: string;
}

interface QuickCheckinModalProps {
  isOpen: boolean;
  onClose: () => void;
  branchId?: string;
}

export default function QuickCheckinModal({ isOpen, onClose, branchId }: QuickCheckinModalProps) {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [message, setMessage] = useState('');
  const [currentStatus, setCurrentStatus] = useState<{
    hasCheckedIn: boolean;
    hasCheckedOut: boolean;
    checkInTime: string | null;
    checkOutTime: string | null;
  } | null>(null);

  const token = typeof window !== 'undefined' ? localStorage.getItem('accessToken') : '';

  // جلب الموظفين
  useEffect(() => {
    if (!isOpen) return;

    const fetchEmployees = async () => {
      try {
        const res = await fetch('/api/employees', {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json();
        if (data.success) {
          setEmployees(data.data.filter((e: any) => e.isActive));
        }
      } catch {}
    };

    fetchEmployees();
  }, [isOpen, token]);

  // جلب الحالة الحالية للموظف
  useEffect(() => {
    if (!selectedEmployee) {
      setCurrentStatus(null);
      return;
    }

    const fetchStatus = async () => {
      try {
        const res = await fetch(`/api/attendance/quick-checkin?employeeId=${selectedEmployee.id}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json();
        if (data.success) {
          setCurrentStatus(data.data);
        }
      } catch {}
    };

    fetchStatus();
  }, [selectedEmployee, token]);

  const handleQuickCheckin = async () => {
    if (!selectedEmployee) return;

    setStatus('loading');
    setMessage('');

    try {
      const res = await fetch('/api/attendance/quick-checkin', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          employeeId: selectedEmployee.id,
          branchId,
        }),
      });

      const data = await res.json();

      if (data.success) {
        setStatus('success');
        setMessage(data.message);

        // إعادة تحميل الحالة
        setTimeout(async () => {
          const statusRes = await fetch(`/api/attendance/quick-checkin?employeeId=${selectedEmployee.id}`, {
            headers: { Authorization: `Bearer ${token}` },
          });
          const statusData = await statusRes.json();
          if (statusData.success) {
            setCurrentStatus(statusData.data);
          }
          setStatus('idle');
        }, 1500);
      } else {
        setStatus('error');
        setMessage(data.message);
      }
    } catch (error) {
      setStatus('error');
      setMessage('حدث خطأ في الاتصال بالخادم');
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md animate-fade-in">
        <div className="p-6">
          {/* رأس المودال */}
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-lg font-bold text-surface-900">تسجيل دخول/خروج سريع</h2>
              <p className="text-sm text-surface-500 mt-1">اختر موظف لتسجيل حضوره</p>
            </div>
            <button
              onClick={onClose}
              className="text-surface-400 hover:text-surface-600 transition-colors"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* قائمة الموظفين */}
          <div className="mb-6">
            <label className="input-label block mb-2">الموظف <span className="text-danger-500">*</span></label>
            <div className="relative">
              <select
                value={selectedEmployee?.id || ''}
                onChange={(e) => {
                  const emp = employees.find((em) => em.id === e.target.value);
                  setSelectedEmployee(emp || null);
                }}
                className="input-field w-full"
              >
                <option value="">اختر موظف...</option>
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.fullName} ({emp.employeeNumber})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* عرض الحالة الحالية */}
          {selectedEmployee && currentStatus && (
            <div className="mb-6 bg-surface-50 rounded-lg p-4">
              <div className="grid grid-cols-2 gap-4">
                {/* وقت الحضور */}
                <div className="text-center">
                  <p className="text-xs text-surface-600 mb-2 font-medium">وقت الحضور</p>
                  <div className="text-sm font-semibold">
                    {currentStatus.hasCheckedIn ? (
                      <span className="text-success-600">
                        ✓ {currentStatus.checkInTime}
                      </span>
                    ) : (
                      <span className="text-surface-400">✗ لم يدخل</span>
                    )}
                  </div>
                </div>
                {/* وقت الانصراف */}
                <div className="text-center">
                  <p className="text-xs text-surface-600 mb-2 font-medium">وقت الانصراف</p>
                  <div className="text-sm font-semibold">
                    {currentStatus.hasCheckedOut ? (
                      <span className="text-success-600">
                        ✓ {currentStatus.checkOutTime}
                      </span>
                    ) : (
                      <span className="text-surface-400">✗ لم يخرج</span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* الرسائل */}
          {message && (
            <div
              className={`mb-4 rounded-lg p-3 text-sm ${
                status === 'success'
                  ? 'bg-success-50 text-success-700 border border-success-200'
                  : status === 'error'
                    ? 'bg-danger-50 text-danger-700 border border-danger-200'
                    : 'bg-info-50 text-info-700 border border-info-200'
              }`}
            >
              {message}
            </div>
          )}

          {/* الأزرار */}
          <div className="flex items-center gap-3">
            <button
              onClick={handleQuickCheckin}
              disabled={!selectedEmployee || status === 'loading'}
              className="btn-primary flex-1 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {status === 'loading' ? (
                <>
                  <div className="spinner border-white border-t-transparent w-4 h-4" />
                  <span>جاري المعالجة...</span>
                </>
              ) : (
                <>
                  {currentStatus?.hasCheckedIn && !currentStatus?.hasCheckedOut ? (
                    <>
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"
                        />
                      </svg>
                      <span>تسجيل خروج</span>
                    </>
                  ) : (
                    <>
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M11 16l-4-4m0 0l4-4m-4 4h14m-5 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"
                        />
                      </svg>
                      <span>تسجيل دخول</span>
                    </>
                  )}
                </>
              )}
            </button>
            <button onClick={onClose} className="btn-secondary">
              إلغاء
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
