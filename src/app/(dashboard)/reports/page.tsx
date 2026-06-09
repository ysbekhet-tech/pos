'use client';

// ============================================
// صفحة التقارير الشاملة
// مع فلترة الفرع + تصدير PDF/CSV
// ============================================

/* eslint-disable @typescript-eslint/no-explicit-any */

import { useEffect, useState, useCallback } from 'react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  Legend,
} from 'recharts';

interface ReportData {
  period: number;
  summary: {
    totalRevenue: number;
    totalSalesCount: number;
    avgOrderValue: number;
    totalTax: number;
    totalDiscount: number;
    totalPurchases: number;
    totalPurchasesCount: number;
    totalReturns: number;
    totalReturnsCount: number;
    grossProfit: number;
    cogs: number;
    netProfit: number;
  };
  dailySales: Array<{ date: string; amount: number; count: number }>;
  topProducts: Array<{
    productId: string;
    productName: string;
    totalQuantity: number;
    totalAmount: number;
  }>;
  salesByCategory: Array<{ name: string; value: number }>;
  lowStock: Array<{
    product_name: string;
    sku: string;
    branch_name: string;
    quantity: number;
    min_stock: number;
  }>;
  hr: {
    totalEmployees: number;
    totalPayroll: number;
    totalAdvances: number;
    attendance: {
      present: number;
      absent: number;
      late: number;
      leave: number;
    };
  };
  recentSales: Array<{
    id: string;
    invoiceNumber: string;
    totalAmount: number;
    customerName: string;
    userName: string;
    branchName: string;
    itemsCount: number;
    createdAt: string;
  }>;
  salesByBranch: Array<{
    branchName: string;
    totalAmount: number;
    count: number;
  }>;
}

interface Branch {
  id: string;
  name: string;
  isMain: boolean;
}

const CHART_COLORS = ['#6366f1', '#22c55e', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4', '#ec4899'];

const formatNumber = (n: number) =>
  n.toFixed(2);

const formatCurrency = (n: number) => `${n.toFixed(2)} ج.م`;

// Tooltip formatter compatible with recharts types
const currencyFormatter = (value: any) => [formatCurrency(Number(value)), ''];
const salesFormatter = (value: any) => [formatCurrency(Number(value)), 'المبيعات'];

function StatCard({
  title,
  value,
  subtitle,
  icon,
  color,
}: {
  title: string;
  value: string;
  subtitle?: string;
  icon: string;
  color: string;
}) {
  return (
    <div className="card hover:shadow-md transition-shadow duration-200">
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <p className="text-sm text-surface-500 mb-1">{title}</p>
          <p className={`text-2xl font-bold ${color}`}>{value}</p>
          {subtitle && <p className="text-xs text-surface-400 mt-1">{subtitle}</p>}
        </div>
        <div className="w-12 h-12 rounded-xl flex items-center justify-center text-2xl flex-shrink-0 mr-3 bg-surface-100">
          {icon}
        </div>
      </div>
    </div>
  );
}

function LoadingState() {
  return (
    <div className="flex items-center justify-center h-64">
      <div className="text-center">
        <div className="spinner w-10 h-10 border-4 border-primary-600 border-t-transparent mx-auto mb-4" />
        <p className="text-surface-500">جاري تحميل التقارير...</p>
      </div>
    </div>
  );
}

export default function ReportsPage() {
  const [data, setData] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [period, setPeriod] = useState('30');
  const [branchId, setBranchId] = useState('');
  const [branches, setBranches] = useState<Branch[]>([]);
  const [activeTab, setActiveTab] = useState<'sales' | 'inventory' | 'hr' | 'profit'>('sales');

  const fetchBranches = useCallback(async () => {
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch('/api/branches', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (json.success) setBranches(json.data);
    } catch { /* تجاهل */ }
  }, []);

  const fetchReports = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const token = localStorage.getItem('accessToken');
      const params = new URLSearchParams({ period });
      if (branchId) params.set('branchId', branchId);
      const res = await fetch(`/api/reports?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (json.success) {
        setData(json.data);
      } else {
        setError(json.message || 'حدث خطأ في جلب البيانات');
      }
    } catch {
      setError('تعذر الاتصال بالخادم');
    } finally {
      setLoading(false);
    }
  }, [period, branchId]);

  useEffect(() => { fetchBranches(); }, [fetchBranches]);
  useEffect(() => { fetchReports(); }, [fetchReports]);

  const exportToCSV = () => {
    if (!data || !data.recentSales.length) return;
    const headers = ['رقم الفاتورة', 'العميل', 'الكاشير', 'الفرع', 'عدد المنتجات', 'الإجمالي', 'التاريخ'];
    const rows = data.recentSales.map((sale) => [
      sale.invoiceNumber,
      sale.customerName,
      sale.userName,
      sale.branchName,
      String(sale.itemsCount),
      sale.totalAmount.toFixed(2),
      new Date(sale.createdAt).toLocaleDateString('ar-EG'),
    ]);
    const csvContent = '\uFEFF' + [headers, ...rows].map((row) => row.map((cell) => `"${cell}"`).join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `تقرير-مبيعات-${new Date().toLocaleDateString('ar-EG')}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
  };

  if (error) {
    return (
      <div className="animate-fade-in">
        <style media="print">{`.no-print { display: none !important; } aside, header { display: none !important; }`}</style>
        <div className="bg-danger-50 border border-danger-200 rounded-xl p-6 text-center">
          <p className="text-4xl mb-3">⚠️</p>
          <p className="text-danger-700 font-semibold text-lg">{error}</p>
          <button onClick={fetchReports} className="btn-primary mt-4">إعادة المحاولة</button>
        </div>
      </div>
    );
  }

  return (
    <div className="animate-fade-in space-y-6" dir="rtl">
      <style media="print">{`
        .no-print { display: none !important; }
        aside, header { display: none !important; }
        main { padding: 8px !important; overflow: visible !important; }
        body { background: white !important; }
        .card { box-shadow: none !important; border: 1px solid #e2e8f0 !important; }
      `}</style>

      {/* رأس الصفحة */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 no-print">
        <div>
          <h1 className="text-2xl font-bold text-surface-900">📊 لوحة التقارير</h1>
          <p className="text-surface-500 text-sm mt-1">عرض شامل لأداء الشركة والإحصائيات</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {branches.length > 1 && (
            <select
              value={branchId}
              onChange={(e) => setBranchId(e.target.value)}
              className="input-field py-2 text-sm min-w-[140px]"
            >
              <option value="">كل الفروع</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}{b.isMain ? ' (رئيسي)' : ''}
                </option>
              ))}
            </select>
          )}
          <div className="flex items-center gap-1 bg-surface-100 rounded-xl p-1">
            {[
              { label: '٧ أيام', value: '7' },
              { label: '٣٠ يوم', value: '30' },
              { label: '٩٠ يوم', value: '90' },
              { label: 'سنة', value: '365' },
            ].map((p) => (
              <button
                key={p.value}
                onClick={() => setPeriod(p.value)}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all duration-200 ${
                  period === p.value ? 'bg-white text-primary-700 shadow-sm' : 'text-surface-500 hover:text-surface-700'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
          <button onClick={() => window.print()} className="btn-secondary py-2 px-3 text-sm flex items-center gap-1.5" title="طباعة PDF">
            🖨️ PDF
          </button>
          <button
            onClick={exportToCSV}
            disabled={!data || !data.recentSales.length}
            className="btn-secondary py-2 px-3 text-sm flex items-center gap-1.5 disabled:opacity-40"
            title="تصدير Excel"
          >
            📥 Excel
          </button>
        </div>
      </div>

      {/* عنوان الطباعة */}
      <div className="hidden print:block text-center mb-4">
        <h1 className="text-2xl font-bold">تقرير المبيعات — آخر {period} يوم</h1>
        <p className="text-xs text-surface-400">{new Date().toLocaleDateString('ar-EG', { year: 'numeric', month: 'long', day: 'numeric' })}</p>
      </div>

      {loading ? <LoadingState /> : data ? (
        <>
          {/* بطاقات الإحصائيات */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard title="إجمالي المبيعات" value={formatCurrency(data.summary.totalRevenue)} subtitle={`${data.summary.totalSalesCount} فاتورة`} icon="💰" color="text-success-600" />
            <StatCard title="إجمالي المشتريات" value={formatCurrency(data.summary.totalPurchases)} subtitle={`${data.summary.totalPurchasesCount} فاتورة`} icon="🛒" color="text-primary-600" />
            <StatCard
              title="صافي الربح"
              value={formatCurrency(data.summary.grossProfit)}
              subtitle={`هامش: ${data.summary.totalRevenue > 0 ? ((data.summary.grossProfit / data.summary.totalRevenue) * 100).toFixed(1) : 0}%`}
              icon="📈"
              color={data.summary.grossProfit >= 0 ? 'text-success-600' : 'text-danger-600'}
            />
            <StatCard title="متوسط قيمة الفاتورة" value={formatCurrency(data.summary.avgOrderValue)} subtitle={`${data.summary.totalReturnsCount} مرتجع`} icon="🧾" color="text-surface-800" />
          </div>

          {/* التبويبات */}
          <div className="flex gap-2 border-b border-surface-200 overflow-x-auto no-print">
            {[
              { key: 'sales', label: '📊 المبيعات' },
              { key: 'inventory', label: '📦 المخزون' },
              { key: 'hr', label: '👥 الموارد البشرية' },
              { key: 'profit', label: '💹 الأرباح' },
            ].map((tab) => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key as typeof activeTab)}
                className={`px-4 py-3 text-sm font-medium whitespace-nowrap border-b-2 transition-colors duration-200 ${
                  activeTab === tab.key ? 'border-primary-600 text-primary-700' : 'border-transparent text-surface-500 hover:text-surface-700'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* تبويب المبيعات */}
          {activeTab === 'sales' && (
            <div className="space-y-6">
              <div className="card">
                <h2 className="text-lg font-bold text-surface-900 mb-4">المبيعات اليومية - آخر {data.period} يوم</h2>
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={data.dailySales}>
                      <defs>
                        <linearGradient id="salesGradient" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                          <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                      <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748b' }} tickLine={false} axisLine={false} />
                      <YAxis tick={{ fontSize: 11, fill: '#64748b' }} tickLine={false} axisLine={false} tickFormatter={(v) => `${(v / 1000).toFixed(0)}ك`} />
                      <Tooltip formatter={salesFormatter} contentStyle={{ borderRadius: '12px', border: '1px solid #e2e8f0', fontSize: '13px', direction: 'rtl' }} />
                      <Area type="monotone" dataKey="amount" stroke="#6366f1" strokeWidth={2.5} fill="url(#salesGradient)" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="card">
                  <h2 className="text-lg font-bold text-surface-900 mb-4">🏆 أكثر المنتجات مبيعاً</h2>
                  {data.topProducts.length === 0 ? (
                    <div className="text-center py-8 text-surface-400"><p className="text-3xl mb-2">📦</p><p>لا توجد بيانات في هذه الفترة</p></div>
                  ) : (
                    <div className="space-y-3">
                      {data.topProducts.map((p, idx) => (
                        <div key={p.productId} className="flex items-center gap-3 p-3 rounded-xl bg-surface-50 hover:bg-surface-100 transition-colors">
                          <span className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold text-white flex-shrink-0" style={{ background: CHART_COLORS[idx % CHART_COLORS.length] }}>{idx + 1}</span>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-surface-800 truncate">{p.productName}</p>
                            <p className="text-xs text-surface-500">{p.totalQuantity} وحدة مباعة</p>
                          </div>
                          <span className="text-sm font-bold text-success-600 flex-shrink-0">{formatCurrency(p.totalAmount)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="card">
                  <h2 className="text-lg font-bold text-surface-900 mb-4">🗂️ المبيعات حسب التصنيف</h2>
                  {data.salesByCategory.length === 0 ? (
                    <div className="text-center py-8 text-surface-400"><p className="text-3xl mb-2">📊</p><p>لا توجد بيانات في هذه الفترة</p></div>
                  ) : (
                    <div className="h-56">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie data={data.salesByCategory} cx="50%" cy="50%" innerRadius={55} outerRadius={85} paddingAngle={3} dataKey="value">
                            {data.salesByCategory.map((_, index) => (
                              <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                            ))}
                          </Pie>
                          <Tooltip formatter={salesFormatter} contentStyle={{ borderRadius: '12px', fontSize: '13px', direction: 'rtl' }} />
                          <Legend iconType="circle" iconSize={10} formatter={(value) => <span style={{ fontSize: '12px', color: '#475569' }}>{value}</span>} />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>
              </div>

              {data.salesByBranch.length > 0 && (
                <div className="card">
                  <h2 className="text-lg font-bold text-surface-900 mb-4">🏪 المبيعات حسب الفرع</h2>
                  <div className="h-56">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={data.salesByBranch}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                        <XAxis dataKey="branchName" tick={{ fontSize: 12, fill: '#64748b' }} tickLine={false} axisLine={false} />
                        <YAxis tick={{ fontSize: 11, fill: '#64748b' }} tickLine={false} axisLine={false} tickFormatter={(v) => `${(v / 1000).toFixed(0)}ك`} />
                        <Tooltip formatter={salesFormatter} contentStyle={{ borderRadius: '12px', fontSize: '13px', direction: 'rtl' }} />
                        <Bar dataKey="totalAmount" fill="#6366f1" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}

              <div className="card">
                <h2 className="text-lg font-bold text-surface-900 mb-4">🧾 آخر الفواتير</h2>
                {data.recentSales.length === 0 ? (
                  <div className="text-center py-8 text-surface-400"><p className="text-3xl mb-2">🧾</p><p>لا توجد مبيعات حتى الآن</p></div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-surface-200">
                          {['رقم الفاتورة','العميل','الكاشير','الفرع','المنتجات','الإجمالي','التاريخ'].map((h) => (
                            <th key={h} className="text-right py-3 px-3 text-surface-500 font-medium whitespace-nowrap">{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {data.recentSales.map((sale) => (
                          <tr key={sale.id} className="border-b border-surface-100 hover:bg-surface-50 transition-colors">
                            <td className="py-3 px-3 font-mono text-xs text-primary-700">{sale.invoiceNumber}</td>
                            <td className="py-3 px-3 text-surface-700">{sale.customerName}</td>
                            <td className="py-3 px-3 text-surface-600">{sale.userName}</td>
                            <td className="py-3 px-3 text-surface-600">{sale.branchName}</td>
                            <td className="py-3 px-3 text-center"><span className="badge-info text-xs">{sale.itemsCount}</span></td>
                            <td className="py-3 px-3 font-bold text-success-600">{formatCurrency(sale.totalAmount)}</td>
                            <td className="py-3 px-3 text-surface-500 text-xs whitespace-nowrap">
                              {new Date(sale.createdAt).toLocaleDateString('ar-EG', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* تبويب المخزون */}
          {activeTab === 'inventory' && (
            <div className="space-y-6">
              <div className="card">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 bg-danger-100 rounded-xl flex items-center justify-center"><span className="text-xl">⚠️</span></div>
                  <div>
                    <h2 className="text-lg font-bold text-surface-900">المنتجات منخفضة المخزون</h2>
                    <p className="text-sm text-surface-500">منتجات وصلت أو تجاوزت الحد الأدنى</p>
                  </div>
                </div>
                {data.lowStock.length === 0 ? (
                  <div className="text-center py-12">
                    <p className="text-5xl mb-3">✅</p>
                    <p className="text-lg font-semibold text-success-700">المخزون في مستوى جيد</p>
                    <p className="text-surface-500 mt-1">لا توجد منتجات منخفضة المخزون حالياً</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-surface-200">
                          {['المنتج','الكود','الفرع','الكمية الحالية','الحد الأدنى','الحالة'].map((h) => (
                            <th key={h} className="text-right py-3 px-3 text-surface-500 font-medium">{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {data.lowStock.map((item, idx) => (
                          <tr key={idx} className="border-b border-surface-100 hover:bg-surface-50 transition-colors">
                            <td className="py-3 px-3 font-medium text-surface-800">{item.product_name}</td>
                            <td className="py-3 px-3 font-mono text-xs text-surface-500">{item.sku}</td>
                            <td className="py-3 px-3 text-surface-600">{item.branch_name}</td>
                            <td className="py-3 px-3"><span className={`font-bold text-base ${item.quantity === 0 ? 'text-danger-700' : 'text-warning-600'}`}>{item.quantity}</span></td>
                            <td className="py-3 px-3 text-surface-500">{item.min_stock}</td>
                            <td className="py-3 px-3">{item.quantity === 0 ? <span className="badge-danger text-xs">نفد</span> : <span className="badge-warning text-xs">منخفض</span>}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* تبويب الموارد البشرية */}
          {activeTab === 'hr' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <StatCard title="إجمالي الموظفين النشطين" value={`${data.hr.totalEmployees} موظف`} icon="👥" color="text-primary-700" />
                <StatCard title="إجمالي الرواتب المدفوعة" value={formatCurrency(data.hr.totalPayroll)} icon="💵" color="text-success-600" />
                <StatCard title="السلف القائمة" value={formatCurrency(data.hr.totalAdvances)} icon="💳" color="text-warning-600" />
              </div>
              <div className="card">
                <h2 className="text-lg font-bold text-surface-900 mb-4">🕐 ملخص الحضور - آخر {data.period} يوم</h2>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  {[
                    { label: 'حاضر', value: data.hr.attendance.present, color: 'text-success-600', bg: 'bg-success-50', icon: '✅' },
                    { label: 'غائب', value: data.hr.attendance.absent, color: 'text-danger-600', bg: 'bg-danger-50', icon: '❌' },
                    { label: 'متأخر', value: data.hr.attendance.late, color: 'text-warning-600', bg: 'bg-warning-50', icon: '⏰' },
                    { label: 'إجازة', value: data.hr.attendance.leave, color: 'text-primary-600', bg: 'bg-primary-50', icon: '📅' },
                  ].map((item) => (
                    <div key={item.label} className={`${item.bg} rounded-xl p-4 text-center`}>
                      <p className="text-2xl mb-1">{item.icon}</p>
                      <p className={`text-2xl font-bold ${item.color}`}>{item.value}</p>
                      <p className="text-sm text-surface-500 mt-1">{item.label}</p>
                    </div>
                  ))}
                </div>
                <div className="mt-6 h-48">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={[
                          { name: 'حاضر', value: data.hr.attendance.present },
                          { name: 'غائب', value: data.hr.attendance.absent },
                          { name: 'متأخر', value: data.hr.attendance.late },
                          { name: 'إجازة', value: data.hr.attendance.leave },
                        ].filter((d) => d.value > 0)}
                        cx="50%" cy="50%" innerRadius={40} outerRadius={70} paddingAngle={3} dataKey="value"
                      >
                        {['#22c55e', '#ef4444', '#f59e0b', '#6366f1'].map((color, index) => (
                          <Cell key={index} fill={color} />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={{ borderRadius: '12px', fontSize: '13px', direction: 'rtl' }} />
                      <Legend iconType="circle" iconSize={10} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          )}

          {/* تبويب الأرباح */}
          {activeTab === 'profit' && (
            <div className="space-y-6">
              <div className="card">
                <h2 className="text-lg font-bold text-surface-900 mb-6">💹 ملخص الأرباح والخسائر</h2>
                <div className="space-y-4">
                  {[
                    { label: 'إجمالي الإيرادات', value: data.summary.totalRevenue, color: 'text-success-600', bg: 'bg-success-50', icon: '📈' },
                    { label: 'تكلفة البضاعة المباعة', value: data.summary.cogs, color: 'text-danger-600', bg: 'bg-danger-50', icon: '📦' },
                    { label: 'إجمالي الخصومات', value: data.summary.totalDiscount, color: 'text-warning-600', bg: 'bg-warning-50', icon: '🏷️' },
                    { label: 'إجمالي الضرائب', value: data.summary.totalTax, color: 'text-primary-600', bg: 'bg-primary-50', icon: '🏛️' },
                    { label: 'إجمالي المرتجعات', value: data.summary.totalReturns, color: 'text-danger-600', bg: 'bg-danger-50', icon: '↩️' },
                  ].map((item) => (
                    <div key={item.label} className={`${item.bg} rounded-xl p-4 flex justify-between items-center`}>
                      <div className="flex items-center gap-3">
                        <span className="text-xl">{item.icon}</span>
                        <span className="font-medium text-surface-700">{item.label}</span>
                      </div>
                      <span className={`font-bold text-lg ${item.color}`}>{formatCurrency(item.value)}</span>
                    </div>
                  ))}
                  <div className="border-t-2 border-surface-200 pt-4">
                    <div className={`rounded-xl p-5 flex justify-between items-center ${data.summary.grossProfit >= 0 ? 'bg-success-100 border-2 border-success-300' : 'bg-danger-100 border-2 border-danger-300'}`}>
                      <div className="flex items-center gap-3">
                        <span className="text-2xl">{data.summary.grossProfit >= 0 ? '✅' : '❌'}</span>
                        <span className="font-bold text-lg text-surface-800">صافي الربح الإجمالي</span>
                      </div>
                      <span className={`font-black text-2xl ${data.summary.grossProfit >= 0 ? 'text-success-700' : 'text-danger-700'}`}>
                        {formatCurrency(data.summary.grossProfit)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="card">
                <h2 className="text-lg font-bold text-surface-900 mb-4">📊 مقارنة الإيرادات والتكاليف</h2>
                <div className="h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={[
                      { name: 'الإيرادات', value: data.summary.totalRevenue },
                      { name: 'تكلفة البضاعة', value: data.summary.cogs },
                      { name: 'المشتريات', value: data.summary.totalPurchases },
                      { name: 'المرتجعات', value: data.summary.totalReturns },
                    ]}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                      <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#64748b' }} tickLine={false} axisLine={false} />
                      <YAxis tick={{ fontSize: 11, fill: '#64748b' }} tickLine={false} axisLine={false} tickFormatter={(v) => `${(v / 1000).toFixed(0)}ك`} />
                      <Tooltip formatter={currencyFormatter} contentStyle={{ borderRadius: '12px', fontSize: '13px', direction: 'rtl' }} />
                      <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                        {['#22c55e', '#ef4444', '#6366f1', '#f59e0b'].map((color, index) => (
                          <Cell key={index} fill={color} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          )}
        </>
      ) : null}
    </div>
  );
}
