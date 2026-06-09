'use client';

import { useState } from 'react';

interface CashRegister {
  id: string;
  name: string;
  balance: number;
}

interface OpenShiftModalProps {
  cashRegisters: CashRegister[]; // الخزائن المتاحة
  onConfirm: (cashRegisterId: string, startCash: number) => void;
  onClose: () => void;
}

export default function OpenShiftModal({ cashRegisters, onConfirm, onClose }: OpenShiftModalProps) {
  const [selectedRegister, setSelectedRegister] = useState(cashRegisters[0]?.id || '');
  const [startCash, setStartCash] = useState('0');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!selectedRegister) {
      alert('برجاء اختيار الخزنة');
      return;
    }
    setIsSubmitting(true);
    await onConfirm(selectedRegister, parseFloat(startCash) || 0);
    setIsSubmitting(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md animate-fade-in" dir="rtl">
        <div className="p-6 border-b border-surface-200">
          <h2 className="text-xl font-bold text-surface-900 flex items-center gap-2">
            🔓 فتح خزنة جديد (بداية الوردية)
          </h2>
          <p className="text-sm text-surface-500 mt-1">يجب فتح الخزنة قبل البدء في البيع</p>
        </div>

        <div className="p-6 space-y-5">
          {/* اختيار الخزنة */}
          <div>
            <label className="input-label font-bold">اختر الخزنة</label>
            <select
              value={selectedRegister}
              onChange={(e) => setSelectedRegister(e.target.value)}
              className="input-field font-bold"
            >
              {cashRegisters.map((cr) => (
                <option key={cr.id} value={cr.id}>
                  {cr.name} (الرصيد الحالي: {Number(cr.balance).toFixed(2)})
                </option>
              ))}
            </select>
          </div>

          {/* مبلغ البداية */}
          <div>
            <label className="input-label font-bold">المبلغ المبدئي</label>
            <input
              type="number"
              value={startCash}
              onChange={(e) => setStartCash(e.target.value)}
              className="input-field text-xl font-bold text-center"
              placeholder="0.00"
              autoFocus
            />
            <p className="text-xs text-surface-400 mt-1">المبلغ اللي بتستلمه من اللي قبلك عشان تقدر تصرف</p>
          </div>
        </div>

        <div className="p-6 bg-surface-50 border-t flex gap-3">
          <button
            onClick={handleSubmit}
            disabled={isSubmitting}
            className="btn-success flex-1 py-3 text-lg font-bold"
          >
            تأكيد فتح الخزنة
          </button>
          <button onClick={onClose} className="btn-secondary px-6 font-bold">
            إلغاء
          </button>
        </div>
      </div>
    </div>
  );
}