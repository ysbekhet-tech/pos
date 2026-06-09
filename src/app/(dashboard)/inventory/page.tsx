'use client';

// ============================================
// صفحة إدارة المخزون
// عرض المخزون مع إمكانية التسوية
// ============================================

import { useState, useEffect, useCallback } from 'react';

interface InventoryItem {
  id: string;
  branch: { id: string; name: string };
  product: { id: string; name: string; sku: string; barcode: string | null; costPrice: string; sellingPrice: string; unitType: string; category: { name: string } | null };
  quantity: number;
  reservedQty: number;
  availableQty: number;
  minStock: number;
  isLowStock: boolean;
  totalValue: number;
}

export default function InventoryPage() {
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showLowOnly, setShowLowOnly] = useState(false);
  const [lowStockCount, setLowStockCount] = useState(0);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // حالة التسوية
  const [adjustingId, setAdjustingId] = useState<string | null>(null);
  const [newQty, setNewQty] = useState('');
  const [adjustReason, setAdjustReason] = useState('');
  const [isAdjusting, setIsAdjusting] = useState(false);

  const fetchInventory = useCallback(async () => {
    setIsLoading(true);
    try {
      const token = localStorage.getItem('accessToken');
      let url = '/api/inventory?limit=100';
      if (search) url += `&search=${encodeURIComponent(search)}`;
      if (showLowOnly) url += '&lowStock=true';

      const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      if (data.success) {
        setInventory(data.data.inventory);
        setLowStockCount(data.data.lowStockCount);
      }
    } catch {
      setErrorMessage('حدث خطأ في تحميل المخزون');
    } finally {
      setIsLoading(false);
    }
  }, [search, showLowOnly]);

  useEffect(() => { fetchInventory(); }, [fetchInventory]);
  useEffect(() => {
    if (successMessage) { const t = setTimeout(() => setSuccessMessage(''), 3000); return () => clearTimeout(t); }
  }, [successMessage]);

  const openAdjust = (item: InventoryItem) => {
    setAdjustingId(item.id);
    setNewQty(String(item.quantity));
    setAdjustReason('');
    setErrorMessage('');
  };

  const handleAdjust = async () => {
    if (!adjustingId) return;
    if (newQty === '' || isNaN(parseInt(newQty))) {
      setErrorMessage('يرجى إدخال كمية صحيحة');
      return;
    }

    setIsAdjusting(true);
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch('/api/inventory', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ inventoryId: adjustingId, newQuantity: parseInt(newQty), reason: adjustReason }),
      });
      const data = await res.json();
      if (data.success) {
        setSuccessMessage(`تم التسوية: ${data.data.difference > 0 ? '+' : ''}${data.data.difference}`);
        setAdjustingId(null);
        fetchInventory();
      } else {
        setErrorMessage(data.message);
      }
    } catch {
      setErrorMessage('حدث خطأ في الاتصال');
    } finally {
      setIsAdjusting(false);
    }
  };

  // حساب الإجماليات
  const totalItems = inventory.reduce((sum, i) => sum + i.quantity, 0);
  const totalValue = inventory.reduce((sum, i) => sum + i.totalValue, 0);

  return (
    <div className="animate-fade-in">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-surface-900">إدارة المخزون</h1>
          <p className="text-surface-500 text-sm mt-1">متابعة كميات المنتجات وتسوية المخزون</p>
        </div>
      </div>

      {errorMessage && <div className="bg-danger-50 border border-danger-200 rounded-lg p-3 mb-4 animate-fade-in"><p className="text-danger-700 text-sm">{errorMessage}</p></div>}
      {successMessage && <div className="bg-success-50 border border-success-200 rounded-lg p-3 mb-4 animate-fade-in"><p className="text-success-700 text-sm">{successMessage}</p></div>}

      {/* بطاقات إحصائية */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <div className="card text-center">
          <p className="text-2xl font-bold text-surface-900">{inventory.length}</p>
          <p className="text-sm text-surface-500 mt-1">منتج في المخزون</p>
        </div>
        <div className="card text-center">
          <p className="text-2xl font-bold text-surface-900">{totalItems}</p>
          <p className="text-sm text-surface-500 mt-1">إجمالي الكميات</p>
        </div>
        <div className="card text-center">
          <p className="text-2xl font-bold text-success-600">{totalValue.toFixed(2)}</p>
          <p className="text-sm text-surface-500 mt-1">إجمالي القيمة (ج.م)</p>
        </div>
        <div className="card text-center">
          <p className="text-2xl font-bold text-danger-600">{lowStockCount}</p>
          <p className="text-sm text-surface-500 mt-1">مخزون منخفض</p>
        </div>
      </div>

      {/* البحث والتصفية */}
      <div className="card mb-4">
        <div className="flex flex-wrap gap-3 items-center">
          <div className="flex-1 min-w-[200px]">
            <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} className="input-field" placeholder="بحث بالاسم أو الكود..." />
          </div>
          <button
            onClick={() => setShowLowOnly(!showLowOnly)}
            className={showLowOnly ? 'btn-danger text-sm' : 'btn-secondary text-sm'}
          >
            {showLowOnly ? 'عرض الكل' : `المخزون المنخفض (${lowStockCount})`}
          </button>
        </div>
      </div>

      {/* نافذة التسوية */}
      {adjustingId && (
        <div className="card mb-4 border-2 border-warning-200 animate-fade-in">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-bold text-surface-900">تسوية المخزون</h3>
            <button onClick={() => setAdjustingId(null)} className="text-surface-400 hover:text-surface-600">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
          </div>
          <div className="flex flex-wrap gap-3 items-end">
            <div className="w-40">
              <label className="input-label">الكمية الجديدة</label>
              <input type="number" value={newQty} onChange={(e) => setNewQty(e.target.value)} className="input-field" dir="ltr" min="0" />
            </div>
            <div className="flex-1 min-w-[200px]">
              <label className="input-label">السبب</label>
              <input type="text" value={adjustReason} onChange={(e) => setAdjustReason(e.target.value)} className="input-field" placeholder="مثال: جرد فعلي" />
            </div>
            <button onClick={handleAdjust} disabled={isAdjusting} className="btn-primary">
              {isAdjusting ? <span className="flex items-center gap-2"><div className="spinner border-white border-t-transparent" />جاري التسوية...</span> : 'تنفيذ التسوية'}
            </button>
          </div>
        </div>
      )}

      {/* جدول المخزون */}
      {isLoading ? (
        <div className="card flex items-center justify-center py-12"><div className="spinner w-8 h-8 border-4 border-primary-600 border-t-transparent" /></div>
      ) : inventory.length === 0 ? (
        <div className="card text-center py-12">
          <div className="text-5xl mb-4">📋</div>
          <p className="text-surface-500 text-lg">المخزون فارغ</p>
          <p className="text-surface-400 text-sm mt-1">أضف منتجات أولاً ثم أضف كميات للمخزون</p>
        </div>
      ) : (
        <div className="table-container overflow-x-auto">
          <table className="min-w-[900px]">
            <thead className="table-header">
              <tr>
                <th>المنتج</th>
                <th>التصنيف</th>
                <th>الكمية</th>
                <th>محجوز</th>
                <th>متاح</th>
                <th>الحد الأدنى</th>
                <th>القيمة</th>
                <th>الحالة</th>
                <th>إجراءات</th>
              </tr>
            </thead>
            <tbody>
              {inventory.map((item) => (
                <tr key={item.id} className={item.isLowStock ? 'bg-danger-50' : ''}>
                  <td>
                    <p className="font-medium text-surface-900">{item.product.name}</p>
                    <p className="text-xs text-surface-400" dir="ltr">{item.product.sku}</p>
                  </td>
                  <td className="text-surface-600 text-sm">{item.product.category?.name || '—'}</td>
                  <td className="font-bold text-surface-900 text-center">{item.quantity}</td>
                  <td className="text-surface-500 text-center">{item.reservedQty}</td>
                  <td className="font-medium text-surface-900 text-center">{item.availableQty}</td>
                  <td className="text-surface-500 text-center">{item.minStock}</td>
                  <td className="text-surface-600" dir="ltr">{item.totalValue.toFixed(2)}</td>
                  <td>
                    {item.isLowStock ? <span className="badge-danger">منخفض</span> : <span className="badge-success">طبيعي</span>}
                  </td>
                  <td>
                    <button onClick={() => openAdjust(item)} className="p-1.5 rounded-lg text-warning-600 hover:bg-warning-50" title="تسوية">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}