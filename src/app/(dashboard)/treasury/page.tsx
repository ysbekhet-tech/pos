'use client';

// ============================================
// شاشة الخزائن والبنوك (Treasury Management)
// نظام الخزائن الهرمي: الرئيسية → الكاشيرين
// ============================================

import { useEffect, useState, useCallback } from 'react';

interface Register {
  id: string;
  name: string;
  type: string;
  balance: number;
  parentRegisterId: string | null;
  parentRegister: { id: string; name: string } | null;
  childRegisters: { id: string; name: string; balance: number; userId: string | null }[];
  branch: { id: string; name: string } | null;
  user: { id: string; fullName: string } | null;
  _count: { shifts: number; fromMovements: number; toMovements: number };
}

interface Movement {
  id: string;
  type: string;
  amount: number;
  balanceAfter: number;
  description: string | null;
  referenceType: string | null;
  createdAt: string;
  fromRegister: { name: string; type: string } | null;
  toRegister: { name: string; type: string } | null;
  creator: { fullName: string };
}

interface RegisterSummary {
  totalRegisters: number;
  mainRegisters: number;
  cashierRegisters: number;
  totalMainBalance: number;
  totalCashierBalance: number;
  totalBalance: number;
}

const formatCurrency = (n: number | string | null | undefined) =>
  Number(n ?? 0).toFixed(2) + ' ج.م';

const MOVEMENT_TYPES: Record<string, { label: string; color: string; icon: string }> = {
  disburse: { label: 'صرف', color: 'text-blue-600 bg-blue-50', icon: '📤' },
  collect: { label: 'تحصيل', color: 'text-green-600 bg-green-50', icon: '📥' },
  transfer: { label: 'تحويل', color: 'text-purple-600 bg-purple-50', icon: '🔄' },
  sale: { label: 'بيع', color: 'text-success-600 bg-success-50', icon: '💰' },
  expense: { label: 'مصروف', color: 'text-danger-600 bg-danger-50', icon: '💸' },
  adjustment: { label: 'تسوية', color: 'text-warning-600 bg-warning-50', icon: '⚖️' },
};

export default function TreasuryPage() {
  // البيانات
  const [registers, setRegisters] = useState<Register[]>([]);
  const [summary, setSummary] = useState<RegisterSummary | null>(null);
  const [movements, setMovements] = useState<Movement[]>([]);
  const [loading, setLoading] = useState(true);

  // بيانات الحسابات المالية (البنوك والمحافظ)
  const [accounts, setAccounts] = useState<{ id: string; name: string; type: string; accountNumber: string | null; balance: number }[]>([]);
  const [showAccountModal, setShowAccountModal] = useState(false);
  const [newAccount, setNewAccount] = useState({ name: '', type: 'bank', accountNumber: '', initialBalance: '' });

  // بيانات رأس المال
  const [capitalBalance, setCapitalBalance] = useState<number | null>(null);
  const [showCapitalModal, setShowCapitalModal] = useState(false);
  const [capitalData, setCapitalData] = useState({ amount: '', accountId: '', description: '' });

  // بيانات التسوية
  const [showAdjustmentModal, setShowAdjustmentModal] = useState(false);
  const [adjustmentData, setAdjustmentData] = useState({ registerId: '', amount: '', reason: '' });

  // بيانات جرد الخزنة
  const [showCashCountModal, setShowCashCountModal] = useState(false);
  const [cashCountData, setCashCountData] = useState({ registerId: '', actualCash: '', notes: '' });
  const [cashCountResult, setCashCountResult] = useState<any>(null);
  const [isCounting, setIsCounting] = useState(false);

  // النوافذ المنبثقة
  const [showAddModal, setShowAddModal] = useState(false);
  const [showDisburseModal, setShowDisburseModal] = useState(false);
  const [showCollectModal, setShowCollectModal] = useState(false);
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [showMovementsModal, setShowMovementsModal] = useState(false);
  const [selectedRegister, setSelectedRegister] = useState<Register | null>(null);

  // نموذج الإضافة
  const [newRegister, setNewRegister] = useState({
    name: '',
    type: 'cashier',
    parentRegisterId: '',
    initialBalance: '',
  });

  // نموذج الصرف/التحصيل/التحويل
  const [txData, setTxData] = useState({
    fromRegisterId: '',
    toRegisterId: '',
    amount: '',
    description: '',
  });

  // جلب البيانات
  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('accessToken');
      const [regRes, movRes, accRes] = await Promise.all([
        fetch('/api/treasury/registers', { headers: { Authorization: `Bearer ${token}` } }),
        fetch('/api/treasury/movements?limit=20', { headers: { Authorization: `Bearer ${token}` } }),
        fetch('/api/treasury/accounts', { headers: { Authorization: `Bearer ${token}` } }),
      ]);

      const regJson = await regRes.json();
      const movJson = await movRes.json();
      const accJson = await accRes.json();

      if (regJson.success) {
        setRegisters(regJson.data.registers);
        setSummary(regJson.data.summary);
      }
      if (movJson.success) setMovements(movJson.data.movements);
      if (accJson.success) setAccounts(accJson.data.accounts || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, []);

  // جلب بيانات رأس المال
  const fetchCapital = useCallback(async () => {
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch('/api/treasury/capital', { headers: { Authorization: `Bearer ${token}` } });
      const json = await res.json();
      if (json.success && json.data.capitalAccount) {
        setCapitalBalance(json.data.capitalAccount.balance);
      }
    } catch {
      // silent
    }
  }, []);

  useEffect(() => {
    fetchData();
    fetchCapital();
  }, [fetchData, fetchCapital]);

  // زيادة رأس المال
  const handleCapitalIncrease = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch('/api/treasury/capital', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          amount: parseFloat(capitalData.amount),
          accountId: capitalData.accountId || undefined,
          description: capitalData.description || undefined,
        }),
      });
      const json = await res.json();
      if (json.success) {
        setShowCapitalModal(false);
        setCapitalData({ amount: '', accountId: '', description: '' });
        fetchData();
        fetchCapital();
        alert(json.message);
      } else {
        alert(json.message);
      }
    } catch {
      alert('خطأ في الاتصال');
    }
  };

  // تسوية رصيد الخزينة (يدوي)
  const handleAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch('/api/treasury/adjustment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          registerId: adjustmentData.registerId,
          amount: parseFloat(adjustmentData.amount),
          reason: adjustmentData.reason.trim(),
        }),
      });
      const json = await res.json();
      if (json.success) {
        setShowAdjustmentModal(false);
        setAdjustmentData({ registerId: '', amount: '', reason: '' });
        fetchData();
        alert(json.message);
      } else {
        alert(json.message);
      }
    } catch {
      alert('خطأ في الاتصال');
    }
  };

  // إضافة خزنة جديدة
  const handleAddRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch('/api/treasury/registers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          ...newRegister,
          initialBalance: parseFloat(newRegister.initialBalance) || 0,
        }),
      });
      const json = await res.json();
      if (json.success) {
        setShowAddModal(false);
        setNewRegister({ name: '', type: 'cashier', parentRegisterId: '', initialBalance: '' });
        fetchData();
      } else {
        alert(json.message);
      }
    } catch {
      alert('خطأ في الاتصال');
    }
  };

  // صرف
  const handleDisburse = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch('/api/treasury/disburse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ ...txData, amount: parseFloat(txData.amount) }),
      });
      const json = await res.json();
      if (json.success) {
        setShowDisburseModal(false);
        setTxData({ fromRegisterId: '', toRegisterId: '', amount: '', description: '' });
        fetchData();
      } else {
        alert(json.message);
      }
    } catch {
      alert('خطأ في الاتصال');
    }
  };

  // تحصيل
  const handleCollect = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch('/api/treasury/collect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ ...txData, amount: parseFloat(txData.amount) }),
      });
      const json = await res.json();
      if (json.success) {
        setShowCollectModal(false);
        setTxData({ fromRegisterId: '', toRegisterId: '', amount: '', description: '' });
        fetchData();
      } else {
        alert(json.message);
      }
    } catch {
      alert('خطأ في الاتصال');
    }
  };

  // تحويل
  const handleTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch('/api/treasury/transfer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ ...txData, amount: parseFloat(txData.amount) }),
      });
      const json = await res.json();
      if (json.success) {
        setShowTransferModal(false);
        setTxData({ fromRegisterId: '', toRegisterId: '', amount: '', description: '' });
        fetchData();
      } else {
        alert(json.message);
      }
    } catch {
      alert('خطأ في الاتصال');
    }
  };

  // إضافة حساب مالي جديد
  const handleAddAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch('/api/treasury/accounts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ ...newAccount, initialBalance: parseFloat(newAccount.initialBalance) || 0 }),
      });
      if (res.ok) {
        setShowAccountModal(false);
        setNewAccount({ name: '', type: 'bank', accountNumber: '', initialBalance: '' });
        fetchData();
      }
    } catch (e) {
      console.error(e);
    }
  };

  // دالة جرد الخزنة
  const handleCashCount = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsCounting(true);
    setCashCountResult(null);
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch('/api/treasury/cash-count', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          registerId: cashCountData.registerId,
          actualCash: parseFloat(cashCountData.actualCash),
          notes: cashCountData.notes || undefined,
        }),
      });
      const json = await res.json();
      if (json.success) {
        setCashCountResult(json.data);
      } else {
        alert(json.message);
      }
    } catch {
      alert('خطأ في الاتصال');
    } finally {
      setIsCounting(false);
    }
  };

  const mainRegisters = registers.filter((r) => r.type === 'main');
  const cashierRegisters = registers.filter((r) => r.type === 'cashier');

  return (
    <div className="animate-fade-in space-y-6" dir="rtl">
      {/* رأس الصفحة */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-surface-900">🏦 الخزائن والبنوك</h1>
          <p className="text-surface-500 text-sm mt-1">إدارة الخزائن الرئيسية وخزائن الكاشيرين</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <button onClick={() => { setShowDisburseModal(true); setTxData({ ...txData, fromRegisterId: mainRegisters[0]?.id || '' }); }} className="btn-secondary flex items-center gap-2 text-sm">
            📤 صرف للكاشير
          </button>
          <button onClick={() => { setShowCollectModal(true); setTxData({ ...txData, toRegisterId: mainRegisters[0]?.id || '' }); }} className="btn-secondary flex items-center gap-2 text-sm">
            📥 تحصيل من كاشير
          </button>
          <button onClick={() => setShowTransferModal(true)} className="btn-secondary flex items-center gap-2 text-sm">
            🔄 تحويل بين الخزائن
          </button>
          <button onClick={() => setShowAddModal(true)} className="btn-primary flex items-center gap-2 text-sm">
            ➕ إضافة خزنة
          </button>
          <button onClick={() => setShowAccountModal(true)} className="btn-secondary flex items-center gap-2 text-sm">
            🏦 إضافة حساب بنكي
          </button>
          <button onClick={() => { setShowCapitalModal(true); setCapitalData({ ...capitalData, accountId: accounts[0]?.id || '' }); }} className="btn-success flex items-center gap-2 text-sm font-bold">
            💰 زيادة رأس المال
          </button>
          <button onClick={() => { setShowAdjustmentModal(true); setAdjustmentData({ ...adjustmentData, registerId: mainRegisters[0]?.id || cashierRegisters[0]?.id || '' }); }} className="btn-warning flex items-center gap-2 text-sm font-bold">
            ⚖️ تسوية رصيد
          </button>
          <button onClick={() => { setShowCashCountModal(true); setCashCountData({ registerId: mainRegisters[0]?.id || cashierRegisters[0]?.id || '', actualCash: '', notes: '' }); setCashCountResult(null); }} className="btn-info flex items-center gap-2 text-sm font-bold">
            🧾 جرد الخزنة
          </button>
        </div>
      </div>

      {/* ملخص الأرصدة */}
      {summary && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="bg-gradient-to-l from-primary-600 to-primary-800 rounded-2xl p-5 text-white shadow-lg">
            <p className="text-primary-100 mb-1 text-sm">الإجمالي الكلي</p>
            <h2 className="text-3xl font-bold">{formatCurrency(summary.totalBalance)}</h2>
          </div>
          <div className="bg-gradient-to-l from-blue-600 to-blue-800 rounded-2xl p-5 text-white shadow-lg">
            <p className="text-blue-100 mb-1 text-sm">💵 الخزينة الرئيسية</p>
            <h2 className="text-3xl font-bold">{formatCurrency(summary.totalMainBalance)}</h2>
            <p className="text-blue-200 text-xs mt-1">{summary.mainRegisters} خزائن رئيسية</p>
          </div>
          <div className="bg-gradient-to-l from-emerald-600 to-emerald-800 rounded-2xl p-5 text-white shadow-lg">
            <p className="text-emerald-100 mb-1 text-sm">🧑‍💼 خزائن الكاشيرين</p>
            <h2 className="text-3xl font-bold">{formatCurrency(summary.totalCashierBalance)}</h2>
            <p className="text-emerald-200 text-xs mt-1">{summary.cashierRegisters} كاشير</p>
          </div>
          {/* بطاقة رأس المال */}
          {capitalBalance !== null && (
            <div className="bg-gradient-to-l from-amber-600 to-amber-800 rounded-2xl p-5 text-white shadow-lg">
              <p className="text-amber-100 mb-1 text-sm">💰 رأس المال</p>
              <h2 className="text-3xl font-bold">{formatCurrency(capitalBalance)}</h2>
              <p className="text-amber-200 text-xs mt-1">حقوق الملكية</p>
            </div>
          )}
        </div>
      )}

      {loading ? (
        <div className="flex justify-center p-12"><div className="spinner w-8 h-8 border-4 border-primary-600 border-t-transparent" /></div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* القسم الرئيسي: الخزائن */}
          <div className="lg:col-span-2 space-y-6">

            {/* الخزائن الرئيسية */}
            <div>
              <h3 className="font-bold text-lg text-surface-800 mb-3 flex items-center gap-2">
                💵 الخزائن الرئيسية
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {mainRegisters.map((reg) => (
                  <div key={reg.id} className="card border-2 border-primary-200 hover:border-primary-400 transition-colors">
                    <div className="flex justify-between items-start mb-3">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-xl bg-primary-100 text-primary-600 flex items-center justify-center text-2xl">
                          🏦
                        </div>
                        <div>
                          <h4 className="font-bold text-surface-900">{reg.name}</h4>
                          <p className="text-xs text-surface-500">{reg.branch?.name || 'الفرع الرئيسي'}</p>
                        </div>
                      </div>
                    </div>
                    <p className="text-2xl font-bold text-primary-700 mb-2">{formatCurrency(reg.balance)}</p>
                    <div className="flex items-center justify-between text-xs text-surface-400">
                      <span>{reg._count.fromMovements + reg._count.toMovements} حركة</span>
                      <span>{reg.childRegisters.length} خزنة فرعية</span>
                    </div>

                    {/* الخزائن الفرعية */}
                    {reg.childRegisters.length > 0 && (
                      <div className="mt-3 pt-3 border-t border-surface-100 space-y-2">
                        {reg.childRegisters.map((child) => (
                          <div key={child.id} className="flex items-center justify-between bg-surface-50 rounded-lg px-3 py-2">
                            <div className="flex items-center gap-2">
                              <span className="text-sm">🧑‍💼</span>
                              <span className="text-sm font-medium text-surface-700">{child.name}</span>
                            </div>
                            <span className="text-sm font-bold text-emerald-600">{formatCurrency(child.balance)}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
                {mainRegisters.length === 0 && (
                  <div className="col-span-full text-center py-8 bg-surface-50 rounded-xl border border-dashed border-surface-200">
                    <p className="text-surface-500 mb-3">لا توجد خزائن رئيسية بعد</p>
                    <button onClick={() => { setNewRegister({ ...newRegister, type: 'main' }); setShowAddModal(true); }} className="btn-primary text-sm">
                      ➕ إنشاء خزنة رئيسية
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* الحسابات المالية (البنوك والمحافظ) */}
            {accounts.length > 0 && (
              <div>
                <h3 className="font-bold text-lg text-surface-800 mb-3 flex items-center gap-2">
                  🏦 الحسابات البنكية والمحافظ
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {accounts.map((acc) => (
                    <div key={acc.id} className="card hover:border-blue-300 transition-colors">
                      <div className="flex justify-between items-start mb-3">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center text-xl">
                            {acc.type === 'bank' ? '🏦' : acc.type === 'mobile_wallet' ? '📱' : '💵'}
                          </div>
                          <div>
                            <h4 className="font-bold text-surface-900">{acc.name}</h4>
                            <p className="text-xs text-surface-500">{acc.accountNumber || '—'}</p>
                          </div>
                        </div>
                      </div>
                      <p className="text-xl font-bold text-blue-700">{formatCurrency(acc.balance)}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* خزائن الكاشيرين */}
            {cashierRegisters.length > 0 && (
              <div>
                <h3 className="font-bold text-lg text-surface-800 mb-3 flex items-center gap-2">
                  🧑‍💼 خزائن الكاشيرين
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {cashierRegisters.map((reg) => (
                    <div key={reg.id} className="card hover:border-emerald-300 transition-colors">
                      <div className="flex justify-between items-start mb-3">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center text-xl">
                            🧑‍💼
                          </div>
                          <div>
                            <h4 className="font-bold text-surface-900">{reg.name}</h4>
                            <p className="text-xs text-surface-500">
                              {reg.user ? `🟢 ${reg.user.fullName}` : '🔴 غير مرتبط بكاشير'}
                            </p>
                          </div>
                        </div>
                      </div>
                      <p className="text-xl font-bold text-emerald-700 mb-2">{formatCurrency(reg.balance)}</p>
                      <p className="text-xs text-surface-400">
                        من: {reg.parentRegister?.name || 'غير محدد'}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* آخر الحركات */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-lg text-surface-800">أحدث الحركات</h3>
              <button onClick={() => setShowMovementsModal(true)} className="text-sm text-primary-600 hover:underline">
                عرض الكل
              </button>
            </div>
            <div className="card p-0 overflow-hidden">
              <div className="divide-y divide-surface-100">
                {movements.map((mov) => {
                  const typeInfo = MOVEMENT_TYPES[mov.type] || MOVEMENT_TYPES.adjustment;
                  return (
                    <div key={mov.id} className="p-3 hover:bg-surface-50 transition-colors">
                      <div className="flex items-center justify-between mb-1">
                        <div className="flex items-center gap-2">
                          <span className={`w-7 h-7 rounded-full flex items-center justify-center text-sm ${typeInfo.color}`}>
                            {typeInfo.icon}
                          </span>
                          <div>
                            <p className="text-sm font-bold text-surface-800">{typeInfo.label}</p>
                            <p className="text-[10px] text-surface-400">
                              {mov.fromRegister?.name} → {mov.toRegister?.name || '—'}
                            </p>
                          </div>
                        </div>
                        <div className="text-left">
                          <p className="text-sm font-bold text-primary-700">{formatCurrency(mov.amount)}</p>
                          <p className="text-[10px] text-surface-400">
                            {new Date(mov.createdAt).toLocaleDateString('ar-EG', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                          </p>
                        </div>
                      </div>
                      {mov.description && (
                        <p className="text-xs text-surface-400 mr-9 truncate">{mov.description}</p>
                      )}
                    </div>
                  );
                })}
                {movements.length === 0 && (
                  <div className="p-8 text-center text-surface-500 text-sm">لا توجد حركات بعد</div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════ */}
      {/* نافذة إضافة خزنة جديدة */}
      {/* ═══════════════════════════════════════ */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <form onSubmit={handleAddRegister} className="bg-white rounded-2xl w-full max-w-md shadow-2xl overflow-hidden animate-scale-up">
            <div className="p-4 border-b border-surface-100 flex justify-between items-center bg-surface-50">
              <h2 className="font-bold text-lg">➕ إضافة خزنة جديدة</h2>
              <button type="button" onClick={() => setShowAddModal(false)} className="text-surface-400 hover:text-danger-500 text-xl">✕</button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm mb-1 text-surface-600 font-bold">اسم الخزنة</label>
                <input required type="text" className="input-field w-full" value={newRegister.name} onChange={(e) => setNewRegister({ ...newRegister, name: e.target.value })} placeholder="مثال: خزنة أحمد" />
              </div>
              <div>
                <label className="block text-sm mb-1 text-surface-600 font-bold">نوع الخزنة</label>
                <select className="input-field w-full" value={newRegister.type} onChange={(e) => setNewRegister({ ...newRegister, type: e.target.value })}>
                  <option value="main">🏦 خزنة رئيسية (خزينة)</option>
                  <option value="cashier">🧑‍💼 خزنة كاشير</option>
                </select>
              </div>
              {newRegister.type === 'cashier' && (
                <div>
                  <label className="block text-sm mb-1 text-surface-600 font-bold">الخزنة الرئيسية المرتبطة</label>
                  <select required className="input-field w-full" value={newRegister.parentRegisterId} onChange={(e) => setNewRegister({ ...newRegister, parentRegisterId: e.target.value })}>
                    <option value="">-- اختر الخزنة الرئيسية --</option>
                    {mainRegisters.map((r) => (
                      <option key={r.id} value={r.id}>{r.name} (رصيد: {formatCurrency(r.balance)})</option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label className="block text-sm mb-1 text-surface-600 font-bold">رصيد افتتاحي (اختياري)</label>
                <input type="number" min="0" step="0.01" className="input-field w-full text-lg font-bold" value={newRegister.initialBalance} onChange={(e) => setNewRegister({ ...newRegister, initialBalance: e.target.value })} placeholder="0.00" />
                {newRegister.type === 'cashier' && newRegister.parentRegisterId && (
                  <p className="text-xs text-surface-400 mt-1">سيتم صرف المبلغ تلقائياً من الخزنة الرئيسية</p>
                )}
              </div>
            </div>
            <div className="p-4 border-t border-surface-100 bg-surface-50 flex gap-2">
              <button type="submit" className="btn-primary flex-1">حفظ الخزنة</button>
              <button type="button" onClick={() => setShowAddModal(false)} className="btn-secondary flex-1">إلغاء</button>
            </div>
          </form>
        </div>
      )}

      {/* ═══════════════════════════════════════ */}
      {/* نافذة الصرف للكاشير */}
      {/* ═══════════════════════════════════════ */}
      {showDisburseModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <form onSubmit={handleDisburse} className="bg-white rounded-2xl w-full max-w-md shadow-2xl overflow-hidden animate-scale-up">
            <div className="p-4 border-b border-surface-100 flex justify-between items-center bg-blue-50">
              <h2 className="font-bold text-lg text-blue-800">📤 صرف من الخزنة الرئيسية</h2>
              <button type="button" onClick={() => setShowDisburseModal(false)} className="text-surface-400 hover:text-danger-500 text-xl">✕</button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm mb-1 text-surface-600 font-bold">من الخزنة الرئيسية</label>
                <select required className="input-field w-full" value={txData.fromRegisterId} onChange={(e) => setTxData({ ...txData, fromRegisterId: e.target.value })}>
                  <option value="">-- اختر الخزنة الرئيسية --</option>
                  {mainRegisters.map((r) => (
                    <option key={r.id} value={r.id}>{r.name} (رصيد: {formatCurrency(r.balance)})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm mb-1 text-surface-600 font-bold">إلى خزنة الكاشير</label>
                <select required className="input-field w-full" value={txData.toRegisterId} onChange={(e) => setTxData({ ...txData, toRegisterId: e.target.value })}>
                  <option value="">-- اختر الكاشير --</option>
                  {cashierRegisters.map((r) => (
                    <option key={r.id} value={r.id}>{r.name} (رصيد: {formatCurrency(r.balance)})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm mb-1 text-surface-600 font-bold">المبلغ</label>
                <input required type="number" min="0.01" step="0.01" className="input-field w-full text-xl font-bold text-center" value={txData.amount} onChange={(e) => setTxData({ ...txData, amount: e.target.value })} placeholder="0.00" />
              </div>
              <div>
                <label className="block text-sm mb-1 text-surface-600 font-bold">البيان (اختياري)</label>
                <input type="text" className="input-field w-full" value={txData.description} onChange={(e) => setTxData({ ...txData, description: e.target.value })} placeholder="مثال: بدلة للكاشير أحمد" />
              </div>
            </div>
            <div className="p-4 border-t border-surface-100 bg-surface-50 flex gap-2">
              <button type="submit" className="btn-primary flex-1">تأكيد الصرف</button>
              <button type="button" onClick={() => setShowDisburseModal(false)} className="btn-secondary flex-1">إلغاء</button>
            </div>
          </form>
        </div>
      )}

      {/* ═══════════════════════════════════════ */}
      {/* نافذة التحصيل من الكاشير */}
      {/* ═══════════════════════════════════════ */}
      {showCollectModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <form onSubmit={handleCollect} className="bg-white rounded-2xl w-full max-w-md shadow-2xl overflow-hidden animate-scale-up">
            <div className="p-4 border-b border-surface-100 flex justify-between items-center bg-green-50">
              <h2 className="font-bold text-lg text-green-800">📥 تحصيل من كاشير</h2>
              <button type="button" onClick={() => setShowCollectModal(false)} className="text-surface-400 hover:text-danger-500 text-xl">✕</button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm mb-1 text-surface-600 font-bold">من خزنة الكاشير</label>
                <select required className="input-field w-full" value={txData.fromRegisterId} onChange={(e) => setTxData({ ...txData, fromRegisterId: e.target.value })}>
                  <option value="">-- اختر الكاشير --</option>
                  {cashierRegisters.map((r) => (
                    <option key={r.id} value={r.id}>{r.name} (رصيد: {formatCurrency(r.balance)})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm mb-1 text-surface-600 font-bold">إلى الخزنة الرئيسية</label>
                <select required className="input-field w-full" value={txData.toRegisterId} onChange={(e) => setTxData({ ...txData, toRegisterId: e.target.value })}>
                  <option value="">-- اختر الخزنة الرئيسية --</option>
                  {mainRegisters.map((r) => (
                    <option key={r.id} value={r.id}>{r.name} (رصيد: {formatCurrency(r.balance)})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm mb-1 text-surface-600 font-bold">المبلغ</label>
                <input required type="number" min="0.01" step="0.01" className="input-field w-full text-xl font-bold text-center" value={txData.amount} onChange={(e) => setTxData({ ...txData, amount: e.target.value })} placeholder="0.00" />
              </div>
              <div>
                <label className="block text-sm mb-1 text-surface-600 font-bold">البيان (اختياري)</label>
                <input type="text" className="input-field w-full" value={txData.description} onChange={(e) => setTxData({ ...txData, description: e.target.value })} placeholder="مثال: تحصيل آخر اليوم" />
              </div>
            </div>
            <div className="p-4 border-t border-surface-100 bg-surface-50 flex gap-2">
              <button type="submit" className="btn-success flex-1">تأكيد التحصيل</button>
              <button type="button" onClick={() => setShowCollectModal(false)} className="btn-secondary flex-1">إلغاء</button>
            </div>
          </form>
        </div>
      )}

      {/* ═══════════════════════════════════════ */}
      {/* نافذة التحويل بين الخزائن */}
      {/* ═══════════════════════════════════════ */}
      {showTransferModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <form onSubmit={handleTransfer} className="bg-white rounded-2xl w-full max-w-md shadow-2xl overflow-hidden animate-scale-up">
            <div className="p-4 border-b border-surface-100 flex justify-between items-center bg-purple-50">
              <h2 className="font-bold text-lg text-purple-800">🔄 تحويل بين الخزائن</h2>
              <button type="button" onClick={() => setShowTransferModal(false)} className="text-surface-400 hover:text-danger-500 text-xl">✕</button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm mb-1 text-surface-600 font-bold">من خزنة</label>
                <select required className="input-field w-full" value={txData.fromRegisterId} onChange={(e) => setTxData({ ...txData, fromRegisterId: e.target.value })}>
                  <option value="">-- اختر الخزنة المصدر --</option>
                  {registers.map((r) => (
                    <option key={r.id} value={r.id}>{r.name} ({r.type === 'main' ? 'رئيسية' : 'كاشير'}) - {formatCurrency(r.balance)}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm mb-1 text-surface-600 font-bold">إلى خزنة</label>
                <select required className="input-field w-full" value={txData.toRegisterId} onChange={(e) => setTxData({ ...txData, toRegisterId: e.target.value })}>
                  <option value="">-- اختر الخزنة الوجهة --</option>
                  {registers.filter((r) => r.id !== txData.fromRegisterId).map((r) => (
                    <option key={r.id} value={r.id}>{r.name} ({r.type === 'main' ? 'رئيسية' : 'كاشير'}) - {formatCurrency(r.balance)}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm mb-1 text-surface-600 font-bold">المبلغ</label>
                <input required type="number" min="0.01" step="0.01" className="input-field w-full text-xl font-bold text-center" value={txData.amount} onChange={(e) => setTxData({ ...txData, amount: e.target.value })} placeholder="0.00" />
              </div>
              <div>
                <label className="block text-sm mb-1 text-surface-600 font-bold">البيان (اختياري)</label>
                <input type="text" className="input-field w-full" value={txData.description} onChange={(e) => setTxData({ ...txData, description: e.target.value })} placeholder="مثال: دفعة لتاجر" />
              </div>
            </div>
            <div className="p-4 border-t border-surface-100 bg-surface-50 flex gap-2">
              <button type="submit" className="btn-primary flex-1">تأكيد التحويل</button>
              <button type="button" onClick={() => setShowTransferModal(false)} className="btn-secondary flex-1">إلغاء</button>
            </div>
          </form>
        </div>
      )}

      {/* ═══════════════════════════════════════ */}
      {/* نافذة إضافة حساب بنكي */}
      {/* ═══════════════════════════════════════ */}
      {showAccountModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <form onSubmit={handleAddAccount} className="bg-white rounded-2xl w-full max-w-md shadow-2xl overflow-hidden animate-scale-up">
            <div className="p-4 border-b border-surface-100 flex justify-between items-center bg-surface-50">
              <h2 className="font-bold text-lg">🏦 إضافة حساب بنكي / محفظة</h2>
              <button type="button" onClick={() => setShowAccountModal(false)} className="text-surface-400 hover:text-danger-500 text-xl">✕</button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm mb-1 text-surface-600 font-bold">اسم الحساب</label>
                <input required type="text" className="input-field w-full" value={newAccount.name} onChange={(e) => setNewAccount({ ...newAccount, name: e.target.value })} placeholder="مثال: بنك مصر" />
              </div>
              <div>
                <label className="block text-sm mb-1 text-surface-600 font-bold">نوع الحساب</label>
                <select className="input-field w-full" value={newAccount.type} onChange={(e) => setNewAccount({ ...newAccount, type: e.target.value })}>
                  <option value="bank">🏦 حساب بنكي</option>
                  <option value="mobile_wallet">📱 محفظة إلكترونية</option>
                </select>
              </div>
              <div>
                <label className="block text-sm mb-1 text-surface-600 font-bold">رقم الحساب (اختياري)</label>
                <input type="text" className="input-field w-full" value={newAccount.accountNumber} onChange={(e) => setNewAccount({ ...newAccount, accountNumber: e.target.value })} dir="ltr" />
              </div>
              <div>
                <label className="block text-sm mb-1 text-surface-600 font-bold">رصيد افتتاحي</label>
                <input type="number" min="0" step="0.01" className="input-field w-full text-lg font-bold" value={newAccount.initialBalance} onChange={(e) => setNewAccount({ ...newAccount, initialBalance: e.target.value })} placeholder="0.00" />
              </div>
            </div>
            <div className="p-4 border-t border-surface-100 bg-surface-50 flex gap-2">
              <button type="submit" className="btn-primary flex-1">حفظ الحساب</button>
              <button type="button" onClick={() => setShowAccountModal(false)} className="btn-secondary flex-1">إلغاء</button>
            </div>
          </form>
        </div>
      )}

      {/* ═══════════════════════════════════════ */}
      {/* نافذة تسوية رصيد الخزينة */}
      {/* ═══════════════════════════════════════ */}
      {showAdjustmentModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <form onSubmit={handleAdjustment} className="bg-white rounded-2xl w-full max-w-md shadow-2xl overflow-hidden animate-scale-up">
            <div className="p-4 border-b border-surface-100 flex justify-between items-center bg-orange-50">
              <h2 className="font-bold text-lg text-orange-800">⚖️ تسوية رصيد الخزينة</h2>
              <button type="button" onClick={() => setShowAdjustmentModal(false)} className="text-surface-400 hover:text-danger-500 text-xl">✕</button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm mb-1 text-surface-600 font-bold">الخزنة المراد تسويتها</label>
                <select required className="input-field w-full" value={adjustmentData.registerId} onChange={(e) => setAdjustmentData({ ...adjustmentData, registerId: e.target.value })}>
                  <option value="">-- اختر الخزنة --</option>
                  {registers.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} ({r.type === 'main' ? '🏦 رئيسية' : '🧑‍💼 كاشير'} - رصيد: {formatCurrency(r.balance)})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm mb-1 text-surface-600 font-bold">
                  المبلغ 
                  <span className="text-xs text-surface-400 mr-2">(موجب = زيادة، سالب = نقص)</span>
                </label>
                <input required type="number" step="0.01" className="input-field w-full text-xl font-bold text-center text-orange-700" value={adjustmentData.amount} onChange={(e) => setAdjustmentData({ ...adjustmentData, amount: e.target.value })} placeholder="مثال: 1000 أو -500" />
              </div>
              <div>
                <label className="block text-sm mb-1 text-surface-600 font-bold">سبب التسوية <span className="text-danger-500">*</span></label>
                <textarea required className="input-field w-full" rows={3} value={adjustmentData.reason} onChange={(e) => setAdjustmentData({ ...adjustmentData, reason: e.target.value })} placeholder="مثال: عجز/زيادة بعد الجرد الفعلي للخزنة" />
                <p className="text-xs text-danger-400 mt-1">إجباري - لتوثيق سبب التسوية ومنع التلاعب</p>
              </div>
              {adjustmentData.registerId && adjustmentData.amount && (
                <div className="bg-orange-50 rounded-xl p-3 text-center">
                  <p className="text-sm text-orange-700">
                    {parseFloat(adjustmentData.amount) >= 0 ? '📈 زيادة' : '📉 نقص'}: <span className="font-bold">{formatCurrency(Math.abs(parseFloat(adjustmentData.amount)))}</span>
                  </p>
                </div>
              )}
            </div>
            <div className="p-4 border-t border-surface-100 bg-surface-50 flex gap-2">
              <button type="submit" className="btn-primary flex-1 font-bold">⚖️ تأكيد التسوية</button>
              <button type="button" onClick={() => setShowAdjustmentModal(false)} className="btn-secondary flex-1">إلغاء</button>
            </div>
          </form>
        </div>
      )}

      {/* ═══════════════════════════════════════ */}
      {/* نافذة زيادة رأس المال */}
      {/* ═══════════════════════════════════════ */}
      {showCapitalModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <form onSubmit={handleCapitalIncrease} className="bg-white rounded-2xl w-full max-w-md shadow-2xl overflow-hidden animate-scale-up">
            <div className="p-4 border-b border-surface-100 flex justify-between items-center bg-amber-50">
              <h2 className="font-bold text-lg text-amber-800">💰 زيادة رأس المال</h2>
              <button type="button" onClick={() => setShowCapitalModal(false)} className="text-surface-400 hover:text-danger-500 text-xl">✕</button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm mb-1 text-surface-600 font-bold">المبلغ</label>
                <input required type="number" min="0.01" step="0.01" className="input-field w-full text-xl font-bold text-center text-amber-700" value={capitalData.amount} onChange={(e) => setCapitalData({ ...capitalData, amount: e.target.value })} placeholder="0.00" />
              </div>
              <div>
                <label className="block text-sm mb-1 text-surface-600 font-bold">إيداع في الحساب (اختياري)</label>
                <select className="input-field w-full" value={capitalData.accountId} onChange={(e) => setCapitalData({ ...capitalData, accountId: e.target.value })}>
                  <option value="">-- بدون إيداع في حساب (تسجيل فقط) --</option>
                  {accounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.name} ({acc.type === 'bank' ? '🏦' : acc.type === 'mobile_wallet' ? '📱' : '💵'} - رصيد: {formatCurrency(acc.balance)})
                    </option>
                  ))}
                  {accounts.length === 0 && (
                    <option disabled>لا توجد حسابات متاحة</option>
                  )}
                </select>
                <p className="text-xs text-surface-400 mt-1">اختياري: لو عايز السيولة تدخل حساب معين مباشرة</p>
              </div>
              <div>
                <label className="block text-sm mb-1 text-surface-600 font-bold">البيان (اختياري)</label>
                <input type="text" className="input-field w-full" value={capitalData.description} onChange={(e) => setCapitalData({ ...capitalData, description: e.target.value })} placeholder="مثال: زيادة رأسمال لشراء بضاعة" />
              </div>
              {capitalBalance !== null && (
                <div className="bg-amber-50 rounded-xl p-3 text-center">
                  <p className="text-sm text-amber-700">رأس المال الحالي: <span className="font-bold">{formatCurrency(capitalBalance)}</span></p>
                </div>
              )}
            </div>
            <div className="p-4 border-t border-surface-100 bg-surface-50 flex gap-2">
              <button type="submit" className="btn-success flex-1 font-bold">✅ تأكيد زيادة رأس المال</button>
              <button type="button" onClick={() => setShowCapitalModal(false)} className="btn-secondary flex-1">إلغاء</button>
            </div>
          </form>
        </div>
      )}

      {/* ═══════════════════════════════════════ */}
      {/* نافذة جرد الخزنة */}
      {/* ═══════════════════════════════════════ */}
      {showCashCountModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl overflow-hidden animate-scale-up">
            <div className="p-4 border-b border-surface-100 flex justify-between items-center bg-blue-50">
              <h2 className="font-bold text-lg text-blue-800">🧾 جرد الخزنة</h2>
              <button type="button" onClick={() => { setShowCashCountModal(false); setCashCountResult(null); }} className="text-surface-400 hover:text-danger-500 text-xl">✕</button>
            </div>

            {!cashCountResult ? (
              <form onSubmit={handleCashCount} className="p-6 space-y-4">
                <div>
                  <label className="block text-sm mb-1 text-surface-600 font-bold">الخزنة المراد جردها</label>
                  <select required className="input-field w-full" value={cashCountData.registerId} onChange={(e) => setCashCountData({ ...cashCountData, registerId: e.target.value })}>
                    <option value="">-- اختر الخزنة --</option>
                    {registers.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name} ({r.type === 'main' ? '🏦 رئيسية' : '🧑‍💼 كاشير'} - رصيد النظام: {formatCurrency(r.balance)})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm mb-1 text-surface-600 font-bold">العدد الفعلي (اللي لقيته في الخزنة)</label>
                  <input required type="number" min="0" step="0.01" className="input-field w-full text-xl font-bold text-center text-blue-700" value={cashCountData.actualCash} onChange={(e) => setCashCountData({ ...cashCountData, actualCash: e.target.value })} placeholder="0.00" autoFocus />
                </div>
                <div>
                  <label className="block text-sm mb-1 text-surface-600 font-bold">ملاحظات (اختياري)</label>
                  <input type="text" className="input-field w-full" value={cashCountData.notes} onChange={(e) => setCashCountData({ ...cashCountData, notes: e.target.value })} placeholder="مثال: جرد منتصف اليوم" />
                </div>
                <p className="text-xs text-surface-400 text-center">
                  ⚠️ الجرد لا يعدل رصيد الخزنة - فقط يسجل الفرق للمراجعة
                </p>
                <div className="flex gap-2">
                  <button type="submit" disabled={isCounting} className="btn-primary flex-1 font-bold disabled:opacity-50">
                    {isCounting ? 'جاري الجرد...' : '🧾 تسجيل الجرد'}
                  </button>
                  <button type="button" onClick={() => { setShowCashCountModal(false); setCashCountResult(null); }} className="btn-secondary flex-1">إلغاء</button>
                </div>
              </form>
            ) : (
              <div className="p-6 space-y-4">
                <div className="text-center">
                  <p className="text-4xl mb-2">
                    {cashCountResult.status === 'exact' ? '✅' : cashCountResult.status === 'surplus' ? '📈' : '📉'}
                  </p>
                  <h3 className="text-lg font-bold text-surface-900">نتيجة الجرد</h3>
                  <p className="text-sm text-surface-500">{cashCountResult.registerName}</p>
                </div>
                <div className="space-y-2">
                  <div className="flex justify-between items-center bg-surface-50 rounded-lg px-4 py-2">
                    <span className="text-sm text-surface-600">المتوقع بالنظام</span>
                    <span className="font-bold text-surface-900">{formatCurrency(cashCountResult.expectedCash)}</span>
                  </div>
                  <div className="flex justify-between items-center bg-surface-50 rounded-lg px-4 py-2">
                    <span className="text-sm text-surface-600">الفعلي</span>
                    <span className="font-bold text-surface-900">{formatCurrency(cashCountResult.actualCash)}</span>
                  </div>
                  <div className={`flex justify-between items-center rounded-lg px-4 py-3 ${
                    cashCountResult.status === 'exact' ? 'bg-success-50' : cashCountResult.status === 'surplus' ? 'bg-blue-50' : 'bg-danger-50'
                  }`}>
                    <span className={`text-sm font-bold ${cashCountResult.status === 'exact' ? 'text-success-700' : cashCountResult.status === 'surplus' ? 'text-blue-700' : 'text-danger-700'}`}>
                      الفرق
                    </span>
                    <span className={`text-lg font-bold ${cashCountResult.status === 'exact' ? 'text-success-700' : cashCountResult.status === 'surplus' ? 'text-blue-700' : 'text-danger-700'}`}>
                      {cashCountResult.difference >= 0 ? '+' : ''}{formatCurrency(cashCountResult.difference)}
                    </span>
                  </div>
                </div>
                {cashCountResult.notes && (
                  <div className="bg-surface-50 rounded-lg px-4 py-2">
                    <p className="text-xs text-surface-500">ملاحظات: {cashCountResult.notes}</p>
                  </div>
                )}
                <button onClick={() => { setShowCashCountModal(false); setCashCountResult(null); }} className="btn-primary w-full">إغلاق</button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════ */}
      {/* نافذة سجل الحركات الكامل */}
      {/* ═══════════════════════════════════════ */}
      {showMovementsModal && (
        <MovementsModal onClose={() => setShowMovementsModal(false)} />
      )}
    </div>
  );
}

// ═══════════════════════════════════════
// مكوّن سجل الحركات الكامل
// ═══════════════════════════════════════
function MovementsModal({ onClose }: { onClose: () => void }) {
  const [movements, setMovements] = useState<Movement[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [filter, setFilter] = useState('');

  const fetchMovements = useCallback(async (p: number, type: string) => {
    setLoading(true);
    try {
      const token = localStorage.getItem('accessToken');
      let url = `/api/treasury/movements?page=${p}&limit=30`;
      if (type) url += `&type=${type}`;
      const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
      const json = await res.json();
      if (json.success) {
        setMovements(json.data.movements);
        setTotalPages(json.data.totalPages);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMovements(page, filter);
  }, [page, filter, fetchMovements]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl animate-scale-up">
        <div className="p-4 border-b border-surface-100 flex justify-between items-center bg-surface-50">
          <h2 className="font-bold text-lg">📋 سجل الحركات</h2>
          <button onClick={onClose} className="text-surface-400 hover:text-danger-500 text-xl">✕</button>
        </div>

        {/* فلاتر */}
        <div className="px-4 py-2 border-b border-surface-100 flex gap-2 overflow-x-auto">
          {[
            { value: '', label: 'الكل' },
            { value: 'disburse', label: '📤 صرف' },
            { value: 'collect', label: '📥 تحصيل' },
            { value: 'transfer', label: '🔄 تحويل' },
            { value: 'sale', label: '💰 بيع' },
            { value: 'expense', label: '💸 مصروف' },
            { value: 'adjustment', label: '⚖️ تسوية' },
            { value: 'cash_count', label: '🧾 جرد' },
          ].map((f) => (
            <button
              key={f.value}
              onClick={() => { setFilter(f.value); setPage(1); }}
              className={`px-3 py-1.5 rounded-lg text-sm font-bold whitespace-nowrap transition-colors ${
                filter === f.value ? 'bg-primary-100 text-primary-700' : 'text-surface-500 hover:bg-surface-100'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {/* القائمة */}
        <div className="flex-1 overflow-y-auto">
          {loading ? (
            <div className="flex justify-center p-8"><div className="spinner w-6 h-6 border-4 border-primary-600 border-t-transparent" /></div>
          ) : movements.length === 0 ? (
            <div className="p-8 text-center text-surface-500">لا توجد حركات</div>
          ) : (
            <div className="divide-y divide-surface-100">
              {movements.map((mov) => {
                const typeInfo = MOVEMENT_TYPES[mov.type] || MOVEMENT_TYPES.adjustment;
                return (
                  <div key={mov.id} className="p-4 hover:bg-surface-50 transition-colors">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <span className={`w-8 h-8 rounded-full flex items-center justify-center text-sm ${typeInfo.color}`}>
                          {typeInfo.icon}
                        </span>
                        <div>
                          <p className="text-sm font-bold text-surface-800">
                            {typeInfo.label}
                            {mov.description && <span className="text-surface-500 font-normal mr-2">— {mov.description}</span>}
                          </p>
                          <p className="text-xs text-surface-400">
                            {mov.fromRegister?.name || '—'} → {mov.toRegister?.name || '—'}
                            {' | '}
                            {mov.creator.fullName}
                            {' | '}
                            {new Date(mov.createdAt).toLocaleDateString('ar-EG', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                          </p>
                        </div>
                      </div>
                      <div className="text-left">
                        <p className="text-lg font-bold text-primary-700">{formatCurrency(mov.amount)}</p>
                        <p className="text-xs text-surface-400">الرصيد: {formatCurrency(mov.balanceAfter)}</p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="p-4 border-t border-surface-100 flex items-center justify-center gap-2">
            <button
              onClick={() => setPage(Math.max(1, page - 1))}
              disabled={page <= 1}
              className="btn-secondary px-3 py-1 text-sm"
            >
              السابق
            </button>
            <span className="text-sm text-surface-500">صفحة {page} من {totalPages}</span>
            <button
              onClick={() => setPage(Math.min(totalPages, page + 1))}
              disabled={page >= totalPages}
              className="btn-secondary px-3 py-1 text-sm"
            >
              التالي
            </button>
          </div>
        )}
      </div>
    </div>
  );
}