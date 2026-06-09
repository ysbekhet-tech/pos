'use client';

// ============================================
// صفحة الإعداد الأولي للنظام
// تظهر مرة واحدة فقط عند أول فتح للنظام
// ينشئ فيها المدير الأول
// ============================================

import { useState } from 'react';

export default function SetupPage() {
  const [companyName, setCompanyName] = useState('');
  const [adminName, setAdminName] = useState('');
  const [employeeCode, setEmployeeCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setIsLoading(true);

    try {
      const response = await fetch('/api/auth/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyName,
          adminName,
          employeeCode,
          password,
          confirmPassword,
        }),
      });

      const data = await response.json();

      if (data.success) {
        localStorage.setItem('accessToken', data.data.accessToken);
        localStorage.setItem('refreshToken', data.data.refreshToken);
        localStorage.setItem('user', JSON.stringify(data.data.user));
        window.location.href = '/dashboard';
      } else {
        setErrorMessage(data.message);
      }
    } catch (error) {
      setErrorMessage('حدث خطأ في الاتصال بالخادم');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-900 via-primary-800 to-primary-950 flex items-center justify-center p-4 py-8">
      <div className="bg-white rounded-2xl shadow-modal p-8 w-full max-w-md animate-fade-in">
        
        {/* العنوان */}
        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-warning-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-warning-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.066 2.573c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.573 1.066c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.066-2.573c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          </div>
          <h1 className="text-2xl font-bold text-surface-900 mb-1">
            إعداد النظام
          </h1>
          <p className="text-surface-500 text-sm">
            مرحباً بك! هذه المرة الأولى لفتح النظام. أنشئ حساب المدير للبدء.
          </p>
        </div>

        {/* رسالة الخطأ */}
        {errorMessage && (
          <div className="bg-danger-50 border border-danger-200 rounded-lg p-3 mb-6 animate-fade-in">
            <div className="flex items-center gap-2">
              <svg className="w-5 h-5 text-danger-500 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <p className="text-danger-700 text-sm">{errorMessage}</p>
            </div>
          </div>
        )}

        {/* النموذج */}
        <form onSubmit={handleSubmit} className="space-y-4">
          
          {/* اسم الشركة */}
          <div>
            <label htmlFor="companyName" className="input-label">
              اسم الشركة <span className="text-danger-500">*</span>
            </label>
            <input
              id="companyName"
              type="text"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              className="input-field"
              placeholder="مثال: شركة النور التجارية"
              required
            />
          </div>

          {/* اسم المدير */}
          <div>
            <label htmlFor="adminName" className="input-label">
              اسم المدير <span className="text-danger-500">*</span>
            </label>
            <input
              id="adminName"
              type="text"
              value={adminName}
              onChange={(e) => setAdminName(e.target.value)}
              className="input-field"
              placeholder="مثال: أحمد محمد علي"
              required
            />
          </div>

          {/* كود الموظف */}
          <div>
            <label htmlFor="employeeCode" className="input-label">
              كود الموظف <span className="text-danger-500">*</span>
            </label>
            <input
              id="employeeCode"
              type="text"
              value={employeeCode}
              onChange={(e) => setEmployeeCode(e.target.value)}
              className="input-field"
              placeholder="مثال: 001"
              dir="ltr"
              required
            />
            <p className="text-xs text-surface-400 mt-1">هذا الكود ستستخدمه لتسجيل الدخول</p>
          </div>

          {/* كلمة المرور */}
          <div>
            <label htmlFor="password" className="input-label">
              كلمة المرور <span className="text-danger-500">*</span>
            </label>
            <div className="relative">
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="input-field"
                placeholder="٦ أحرف على الأقل"
                dir="ltr"
                required
                minLength={6}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-surface-400 hover:text-surface-600"
              >
                {showPassword ? (
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                  </svg>
                ) : (
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                  </svg>
                )}
              </button>
            </div>
          </div>

          {/* تأكيد كلمة المرور */}
          <div>
            <label htmlFor="confirmPassword" className="input-label">
              تأكيد كلمة المرور <span className="text-danger-500">*</span>
            </label>
            <input
              id="confirmPassword"
              type={showPassword ? 'text' : 'password'}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="input-field"
              placeholder="أعد كتابة كلمة المرور"
              dir="ltr"
              required
            />
          </div>

          {/* زر الإعداد */}
          <button
            type="submit"
            disabled={isLoading}
            className="btn-primary w-full py-3 text-base flex items-center justify-center gap-2 mt-6"
          >
            {isLoading ? (
              <>
                <div className="spinner border-white border-t-transparent" />
                <span>جاري إعداد النظام...</span>
              </>
            ) : (
              'بدء استخدام النظام'
            )}
          </button>
        </form>
      </div>
    </div>
  );
}