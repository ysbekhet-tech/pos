'use client';

// ============================================
// الشريط العلوي مع مؤشر حالة الاتصال
// ============================================

import { useState } from 'react';
import { useOffline } from '@/hooks/useOffline';
import NotificationBell from './NotificationBell';

interface UserInfo {
  fullName: string;
  role: string;
  companyName: string;
  branchName: string | null;
  employeeCode: string;
  position?: string;
}

interface TopBarProps {
  user: UserInfo;
  onLogout: () => void;
}

export default function TopBar({ user, onLogout }: TopBarProps) {
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showSyncInfo, setShowSyncInfo] = useState(false);
  const offline = useOffline();

  return (
    <header className="h-16 bg-white border-b border-surface-200 px-6 flex items-center justify-between flex-shrink-0">
      
      {/* الجانب الأيمن */}
      <div className="flex items-center gap-3">
        <div className="text-sm">
          <p className="font-bold text-surface-900">{user.companyName}</p>
          {user.branchName && (
            <p className="text-xs text-surface-500">الفرع: {user.branchName}</p>
          )}
        </div>
      </div>

      {/* الجانب الأيسر */}
      <div className="flex items-center gap-3">
        
        {/* جرس الإشعارات */}
        <NotificationBell />
        {/* مؤشر حالة الاتصال */}
        <div
          className="relative flex items-center gap-1.5 px-2.5 py-1 rounded-full cursor-pointer transition-colors"
          onClick={() => setShowSyncInfo(!showSyncInfo)}
          title={offline.isOnline ? 'متصل بالإنترنت' : 'غير متصل - وضع العمل بدون إنترنت'}
        >
          {offline.isSyncing ? (
            // جاري المزامنة
            <>
              <div className="w-2.5 h-2.5 bg-warning-500 rounded-full animate-pulse" />
              <span className="text-xs text-warning-700 font-medium">جاري المزامنة...</span>
            </>
          ) : offline.isOnline ? (
            // متصل
            <>
              <div className="w-2.5 h-2.5 bg-success-500 rounded-full" />
              <span className="text-xs text-success-700 font-medium">متصل</span>
            </>
          ) : (
            // غير متصل
            <>
              <div className="w-2.5 h-2.5 bg-danger-500 rounded-full animate-pulse" />
              <span className="text-xs text-danger-700 font-medium">غير متصل</span>
            </>
          )}

          {/* نقطة تحذير إذا يوجد عمليات معلّقة */}
          {offline.pendingCount > 0 && (
            <span className="bg-warning-500 text-white text-xs w-5 h-5 rounded-full flex items-center justify-center font-bold">
              {offline.pendingCount > 9 ? '٩+' : offline.pendingCount}
            </span>
          )}
        </div>

        {/* نافذة معلومات المزامنة */}
        {showSyncInfo && (
          <>
            <div className="fixed inset-0 z-40" onClick={() => setShowSyncInfo(false)} />
            <div className="absolute left-0 top-full mt-1 w-72 bg-white rounded-xl shadow-modal border border-surface-100 py-3 px-4 z-50 animate-fade-in">
              <h3 className="text-sm font-bold text-surface-900 mb-3">حالة المزامنة</h3>
              
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-surface-500">حالة الاتصال</span>
                  <span className={offline.isOnline ? 'text-success-600 font-medium' : 'text-danger-600 font-medium'}>
                    {offline.isOnline ? 'متصل' : 'غير متصل'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-surface-500">عمليات معلّقة</span>
                  <span className="font-medium text-surface-900">{offline.pendingCount}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-surface-500">آخر مزامنة</span>
                  <span className="font-medium text-surface-900" dir="ltr">
                    {offline.lastSyncAt
                      ? new Date(offline.lastSyncAt).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })
                      : 'لم تُجرَ بعد'}
                  </span>
                </div>
              </div>

              {offline.isOnline && offline.pendingCount > 0 && (
                <button
                  onClick={() => { offline.syncNow(); setShowSyncInfo(false); }}
                  className="w-full mt-3 btn-primary text-sm py-2"
                >
                  مزامنة الآن
                </button>
              )}

              {offline.syncError && (
                <p className="mt-2 text-xs text-danger-600">{offline.syncError}</p>
              )}
            </div>
          </>
        )}

        {/* معلومات المستخدم */}
        <div className="relative">
          <button
            onClick={() => setShowUserMenu(!showUserMenu)}
            className="flex items-center gap-3 px-3 py-1.5 rounded-lg hover:bg-surface-50 transition-colors"
          >
            <div className="w-8 h-8 bg-primary-100 rounded-full flex items-center justify-center">
              <span className="text-sm font-bold text-primary-700">
                {user.fullName.charAt(0)}
              </span>
            </div>
            <div className="text-right">
              <p className="text-sm font-medium text-surface-900">{user.fullName}</p>
              <p className="text-xs text-surface-500">{user.role} • {user.employeeCode}</p>
            </div>
            <svg className="w-4 h-4 text-surface-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </button>

          {showUserMenu && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setShowUserMenu(false)} />
              <div className="absolute left-0 top-full mt-1 w-56 bg-white rounded-xl shadow-modal border border-surface-100 py-2 z-50 animate-fade-in">
                <div className="px-4 py-3 border-b border-surface-100">
                  <p className="text-sm font-bold text-surface-900">{user.fullName}</p>
                  <p className="text-xs text-surface-500">{user.position || user.role}</p>
                  <p className="text-xs text-surface-400 mt-1">كود: {user.employeeCode}</p>
                </div>
                <button
                  onClick={() => { setShowUserMenu(false); onLogout(); }}
                  className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-danger-600 hover:bg-danger-50 transition-colors"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                  </svg>
                  <span>تسجيل الخروج</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
}