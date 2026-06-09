'use client';

// ============================================
// نافذة الدفع - تم تعديلها لجعل النقدي هو الافتراضي
// ============================================

import { useState, useEffect, useMemo } from 'react';

interface PaymentMethod {
  id: string;
  name: string;
  type: string;
}

interface PaymentModalProps {
  totalAmount: number;
  paymentMethods: PaymentMethod[];
  onConfirm: (payments: { paymentMethodId: string; amount: number; referenceNumber?: string }[]) => void;
  onCancel: () => void;
}

export default function PaymentModal({
  totalAmount,
  paymentMethods,
  onConfirm,
  onCancel,
}: PaymentModalProps) {
  // ترتيب طرق الدفع: النقدي دائماً في الأول
  const sortedPaymentMethods = useMemo(() => {
    const cashMethod = paymentMethods.find((m) => m.type === 'cash');
    const otherMethods = paymentMethods.filter((m) => m.type !== 'cash');
    return cashMethod ? [cashMethod, ...otherMethods] : paymentMethods;
  }, [paymentMethods]);

  // تحديد النقدي كاختيار افتراضي
  const defaultMethodId = sortedPaymentMethods.find((m) => m.type === 'cash')?.id || sortedPaymentMethods[0]?.id || '';

  const [selectedMethod, setSelectedMethod] = useState<string>(defaultMethodId);
  const [paidAmount, setPaidAmount] = useState(String(totalAmount));
  const [referenceNumber, setReferenceNumber] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // تحديث الاختيار لو تغيرت الطرق
  useEffect(() => {
    if (sortedPaymentMethods.length > 0 && !sortedPaymentMethods.some((m) => m.id === selectedMethod)) {
      const newDefault = sortedPaymentMethods.find((m) => m.type === 'cash')?.id || sortedPaymentMethods[0].id;
      setSelectedMethod(newDefault);
    }
  }, [sortedPaymentMethods, selectedMethod]);

  const paid = parseFloat(paidAmount) || 0;
  const changeAmount = Math.max(0, paid - totalAmount);
  const remainingAmount = Math.max(0, totalAmount - paid);

  // لما تتغير طريقة الدفع لغير نقدي، نضبط المبلغ
  useEffect(() => {
    const method = sortedPaymentMethods.find((m) => m.id === selectedMethod);
    if (method && method.type !== 'cash') {
      setPaidAmount(String(totalAmount));
    }
  }, [selectedMethod, sortedPaymentMethods, totalAmount]);

  // اختصارات سريعة للعملة
  const quickAmounts = [
    totalAmount,
    Math.ceil(totalAmount / 10) * 10,
    Math.ceil(totalAmount / 20) * 20,
    Math.ceil(totalAmount / 50) * 50,
    Math.ceil(totalAmount / 100) * 100,
    200,
    500,
  ].filter((v, i, arr) => v > 0 && arr.indexOf(v) === i).sort((a, b) => a - b);

  const handleSubmit = () => {
    if (!selectedMethod) return;
    if (paid <= 0) return;

    setIsSubmitting(true);
    onConfirm([
      {
        paymentMethodId: selectedMethod,
        amount: paid,
        referenceNumber: referenceNumber || undefined,
      },
    ]);
  };

  const isCash = sortedPaymentMethods.find((m) => m.id === selectedMethod)?.type === 'cash';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* خلفية */}
      <div className="absolute inset-0 bg-black/50" onClick={onCancel} />

      {/* النافذة */}
      <div className="relative bg-white rounded-2xl shadow-modal w-full max-w-md animate-fade-in" dir="rtl">
        {/* رأس النافذة */}
        <div className="px-6 py-4 border-b border-surface-100">
          <h2 className="text-xl font-bold text-surface-900">إتمام عملية الدفع</h2>
        </div>

        <div className="p-6 space-y-5">
          {/* المبلغ المطلوب */}
          <div className="bg-primary-50 rounded-xl p-4 text-center border-2 border-primary-100">
            <p className="text-sm font-bold text-primary-600 mb-1">المبلغ المطلوب</p>
            <p className="text-4xl font-bold text-primary-700" dir="ltr">
              {totalAmount.toFixed(2)} ج.م
            </p>
          </div>

          {/* طريقة الدفع */}
          <div>
            <label className="input-label font-bold text-surface-800">طريقة الدفع</label>
            <div className="grid grid-cols-2 gap-2">
              {sortedPaymentMethods.map((method) => (
                <button
                  key={method.id}
                  onClick={() => setSelectedMethod(method.id)}
                  className={`p-3 rounded-xl border-2 text-center transition-all duration-200 ${
                    selectedMethod === method.id
                      ? 'border-primary-500 bg-primary-50 text-primary-700 shadow-md'
                      : 'border-surface-200 hover:border-surface-300 text-surface-600'
                  }`}
                >
                  <span className="text-2xl">
                    {method.type === 'cash' ? '💵' : method.type === 'card' ? '💳' : method.type === 'wallet' ? '📱' : '🦄'}
                  </span>
                  <p className="text-sm font-bold mt-1">{method.name}</p>
                </button>
              ))}
            </div>
          </div>

          {/* المبلغ المدفوع - يظهر فقط للدفع النقدي */}
          {isCash ? (
            <div>
              <label className="input-label font-bold text-surface-800">المبلغ المدفوع</label>
              <input
                type="number"
                step="0.01"
                value={paidAmount}
                onChange={(e) => setPaidAmount(e.target.value)}
                className="input-field text-xl font-bold py-3 text-center"
                dir="ltr"
                min="0"
                autoFocus
              />

              {/* اختصارات سريعة للفئات */}
              <div className="flex flex-wrap gap-1.5 mt-2">
                {quickAmounts.map((amount) => (
                  <button
                    key={amount}
                    onClick={() => setPaidAmount(String(amount))}
                    className={`px-3 py-1.5 rounded-lg text-sm font-bold transition-all duration-200 ${
                      paid === amount
                        ? 'bg-primary-600 text-white'
                        : 'bg-surface-100 text-surface-700 hover:bg-surface-200'
                    }`}
                    dir="ltr"
                  >
                    {amount}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            /* لغير النقدي نعرض المبلغ تلقائياً */
            <div className="bg-surface-50 rounded-xl p-4 text-center border border-surface-200">
              <p className="text-sm text-surface-500 mb-1 font-bold">المبلغ المدفوع</p>
              <p className="text-2xl font-bold text-surface-900" dir="ltr">
                {totalAmount.toFixed(2)} ج.م
              </p>
            </div>
          )}

          {/* رقم المرجع */}
          {!isCash && (
            <div>
              <label className="input-label font-bold text-surface-800">رقم المرجع / رقم العملية</label>
              <input
                type="text"
                value={referenceNumber}
                onChange={(e) => setReferenceNumber(e.target.value)}
                className="input-field font-bold"
                placeholder="اختياري"
                dir="ltr"
              />
            </div>
          )}

          {/* الصرف والباقي */}
          {isCash && (
            <div className="rounded-xl border-2 overflow-hidden">
              {remainingAmount > 0 ? (
                <div className="bg-danger-50 px-4 py-3 flex items-center justify-between">
                  <span className="text-sm text-danger-700 font-bold">المتبقي على العميل:</span>
                  <span dir="ltr" className="text-lg font-bold text-danger-700">
                    {remainingAmount.toFixed(2)} ج.م
                  </span>
                </div>
              ) : (
                <div className="bg-success-50 px-4 py-3 flex items-center justify-between">
                  <span className="text-sm text-success-700 font-bold">الصرف للعميل:</span>
                  <span dir="ltr" className="text-lg font-bold text-success-700">
                    {changeAmount.toFixed(2)} ج.م
                  </span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* أزرار */}
        <div className="px-6 py-4 border-t border-surface-100 flex items-center gap-3">
          <button
            onClick={handleSubmit}
            disabled={!selectedMethod || paid <= 0 || (isCash && remainingAmount > 0) || isSubmitting}
            className="btn-success flex-1 py-3 text-lg font-bold flex items-center justify-center gap-2"
          >
            {isSubmitting ? (
              <>
                <div className="spinner border-white border-t-transparent" />
                <span>جاري الحفظ...</span>
              </>
            ) : (
              'تأكيد الدفع'
            )}
          </button>
          <button onClick={onCancel} className="btn-secondary px-6 font-bold" disabled={isSubmitting}>
            إلغاء
          </button>
        </div>
      </div>
    </div>
  );
}