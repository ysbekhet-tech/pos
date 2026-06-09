'use client';

// ============================================
// التخطيط العام للوحة التحكم
// ============================================

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Sidebar from '@/components/layout/Sidebar';
import TopBar from '@/components/layout/TopBar';
import { refreshAccessToken, isTokenExpiringSoon } from '@/lib/auth/refreshToken';

interface UserInfo {
  fullName: string;
  email: string;
  companyName: string;
  role: string;
  branchId: string | null;
  branchName: string | null;
  employeeCode: string;
  position?: string;
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [user, setUser] = useState<UserInfo | null>(null);

  useEffect(() => {
    // التحقق من تسجيل الدخول
    const userData = localStorage.getItem('user');
    const token = localStorage.getItem('accessToken');

    if (!userData || !token) {
      router.push('/login');
      return;
    }

    try {
      setUser(JSON.parse(userData));
    } catch {
      router.push('/login');
    }
  }, [router]);

  // تجديد الـ token كل 30 دقيقة
  useEffect(() => {
    const interval = setInterval(async () => {
      const token = localStorage.getItem('accessToken');
      if (!token) return;
      if (isTokenExpiringSoon(token)) {
        await refreshAccessToken();
      }
    }, 30 * 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  // دالة تسجيل الخروج
  const handleLogout = () => {
    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
    localStorage.removeItem('user');
    router.push('/login');
  };

  // شاشة التحميل
  if (!user) {
    return (
      <div className="min-h-screen bg-surface-50 flex items-center justify-center">
        <div className="text-center">
          <div className="spinner w-10 h-10 border-4 border-primary-600 border-t-transparent mx-auto mb-4" />
          <p className="text-surface-500">جاري التحميل...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen flex overflow-hidden bg-surface-50" dir="rtl">
      {/* القائمة الجانبية */}
      <Sidebar />

      {/* المحتوى الرئيسي */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* الشريط العلوي */}
        <TopBar user={user} onLogout={handleLogout} />

        {/* محتوى الصفحة */}
        <main className="flex-1 overflow-y-auto p-6">
          {children}
        </main>
      </div>
    </div>
  );
}