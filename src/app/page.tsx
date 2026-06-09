'use client';

// ============================================
// الصفحة الرئيسية الذكية
// تتحقق تلقائياً:
// ١. إذا النظام لم يُعد بعد ← صفحة الإعداد
// ٢. إذا مستخدم مسجل دخول ← لوحة التحكم
// ٣. إذا لا ← صفحة تسجيل الدخول
// ============================================

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

export default function HomePage() {
  const [isChecking, setIsChecking] = useState(true);
  const router = useRouter();

  useEffect(() => {
    let mounted = true;

    const checkSystem = async () => {
      try {
        // التحقق: هل النظام مُعد أم لا؟
        const setupResponse = await fetch('/api/auth/setup');
        
        if (!setupResponse.ok) {
          throw new Error('فشل التحقق من حالة النظام');
        }

        const setupData = await setupResponse.json();

        if (setupData.success && !setupData.data.isSetup) {
          // النظام لم يُعد بعد → صفحة الإعداد
          if (mounted) router.replace('/setup');
          return;
        }

        // النظام مُعد → تحقق من تسجيل الدخول
        const token = localStorage.getItem('accessToken');
        if (token) {
          if (mounted) router.replace('/dashboard');
        } else {
          if (mounted) router.replace('/login');
        }
      } catch (error) {
        // في حالة خطأ، اذهب لصفحة الدخول
        console.error('Error checking system state:', error);
        if (mounted) router.replace('/login');
      } finally {
        if (mounted) {
          setIsChecking(false);
        }
      }
    };

    checkSystem();

    return () => {
      mounted = false;
    };
  }, [router]);

  if (isChecking) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-primary-900 via-primary-800 to-primary-950 flex items-center justify-center">
        <div className="text-center">
          <div className="spinner w-10 h-10 border-4 border-white border-t-transparent mx-auto mb-4" />
          <p className="text-white text-lg">جاري التحميل...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-900 via-primary-800 to-primary-950 flex items-center justify-center">
      <div className="text-center">
        <div className="spinner w-10 h-10 border-4 border-white border-t-transparent mx-auto mb-4" />
        <p className="text-white text-lg">جارٍ إعادة التوجيه…</p>
      </div>
    </div>
  );
}
