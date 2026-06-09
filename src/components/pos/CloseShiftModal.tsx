'use client';

import { useState, useEffect } from 'react';

interface ShiftSummary {
  totalSales: number;
  totalPayments: number;
  totalExpenses: number;
  byMethod: { name: string; type: string; total: number }[];
}

interface CloseShiftModalProps {
  shiftId: string;
  startCash: number;
  shiftSummary?: ShiftSummary | null;
  onClose: () => void;
  onConfirm: () => void;
}

export default function CloseShiftModal({ shiftId, startCash, shiftSummary, onClose, onConfirm }: CloseShiftModalProps) {
  const [endCash, setEndCash] = useState('0');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [report, setReport] = useState<any>(null);

  const handleSubmit = async () => {
    setIsSubmitting(true);
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch('/api/shifts/close', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ endCash: parseFloat(endCash) }),
      });
      const data = await res.json();
      
      if (data.success) {
        setReport(data.data.report);
      } else {
        alert(data.message);
      }
    } catch {
      alert('خطأ في الاتصال');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleFinish = () => {
    onConfirm();
    onClose();
  };

  // لو التقرير طلع، نظهر شاشة الملخص
  if (report) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div className="absolute inset-0 bg-black/60" />
        <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md animate-fade-in max-h-[90vh] overflow-y-auto" dir="rtl">
          <div className="p-6 text-center border-b bg-success-50">
            <div className="w-16 h-16 bg-success-100 rounded-full flex items-center justify-center mx-auto mb-2">
              <span className="text-3xl">✅</span>
            </div>
            <h2 className="text-xl font-bold text-success-800">تم إغلاق الوردية</h2>
          </div>

          <div className="p-6 space-y-4 text-sm">
          {/* ═══════ ملخص المبيعات ═══════ */}
          {shiftSummary && shiftSummary.byMethod.length > 0 && (
            <div className="bg-primary-50 rounded-xl p-4 space-y-2 border border-primary-200">
              <h3 className="font-bold text-primary-800 text-center mb-3">📊 ملخص مبيعات الوردية</h3>
              {shiftSummary.byMethod.map((m, i) => (
                <div key={i} className="flex justify-between items-center">
                  <span className="text-surface-700">
                    {m.type === 'cash' ? '💵' : m.type === 'card' ? '💳' : m.type === 'mobile_wallet' ? '📱' : '💰'} {m.name}
                  </span>
                  <span className="font-bold text-surface-900">{m.total.toFixed(2)} ج.م</span>
                </div>
              ))}
              <div className="border-t border-primary-200 pt-2 mt-2">
  <div className="flex justify-between items-center font-bold">
    <span className="text-primary-800">🧾 إجمالي المبيعات</span>
    <span className="text-primary-800">{shiftSummary.totalSales.toFixed(2)} ج.م</span>
  </div>
  <div className="flex justify-between items-center font-bold text-sm mt-1">
    <span className="text-primary-700">💵 المدفوع فعلياً</span>
    <span className="text-primary-700">{shiftSummary.totalPayments.toFixed(2)} ج.م</span>
  </div>
  {shiftSummary.totalExpenses > 0 && (
    <div className="flex justify-between items-center font-bold text-sm mt-1">
      <span className="text-danger-700">💸 إجمالي المصروفات</span>
      <span className="text-danger-700">- {shiftSummary.totalExpenses.toFixed(2)} ج.م</span>
    </div>
  )}
</div>
            </div>
          )}

          {/* ═══════ إجمالي الكاش المتوقع ═══════ */}
          {shiftSummary && (() => {
            const cashMethod = shiftSummary.byMethod.find((m: { type: string }) => m.type === 'cash');
            const cashSales = cashMethod?.total || 0;
            const expectedCash = report.startCash + cashSales;
            return (
              <div className="bg-blue-50 rounded-xl p-4 space-y-2 border border-blue-200">
                <h3 className="font-bold text-blue-800 text-center mb-3">🧮 إجمالي الكاش المتوقع</h3>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-blue-600">💵 المبلغ المبدئي:</span>
                  <span className="font-bold text-blue-800">{report.startCash.toFixed(2)} ج.م</span>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-blue-600">💰 مبيعات نقدي:</span>
                  <span className="font-bold text-blue-800">+ {cashSales.toFixed(2)} ج.م</span>
                </div>
                <div className="flex justify-between items-center font-bold text-lg pt-2 border-t border-blue-200">
                  <span className="text-blue-700">🧮 إجمالي الكاش المتوقع:</span>
                  <span className="text-blue-900">{expectedCash.toFixed(2)} ج.م</span>
                </div>
              </div>
            );
          })()}

          {/* ═══════ بيانات القفل ═══════ */}
          <div className="flex justify-between font-bold">
            <span>مبيعات نقدي (من النظام):</span>
            <span>{report.cashSales.toFixed(2)} ج.م</span>
          </div>
          <div className="flex justify-between font-bold border-b pb-2">
            <span>إجمالي الكاش المتوقع:</span>
            <span className="text-primary-700">{report.expectedCash.toFixed(2)} ج.م</span>
          </div>
            
            <div className="flex justify-between font-bold text-lg">
              <span>المبلغ الفعلي:</span>
              <span>{report.actualCash.toFixed(2)} ج.م</span>
            </div>

            <div className={`p-3 rounded-lg text-center font-bold text-lg ${
              report.difference === 0 ? 'bg-surface-100 text-surface-700' :
              report.difference > 0 ? 'bg-success-100 text-success-700' : 'bg-danger-100 text-danger-700'
            }`}>
              الفرق: {report.difference > 0 ? '+' : ''}{report.difference.toFixed(2)} ج.م
              {report.difference < 0 && <span className="block text-xs">(عجز)</span>}
              {report.difference > 0 && <span className="block text-xs">(زيادة)</span>}
            </div>
          </div>

          <div className="p-6 border-t">
            <button onClick={handleFinish} className="btn-primary w-full py-3 font-bold">
              إنهاء وخروج
            </button>
          </div>
        </div>
      </div>
    );
  }

  // شاشة ادخال المبلغ
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md animate-fade-in max-h-[90vh] overflow-y-auto" dir="rtl">
        <div className="p-6 border-b">
          <h2 className="text-xl font-bold text-surface-900 flex items-center gap-2">
            🔒 قفل الوردية (نهاية الشيفت)
          </h2>
        </div>

        <div className="p-6 space-y-5">
          {/* ═══════ ملخص المبيعات ═══════ */}
          {shiftSummary && shiftSummary.byMethod.length > 0 && (
            <div className="bg-primary-50 rounded-xl p-4 space-y-2 border border-primary-200">
              <h3 className="font-bold text-primary-800 text-center mb-3">📊 ملخص مبيعات الوردية</h3>
              {shiftSummary.byMethod.map((m, i) => (
                <div key={i} className="flex justify-between items-center">
                  <span className="text-surface-700">
                    {m.type === 'cash' ? '💵' : m.type === 'card' ? '💳' : m.type === 'mobile_wallet' ? '📱' : '💰'} {m.name}
                  </span>
                  <span className="font-bold text-surface-900">{m.total.toFixed(2)} ج.م</span>
                </div>
              ))}
              <div className="border-t border-primary-200 pt-2 mt-2">
  <div className="flex justify-between items-center font-bold">
    <span className="text-primary-800">🧾 إجمالي المبيعات</span>
    <span className="text-primary-800">{shiftSummary.totalSales.toFixed(2)} ج.م</span>
  </div>
  <div className="flex justify-between items-center font-bold text-sm mt-1">
    <span className="text-primary-700">💵 المدفوع فعلياً</span>
    <span className="text-primary-700">{shiftSummary.totalPayments.toFixed(2)} ج.م</span>
  </div>
  {shiftSummary.totalExpenses > 0 && (
    <div className="flex justify-between items-center font-bold text-sm mt-1">
      <span className="text-danger-700">💸 إجمالي المصروفات</span>
      <span className="text-danger-700">- {shiftSummary.totalExpenses.toFixed(2)} ج.م</span>
    </div>
  )}
</div>
            </div>
          )}

          <div className="bg-surface-50 p-4 rounded-xl text-sm space-y-2">
             <p className="text-surface-500">المبلغ المبدئي:</p>
             <p className="text-lg font-bold text-surface-900">{startCash.toFixed(2)} ج.م</p>
          </div>

          {/* ═══════ إجمالي الكاش المتوقع ═══════ */}
          {shiftSummary && (() => {
            const cashMethod = shiftSummary.byMethod.find((m: { type: string }) => m.type === 'cash');
            const cashSales = cashMethod?.total || 0;
            const expectedCash = startCash + cashSales - (shiftSummary.totalExpenses || 0);
            return (
              <div className="bg-blue-50 rounded-xl p-4 space-y-2 border border-blue-200">
                <h3 className="font-bold text-blue-800 text-center mb-3">🧮 إجمالي الكاش المتوقع</h3>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-blue-600">💵 المبلغ المبدئي:</span>
                  <span className="font-bold text-blue-800">{startCash.toFixed(2)} ج.م</span>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-blue-600">💰 مبيعات نقدي:</span>
                  <span className="font-bold text-blue-800">+ {cashSales.toFixed(2)} ج.م</span>
                </div>
                <div className="flex justify-between items-center font-bold text-lg pt-2 border-t border-blue-200">
                  <span className="text-blue-700">🧮 إجمالي الكاش المتوقع:</span>
                  <span className="text-blue-900">{expectedCash.toFixed(2)} ج.م</span>
                </div>
              </div>
            );
          })()}

          <div>
            <label className="input-label font-bold">عد الفلوس اللي في الخزنة دلوقتي:</label>
            <input
              type="number"
              value={endCash}
              onChange={(e) => setEndCash(e.target.value)}
              className="input-field text-2xl font-bold text-center py-4"
              placeholder="0.00"
              autoFocus
            />
          </div>
        </div>

        <div className="p-6 bg-surface-50 border-t flex gap-3">
          <button
            onClick={handleSubmit}
            disabled={isSubmitting}
            className="btn-danger flex-1 py-3 text-lg font-bold"
          >
            {isSubmitting ? 'جاري الحساب...' : 'تأكيد القفل'}
          </button>
          <button onClick={onClose} className="btn-secondary px-6 font-bold">
            إلغاء
          </button>
        </div>
      </div>
    </div>
  );
}