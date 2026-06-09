'use client';

// ============================================
// نافذة طلب استرجاع منتج أو إلغاء فاتورة
// ============================================

import { useState } from 'react';

interface SaleItem {
  id: string;
  productId: string;
  productName: string;
  quantity: number;
  price: number;
}

interface RequestModalProps {
  type: 'sale_return' | 'sale_cancel';
  saleId: string;
  invoiceNumber: string;
  totalAmount: number;
  items: SaleItem[];
  onConfirm: (data: { type: string; saleId: string; customerId?: string; items?: { productId: string; quantity: number }[]; reason: string }) => void;
  onCancel: () => void;
}

export default function RequestModal({
  type,
  invoiceNumber,
  totalAmount,
  items,
  saleId,
  onConfirm,
  onCancel,
}: RequestModalProps) {
  const [reason, setReason] = useState('');
  const [selectedItems, setSelectedItems] = useState<Map<string, number>>(new Map());
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [sent, setSent] = useState(false);

  const toggleItem = (productId: string) => {
    setSelectedItems((prev) => {
      const next = new Map(prev);
      if (next.has(productId)) {
        next.delete(productId);
      } else {
        next.set(productId, 1);
      }
      return next;
    });
  };

  const updateQuantity = (productId: string, qty: number) => {
    if (qty <= 0) {
      setSelectedItems((prev) => {
        const next = new Map(prev);
        next.delete(productId);
        return next;
      });
    } else {
      setSelectedItems((prev) => {
        const next = new Map(prev);
        next.set(productId, qty);
        return next;
      });
    }
  };

  const handleSubmit = () => {
    if (type === 'sale_cancel' && !reason.trim()) return;
    if (type === 'sale_return' && (selectedItems.size === 0 || !reason.trim())) return;

    setIsSubmitting(true);

    const returnItems =
      type === 'sale_return'
        ? Array.from(selectedItems.entries()).map(([productId, quantity]) => ({
            productId,
            quantity,
          }))
        : undefined;

    onConfirm({
      type,
      saleId,
      items: returnItems,
      reason: reason.trim(),
    });

    setSent(true);
    setIsSubmitting(false);
  };

  if (sent) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div className="absolute inset-0 bg-black/50" onClick={onCancel} />
        <div className="relative bg-white rounded-2xl shadow-modal w-full max-w-sm p-8 text-center animate-fade-in" dir="rtl">
          <div className="w-16 h-16 bg-warning-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-warning-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3v-1a4 4 0 00-4-4H5a4 4 0 00-4 4v1a4 4 0 004 4h14a4 4 0 004-4v-1m0 0h1m-1 0h-1m0 0v1a4 4 0 01-4-4H5a4 4 0 01-4-4v-1" />
            </svg>
          </div>
          <h2 className="text-lg font-bold text-surface-900 mb-2">
            {type === 'sale_cancel' ? 'تم إرسال طلب الإلغاء' : 'تم إرسال طلب الاسترجاع'}
          </h2>
          <p className="text-surface-500 text-sm">بانتظار موافقة المدير</p>
          <p className="text-xs text-surface-400 mt-2">فاتورة: {invoiceNumber}</p>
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

      <div className="relative bg-white rounded-2xl shadow-modal w-full max-w-lg max-h-[85vh] flex flex-col animate-fade-in" dir="rtl">
        {/* رأس النافذة */}
        <div className="px-6 py-4 border-b border-surface-100 flex-shrink-0">
          <h2 className="text-lg font-bold text-surface-900">
            {type === 'sale_cancel' ? 'طلب إلغاء الفاتورة' : 'طلب استرجاع منتج'}
          </h2>
          <div className="flex items-center gap-2 mt-1">
            <span className="text-xs text-surface-400">فاتورة: {invoiceNumber}</span>
            <span className="text-xs text-surface-400" dir="ltr">{totalAmount.toFixed(2)} ج.م</span>
          </div>
        </div>

        {/* المحتوى */}
        <div className="p-6 overflow-y-auto flex-1 space-y-5">
          {type === 'sale_cancel' && (
            <div className="bg-danger-50 border border-danger-200 rounded-xl p-4">
              <p className="text-sm text-danger-700 font-medium mb-2">⚠️ تحذير</p>
              <p className="text-xs text-danger-600">
                إلغاء الفاتورة يعني إرجاع كل المنتجات للمخزون. هذا الإجراء يحتاج موافقة المدير.
              </p>
            </div>
          )}

          {/* اختيار المنتجات (للاسترجاع فقط) */}
          {type === 'sale_return' && (
            <div>
              <label className="input-label mb-2">اختر المنتجات المراد إرجاعها</label>
              <div className="space-y-2 max-h-48 overflow-y-auto scrollbar-hidden border border-surface-200 rounded-lg p-2">
                {items.map((item) => {
                  const isSelected = selectedItems.has(item.productId);
                  const qty = selectedItems.get(item.productId) || 0;

                  return (
                    <div
                      key={item.id}
                      onClick={() => toggleItem(item.productId)}
                      className={`flex items-center gap-3 p-2.5 rounded-lg cursor-pointer transition-colors ${
                        isSelected ? 'bg-primary-50 border-2 border-primary-300' : 'hover:bg-surface-50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleItem(item.productId)}
                        className="w-4 h-4 text-primary-600 rounded focus:ring-primary-500"
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-surface-900 truncate">{item.productName}</p>
                        <p className="text-xs text-surface-400" dir="ltr">{item.price.toFixed(2)} ج.م × {item.quantity}</p>
                      </div>
                      {isSelected && (
                        <input
                          type="number"
                          value={qty}
                          onChange={(e) => updateQuantity(item.productId, parseInt(e.target.value) || 0)}
                          className="w-16 input-field py-1 text-sm text-center"
                          min="1"
                          max={item.quantity}
                          dir="ltr"
                        />
                      )}
                    </div>
                  );
                })}
              </div>
              {items.length === 0 && (
                <p className="text-center text-sm text-surface-400 py-4">لا توجد منتجات في هذه الفاتورة</p>
              )}
            </div>
          )}

          {/* سبب الطلب */}
          <div>
            <label className="input-label">
              السبب <span className="text-danger-500">*</span>
            </label>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="input-field min-h-[80px] resize-none"
              placeholder={type === 'sale_cancel' ? 'مثال: خطأ في تسجيل البيع' : 'مثال: المنتج به عيب'}
              required
            />
          </div>
        </div>

        {/* الأزرار */}
        <div className="px-6 py-4 border-t border-surface-100 flex items-center gap-3 flex-shrink-0">
          <button
            onClick={handleSubmit}
            disabled={isSubmitting || (type === 'sale_return' && selectedItems.size === 0) || !reason.trim()}
            className="btn-warning flex-1 py-3 font-bold flex items-center justify-center gap-2"
          >
            {isSubmitting ? (
              <>
                <div className="spinner border-white border-t-transparent" />
                <span>جاري الإرسال...</span>
              </>
            ) : (
              'إرسال الطلب'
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