'use client';

// ============================================
// شاشة كشف حساب المورد وسداد الدفعات
// ============================================

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';

interface LedgerEntry {
  id: string;
  type: string;
  amount: number;
  balanceAfter: number;
  description: string | null;
  date: string;
}

interface Supplier {
  id: string;
  name: string;
  phone: string | null;
  balance: number;
  totalPurchases: number;
}

interface FinancialAccount {
  id: string;
  name: string;
  balance: number;
}

interface PaymentMethod {
  id: string;
  name: string;
}

const formatCurrency = (n: number) =>
  n.toFixed(2) + ' ج.م';

export default function SupplierStatementPage() {
  const params = useParams();
  const router = useRouter();
  
  const [supplier, setSupplier] = useState<Supplier | null>(null);
  const [ledger, setLedger] = useState<LedgerEntry[]>([]);
  const [accounts, setAccounts] = useState<FinancialAccount[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([]);
  const [loading, setLoading] = useState(true);
  
  const [showPayModal, setShowPayModal] = useState(false);
  const [payData, setPayData] = useState({ amount: '', accountId: '', paymentMethodId: '', notes: '' });
  const [isPaying, setIsPaying] = useState(false);

  const fetchData = async () => {
    try {
      const token = localStorage.getItem('accessToken');
      const [stmtRes, accRes, payRes] = await Promise.all([
        fetch(`/api/suppliers/${params.id}/statement`, { headers: { Authorization: `Bearer ${token}` } }),
        fetch('/api/treasury/accounts', { headers: { Authorization: `Bearer ${token}` } }),
        fetch('/api/payment-methods', { headers: { Authorization: `Bearer ${token}` } })
      ]);

      const stmtJson = await stmtRes.json();
      const accJson = await accRes.json();
      const payJson = await payRes.json();

      if (stmtJson.success) {
        setSupplier(stmtJson.data.supplier);
        setLedger(stmtJson.data.ledger);
      } else {
        alert('تعذر تحميل كشف الحساب');
        router.push('/suppliers');
      }

      if (accJson.success) setAccounts(accJson.data.accounts);
      if (accJson.success) setAccounts(accJson.data.accounts);
      if (payJson.success) setPaymentMethods(payJson.data);
      
      // اختيار أول حساب وافتراضي
      if (accJson.success && accJson.data.accounts.length > 0) setPayData(p => ({ ...p, accountId: accJson.data.accounts[0].id }));
      if (payJson.success && payJson.data.length > 0) setPayData(p => ({ ...p, paymentMethodId: payJson.data[0].id }));

    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (params.id) fetchData();
  }, [params.id]);

  const handlePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsPaying(true);
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch(`/api/suppliers/${params.id}/statement`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          amount: parseFloat(payData.amount),
          accountId: payData.accountId,
          paymentMethodId: payData.paymentMethodId,
          notes: payData.notes,
        })
      });

      const json = await res.json();
      if (res.ok) {
        setShowPayModal(false);
        setPayData({ ...payData, amount: '', notes: '' });
        fetchData();
      } else {
        alert(json.message);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsPaying(false);
    }
  };

  if (loading) return <div className="flex justify-center p-12"><div className="spinner w-8 h-8 border-4 border-primary-600 border-t-transparent" /></div>;
  if (!supplier) return null;

  return (
    <div className="animate-fade-in space-y-6" dir="rtl">
      {/* رأس الصفحة */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link href="/suppliers" className="text-surface-400 hover:text-surface-600">
            <svg className="w-6 h-6 rotate-180" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-surface-900">كشف حساب المورد</h1>
            <p className="text-surface-500 text-sm mt-1">{supplier.name} {supplier.phone && `(${supplier.phone})`}</p>
          </div>
        </div>
        <div className="flex gap-2">
          <button className="btn-secondary flex items-center gap-2" onClick={() => window.print()}>🖨️ طباعة</button>
          <button className="btn-primary flex items-center gap-2" onClick={() => setShowPayModal(true)}>💰 سداد دفعة</button>
        </div>
      </div>

      {/* الرصيد الإجمالي */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-gradient-to-l from-danger-600 to-danger-800 rounded-2xl p-6 text-white shadow-lg">
          <p className="text-danger-100 mb-1">المديونية الحالية (عليك للمورد)</p>
          <h2 className="text-4xl font-bold">{formatCurrency(supplier.balance)}</h2>
        </div>
        <div className="bg-gradient-to-l from-surface-800 to-surface-900 rounded-2xl p-6 text-white shadow-lg">
          <p className="text-surface-300 mb-1">إجمالي التعاملات (المشتريات)</p>
          <h2 className="text-4xl font-bold">{formatCurrency(supplier.totalPurchases)}</h2>
        </div>
      </div>

      {/* جدول كشف الحساب */}
      <div className="card p-0 overflow-hidden">
        <div className="bg-surface-50 p-4 border-b border-surface-100 flex justify-between items-center">
          <h3 className="font-bold text-surface-900">حركات كشف الحساب</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-surface-50 border-b border-surface-200">
                <th className="py-3 px-4 text-right font-medium text-surface-500">التاريخ</th>
                <th className="py-3 px-4 text-right font-medium text-surface-500">نوع الحركة</th>
                <th className="py-3 px-4 text-right font-medium text-surface-500">البيان</th>
                <th className="py-3 px-4 text-left font-medium text-surface-500">مدين (عليك)</th>
                <th className="py-3 px-4 text-left font-medium text-surface-500">دائن (سداد)</th>
                <th className="py-3 px-4 text-left font-medium text-surface-500">الرصيد بعد الحركة</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-100">
              {ledger.map((entry) => (
                <tr key={entry.id} className="hover:bg-surface-50 transition-colors">
                  <td className="py-3 px-4 text-surface-500 text-xs">
                    {new Date(entry.date).toLocaleString('ar-EG', { dateStyle: 'short', timeStyle: 'short' })}
                  </td>
                  <td className="py-3 px-4">
                    <span className={`px-2 py-1 rounded-md text-xs font-bold ${
                      entry.type === 'invoice' ? 'bg-danger-100 text-danger-700' :
                      entry.type === 'payment' ? 'bg-success-100 text-success-700' :
                      entry.type === 'return' ? 'bg-warning-100 text-warning-700' :
                      'bg-surface-200 text-surface-700'
                    }`}>
                      {entry.type === 'invoice' ? 'فاتورة مشتريات' : entry.type === 'payment' ? 'دفعة سداد' : entry.type === 'return' ? 'مرتجع' : 'رصيد افتتاحي'}
                    </span>
                  </td>
                  <td className="py-3 px-4 font-medium text-surface-700 max-w-[250px] truncate" title={entry.description || ''}>
                    {entry.description || '-'}
                  </td>
                  {/* مدين (عليك للمورد - زيادة الرصيد) */}
                  <td className="py-3 px-4 text-left text-danger-600 font-bold">
                    {entry.type === 'invoice' ? formatCurrency(entry.amount) : '-'}
                  </td>
                  {/* دائن (سداد للمورد - نقص الرصيد) */}
                  <td className="py-3 px-4 text-left text-success-600 font-bold">
                    {entry.type === 'payment' || entry.type === 'return' ? formatCurrency(entry.amount) : '-'}
                  </td>
                  {/* الرصيد التراكمي */}
                  <td className="py-3 px-4 text-left font-bold text-surface-900 border-r border-surface-100 bg-surface-50/50">
                    {formatCurrency(entry.balanceAfter)}
                  </td>
                </tr>
              ))}
              {ledger.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-surface-500">لا توجد حركات مسجلة لهذا المورد</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* نافذة سداد الدفعة */}
      {showPayModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <form onSubmit={handlePayment} className="bg-white rounded-2xl w-full max-w-md shadow-2xl overflow-hidden animate-scale-up">
            <div className="p-4 border-b border-surface-100 flex justify-between items-center bg-surface-50">
              <h2 className="font-bold text-lg">تسجيل دفعة سداد للمورد</h2>
              <button type="button" onClick={() => setShowPayModal(false)} className="text-surface-400 hover:text-danger-500">✕</button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm mb-1 text-surface-600">المبلغ المدفوع</label>
                <input required type="number" min="0.01" step="0.01" className="input-field w-full text-xl font-bold text-success-600" value={payData.amount} onChange={e => setPayData({...payData, amount: e.target.value})} placeholder="0.00" />
                {parseFloat(payData.amount || '0') > supplier.balance && (
                  <p className="text-xs text-warning-600 mt-1">⚠️ المبلغ المدفوع أكبر من المديونية الحالية ({supplier.balance})</p>
                )}
              </div>
              
              <div>
                <label className="block text-sm mb-1 text-surface-600">الخزينة المراد السحب منها</label>
                <select required className="input-field w-full" value={payData.accountId} onChange={e => setPayData({...payData, accountId: e.target.value})}>
                  {accounts.map(acc => (
                    <option key={acc.id} value={acc.id}>{acc.name} (المتاح: {acc.balance})</option>
                  ))}
                  {accounts.length === 0 && <option value="">لا توجد خزائن مسجلة!</option>}
                </select>
              </div>

              <div>
                <label className="block text-sm mb-1 text-surface-600">طريقة الدفع (اختياري للتقارير)</label>
                <select className="input-field w-full" value={payData.paymentMethodId} onChange={e => setPayData({...payData, paymentMethodId: e.target.value})}>
                  <option value="">-- بدون --</option>
                  {paymentMethods.map(pm => (
                    <option key={pm.id} value={pm.id}>{pm.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm mb-1 text-surface-600">البيان (الوصف)</label>
                <input type="text" className="input-field w-full" value={payData.notes} onChange={e => setPayData({...payData, notes: e.target.value})} placeholder="مثال: دفعة تحت الحساب لشهر مايو" />
              </div>
            </div>
            <div className="p-4 border-t border-surface-100 bg-surface-50 flex gap-2">
              <button type="submit" disabled={isPaying || !payData.amount} className="btn-primary flex-1 disabled:opacity-50">
                {isPaying ? 'جاري السداد...' : 'تأكيد السداد'}
              </button>
              <button type="button" onClick={() => setShowPayModal(false)} className="btn-secondary flex-1">إلغاء</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
