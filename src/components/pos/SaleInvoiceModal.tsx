'use client';

import { useState, useRef, useEffect } from 'react';
import EditPaymentModal from './EditPaymentModal';
import AddItemModal from './AddItemModal';
import ThermalPrintModal from './ThermalPrintModal';

interface PaymentMethod {
  id: string;
  name: string;
  type: string;
}

export interface SaleItemLine {
  id: string;
  productId: string;
  productName: string;
  quantity: number;
  price: number;
}

export interface SaleInvoiceData {
  invoiceNumber: string;
  invoiceId: string;
  totalAmount: number;
  paidAmount: number;
  changeAmount: number;
  paymentMethod: string;
  status: string;
  saleItems: SaleItemLine[];
  createdAt?: string;
  cashierName?: string;
  branchName?: string;
}

interface SaleInvoiceModalProps {
  data: SaleInvoiceData;
  mode: 'success' | 'view';
  paymentMethods: PaymentMethod[];
  onNewSale?: () => void;
  onClose: () => void;
  onUpdatePayment: (saleId: string, paymentMethodId: string, referenceNumber?: string) => Promise<boolean>;
  onAddItem: (saleId: string, productId: string, quantity: number) => Promise<boolean>;
  onReturnItem: (saleId: string, saleItemId: string, quantity: number, reason?: string) => Promise<boolean>;
  onCancelSale: (saleId: string, reason: string) => Promise<boolean>;
}

export default function SaleInvoiceModal({
  data,
  mode,
  paymentMethods,
  onNewSale,
  onClose,
  onUpdatePayment,
  onAddItem,
  onReturnItem,
  onCancelSale,
}: SaleInvoiceModalProps) {
  const [showEditPayment, setShowEditPayment] = useState(false);
  const [showAddItem, setShowAddItem] = useState(false);
  const [showThermalPrint, setShowThermalPrint] = useState(false);
  const [returningItem, setReturningItem] = useState<SaleItemLine | null>(null);
  const [returnQty, setReturnQty] = useState(1);
  const [returnReason, setReturnReason] = useState('');
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const printRef = useRef<HTMLDivElement>(null);

  const total = Number(data.totalAmount) || 0;
  const paid = Number(data.paidAmount) || 0;
  const change = Number(data.changeAmount) || 0;
  const isCancelled = data.status === 'cancelled';

  // === 1. الطباعة التلقائية عند النجاح ===
  useEffect(() => {
    if (mode === 'success') {
      const timer = setTimeout(() => {
        handlePrint();
      }, 600); // انتظار نصف ثانية لظهور النافذة
      return () => clearTimeout(timer);
    }
  }, [mode]);

  const dateStr = data.createdAt
    ? new Date(data.createdAt).toLocaleDateString('ar-EG', { year: 'numeric', month: 'long', day: 'numeric' })
    : new Date().toLocaleDateString('ar-EG', { year: 'numeric', month: 'long', day: 'numeric' });
  const timeStr = data.createdAt
    ? new Date(data.createdAt).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })
    : new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });

  // === دالة الطباعة ===
  const handlePrint = () => {
    const content = printRef.current;
    if (!content) return;
    const win = window.open('', '_blank');
    if (!win) return;
    win.document.write(`
      <html dir="rtl"><head><title>فاتورة ${data.invoiceNumber}</title>
      <style>
        body { font-family: Tajawal, Arial, sans-serif; padding: 20px; max-width: 300px; margin: 0 auto; }
        h2 { text-align: center; margin: 0 0 4px; font-size: 16px; font-weight: bold; }
        .meta { text-align: center; font-size: 12px; color: #666; margin-bottom: 12px; }
        table { width: 100%; border-collapse: collapse; font-size: 12px; }
        th, td { padding: 4px 0; text-align: right; border-bottom: 1px dashed #ddd; }
        .total { font-weight: bold; font-size: 14px; margin-top: 8px; }
        .center { text-align: center; }
      </style></head><body>
      ${content.innerHTML}
      </body></html>
    `);
    win.document.close();
    win.print();
  };

  const handleReturn = async () => {
    if (!returningItem || returnQty <= 0) return;
    setIsSubmitting(true);
    const ok = await onReturnItem(data.invoiceId, returningItem.id, returnQty, returnReason);
    setIsSubmitting(false);
    if (ok) {
      setReturningItem(null);
      setReturnReason('');
    }
  };

  const handleCancel = async () => {
    if (!cancelReason.trim()) return;
    setIsSubmitting(true);
    const ok = await onCancelSale(data.invoiceId, cancelReason);
    setIsSubmitting(false);
    if (ok) setShowCancelConfirm(false);
  };

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div className="absolute inset-0 bg-black/50" onClick={onClose} />

        <div className="relative bg-white rounded-2xl shadow-modal w-full max-w-lg max-h-[92vh] flex flex-col animate-fade-in" dir="rtl">
          {/* رأس النافذة */}
          {mode === 'success' ? (
            <div className="pt-6 pb-2 text-center flex-shrink-0">
              <div className="w-16 h-16 bg-success-100 rounded-full flex items-center justify-center mx-auto mb-2">
                <svg className="w-8 h-8 text-success-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <h2 className="text-xl font-bold text-surface-900">تمت العملية بنجاح!</h2>
            </div>
          ) : (
            <div className="px-6 pt-5 pb-2 flex-shrink-0">
              <h2 className="text-xl font-bold text-surface-900">تفاصيل الفاتورة</h2>
            </div>
          )}

          {/* تفاصيل الفاتورة */}
          <div className="mx-6 mb-3 border border-surface-200 rounded-xl overflow-hidden flex-shrink-0">
            <div ref={printRef}>
              <div className="bg-surface-800 text-white px-4 py-3 text-center">
                <p className="font-bold text-sm">فاتورة بيع</p>
                {data.branchName && <p className="text-xs text-surface-300">{data.branchName}</p>}
                <p className="text-xs text-surface-300 mt-0.5">{dateStr} — {timeStr}</p>
              </div>

              <div className="divide-y divide-surface-100">
                <div className="flex justify-between px-4 py-2">
                  <span className="text-sm text-surface-500 font-bold">رقم الفاتورة</span>
                  <span className="text-sm font-bold font-mono" dir="ltr">{data.invoiceNumber}</span>
                </div>
                {data.cashierName && (
                  <div className="flex justify-between px-4 py-2">
                    <span className="text-sm text-surface-500 font-bold">الكاشير</span>
                    <span className="text-sm font-bold">{data.cashierName}</span>
                  </div>
                )}
                <div className="flex justify-between px-4 py-2">
                  <span className="text-sm text-surface-500 font-bold">الحالة</span>
                  <span className={`text-sm font-bold ${isCancelled ? 'text-danger-600' : 'text-success-600'}`}>
                    {isCancelled ? 'ملغاة' : 'مكتملة'}
                  </span>
                </div>
                <div className="flex justify-between px-4 py-2">
                  <span className="text-sm text-surface-500 font-bold">طريقة الدفع</span>
                  <span className="text-sm font-bold">{data.paymentMethod}</span>
                </div>
              </div>

              {data.saleItems.length > 0 && (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-surface-50">
                      <th className="text-right px-3 py-2 text-xs text-surface-500 font-bold">المنتج</th>
                      <th className="text-center px-2 py-2 text-xs text-surface-500 font-bold">كمية</th>
                      <th className="text-left px-3 py-2 text-xs text-surface-500 font-bold" dir="ltr">السعر</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.saleItems.map((item) => (
                      <tr key={item.id} className="border-t border-surface-100">
                        <td className="px-3 py-2 text-surface-800 font-bold">{item.productName}</td>
                        <td className="px-2 py-2 text-center font-bold">{item.quantity}</td>
                        <td className="px-3 py-2 text-left font-bold" dir="ltr">{item.price.toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              <div className="border-t border-surface-200 px-4 py-2 space-y-1">
                <div className="flex justify-between text-sm font-bold">
                  <span>الإجمالي</span>
                  <span dir="ltr">{total.toFixed(2)} ج.م</span>
                </div>
                <div className="flex justify-between text-sm text-success-600 font-bold">
                  <span>المدفوع</span>
                  <span dir="ltr">{paid.toFixed(2)} ج.م</span>
                </div>
                {change > 0 && (
                  <div className="flex justify-between text-sm text-success-700 font-bold">
                    <span>الصرف</span>
                    <span dir="ltr">{change.toFixed(2)} ج.م</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* === 2. الأزرار (مخفية في وضع النجاح) === */}
          {!isCancelled && (
            <div className="px-6 pb-4 space-y-2 overflow-y-auto flex-shrink-0">
              
              {/* زرار الطباعة يظهروا دايماً */}
              <button onClick={handlePrint} className="btn-secondary w-full py-2 text-sm font-bold flex items-center justify-center gap-2">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
                </svg>
                إعادة طباعة الفاتورة
              </button>

              <button
                onClick={() => setShowThermalPrint(true)}
                className="btn-secondary w-full py-2 text-sm font-bold flex items-center justify-center gap-2"
              >
                🖨️ طباعة حرارية
              </button>

              {/* باقي الأزرار (تعديل/استرجاع/إلغاء) تظهر بس لما تكون بتعمل View لفاتورة قديمة */}
              {mode === 'view' && (
                <>
                  <button onClick={() => setShowEditPayment(true)} className="btn-secondary w-full py-2 text-sm font-bold">
                    تعديل طريقة الدفع
                  </button>

                  <button onClick={() => setShowAddItem(true)} className="btn-secondary w-full py-2 text-sm font-bold">
                    إضافة منتج
                  </button>

                  {data.saleItems.map((item) => (
                    <button
                      key={item.id}
                      onClick={() => { setReturningItem(item); setReturnQty(1); }}
                      className="w-full py-2 text-sm font-bold text-warning-700 bg-warning-50 hover:bg-warning-100 border border-warning-200 rounded-lg"
                    >
                      استرجاع: {item.productName}
                    </button>
                  ))}

                  <button
                    onClick={() => setShowCancelConfirm(true)}
                    className="w-full py-2 text-sm font-bold text-danger-600 bg-danger-50 hover:bg-danger-100 border border-danger-200 rounded-lg"
                  >
                    إلغاء الفاتورة بالكامل
                  </button>
                </>
              )}
            </div>
          )}

          {/* الفوتر */}
          <div className="px-6 pb-5 space-y-2 flex-shrink-0 border-t border-surface-100 pt-4">
            {mode === 'success' && onNewSale && (
              <button onClick={onNewSale} className="btn-primary w-full py-3 text-lg font-bold">
                بيع جديد
              </button>
            )}
            <button onClick={onClose} className="btn-secondary w-full py-2.5 font-bold">
              إغلاق
            </button>
          </div>
        </div>
      </div>

      {/* النوافذ الصغيرة (Modals) */}
      {showEditPayment && (
        <EditPaymentModal
          saleId={data.invoiceId}
          currentMethod={data.paymentMethod}
          paymentMethods={paymentMethods}
          onConfirm={async (saleId, methodId, ref) => {
            setIsSubmitting(true);
            const ok = await onUpdatePayment(saleId, methodId, ref);
            setIsSubmitting(false);
            if (ok) setShowEditPayment(false);
          }}
          onCancel={() => setShowEditPayment(false)}
        />
      )}

      {showAddItem && (
        <AddItemModal
          isSubmitting={isSubmitting}
          onAdd={async (productId, qty) => {
            setIsSubmitting(true);
            const ok = await onAddItem(data.invoiceId, productId, qty);
            setIsSubmitting(false);
            if (ok) setShowAddItem(false);
          }}
          onCancel={() => setShowAddItem(false)}
        />
      )}

      {returningItem && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50" onClick={() => setReturningItem(null)} />
          <div className="relative bg-white rounded-2xl shadow-modal w-full max-w-sm p-6 space-y-4" dir="rtl">
            <h3 className="font-bold text-surface-900 text-lg">استرجاع منتج</h3>
            <p className="text-sm text-surface-600 font-bold">{returningItem.productName}</p>
            <div>
              <label className="input-label font-bold">الكمية (الحد الأقصى: {returningItem.quantity})</label>
              <input
                type="number"
                value={returnQty}
                onChange={(e) => setReturnQty(Math.min(returningItem.quantity, Math.max(1, parseInt(e.target.value) || 1)))}
                className="input-field font-bold"
                min={1}
                max={returningItem.quantity}
                dir="ltr"
              />
            </div>
            <div>
              <label className="input-label font-bold">السبب (اختياري)</label>
              <input
                type="text"
                value={returnReason}
                onChange={(e) => setReturnReason(e.target.value)}
                className="input-field font-bold"
                placeholder="مثال: المنتج به عيب"
              />
            </div>
            <div className="flex gap-3">
              <button onClick={handleReturn} disabled={isSubmitting} className="btn-warning flex-1 py-2.5 font-bold">
                {isSubmitting ? 'جاري...' : 'تأكيد الاسترجاع'}
              </button>
              <button onClick={() => setReturningItem(null)} className="btn-secondary px-6 font-bold">إلغاء</button>
            </div>
          </div>
        </div>
      )}

      {showThermalPrint && (
        <ThermalPrintModal
          invoiceData={data}
          onClose={() => setShowThermalPrint(false)}
        />
      )}

      {showCancelConfirm && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50" onClick={() => setShowCancelConfirm(false)} />
          <div className="relative bg-white rounded-2xl shadow-modal w-full max-w-sm p-6 space-y-4" dir="rtl">
            <h3 className="font-bold text-danger-700 text-lg">إلغاء الفاتورة بالكامل</h3>
            <p className="text-sm text-surface-500 font-bold">سيتم إرجاع كل المنتجات للمخزون.</p>
            <div>
              <label className="input-label font-bold">السبب <span className="text-danger-500">*</span></label>
              <textarea
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                className="input-field min-h-[80px] font-bold"
                placeholder="مثال: خطأ في تسجيل البيع"
              />
            </div>
            <div className="flex gap-3">
              <button
                onClick={handleCancel}
                disabled={isSubmitting || !cancelReason.trim()}
                className="flex-1 py-2.5 bg-danger-600 text-white rounded-lg font-bold hover:bg-danger-700 disabled:opacity-50"
              >
                {isSubmitting ? 'جاري...' : 'تأكيد الإلغاء'}
              </button>
              <button onClick={() => setShowCancelConfirm(false)} className="btn-secondary px-6 font-bold">تراجع</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}