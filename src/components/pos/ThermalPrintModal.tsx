'use client';

// ============================================
// مكون الطباعة الحرارية (80mm)
// ============================================

import { useEffect, useRef } from 'react';
import type { SaleInvoiceData } from './SaleInvoiceModal';

interface ThermalPrintModalProps {
  invoiceData: SaleInvoiceData;
  companyName?: string;
  onClose: () => void;
}

export default function ThermalPrintModal({
  invoiceData,
  companyName,
  onClose,
}: ThermalPrintModalProps) {
  const printRef = useRef<HTMLDivElement>(null);

  const total = Number(invoiceData.totalAmount) || 0;
  const paid = Number(invoiceData.paidAmount) || 0;
  const change = Number(invoiceData.changeAmount) || 0;
  const remaining = Math.max(0, total - paid);

  const dateStr = invoiceData.createdAt
    ? new Date(invoiceData.createdAt).toLocaleDateString('ar-EG', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      })
    : new Date().toLocaleDateString('ar-EG', { year: 'numeric', month: '2-digit', day: '2-digit' });

  const timeStr = invoiceData.createdAt
    ? new Date(invoiceData.createdAt).toLocaleTimeString('ar-EG', {
        hour: '2-digit',
        minute: '2-digit',
      })
    : new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });

  const handlePrint = () => {
    const content = printRef.current;
    if (!content) return;

    const win = window.open('', '_blank', 'width=400,height=600');
    if (!win) return;

    win.document.write(`
      <!DOCTYPE html>
      <html dir="rtl">
      <head>
        <meta charset="UTF-8" />
        <title>فاتورة ${invoiceData.invoiceNumber}</title>
        <style>
          * { margin: 0; padding: 0; box-sizing: border-box; }
          body {
            font-family: 'Courier New', 'Tajawal', monospace;
            font-size: 12px;
            width: 80mm;
            margin: 0 auto;
            padding: 4mm;
            direction: rtl;
          }
          .center { text-align: center; }
          .bold { font-weight: bold; }
          .divider { border-top: 1px dashed #000; margin: 4px 0; }
          .row { display: flex; justify-content: space-between; margin: 2px 0; }
          .company-name { font-size: 16px; font-weight: bold; text-align: center; margin-bottom: 2px; }
          .invoice-num { font-size: 13px; font-weight: bold; text-align: center; }
          .items-header { display: flex; justify-content: space-between; font-weight: bold; font-size: 11px; border-bottom: 1px solid #000; padding-bottom: 2px; margin-bottom: 2px; }
          .item-row { display: flex; justify-content: space-between; font-size: 11px; margin: 2px 0; }
          .item-name { flex: 1; overflow: hidden; }
          .item-qty { width: 20px; text-align: center; }
          .item-price { width: 50px; text-align: left; direction: ltr; }
          .totals { margin-top: 4px; }
          .total-row { display: flex; justify-content: space-between; font-size: 12px; margin: 2px 0; }
          .grand-total { font-size: 14px; font-weight: bold; border-top: 2px solid #000; padding-top: 3px; }
          .footer { text-align: center; font-size: 10px; margin-top: 8px; }
          @media print {
            body { width: 80mm; font-size: 12px; font-family: 'Courier New', monospace; }
            .no-print { display: none !important; }
          }
        </style>
      </head>
      <body>
        ${content.innerHTML}
      </body>
      </html>
    `);
    win.document.close();
    setTimeout(() => {
      win.focus();
      win.print();
      win.close();
    }, 300);
  };

  // طباعة تلقائية عند الفتح
  useEffect(() => {
    const timer = setTimeout(() => handlePrint(), 200);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <>
      <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
        <div className="absolute inset-0 bg-black/60" onClick={onClose} />

        <div
          className="relative bg-white rounded-2xl shadow-modal w-full max-w-xs flex flex-col animate-fade-in"
          dir="rtl"
        >
          {/* رأس المودال */}
          <div className="px-5 pt-5 pb-3 border-b border-surface-100">
            <h3 className="font-bold text-surface-900 flex items-center gap-2">
              🖨️ طباعة حرارية
            </h3>
            <p className="text-xs text-surface-400 mt-0.5">عرض مسبق للفاتورة الحرارية</p>
          </div>

          {/* محتوى الطباعة - معاينة */}
          <div className="p-4 overflow-y-auto max-h-96">
            <div
              ref={printRef}
              style={{
                fontFamily: "'Courier New', monospace",
                fontSize: '12px',
                direction: 'rtl',
              }}
            >
              {/* اسم الشركة */}
              <div className="company-name" style={{ textAlign: 'center', fontWeight: 'bold', fontSize: '15px', marginBottom: '2px' }}>
                {companyName || invoiceData.branchName || 'نقاط البيع'}
              </div>
              {invoiceData.branchName && (
                <div style={{ textAlign: 'center', fontSize: '11px', color: '#555', marginBottom: '2px' }}>
                  {invoiceData.branchName}
                </div>
              )}
              <div style={{ textAlign: 'center', fontSize: '11px', color: '#555', marginBottom: '4px' }}>
                {dateStr} — {timeStr}
              </div>

              <div style={{ borderTop: '1px dashed #000', margin: '4px 0' }} />

              {/* رقم الفاتورة */}
              <div style={{ display: 'flex', justifyContent: 'space-between', margin: '2px 0', fontSize: '11px' }}>
                <span style={{ fontWeight: 'bold' }}>رقم الفاتورة</span>
                <span dir="ltr">{invoiceData.invoiceNumber}</span>
              </div>
              {invoiceData.cashierName && (
                <div style={{ display: 'flex', justifyContent: 'space-between', margin: '2px 0', fontSize: '11px' }}>
                  <span>الكاشير</span>
                  <span>{invoiceData.cashierName}</span>
                </div>
              )}

              <div style={{ borderTop: '1px dashed #000', margin: '4px 0' }} />

              {/* رأس الأصناف */}
              <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 'bold', fontSize: '10px', borderBottom: '1px solid #000', paddingBottom: '2px', marginBottom: '2px' }}>
                <span style={{ flex: 1 }}>الصنف</span>
                <span style={{ width: '24px', textAlign: 'center' }}>ك</span>
                <span style={{ width: '52px', textAlign: 'left', direction: 'ltr' }}>السعر</span>
              </div>

              {/* بنود الفاتورة */}
              {invoiceData.saleItems.map((item) => (
                <div
                  key={item.id}
                  style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10px', margin: '2px 0' }}
                >
                  <span style={{ flex: 1, overflow: 'hidden', maxWidth: '120px' }}>{item.productName}</span>
                  <span style={{ width: '24px', textAlign: 'center' }}>{item.quantity}</span>
                  <span style={{ width: '52px', textAlign: 'left', direction: 'ltr' }}>
                    {(item.price * item.quantity).toFixed(2)}
                  </span>
                </div>
              ))}

              <div style={{ borderTop: '2px solid #000', margin: '4px 0' }} />

              {/* الإجماليات */}
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', fontWeight: 'bold', margin: '2px 0' }}>
                <span>الإجمالي</span>
                <span dir="ltr">{total.toFixed(2)} ج.م</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', margin: '2px 0' }}>
                <span>طريقة الدفع</span>
                <span>{invoiceData.paymentMethod}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', margin: '2px 0' }}>
                <span>المدفوع</span>
                <span dir="ltr">{paid.toFixed(2)} ج.م</span>
              </div>
              {change > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', margin: '2px 0' }}>
                  <span>الصرف</span>
                  <span dir="ltr">{change.toFixed(2)} ج.م</span>
                </div>
              )}
              {remaining > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', margin: '2px 0', color: '#c00' }}>
                  <span>المتبقي</span>
                  <span dir="ltr">{remaining.toFixed(2)} ج.م</span>
                </div>
              )}

              <div style={{ borderTop: '1px dashed #000', margin: '4px 0' }} />

              {/* تذييل */}
              <div style={{ textAlign: 'center', fontSize: '10px', marginTop: '4px' }}>
                شكراً لتسوقكم معنا
              </div>
            </div>
          </div>

          {/* أزرار */}
          <div className="px-4 pb-4 pt-2 space-y-2">
            <button
              onClick={handlePrint}
              className="btn-primary w-full py-2.5 flex items-center justify-center gap-2"
            >
              🖨️ طباعة الآن
            </button>
            <button onClick={onClose} className="btn-secondary w-full py-2">
              إغلاق
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
