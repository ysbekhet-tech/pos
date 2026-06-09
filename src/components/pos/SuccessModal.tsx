'use client';

// ============================================
// نافذة نجاح البيع (مبسطة + طباعة تلقائية)
// ============================================

import { useEffect } from 'react';

interface SuccessModalProps {
  invoiceNumber: string;
  totalAmount: number;
  paidAmount: number;
  changeAmount: number;
  itemsCount: number;
  paymentMethod: string;
  onNewSale: () => void;
  onClose: () => void;
}

export default function SuccessModal({
  invoiceNumber,
  totalAmount,
  paidAmount,
  changeAmount,
  itemsCount,
  paymentMethod,
  onNewSale,
  onClose,
}: SuccessModalProps) {
  
  // طباعة تلقائية بمجرد ظهور الشاشة
  useEffect(() => {
    const timer = setTimeout(() => {
      window.print(); // ممكن تغيرها لو عندك دالة طباعة مخصصة
    }, 500); // تأخير بسيط عشان تفتح الشاشة
    return () => clearTimeout(timer);
  }, []);

  const total = Number(totalAmount) || 0;
  const paid = Number(paidAmount) || 0;
  const change = Number(changeAmount) || 0;

  const now = new Date();
  const dateStr = now.toLocaleDateString('ar-EG', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
  const timeStr = now.toLocaleTimeString('ar-EG', {
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />

      <div className="relative bg-white rounded-2xl shadow-modal w-full max-w-sm animate-fade-in" dir="rtl">
        {/* أيقونة النجاح */}
        <div className="pt-8 pb-2 text-center">
          <div className="w-20 h-20 bg-success-100 rounded-full flex items-center justify-center mx-auto mb-3">
            <svg className="w-10 h-10 text-success-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h2 className="text-2xl font-bold text-surface-900">تمت العملية بنجاح!</h2>
        </div>

        {/* تفاصيل الفاتورة */}
        <div className="mx-6 mb-4 border border-surface-200 rounded-xl overflow-hidden">
          <div className="bg-surface-800 text-white px-4 py-3 text-center">
            <p className="font-bold text-sm">فاتورة بيع</p>
            <p className="text-xs text-surface-300 mt-0.5">{dateStr} — {timeStr}</p>
          </div>

          <div className="divide-y divide-surface-100">
            <div className="flex justify-between px-4 py-2.5">
              <span className="text-sm text-surface-600 font-bold">رقم الفاتورة</span>
              <span className="text-sm font-bold text-surface-900 font-mono" dir="ltr">{invoiceNumber}</span>
            </div>
            <div className="flex justify-between px-4 py-2.5">
              <span className="text-sm text-surface-600 font-bold">عدد الأصناف</span>
              <span className="text-sm font-bold text-surface-900">{itemsCount}</span>
            </div>
            <div className="flex justify-between px-4 py-2.5">
              <span className="text-sm text-surface-600 font-bold">طريقة الدفع</span>
              <span className="text-sm font-bold text-surface-900">{paymentMethod}</span>
            </div>
            <div className="flex justify-between px-4 py-2.5 bg-surface-50">
              <span className="text-sm font-bold text-surface-700">الإجمالي</span>
              <span className="text-lg font-bold text-surface-900" dir="ltr">{total.toFixed(2)} ج.م</span>
            </div>
            <div className="flex justify-between px-4 py-2.5">
              <span className="text-sm text-surface-600 font-bold">المدفوع</span>
              <span className="text-sm font-bold text-success-600" dir="ltr">{paid.toFixed(2)} ج.م</span>
            </div>
            {change > 0 && (
              <div className="flex justify-between px-4 py-2.5 bg-success-50">
                <span className="text-sm font-bold text-success-700">الصرف</span>
                <span className="text-sm font-bold text-success-700" dir="ltr">{change.toFixed(2)} ج.م</span>
              </div>
            )}
          </div>
        </div>

        {/* زر بيع جديد فقط */}
        <div className="px-6 pb-6">
          <button
            onClick={onNewSale}
            className="btn-primary w-full py-3 text-lg font-bold flex items-center justify-center gap-2"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4m8 0l8 8M4 12h8m0-8l-8 8" />
            </svg>
            بيع جديد
          </button>
        </div>
      </div>
    </div>
  );
}