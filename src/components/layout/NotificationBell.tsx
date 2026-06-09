'use client';

// ============================================
// مكون الإشعارات - جرس مع badge وقائمة منسدلة
// ============================================

import { useState, useEffect, useCallback } from 'react';

interface Notification {
  id: string;
  type: 'low_stock' | 'info';
  title: string;
  message: string;
  icon: string;
}

export default function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchNotifications = useCallback(async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('accessToken');
      if (!token) return;

      const res = await fetch('/api/reports?period=30', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (!json.success) return;

      const items: Notification[] = [];

      // إشعارات المخزون المنخفض
      const lowStock: Array<{ product_name: string; quantity: number; min_stock: number; branch_name: string }> =
        json.data?.lowStock || [];

      lowStock.forEach((item, idx) => {
        items.push({
          id: `low-stock-${idx}`,
          type: 'low_stock',
          title: 'مخزون منخفض',
          message: `${item.product_name} — ${item.branch_name}: ${item.quantity} وحدة (الحد الأدنى ${item.min_stock})`,
          icon: item.quantity === 0 ? '🔴' : '🟡',
        });
      });

      setNotifications(items);
    } catch (e) {
      console.error('خطأ في جلب الإشعارات:', e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchNotifications();
    // تحديث كل 5 دقائق
    const interval = setInterval(fetchNotifications, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, [fetchNotifications]);

  const count = notifications.length;

  return (
    <div className="relative">
      {/* زر الجرس */}
      <button
        onClick={() => { setOpen((p) => !p); if (!open) fetchNotifications(); }}
        className="relative w-9 h-9 rounded-lg flex items-center justify-center hover:bg-surface-100 transition-colors"
        title="الإشعارات"
        aria-label="الإشعارات"
      >
        <svg className="w-5 h-5 text-surface-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
        </svg>
        {count > 0 && (
          <span className="absolute -top-0.5 -left-0.5 min-w-[18px] h-[18px] bg-danger-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center px-1">
            {count > 9 ? '٩+' : count}
          </span>
        )}
      </button>

      {/* قائمة الإشعارات */}
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute left-0 top-full mt-2 w-80 bg-white rounded-xl shadow-modal border border-surface-100 z-50 animate-fade-in overflow-hidden" dir="rtl">
            {/* رأس القائمة */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-surface-100">
              <h3 className="text-sm font-bold text-surface-900">الإشعارات</h3>
              <div className="flex items-center gap-2">
                {count > 0 && (
                  <span className="badge-danger text-xs">{count}</span>
                )}
                <button
                  onClick={fetchNotifications}
                  disabled={loading}
                  className="text-xs text-primary-600 hover:text-primary-700 font-medium"
                >
                  {loading ? '...' : 'تحديث'}
                </button>
              </div>
            </div>

            {/* قائمة الإشعارات */}
            <div className="max-h-72 overflow-y-auto">
              {loading && notifications.length === 0 ? (
                <div className="flex items-center justify-center py-8">
                  <div className="spinner w-6 h-6 border-2 border-primary-600 border-t-transparent" />
                </div>
              ) : notifications.length === 0 ? (
                <div className="text-center py-10 text-surface-400">
                  <p className="text-3xl mb-2">🔔</p>
                  <p className="text-sm">لا توجد إشعارات جديدة</p>
                </div>
              ) : (
                <div>
                  {notifications.map((n) => (
                    <div
                      key={n.id}
                      className="flex items-start gap-3 px-4 py-3 hover:bg-surface-50 border-b border-surface-50 last:border-0 transition-colors"
                    >
                      <span className="text-lg flex-shrink-0 mt-0.5">{n.icon}</span>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-semibold text-surface-800">{n.title}</p>
                        <p className="text-xs text-surface-500 mt-0.5 leading-relaxed">{n.message}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* تذييل */}
            {notifications.length > 0 && (
              <div className="px-4 py-2.5 border-t border-surface-100 text-center">
                <a href="/reports" className="text-xs text-primary-600 hover:text-primary-700 font-medium">
                  عرض تقرير المخزون الكامل ←
                </a>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
