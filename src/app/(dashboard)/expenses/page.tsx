'use client';

// ============================================
// شاشة المصروفات
// ============================================

import { useEffect, useState, useCallback } from 'react';

interface Expense {
  id: string;
  amount: number;
  description: string;
  expenseDate: string;
  receiptNumber: string | null;
  createdAt: string;
}

interface FinancialAccount {
  id: string;
  name: string;
  balance: number;
}

const formatCurrency = (n: number) =>
  n.toFixed(2) + ' ج.م';

export default function ExpensesPage() {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [accounts, setAccounts] = useState<FinancialAccount[]>([]);
  const [registers, setRegisters] = useState<{ id: string; name: string; balance: number; type: string }[]>([]);
  const [loading, setLoading] = useState(true);
  
  // حالة الإضافة
  const [showAddModal, setShowAddModal] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [newExpense, setNewExpense] = useState({
    amount: '',
    description: '',
    expenseDate: new Date().toISOString().split('T')[0],
    accountId: '',
    registerId: '',
    receiptNumber: ''
  });

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('accessToken');
      const [expRes, accRes, regRes] = await Promise.all([
        fetch('/api/expenses', { headers: { Authorization: `Bearer ${token}` } }),
        fetch('/api/treasury/accounts', { headers: { Authorization: `Bearer ${token}` } }),
        fetch('/api/treasury/registers', { headers: { Authorization: `Bearer ${token}` } })
      ]);

      const expJson = await expRes.json();
      const accJson = await accRes.json();
      const regJson = await regRes.json();

      if (expJson.success) setExpenses(expJson.data.expenses);
      if (accJson.success) setAccounts(accJson.data.accounts || []);
      if (regJson.success) setRegisters(regJson.data.registers || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch('/api/expenses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          ...newExpense,
          amount: parseFloat(newExpense.amount)
        })
      });
      const json = await res.json();
      if (res.ok) {
        setShowAddModal(false);
        setNewExpense(prev => ({ ...prev, amount: '', description: '', receiptNumber: '' }));
        fetchData();
      } else {
        alert(json.message);
      }
    } catch (e) {
      console.error(e);
      alert('خطأ في الاتصال بالخادم');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="animate-fade-in space-y-6" dir="rtl">
      {/* رأس الصفحة */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-surface-900">💸 المصروفات</h1>
          <p className="text-surface-500 text-sm mt-1">تسجيل مصروفات الشركة وخصمها من الخزينة</p>
        </div>
        <button onClick={() => setShowAddModal(true)} className="btn-primary flex items-center gap-2">
          <span>＋</span> تسجيل مصروف جديد
        </button>
      </div>

      {/* جدول المصروفات */}
      <div className="card p-0 overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center h-48">
            <div className="spinner w-8 h-8 border-4 border-primary-600 border-t-transparent" />
          </div>
        ) : expenses.length === 0 ? (
          <div className="text-center py-16">
            <p className="text-4xl mb-3">💸</p>
            <p className="text-lg font-semibold text-surface-700">لا توجد مصروفات</p>
            <p className="text-surface-400 mt-1 text-sm">لم يتم تسجيل أي مصروفات حتى الآن</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-surface-50 border-b border-surface-200">
                <tr>
                  <th className="text-right py-3 px-4 text-surface-500 font-medium">التاريخ</th>
                  <th className="text-right py-3 px-4 text-surface-500 font-medium">البيان (الوصف)</th>
                  <th className="text-right py-3 px-4 text-surface-500 font-medium">رقم الإيصال</th>
                  <th className="text-left py-3 px-4 text-surface-500 font-medium">المبلغ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-100">
                {expenses.map((expense) => (
                  <tr key={expense.id} className="hover:bg-surface-50 transition-colors">
                    <td className="py-3 px-4 text-surface-600">
                      {new Date(expense.expenseDate).toLocaleDateString('ar-EG', { dateStyle: 'long' })}
                    </td>
                    <td className="py-3 px-4 font-medium text-surface-900">{expense.description}</td>
                    <td className="py-3 px-4 text-surface-500">{expense.receiptNumber || '-'}</td>
                    <td className="py-3 px-4 text-left font-bold text-danger-600">
                      {formatCurrency(expense.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* نافذة تسجيل مصروف */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <form onSubmit={handleAddExpense} className="bg-white rounded-2xl w-full max-w-md shadow-2xl overflow-hidden animate-scale-up">
            <div className="p-4 border-b border-surface-100 flex justify-between items-center bg-surface-50">
              <h2 className="font-bold text-lg">تسجيل مصروف جديد</h2>
              <button type="button" onClick={() => setShowAddModal(false)} className="text-surface-400 hover:text-danger-500">✕</button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm mb-1 text-surface-600">المبلغ</label>
                <input required type="number" min="0.01" step="0.01" className="input-field w-full text-xl font-bold text-danger-600" value={newExpense.amount} onChange={e => setNewExpense({...newExpense, amount: e.target.value})} placeholder="0.00" />
              </div>
              
              <div>
                <label className="block text-sm mb-1 text-surface-600 font-bold">مصدر الدفع</label>
                <select 
                  required 
                  className="input-field w-full" 
                  value={newExpense.registerId ? `register-${newExpense.registerId}` : `account-${newExpense.accountId}`}
                  onChange={e => {
                    const val = e.target.value;
                    if (val.startsWith('register-')) {
                      setNewExpense({...newExpense, registerId: val.replace('register-', ''), accountId: ''});
                    } else {
                      setNewExpense({...newExpense, accountId: val.replace('account-', ''), registerId: ''});
                    }
                  }}
                >
                  <option value="">-- اختر مصدر الدفع --</option>
                  {registers.length > 0 && (
                    <optgroup label="💵 الخزائن">
                      {registers.map(reg => (
                        <option key={reg.id} value={`register-${reg.id}`}>
                          {reg.name} ({reg.type === 'main' ? '🏦 رئيسية' : '🧑‍💼 كاشير'} - رصيد: {formatCurrency(reg.balance)})
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {accounts.length > 0 && (
                    <optgroup label="🏦 الحسابات البنكية والمحافظ">
                      {accounts.map(acc => (
                        <option key={acc.id} value={`account-${acc.id}`}>
                          {acc.name} - رصيد: {formatCurrency(acc.balance)}
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {registers.length === 0 && accounts.length === 0 && (
                    <option value="" disabled>لا توجد خزائن أو حسابات مسجلة!</option>
                  )}
                </select>
                <p className="text-xs text-surface-400 mt-1">سيتم خصم المبلغ تلقائياً من المصدر المختار</p>
              </div>

              <div>
                <label className="block text-sm mb-1 text-surface-600">البيان (تفاصيل المصروف)</label>
                <input required type="text" className="input-field w-full" value={newExpense.description} onChange={e => setNewExpense({...newExpense, description: e.target.value})} placeholder="مثال: فاتورة كهرباء شهر مايو" />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm mb-1 text-surface-600">التاريخ</label>
                  <input required type="date" className="input-field w-full" value={newExpense.expenseDate} onChange={e => setNewExpense({...newExpense, expenseDate: e.target.value})} />
                </div>
                <div>
                  <label className="block text-sm mb-1 text-surface-600">رقم الإيصال (اختياري)</label>
                  <input type="text" className="input-field w-full" value={newExpense.receiptNumber} onChange={e => setNewExpense({...newExpense, receiptNumber: e.target.value})} />
                </div>
              </div>
            </div>
            <div className="p-4 border-t border-surface-100 bg-surface-50 flex gap-2">
              <button type="submit" disabled={isSubmitting || !newExpense.amount} className="btn-primary flex-1 disabled:opacity-50">
                {isSubmitting ? 'جاري الحفظ...' : 'تأكيد الخصم والتسجيل'}
              </button>
              <button type="button" onClick={() => setShowAddModal(false)} className="btn-secondary flex-1">إلغاء</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
