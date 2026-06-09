'use client';

// ============================================
// مكون سلة المشتريات
// يظهر على الجانب الأيمن من شاشة البيع
// يعرض المنتجات المختارة ويتيح تعديل الكميات والخصومات
// ============================================

import { useState } from 'react';

// نوع عنصر السلة
export interface CartItem {
  id: string;
  productId: string;
  productName: string;
  sku: string;
  price: number;
  quantity: number;
  taxRate: number;
  discountAmount: number;
}

interface CartPanelProps {
  items: CartItem[];
  onUpdateQuantity: (id: string, quantity: number) => void;
  onRemoveItem: (id: string) => void;
  onItemDiscount: (id: string, amount: number) => void;
  onClearCart: () => void;
  discountType: 'percentage' | 'fixed' | null;
  discountValue: number;
  onDiscountChange: (type: 'percentage' | 'fixed' | null, value: number) => void;
  onCheckout: () => void;
  isSubmitting: boolean;
}

export default function CartPanel({
  items,
  onUpdateQuantity,
  onRemoveItem,
  onItemDiscount,
  onClearCart,
  discountType,
  discountValue,
  onDiscountChange,
  onCheckout,
  isSubmitting,
}: CartPanelProps) {
  const [editingDiscountId, setEditingDiscountId] = useState<string | null>(null);
  const [discountInput, setDiscountInput] = useState('');

  // حساب المجاميع
  const subtotal = items.reduce((sum, item) => {
    return sum + (item.price * item.quantity) - item.discountAmount;
  }, 0);

  const totalItemDiscount = items.reduce((sum, item) => sum + item.discountAmount, 0);

  let generalDiscount = 0;
  if (discountType === 'percentage' && discountValue) {
    generalDiscount = (subtotal * discountValue) / 100;
  } else if (discountType === 'fixed' && discountValue) {
    generalDiscount = discountValue;
  }

  const afterDiscount = subtotal - generalDiscount;
  const totalTax = items.reduce((sum, item) => {
    const itemTotal = (item.price * item.quantity) - item.discountAmount;
    return sum + (itemTotal * item.taxRate / 100);
  }, 0);
  const totalAmount = afterDiscount + totalTax;

  const handleSaveItemDiscount = (itemId: string) => {
    const val = parseFloat(discountInput) || 0;
    onItemDiscount(itemId, val);
    setEditingDiscountId(null);
    setDiscountInput('');
  };

  return (
    <div className="flex flex-col h-full bg-white border-l border-surface-200" dir="rtl">
      
      {/* رأس السلة */}
      <div className="px-4 py-3 border-b border-surface-100 flex items-center justify-between">
        <h2 className="font-bold text-surface-900">
          سلة المشتريات
          <span className="text-sm font-normal text-surface-400 mr-2">({items.length})</span>
        </h2>
        {items.length > 0 && (
          <button
            onClick={onClearCart}
            className="text-xs text-danger-600 hover:text-danger-700 hover:bg-danger-50 px-2 py-1 rounded transition-colors"
          >
            إفراغ السلة
          </button>
        )}
      </div>

      {/* قائمة المنتجات */}
      <div className="flex-1 overflow-y-auto scrollbar-hidden">
        {items.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-surface-400 p-4">
            <svg className="w-16 h-16 mb-3 text-surface-200" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 100 4 2 2 0 000-4z" />
            </svg>
            <p className="text-sm">السلة فارغة</p>
            <p className="text-xs mt-1">اضغط على منتج لإضافته</p>
          </div>
        ) : (
          <div className="divide-y divide-surface-50">
            {items.map((item) => (
              <div key={item.id} className="p-3 hover:bg-surface-50 transition-colors">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-surface-900 truncate">{item.productName}</p>
                    <p className="text-xs text-surface-400" dir="ltr">{item.sku}</p>
                    <p className="text-sm font-bold text-surface-900 mt-1" dir="ltr">
                      {item.price.toFixed(2)} ج.م
                    </p>
                  </div>

                  {/* أزرار التحكم بالكمية */}
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => onUpdateQuantity(item.id, item.quantity - 1)}
                      className="w-7 h-7 rounded-lg bg-surface-100 hover:bg-surface-200 flex items-center justify-center text-surface-600 transition-colors"
                    >
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 12H4" />
                      </svg>
                    </button>
                    <span className="w-8 text-center text-sm font-bold text-surface-900">{item.quantity}</span>
                    <button
                      onClick={() => onUpdateQuantity(item.id, item.quantity + 1)}
                      className="w-7 h-7 rounded-lg bg-primary-100 hover:bg-primary-200 flex items-center justify-center text-primary-700 transition-colors"
                    >
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                      </svg>
                    </button>
                  </div>
                </div>

                {/* إجمالي الصف + أزرار إضافية */}
                <div className="flex items-center justify-between mt-2 pt-2 border-t border-surface-100">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        setEditingDiscountId(item.id);
                        setDiscountInput(String(item.discountAmount));
                      }}
                      className="text-xs text-warning-600 hover:bg-warning-50 px-2 py-0.5 rounded transition-colors"
                    >
                      خصم
                    </button>
                    <button
                      onClick={() => onRemoveItem(item.id)}
                      className="text-xs text-danger-600 hover:bg-danger-50 px-2 py-0.5 rounded transition-colors"
                    >
                      حذف
                    </button>
                  </div>
                  <p className="text-sm font-bold text-surface-900" dir="ltr">
                    {((item.price * item.quantity) - item.discountAmount).toFixed(2)} ج.م
                  </p>
                </div>

                {/* حقل إدخال الخصم */}
                {editingDiscountId === item.id && (
                  <div className="mt-2 flex items-center gap-2">
                    <input
                      type="number"
                      value={discountInput}
                      onChange={(e) => setDiscountInput(e.target.value)}
                      className="input-field py-1 text-xs"
                      placeholder="مبلغ الخصم"
                      dir="ltr"
                      min="0"
                      autoFocus
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleSaveItemDiscount(item.id);
                        if (e.key === 'Escape') setEditingDiscountId(null);
                      }}
                    />
                    <button
                      onClick={() => handleSaveItemDiscount(item.id)}
                      className="text-xs bg-primary-600 text-white px-2 py-1 rounded"
                    >
                      تم
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* منطقة الخصم العام */}
      {items.length > 0 && (
        <div className="px-4 py-2 border-t border-surface-100 bg-surface-50">
          <div className="flex items-center gap-2">
            <select
              value={discountType || ''}
              onChange={(e) => onDiscountChange(
                (e.target.value as 'percentage' | 'fixed') || null,
                discountValue
              )}
              className="input-field py-1 text-xs w-24"
            >
              <option value="">بدون خصم</option>
              <option value="percentage">نسبة %</option>
              <option value="fixed">مبلغ ثابت</option>
            </select>
            {discountType && (
              <input
                type="number"
                value={discountValue || ''}
                onChange={(e) => onDiscountChange(discountType, parseFloat(e.target.value) || 0)}
                className="input-field py-1 text-xs w-20"
                placeholder={discountType === 'percentage' ? 'النسبة' : 'المبلغ'}
                dir="ltr"
                min="0"
                max={discountType === 'percentage' ? 100 : undefined}
              />
            )}
            {generalDiscount > 0 && (
              <span className="text-xs text-danger-600" dir="ltr">
                -{generalDiscount.toFixed(2)}
              </span>
            )}
          </div>
        </div>
      )}

      {/* ملخص الفاتورة */}
      {items.length > 0 && (
        <div className="px-4 py-3 border-t border-surface-200 bg-white space-y-1.5">
          <div className="flex justify-between text-sm text-surface-600">
            <span>المجموع الفرعي</span>
            <span dir="ltr">{subtotal.toFixed(2)} ج.م</span>
          </div>
          {totalItemDiscount > 0 && (
            <div className="flex justify-between text-sm text-danger-600">
              <span>خصم الأصناف</span>
              <span dir="ltr">-{totalItemDiscount.toFixed(2)} ج.م</span>
            </div>
          )}
          {generalDiscount > 0 && (
            <div className="flex justify-between text-sm text-danger-600">
              <span>خصم إضافي</span>
              <span dir="ltr">-{generalDiscount.toFixed(2)} ج.م</span>
            </div>
          )}
          <div className="flex justify-between text-sm text-surface-600">
            <span>الضريبة</span>
            <span dir="ltr">{totalTax.toFixed(2)} ج.م</span>
          </div>
          <div className="flex justify-between text-lg font-bold text-surface-900 pt-1.5 border-t border-surface-100">
            <span>الإجمالي</span>
            <span dir="ltr">{totalAmount.toFixed(2)} ج.م</span>
          </div>
        </div>
      )}

      {/* زر الدفع */}
      <div className="p-4 border-t border-surface-200 bg-white">
        <button
          onClick={onCheckout}
          disabled={items.length === 0 || isSubmitting}
          className="w-full btn-success py-3.5 text-lg font-bold flex items-center justify-center gap-2"
        >
          {isSubmitting ? (
            <>
              <div className="spinner border-white border-t-transparent" />
              <span>جاري إتمام البيع...</span>
            </>
          ) : (
            <>
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
              </svg>
              <span>الدفع</span>
              {items.length > 0 && (
                <span dir="ltr" className="mr-2">({totalAmount.toFixed(2)} ج.م)</span>
              )}
            </>
          )}
        </button>
      </div>
    </div>
  );
}