'use client';

// ============================================
// القائمة الجانبية للوحة التحكم
// تظهر في كل صفحات لوحة التحكم
// تحتوي على كل الأقسام والروابط
// ============================================

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

// نوع عنصر القائمة
interface MenuItem {
  id: string;
  label: string;
  icon: string;
  href: string;
  badge?: string;
}

// عناصر القائمة الرئيسية
const mainMenuItems: MenuItem[] = [
  { id: 'dashboard', label: 'لوحة التحكم', icon: '📊', href: '/dashboard' },
  { id: 'pos', label: 'نقاط البيع', icon: '🏪', href: '/pos' },
  { id: 'sales', label: 'المبيعات', icon: '💰', href: '/sales' },
  { id: 'purchases', label: 'المشتريات', icon: '🛒', href: '/purchases' },
  { id: 'returns', label: 'المرتجعات', icon: '↩️', href: '/returns' },
];

// عناصر قائمة المخزون
const inventoryMenuItems: MenuItem[] = [
  { id: 'products', label: 'المنتجات', icon: '📦', href: '/products' },
  { id: 'categories', label: 'التصنيفات', icon: '📁', href: '/categories' },
  { id: 'inventory', label: 'المخزون', icon: '📋', href: '/inventory' },
];

// عناصر قائمة الأشخاص
const peopleMenuItems: MenuItem[] = [
  { id: 'customers', label: 'العملاء', icon: '👥', href: '/customers' },
  { id: 'suppliers', label: 'الموردين', icon: '🚚', href: '/suppliers' },
  { id: 'employees', label: 'الموظفين', icon: '🧑‍💼', href: '/employees' },
  { id: 'attendance', label: 'الحضور', icon: '⏰', href: '/attendance' },
  { id: 'payroll', label: 'الرواتب', icon: '💳', href: '/payroll' },
  { id: 'salary-advances', label: 'السلف', icon: '💸', href: '/salary-advances' },
];

// عناصر القائمة المالية
const financeMenuItems: MenuItem[] = [
  { id: 'treasury', label: 'الخزائن والبنوك', icon: '🏦', href: '/treasury' },
  { id: 'expenses', label: 'المصروفات', icon: '💸', href: '/expenses' },
  { id: 'cheques', label: 'الشيكات', icon: '🏧', href: '/cheques' },
  { id: 'payment-methods', label: 'طرق الدفع', icon: '💳', href: '/payment-methods' },
];

// عناصر قائمة الإدارة
const adminMenuItems: MenuItem[] = [
  { id: 'branches', label: 'الفروع', icon: '🏢', href: '/branches' },
  { id: 'users', label: 'المستخدمين', icon: '🔐', href: '/users' },
  { id: 'roles', label: 'الأدوار', icon: '🛡️', href: '/roles' },
  { id: 'reports', label: 'التقارير', icon: '📈', href: '/reports' },
  { id: 'audit-logs', label: 'سجل المراجعة', icon: '📝', href: '/audit-logs' },
  { id: 'settings', label: 'الإعدادات', icon: '⚙️', href: '/settings' },
];

// مكون قسم القائمة
function MenuSection({
  title,
  items,
  isOpen,
  onToggle,
  pathname,
}: {
  title: string;
  items: MenuItem[];
  isOpen: boolean;
  onToggle: () => void;
  pathname: string;
}) {
  const isActive = items.some((item) => pathname === item.href || pathname.startsWith(item.href + '/'));

  return (
    <div>
      <button
        onClick={onToggle}
        className={`w-full flex items-center justify-between px-4 py-2.5 text-sm transition-colors duration-200 ${
          isActive
            ? 'text-primary-700 bg-primary-50'
            : 'text-surface-600 hover:text-surface-900 hover:bg-surface-50'
        }`}
      >
        <span className="font-medium">{title}</span>
        <svg
          className={`w-4 h-4 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>
      
      {isOpen && (
        <div className="space-y-0.5 mr-4 border-r-2 border-surface-200 pr-3">
          {items.map((item) => {
            const isItemActive = pathname === item.href;
            return (
              <Link
                key={item.id}
                href={item.href}
                className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-all duration-200 ${
                  isItemActive
                    ? 'bg-primary-100 text-primary-700 font-medium'
                    : 'text-surface-600 hover:bg-surface-50 hover:text-surface-900'
                }`}
              >
                <span className="text-base">{item.icon}</span>
                <span className="flex-1">{item.label}</span>
                {item.badge && (
                  <span className="bg-danger-500 text-white text-xs px-1.5 py-0.5 rounded-full">
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function Sidebar() {
  const pathname = usePathname();
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    main: true,
    finance: true,
    inventory: false,
    people: false,
    admin: false,
  });

  const toggleSection = (section: string) => {
    setOpenSections((prev) => ({
      ...prev,
      [section]: !prev[section],
    }));
  };

  return (
    <aside className="w-64 bg-white border-l border-surface-200 h-screen overflow-y-auto scrollbar-hidden flex flex-col">
      
      {/* شعار النظام */}
      <div className="p-4 border-b border-surface-100">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-primary-100 rounded-xl flex items-center justify-center flex-shrink-0">
            <svg className="w-5 h-5 text-primary-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
            </svg>
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-surface-900 truncate">نظام POS</h2>
            <p className="text-xs text-surface-400 truncate">إدارة متكاملة</p>
          </div>
        </div>
      </div>

      {/* عناصر القائمة */}
      <nav className="flex-1 p-3 space-y-1">
        
        {/* القسم الرئيسي - بدون collapsible */}
        {mainMenuItems.map((item) => {
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.id}
              href={item.href}
              className={`flex items-center gap-3 px-4 py-2.5 rounded-lg text-sm transition-all duration-200 ${
                isActive
                  ? 'bg-primary-100 text-primary-700 font-medium'
                  : 'text-surface-600 hover:bg-surface-50 hover:text-surface-900'
              }`}
            >
              <span className="text-base">{item.icon}</span>
              <span>{item.label}</span>
            </Link>
          );
        })}

        {/* فاصل */}
        <div className="my-2 border-t border-surface-100" />

        {/* القسم المالي */}
        <MenuSection
          title="المالية والحسابات"
          items={financeMenuItems}
          isOpen={openSections.finance}
          onToggle={() => toggleSection('finance')}
          pathname={pathname}
        />

        {/* فاصل */}
        <div className="my-2 border-t border-surface-100" />

        {/* قسم المخزون */}
        <MenuSection
          title="المخزون"
          items={inventoryMenuItems}
          isOpen={openSections.inventory}
          onToggle={() => toggleSection('inventory')}
          pathname={pathname}
        />

        {/* فاصل */}
        <div className="my-2 border-t border-surface-100" />

        {/* قسم الأشخاص */}
        <MenuSection
          title="الأشخاص"
          items={peopleMenuItems}
          isOpen={openSections.people}
          onToggle={() => toggleSection('people')}
          pathname={pathname}
        />

        {/* فاصل */}
        <div className="my-2 border-t border-surface-100" />

        {/* قسم الإدارة */}
        <MenuSection
          title="الإدارة"
          items={adminMenuItems}
          isOpen={openSections.admin}
          onToggle={() => toggleSection('admin')}
          pathname={pathname}
        />
      </nav>

      {/* تذييل القائمة */}
      <div className="p-3 border-t border-surface-100">
        <div className="bg-surface-50 rounded-lg p-3 text-center">
          <p className="text-xs text-surface-400">الإصدار ١.٠.٠</p>
        </div>
      </div>
    </aside>
  );
}