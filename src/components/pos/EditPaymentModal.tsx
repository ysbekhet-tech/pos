'use client';

// ============================================
// نافذة تعديل طريقة الدفع
// ============================================

import { useState } from 'react';

interface PaymentMethod {
  id: string;
  name: string;
  type: string;
}

interface EditPaymentModalProps {
  saleId: string;
  currentMethod: string;
  paymentMethods: PaymentMethod[];
  onConfirm: (saleId: string, paymentMethodId: string, referenceNumber?: string) => void | Promise<void | boolean>;
  onCancel: () => void;
}

export default function EditPaymentModal({
  saleId,
  currentMethod,
  paymentMethods,
  onConfirm,
  onCancel,
}: EditPaymentModalProps) {
  const [selectedMethod, setSelectedMethod] = useState('');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async () => {
    if (!selectedMethod) return;
    setIsSubmitting(true);
    try {
      const result = await onConfirm(saleId, selectedMethod, referenceNumber || undefined);
      if (result !== false) setSuccess(true);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (success) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div className="absolute inset-0 bg-black/50" onClick={onCancel} />
        <div className="relative bg-white rounded-2xl shadow-modal w-full max-w-sm p-8 text-center animate-fade-in" dir="rtl">
          <div className="w-16 h-16 bg-success-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-success-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h2 className="text-lg font-bold text-surface-900 mb-2">تم تعديل طريقة الدفع</h2>
          <p className="text-surface-500 text-sm">تم تغيير الطريقة من "{currentMethod}" بنجاح</p>
          <button onClick={onCancel} className="btn-primary w-full mt-6 py-2.5">
            حسناً
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={onCancel} />

      <div className="relative bg-white rounded-2xl shadow-modal w-full max-w-md animate-fade-in" dir="rtl">
        <div className="px-6 py-4 border-b border-surface-100">
          <h2 className="text-lg font-bold text-surface-900">تعديل طريقة الدفع</h2>
          <p className="text-xs text-surface-400 mt-0.5">الطريقة الحالية: {currentMethod}</p>
        </div>

        <div className="p-6 space-y-5">
          <div>
            <label className="input-label">الطريقة الجديدة</label>
            <div className="grid grid-cols-2 gap-2">
              {paymentMethods.map((method) => (
                <button
                  key={method.id}
                  onClick={() => setSelectedMethod(method.id)}
                  className={`p-3 rounded-xl border-2 text-center transition-all duration-200 ${
                    selectedMethod === method.id
                      ? 'border-primary-500 bg-primary-50 text-primary-700'
                      : 'border-surface-200 hover:border-surface-300 text-surface-600'
                  }`}
                >
                  <span className="text-lg">
                    {method.type === 'cash' ? '💵' : method.type === 'card' ? '💳' : method.type === 'wallet' ? '📱' : '🏦'}
                  </span>
                  <p className="text-sm font-medium mt-1">{method.name}</p>
                </button>
              ))}
            </div>
          </div>

          {/* رقم المرجع لغير النقدي */}
          {selectedMethod && paymentMethods.find((m) => m.id === selectedMethod)?.type !== 'cash' && (
            <div>
              <label className="input-label">رقم العملية</label>
              <input
                type="text"
                value={referenceNumber}
                onChange={(e) => setReferenceNumber(e.target.value)}
                className="input-field"
                placeholder="اختياري"
                dir="ltr"
              />
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-surface-100 flex items-center gap-3">
          <button
            onClick={handleSubmit}
            disabled={!selectedMethod || isSubmitting}
            className="btn-primary flex-1 py-3 font-bold flex items-center justify-center gap-2"
          >
            {isSubmitting ? (
              <>
                <div className="spinner border-white border-t-transparent" />
                <span>جاري التعديل...</span>
              </>
            ) : (
              'تأكيد التعديل'
            )}
          </button>
          <button onClick={onCancel} className="btn-secondary px-6" disabled={isSubmitting}>
            إلغاء
          </button>
        </div>
      </div>
    </div>
  );
}