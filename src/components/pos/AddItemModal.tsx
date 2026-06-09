'use client';

import { useState, useEffect, useCallback } from 'react';

interface Product {
  id: string;
  name: string;
  sku: string;
  sellingPrice: string;
  stock: number;
}

interface AddItemModalProps {
  onAdd: (productId: string, quantity: number) => void;
  onCancel: () => void;
  isSubmitting?: boolean;
}

export default function AddItemModal({ onAdd, onCancel, isSubmitting }: AddItemModalProps) {
  const [search, setSearch] = useState('');
  const [products, setProducts] = useState<Product[]>([]);
  const [selected, setSelected] = useState<Product | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(false);

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('accessToken');
      let url = '/api/pos';
      if (search) url += `?search=${encodeURIComponent(search)}`;
      const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      if (data.success) setProducts(data.data);
    } catch { /* تجاهل */ }
    finally { setLoading(false); }
  }, [search]);

  useEffect(() => {
    const timer = setTimeout(fetchProducts, search ? 300 : 0);
    return () => clearTimeout(timer);
  }, [fetchProducts, search]);

  const handleAdd = () => {
    if (!selected || quantity <= 0) return;
    onAdd(selected.id, quantity);
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={onCancel} />
      <div className="relative bg-white rounded-2xl shadow-modal w-full max-w-md max-h-[85vh] flex flex-col animate-fade-in" dir="rtl">
        <div className="px-6 py-4 border-b border-surface-100">
          <h2 className="text-lg font-bold text-surface-900">إضافة منتج للفاتورة</h2>
        </div>

        <div className="p-4 space-y-4 overflow-y-auto flex-1">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input-field"
            placeholder="ابحث عن منتج..."
            autoFocus
          />

          {loading ? (
            <div className="flex justify-center py-8">
              <div className="spinner w-6 h-6 border-2 border-primary-600 border-t-transparent" />
            </div>
          ) : (
            <div className="space-y-1 max-h-48 overflow-y-auto">
              {products.map((p) => (
                <button
                  key={p.id}
                  onClick={() => setSelected(p)}
                  disabled={p.stock <= 0}
                  className={`w-full text-right p-3 rounded-lg border-2 transition-colors ${
                    selected?.id === p.id
                      ? 'border-primary-400 bg-primary-50'
                      : p.stock <= 0
                      ? 'border-surface-100 opacity-50 cursor-not-allowed'
                      : 'border-transparent hover:bg-surface-50'
                  }`}
                >
                  <p className="text-sm font-medium text-surface-900">{p.name}</p>
                  <p className="text-xs text-surface-400" dir="ltr">
                    {parseFloat(p.sellingPrice).toFixed(2)} ج.م — مخزون: {p.stock}
                  </p>
                </button>
              ))}
              {products.length === 0 && (
                <p className="text-center text-sm text-surface-400 py-4">لا توجد منتجات</p>
              )}
            </div>
          )}

          {selected && (
            <div>
              <label className="input-label">الكمية</label>
              <input
                type="number"
                value={quantity}
                onChange={(e) => setQuantity(Math.max(1, parseInt(e.target.value) || 1))}
                className="input-field"
                min={1}
                max={selected.stock}
                dir="ltr"
              />
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-surface-100 flex gap-3">
          <button
            onClick={handleAdd}
            disabled={!selected || quantity <= 0 || isSubmitting}
            className="btn-primary flex-1 py-2.5"
          >
            {isSubmitting ? 'جاري الإضافة...' : 'إضافة للفاتورة'}
          </button>
          <button onClick={onCancel} className="btn-secondary px-6" disabled={isSubmitting}>
            إلغاء
          </button>
        </div>
      </div>
    </div>
  );
}
