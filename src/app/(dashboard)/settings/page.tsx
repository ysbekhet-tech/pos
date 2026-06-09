'use client';

// ============================================
// صفحة الإعدادات - بيانات الشركة والإعدادات المالية
// ============================================

import { useEffect, useState, useCallback } from 'react';

interface CompanyData {
  id: string;
  name: string;
  nameEn: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  taxNumber: string | null;
  commercialRegister: string | null;
  logo: string | null;
  subscriptionPlan: string;
  maxBranches: number;
  maxUsers: number;
  maxProducts: number;
}

interface FinancialSettings {
  currencySymbol: string;
  currencyCode: string;
  currencyPosition: string;
  defaultTaxRate: number;
  taxIncludedInPrice: boolean;
  taxLabel: string;
  salePreffix: string;
  purchasePrefix: string;
  returnPrefix: string;
  receiptHeader: string | null;
  receiptFooter: string | null;
  receiptShowTax: boolean;
  receiptShowLogo: boolean;
  receiptWidth: string;
  allowNegativeStock: boolean;
  lowStockAlert: boolean;
  enableLoyaltyPoints: boolean;
  pointsPerCurrency: number;
}

const DEFAULT_FINANCIAL: FinancialSettings = {
  currencySymbol: 'ج.م',
  currencyCode: 'EGP',
  currencyPosition: 'after',
  defaultTaxRate: 14,
  taxIncludedInPrice: false,
  taxLabel: 'ضريبة القيمة المضافة',
  salePreffix: 'SL-',
  purchasePrefix: 'PO-',
  returnPrefix: 'RET-',
  receiptHeader: null,
  receiptFooter: null,
  receiptShowTax: true,
  receiptShowLogo: false,
  receiptWidth: '80mm',
  allowNegativeStock: false,
  lowStockAlert: true,
  enableLoyaltyPoints: false,
  pointsPerCurrency: 1,
};

// ============================================
// مكوّن Toggle Switch
// ============================================
function Toggle({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  description?: string;
}) {
  return (
    <div className="flex items-center justify-between py-3 border-b border-surface-100 last:border-0">
      <div className="flex-1 ml-4">
        <p className="text-sm font-medium text-surface-800">{label}</p>
        {description && <p className="text-xs text-surface-500 mt-0.5">{description}</p>}
      </div>
      <button
        type="button"
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
          checked ? 'bg-primary-600' : 'bg-surface-300'
        }`}
        role="switch"
        aria-checked={checked}
      >
        <span
          className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
            checked ? '-translate-x-5' : 'translate-x-0'
          }`}
        />
      </button>
    </div>
  );
}

// ============================================
// الصفحة الرئيسية
// ============================================
export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState<'company' | 'financial'>('company');
  const [company, setCompany] = useState<CompanyData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // حقول بيانات الشركة
  const [name, setName] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [taxNumber, setTaxNumber] = useState('');
  const [commercialRegister, setCommercialRegister] = useState('');

  // حقول الإعدادات المالية
  const [financial, setFinancial] = useState<FinancialSettings>(DEFAULT_FINANCIAL);

  const showSuccess = (msg: string) => {
    setSuccessMsg(msg);
    setErrorMsg('');
    setTimeout(() => setSuccessMsg(''), 3000);
  };

  const showError = (msg: string) => {
    setErrorMsg(msg);
    setSuccessMsg('');
  };

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch('/api/settings', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (json.success) {
        const d = json.data;
        setCompany(d);
        setName(d.name || '');
        setNameEn(d.nameEn || '');
        setPhone(d.phone || '');
        setEmail(d.email || '');
        setAddress(d.address || '');
        setTaxNumber(d.taxNumber || '');
        setCommercialRegister(d.commercialRegister || '');

        if (d.settings) {
          setFinancial({
            currencySymbol: d.settings.currencySymbol ?? 'ج.م',
            currencyCode: d.settings.currencyCode ?? 'EGP',
            currencyPosition: d.settings.currencyPosition ?? 'after',
            defaultTaxRate: Number(d.settings.defaultTaxRate ?? 14),
            taxIncludedInPrice: Boolean(d.settings.taxIncludedInPrice),
            taxLabel: d.settings.taxLabel ?? 'ضريبة القيمة المضافة',
            salePreffix: d.settings.salePreffix ?? 'SL-',
            purchasePrefix: d.settings.purchasePrefix ?? 'PO-',
            returnPrefix: d.settings.returnPrefix ?? 'RET-',
            receiptHeader: d.settings.receiptHeader ?? null,
            receiptFooter: d.settings.receiptFooter ?? null,
            receiptShowTax: Boolean(d.settings.receiptShowTax ?? true),
            receiptShowLogo: Boolean(d.settings.receiptShowLogo),
            receiptWidth: d.settings.receiptWidth ?? '80mm',
            allowNegativeStock: Boolean(d.settings.allowNegativeStock),
            lowStockAlert: Boolean(d.settings.lowStockAlert ?? true),
            enableLoyaltyPoints: Boolean(d.settings.enableLoyaltyPoints),
            pointsPerCurrency: Number(d.settings.pointsPerCurrency ?? 1),
          });
        }
      } else {
        showError(json.message || 'حدث خطأ في جلب البيانات');
      }
    } catch {
      showError('تعذر الاتصال بالخادم');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // ─── حفظ بيانات الشركة ───
  const handleSaveCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ type: 'company', name, nameEn, phone, email, address, taxNumber, commercialRegister }),
      });
      const json = await res.json();
      if (json.success) {
        showSuccess('تم حفظ بيانات الشركة بنجاح ✅');
        setCompany((prev) => (prev ? { ...prev, ...json.data } : prev));
        const userData = localStorage.getItem('user');
        if (userData) {
          try {
            const user = JSON.parse(userData);
            user.companyName = name;
            localStorage.setItem('user', JSON.stringify(user));
          } catch { /* تجاهل */ }
        }
      } else {
        showError(json.message || 'حدث خطأ أثناء الحفظ');
      }
    } catch {
      showError('تعذر الاتصال بالخادم');
    } finally {
      setSaving(false);
    }
  };

  // ─── حفظ الإعدادات المالية ───
  const handleSaveFinancial = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ type: 'financial', ...financial }),
      });
      const json = await res.json();
      if (json.success) {
        showSuccess('تم حفظ الإعدادات المالية بنجاح ✅');
      } else {
        showError(json.message || 'حدث خطأ أثناء الحفظ');
      }
    } catch {
      showError('تعذر الاتصال بالخادم');
    } finally {
      setSaving(false);
    }
  };

  const setF = <K extends keyof FinancialSettings>(key: K, value: FinancialSettings[K]) =>
    setFinancial((prev) => ({ ...prev, [key]: value }));

  // ─── Alerts ───
  const AlertBox = () => (
    <>
      {successMsg && (
        <div className="bg-success-50 border border-success-200 rounded-lg p-3 text-success-700 text-sm">
          {successMsg}
        </div>
      )}
      {errorMsg && (
        <div className="bg-danger-50 border border-danger-200 rounded-lg p-3 text-danger-700 text-sm">
          {errorMsg}
        </div>
      )}
    </>
  );

  return (
    <div className="animate-fade-in space-y-6" dir="rtl">
      {/* رأس الصفحة */}
      <div>
        <h1 className="text-2xl font-bold text-surface-900">⚙️ الإعدادات</h1>
        <p className="text-surface-500 text-sm mt-1">إدارة إعدادات الشركة والنظام</p>
      </div>

      {/* التبويبات */}
      <div className="flex gap-2 border-b border-surface-200">
        {[
          { key: 'company', label: '🏢 بيانات الشركة' },
          { key: 'financial', label: '💰 الإعدادات المالية' },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => {
              setActiveTab(tab.key as typeof activeTab);
              setSuccessMsg('');
              setErrorMsg('');
            }}
            className={`px-4 py-3 text-sm font-medium whitespace-nowrap border-b-2 transition-colors duration-200 ${
              activeTab === tab.key
                ? 'border-primary-600 text-primary-700'
                : 'border-transparent text-surface-500 hover:text-surface-700'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* ─── تبويب بيانات الشركة ─── */}
      {activeTab === 'company' && (
        <div className="card max-w-2xl">
          {loading ? (
            <div className="flex items-center justify-center h-48">
              <div className="spinner w-8 h-8 border-4 border-primary-600 border-t-transparent" />
            </div>
          ) : (
            <form onSubmit={handleSaveCompany} className="space-y-4">
              <AlertBox />

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-surface-700 mb-1">
                    اسم الشركة <span className="text-danger-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="input-field"
                    placeholder="اسم الشركة بالعربية"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-surface-700 mb-1">
                    اسم الشركة بالإنجليزية
                  </label>
                  <input
                    type="text"
                    value={nameEn}
                    onChange={(e) => setNameEn(e.target.value)}
                    className="input-field"
                    placeholder="Company Name in English"
                    dir="ltr"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-surface-700 mb-1">رقم الهاتف</label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="input-field"
                    placeholder="مثال: 0501234567"
                    dir="ltr"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-surface-700 mb-1">البريد الإلكتروني</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="input-field"
                    placeholder="info@company.com"
                    dir="ltr"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-surface-700 mb-1">العنوان</label>
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="input-field"
                    placeholder="عنوان الشركة"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-surface-700 mb-1">الرقم الضريبي</label>
                  <input
                    type="text"
                    value={taxNumber}
                    onChange={(e) => setTaxNumber(e.target.value)}
                    className="input-field"
                    placeholder="الرقم الضريبي"
                    dir="ltr"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-surface-700 mb-1">السجل التجاري</label>
                  <input
                    type="text"
                    value={commercialRegister}
                    onChange={(e) => setCommercialRegister(e.target.value)}
                    className="input-field"
                    placeholder="رقم السجل التجاري"
                    dir="ltr"
                  />
                </div>
              </div>

              {company && (
                <div className="bg-surface-50 rounded-xl p-4 mt-2">
                  <h3 className="text-sm font-semibold text-surface-700 mb-3">معلومات الاشتراك</h3>
                  <div className="grid grid-cols-3 gap-3 text-center">
                    <div>
                      <p className="text-lg font-bold text-primary-600">{company.maxBranches}</p>
                      <p className="text-xs text-surface-500">أقصى عدد فروع</p>
                    </div>
                    <div>
                      <p className="text-lg font-bold text-primary-600">{company.maxUsers}</p>
                      <p className="text-xs text-surface-500">أقصى عدد مستخدمين</p>
                    </div>
                    <div>
                      <p className="text-lg font-bold text-primary-600">
                        {company.maxProducts}
                      </p>
                      <p className="text-xs text-surface-500">أقصى عدد منتجات</p>
                    </div>
                  </div>
                  <p className="text-xs text-surface-400 text-center mt-2">
                    الباقة: <span className="font-medium text-surface-600">{company.subscriptionPlan}</span>
                  </p>
                </div>
              )}

              <div className="flex gap-3 pt-2">
                <button type="submit" disabled={saving} className="btn-primary flex items-center gap-2">
                  {saving ? (
                    <>
                      <div className="spinner w-4 h-4 border-2 border-white border-t-transparent" />
                      جاري الحفظ...
                    </>
                  ) : (
                    <>💾 حفظ التغييرات</>
                  )}
                </button>
                <button type="button" onClick={fetchData} className="btn-secondary">
                  إلغاء
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* ─── تبويب الإعدادات المالية ─── */}
      {activeTab === 'financial' && (
        <form onSubmit={handleSaveFinancial} className="space-y-5 max-w-2xl">
          <AlertBox />

          {loading ? (
            <div className="card flex items-center justify-center h-48">
              <div className="spinner w-8 h-8 border-4 border-primary-600 border-t-transparent" />
            </div>
          ) : (
            <>
              {/* ── قسم ١: العملة ── */}
              <div className="card space-y-4">
                <h3 className="text-base font-semibold text-surface-800 flex items-center gap-2">
                  <span>💱</span> إعدادات العملة
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-surface-700 mb-1">
                      رمز العملة
                    </label>
                    <input
                      type="text"
                      value={financial.currencySymbol}
                      onChange={(e) => setF('currencySymbol', e.target.value)}
                      className="input-field"
                      placeholder="ج.م"
                      maxLength={10}
                    />
                    <p className="text-xs text-surface-400 mt-1">يظهر على الفواتير</p>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-surface-700 mb-1">
                      كود العملة
                    </label>
                    <input
                      type="text"
                      value={financial.currencyCode}
                      onChange={(e) => setF('currencyCode', e.target.value.toUpperCase())}
                      className="input-field"
                      placeholder="EGP"
                      maxLength={5}
                      dir="ltr"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-surface-700 mb-1">
                      موضع الرمز
                    </label>
                    <select
                      value={financial.currencyPosition}
                      onChange={(e) => setF('currencyPosition', e.target.value)}
                      className="input-field"
                    >
                      <option value="after">بعد الرقم (١٠٠ ج.م)</option>
                      <option value="before">قبل الرقم (ج.م ١٠٠)</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* ── قسم ٢: الضريبة ── */}
              <div className="card space-y-4">
                <h3 className="text-base font-semibold text-surface-800 flex items-center gap-2">
                  <span>🧾</span> إعدادات الضريبة
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-surface-700 mb-1">
                      نسبة الضريبة الافتراضية (%)
                    </label>
                    <input
                      type="number"
                      value={financial.defaultTaxRate}
                      onChange={(e) => setF('defaultTaxRate', parseFloat(e.target.value) || 0)}
                      className="input-field"
                      min={0}
                      max={100}
                      step={0.01}
                      dir="ltr"
                    />
                    <p className="text-xs text-surface-400 mt-1">تُطبَّق على المنتجات الجديدة</p>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-surface-700 mb-1">
                      اسم الضريبة على الفاتورة
                    </label>
                    <input
                      type="text"
                      value={financial.taxLabel}
                      onChange={(e) => setF('taxLabel', e.target.value)}
                      className="input-field"
                      placeholder="ضريبة القيمة المضافة"
                    />
                  </div>
                </div>
                <Toggle
                  checked={financial.taxIncludedInPrice}
                  onChange={(v) => setF('taxIncludedInPrice', v)}
                  label="الأسعار شاملة الضريبة"
                  description="إذا كانت مفعّلة، سيُحسب مبلغ الضريبة من داخل السعر لا يُضاف عليه"
                />
              </div>

              {/* ── قسم ٣: بوادئ الفواتير ── */}
              <div className="card space-y-4">
                <h3 className="text-base font-semibold text-surface-800 flex items-center gap-2">
                  <span>🔢</span> تسلسل أرقام الفواتير
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-surface-700 mb-1">
                      بادئة فاتورة البيع
                    </label>
                    <input
                      type="text"
                      value={financial.salePreffix}
                      onChange={(e) => setF('salePreffix', e.target.value)}
                      className="input-field"
                      placeholder="SL-"
                      dir="ltr"
                      maxLength={20}
                    />
                    <p className="text-xs text-surface-400 mt-1">مثال: SL-0001</p>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-surface-700 mb-1">
                      بادئة فاتورة الشراء
                    </label>
                    <input
                      type="text"
                      value={financial.purchasePrefix}
                      onChange={(e) => setF('purchasePrefix', e.target.value)}
                      className="input-field"
                      placeholder="PO-"
                      dir="ltr"
                      maxLength={20}
                    />
                    <p className="text-xs text-surface-400 mt-1">مثال: PO-0001</p>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-surface-700 mb-1">
                      بادئة المرتجعات
                    </label>
                    <input
                      type="text"
                      value={financial.returnPrefix}
                      onChange={(e) => setF('returnPrefix', e.target.value)}
                      className="input-field"
                      placeholder="RET-"
                      dir="ltr"
                      maxLength={20}
                    />
                    <p className="text-xs text-surface-400 mt-1">مثال: RET-0001</p>
                  </div>
                </div>
              </div>

              {/* ── قسم ٤: الطباعة الحرارية ── */}
              <div className="card space-y-4">
                <h3 className="text-base font-semibold text-surface-800 flex items-center gap-2">
                  <span>🖨️</span> إعدادات الطباعة الحرارية
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium text-surface-700 mb-1">
                      رأس الإيصال (اختياري)
                    </label>
                    <input
                      type="text"
                      value={financial.receiptHeader || ''}
                      onChange={(e) => setF('receiptHeader', e.target.value || null)}
                      className="input-field"
                      placeholder="مثال: أهلاً بكم في متجرنا"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium text-surface-700 mb-1">
                      ذيل الإيصال — رسالة الشكر (اختياري)
                    </label>
                    <input
                      type="text"
                      value={financial.receiptFooter || ''}
                      onChange={(e) => setF('receiptFooter', e.target.value || null)}
                      className="input-field"
                      placeholder="مثال: شكراً لتسوقكم معنا، نتمنى لكم يوماً سعيداً"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-surface-700 mb-1">
                      عرض الورقة الحرارية
                    </label>
                    <select
                      value={financial.receiptWidth}
                      onChange={(e) => setF('receiptWidth', e.target.value)}
                      className="input-field"
                    >
                      <option value="58mm">58mm — صغير</option>
                      <option value="80mm">80mm — قياسي (الأكثر شيوعاً)</option>
                    </select>
                  </div>
                </div>
                <div className="space-y-1 pt-1">
                  <Toggle
                    checked={financial.receiptShowTax}
                    onChange={(v) => setF('receiptShowTax', v)}
                    label="إظهار الضريبة في الإيصال"
                    description="عرض سطر الضريبة بشكل منفصل في الفاتورة المطبوعة"
                  />
                  <Toggle
                    checked={financial.receiptShowLogo}
                    onChange={(v) => setF('receiptShowLogo', v)}
                    label="إظهار شعار الشركة في الإيصال"
                    description="يتطلب طابعة حرارية تدعم الصور"
                  />
                </div>
              </div>

              {/* ── قسم ٥: المخزون ── */}
              <div className="card space-y-1">
                <h3 className="text-base font-semibold text-surface-800 flex items-center gap-2 mb-3">
                  <span>📦</span> إعدادات المخزون
                </h3>
                <Toggle
                  checked={financial.allowNegativeStock}
                  onChange={(v) => setF('allowNegativeStock', v)}
                  label="السماح بالمخزون السالب"
                  description="تمكين البيع حتى لو كانت الكمية في المخزون صفراً"
                />
                <Toggle
                  checked={financial.lowStockAlert}
                  onChange={(v) => setF('lowStockAlert', v)}
                  label="تنبيه انخفاض المخزون"
                  description="إشعار عند وصول المنتج للحد الأدنى المحدد"
                />
              </div>

              {/* ── قسم ٦: نقاط الولاء ── */}
              <div className="card space-y-4">
                <h3 className="text-base font-semibold text-surface-800 flex items-center gap-2">
                  <span>⭐</span> نقاط الولاء
                </h3>
                <Toggle
                  checked={financial.enableLoyaltyPoints}
                  onChange={(v) => setF('enableLoyaltyPoints', v)}
                  label="تفعيل نقاط الولاء للعملاء"
                  description="يكسب العميل نقاطاً عند كل عملية شراء"
                />
                {financial.enableLoyaltyPoints && (
                  <div className="pt-1">
                    <label className="block text-sm font-medium text-surface-700 mb-1">
                      عدد النقاط لكل وحدة عملة
                    </label>
                    <div className="flex items-center gap-2 max-w-xs">
                      <input
                        type="number"
                        value={financial.pointsPerCurrency}
                        onChange={(e) => setF('pointsPerCurrency', parseFloat(e.target.value) || 1)}
                        className="input-field"
                        min={0.01}
                        step={0.01}
                        dir="ltr"
                      />
                      <span className="text-sm text-surface-500 whitespace-nowrap">
                        نقطة / {financial.currencySymbol}
                      </span>
                    </div>
                    <p className="text-xs text-surface-400 mt-1">
                      مثال: {financial.pointsPerCurrency} نقطة لكل {financial.currencySymbol} ١
                    </p>
                  </div>
                )}
              </div>

              {/* أزرار الحفظ */}
              <div className="flex gap-3 pb-4">
                <button type="submit" disabled={saving} className="btn-primary flex items-center gap-2">
                  {saving ? (
                    <>
                      <div className="spinner w-4 h-4 border-2 border-white border-t-transparent" />
                      جاري الحفظ...
                    </>
                  ) : (
                    <>💾 حفظ الإعدادات المالية</>
                  )}
                </button>
                <button type="button" onClick={fetchData} className="btn-secondary">
                  إعادة تعيين
                </button>
              </div>
            </>
          )}
        </form>
      )}
    </div>
  );
}