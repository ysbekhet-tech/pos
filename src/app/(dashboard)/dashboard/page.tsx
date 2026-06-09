'use client';

// ============================================
// صفحة لوحة التحكم الرئيسية - بيانات حقيقية
// ============================================

import { useEffect, useState, useCallback } from 'react';

interface UserInfo {
  fullName: string;
  companyName: string;
  branchName: string | null;
  role: string;
  employeeCode: string;
}

interface DayData {
  summary: {
    totalRevenue: number;
    totalSalesCount: number;
  };
  lowStock: Array<{ product_name: string; branch_name: string; quantity: number; min_stock: number }>;
  hr: { totalEmployees: number };
  recentSales: Array<{
    id: string;
    invoiceNumber: string;
    totalAmount: number;
    customerName: string;
    userName: string;
    branchName: string;
    createdAt: string;
  }>;
}

interface MonthData {
  summary: {
    totalRevenue: number;
    totalSalesCount: number;
  };
}

const formatCurrency = (n: number) =>
  n.toFixed(2) + ' ج.م';

export default function DashboardPage() {
  const [user, setUser] = useState<UserInfo | null>(null);
  const [dayData, setDayData] = useState<DayData | null>(null);
  const [monthData, setMonthData] = useState<MonthData | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    const token = localStorage.getItem('accessToken');
    if (!token) return;
    setLoading(true);
    try {
      const [dayRes, monthRes] = await Promise.all([
        fetch('/api/reports?period=1', { headers: { Authorization: `Bearer ${token}` } }),
        fetch('/api/reports?period=30', { headers: { Authorization: `Bearer ${token}` } }),
      ]);
      const [dayJson, monthJson] = await Promise.all([dayRes.json(), monthRes.json()]);
      if (dayJson.success) setDayData(dayJson.data);
      if (monthJson.success) setMonthData(monthJson.data);
    } catch (e) {
      console.error('خطأ في جلب بيانات لوحة التحكم:', e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const userData = localStorage.getItem('user');
    if (userData) {
      try { setUser(JSON.parse(userData)); } catch { /* تجاهل */ }
    }
    fetchData();
  }, [fetchData]);

  if (!user) return null;

  const todaySalesCount = dayData?.summary.totalSalesCount ?? 0;
  const todayRevenue = dayData?.summary.totalRevenue ?? 0;
  const monthRevenue = monthData?.summary.totalRevenue ?? 0;
  const lowStockCount = dayData?.lowStock.length ?? 0;
  const activeEmployees = dayData?.hr.totalEmployees ?? 0;
  const recentSales = dayData?.recentSales.slice(0, 5) ?? [];

  return (
    <div className="animate-fade-in space-y-6" dir="rtl">
      {/* رسالة الترحيب */}
      <div className="card">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 bg-success-100 rounded-2xl flex items-center justify-center flex-shrink-0">
            <svg className="w-7 h-7 text-success-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <div>
            <h1 className="text-xl font-bold text-surface-900">
              مرحباً، {user.fullName} 👋
            </h1>
            <p className="text-surface-500 text-sm mt-0.5">
              {user.branchName ? `${user.branchName} • ` : ''}{user.role} • كود: {user.employeeCode}
            </p>
          </div>
        </div>
      </div>

      {/* بطاقات إحصائية سريعة */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="card animate-pulse">
              <div className="h-16 bg-surface-100 rounded-lg" />
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="card text-center">
            <div className="text-3xl mb-2">🏪</div>
            <p className="text-2xl font-bold text-surface-900">
              {todaySalesCount}
            </p>
            <p className="text-sm text-surface-500 mt-1">مبيعات اليوم</p>
            <p className="text-xs text-success-600 mt-0.5">{formatCurrency(todayRevenue)}</p>
          </div>
          <div className="card text-center">
            <div className="text-3xl mb-2">💰</div>
            <p className="text-2xl font-bold text-success-600">{formatCurrency(monthRevenue)}</p>
            <p className="text-sm text-surface-500 mt-1">إيرادات الشهر</p>
          </div>
          <div className="card text-center">
            <div className="text-3xl mb-2">📦</div>
            <p className={`text-2xl font-bold ${lowStockCount > 0 ? 'text-warning-600' : 'text-surface-900'}`}>
              {lowStockCount}
            </p>
            <p className="text-sm text-surface-500 mt-1">منتجات منخفضة المخزون</p>
          </div>
          <div className="card text-center">
            <div className="text-3xl mb-2">👥</div>
            <p className="text-2xl font-bold text-surface-900">
              {activeEmployees}
            </p>
            <p className="text-sm text-surface-500 mt-1">موظفين نشطين</p>
          </div>
        </div>
      )}

      {/* تنبيه المخزون المنخفض */}
      {!loading && lowStockCount > 0 && (
        <div className="bg-warning-50 border border-warning-200 rounded-xl p-4 flex items-start gap-3">
          <span className="text-2xl flex-shrink-0">⚠️</span>
          <div>
            <p className="text-warning-800 font-semibold text-sm">
              تنبيه: {lowStockCount} منتج بمخزون منخفض
            </p>
            <div className="mt-2 space-y-1">
              {dayData?.lowStock.slice(0, 3).map((item, i) => (
                <p key={i} className="text-warning-700 text-xs">
                  • {item.product_name} — {item.branch_name}: الكمية {item.quantity} (الحد الأدنى {item.min_stock})
                </p>
              ))}
              {lowStockCount > 3 && (
                <p className="text-warning-600 text-xs">... و {lowStockCount - 3} منتج آخر</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* آخر 5 مبيعات */}
      <div className="card">
        <h2 className="text-lg font-bold text-surface-900 mb-4">🧾 آخر المبيعات اليوم</h2>
        {loading ? (
          <div className="flex items-center justify-center h-24">
            <div className="spinner w-8 h-8 border-4 border-primary-600 border-t-transparent" />
          </div>
        ) : recentSales.length === 0 ? (
          <div className="text-center py-8 text-surface-400">
            <p className="text-3xl mb-2">🧾</p>
            <p>لا توجد مبيعات اليوم حتى الآن</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-surface-200">
                  <th className="text-right py-2 px-3 text-surface-500 font-medium">رقم الفاتورة</th>
                  <th className="text-right py-2 px-3 text-surface-500 font-medium">العميل</th>
                  <th className="text-right py-2 px-3 text-surface-500 font-medium">الكاشير</th>
                  <th className="text-right py-2 px-3 text-surface-500 font-medium">الفرع</th>
                  <th className="text-right py-2 px-3 text-surface-500 font-medium">الإجمالي</th>
                  <th className="text-right py-2 px-3 text-surface-500 font-medium">الوقت</th>
                </tr>
              </thead>
              <tbody>
                {recentSales.map((sale) => (
                  <tr key={sale.id} className="border-b border-surface-100 hover:bg-surface-50 transition-colors">
                    <td className="py-2 px-3 font-mono text-xs text-primary-700 font-semibold">
                      {sale.invoiceNumber}
                    </td>
                    <td className="py-2 px-3 text-surface-700">{sale.customerName}</td>
                    <td className="py-2 px-3 text-surface-600">{sale.userName}</td>
                    <td className="py-2 px-3 text-surface-600">{sale.branchName}</td>
                    <td className="py-2 px-3 font-bold text-success-600">
                      {formatCurrency(sale.totalAmount)}
                    </td>
                    <td className="py-2 px-3 text-surface-500 text-xs">
                      {new Date(sale.createdAt).toLocaleTimeString('ar-EG', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
