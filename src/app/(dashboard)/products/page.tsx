'use client';

// ============================================
// صفحة إدارة المنتجات - مع دعم المتغيرات
// ============================================

import { useState, useEffect, useCallback } from 'react';

interface Category { id: string; name: string; }

interface Product {
  id: string;
  sku: string;
  name: string;
  barcode: string | null;
  costPrice: string;
  sellingPrice: string;
  wholesalePrice: string | null;
  taxRate: string;
  isActive: boolean;
  minStock: number;
  currentStock: number;
  hasVariants: boolean;
  category: { id: string; name: string } | null;
}

interface ProductVariant {
  id: string;
  productId: string;
  name: string;
  sku: string;
  barcode: string | null;
  costPrice: number;
  sellingPrice: number;
  isActive: boolean;
  stock: number;
}

export default function ProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [search, setSearch] = useState('');
  const [filterCategory, setFilterCategory] = useState('');
  const [totalPages, setTotalPages] = useState(1);
  const [currentPage, setCurrentPage] = useState(1);

  // حقول نموذج المنتج
  const [formName, setFormName] = useState('');
  const [formSku, setFormSku] = useState('');
  const [formBarcode, setFormBarcode] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formCategoryId, setFormCategoryId] = useState('');
  const [formUnitType, setFormUnitType] = useState('piece');
  const [formCostPrice, setFormCostPrice] = useState('');
  const [formSellingPrice, setFormSellingPrice] = useState('');
  const [formWholesalePrice, setFormWholesalePrice] = useState('');
  const [formTaxRate, setFormTaxRate] = useState('15');
  const [formMinStock, setFormMinStock] = useState('0');
  const [formHasVariants, setFormHasVariants] = useState(false);

  // --- حالة إدارة المتغيرات ---
  const [variantsModalProduct, setVariantsModalProduct] = useState<Product | null>(null);
  const [variants, setVariants] = useState<ProductVariant[]>([]);
  const [variantsLoading, setVariantsLoading] = useState(false);
  const [variantError, setVariantError] = useState('');
  const [variantSuccess, setVariantSuccess] = useState('');
  const [editingVariant, setEditingVariant] = useState<ProductVariant | null>(null);

  // نموذج الـ variant
  const emptyVariantForm = { name: '', sku: '', barcode: '', costPrice: '', sellingPrice: '' };
  const [variantForm, setVariantForm] = useState(emptyVariantForm);
  const [variantSubmitting, setVariantSubmitting] = useState(false);

  const fetchProducts = useCallback(async (page = 1) => {
    setIsLoading(true);
    try {
      const token = localStorage.getItem('accessToken');
      let url = `/api/products?page=${page}&limit=20`;
      if (search) url += `&search=${encodeURIComponent(search)}`;
      if (filterCategory) url += `&categoryId=${filterCategory}`;

      const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      if (data.success) {
        setProducts(data.data.products);
        setTotalPages(data.data.pagination.totalPages);
        setCurrentPage(page);
      }
    } catch {
      setErrorMessage('حدث خطأ في تحميل المنتجات');
    } finally {
      setIsLoading(false);
    }
  }, [search, filterCategory]);

  const fetchCategories = useCallback(async () => {
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch('/api/categories', { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      if (data.success) setCategories(data.data);
    } catch { /* تجاهل */ }
  }, []);

  useEffect(() => { fetchCategories(); }, [fetchCategories]);
  useEffect(() => { fetchProducts(1); }, [fetchProducts]);
  useEffect(() => {
    if (successMessage) { const t = setTimeout(() => setSuccessMessage(''), 3000); return () => clearTimeout(t); }
  }, [successMessage]);
  useEffect(() => {
    if (variantSuccess) { const t = setTimeout(() => setVariantSuccess(''), 3000); return () => clearTimeout(t); }
  }, [variantSuccess]);

  const openAdd = () => {
    setEditingProduct(null);
    setFormName(''); setFormSku(''); setFormBarcode(''); setFormDescription('');
    setFormCategoryId(''); setFormUnitType('piece');
    setFormCostPrice(''); setFormSellingPrice(''); setFormWholesalePrice('');
    setFormTaxRate('15'); setFormMinStock('0'); setFormHasVariants(false);
    setErrorMessage(''); setShowForm(true);
  };

  const openEdit = (p: Product) => {
    setEditingProduct(p);
    setFormName(p.name); setFormSku(p.sku); setFormBarcode(p.barcode || '');
    setFormDescription(''); setFormCategoryId(p.category?.id || ''); setFormUnitType('piece');
    setFormCostPrice(p.costPrice); setFormSellingPrice(p.sellingPrice);
    setFormWholesalePrice(p.wholesalePrice || ''); setFormTaxRate(p.taxRate);
    setFormMinStock(String(p.minStock)); setFormHasVariants(p.hasVariants);
    setErrorMessage(''); setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault(); setErrorMessage(''); setIsSubmitting(true);
    try {
      const token = localStorage.getItem('accessToken');
      const method = editingProduct ? 'PUT' : 'POST';
      const body = editingProduct ? {
        id: editingProduct.id, name: formName, sku: formSku, barcode: formBarcode || null,
        description: formDescription || null, categoryId: formCategoryId || null,
        costPrice: parseFloat(formCostPrice) || 0, sellingPrice: parseFloat(formSellingPrice) || 0,
        wholesalePrice: formWholesalePrice ? parseFloat(formWholesalePrice) : null,
        taxRate: parseFloat(formTaxRate) || 0, minStock: parseInt(formMinStock) || 0,
        isActive: editingProduct.isActive, hasVariants: formHasVariants,
      } : {
        name: formName, sku: formSku, barcode: formBarcode || null,
        description: formDescription || null, categoryId: formCategoryId || null,
        unitType: formUnitType, costPrice: parseFloat(formCostPrice) || 0,
        sellingPrice: parseFloat(formSellingPrice) || 0,
        wholesalePrice: formWholesalePrice ? parseFloat(formWholesalePrice) : null,
        taxRate: parseFloat(formTaxRate) || 0, minStock: parseInt(formMinStock) || 0,
        hasVariants: formHasVariants,
      };

      const res = await fetch('/api/products', {
        method, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (data.success) {
        setSuccessMessage(editingProduct ? 'تم تحديث المنتج' : 'تم إضافة المنتج');
        setShowForm(false); fetchProducts(currentPage);
      } else { setErrorMessage(data.message); }
    } catch { setErrorMessage('حدث خطأ في الاتصال'); }
    finally { setIsSubmitting(false); }
  };

  const handleDelete = async (p: Product) => {
    if (!confirm(`حذف المنتج "${p.name}"؟`)) return;
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch(`/api/products?id=${p.id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      if (data.success) { setSuccessMessage('تم حذف المنتج'); fetchProducts(currentPage); }
      else { setErrorMessage(data.message); }
    } catch { setErrorMessage('حدث خطأ'); }
  };

  // ---- إدارة المتغيرات ----

  const openVariantsModal = async (p: Product) => {
    setVariantsModalProduct(p);
    setVariantError('');
    setVariantSuccess('');
    setEditingVariant(null);
    setVariantForm(emptyVariantForm);
    await fetchVariants(p.id);
  };

  const fetchVariants = async (productId: string) => {
    setVariantsLoading(true);
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch(`/api/products/${productId}/variants`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) setVariants(data.data || []);
    } catch { /* تجاهل */ }
    finally { setVariantsLoading(false); }
  };

  const openEditVariant = (v: ProductVariant) => {
    setEditingVariant(v);
    setVariantForm({
      name: v.name,
      sku: v.sku,
      barcode: v.barcode || '',
      costPrice: String(v.costPrice),
      sellingPrice: String(v.sellingPrice),
    });
    setVariantError('');
  };

  const resetVariantForm = () => {
    setEditingVariant(null);
    // اقترح SKU تلقائي
    const productSku = variantsModalProduct?.sku || '';
    const nextNum = variants.length + 1;
    setVariantForm({
      name: '',
      sku: `${productSku}-${nextNum}`,
      barcode: '',
      costPrice: variantsModalProduct?.costPrice || '',
      sellingPrice: variantsModalProduct?.sellingPrice || '',
    });
    setVariantError('');
  };

  // عند فتح النموذج لإضافة جديد
  useEffect(() => {
    if (variantsModalProduct && !editingVariant) {
      const productSku = variantsModalProduct.sku || '';
      const nextNum = variants.length + 1;
      setVariantForm((prev) => ({
        ...prev,
        sku: prev.sku || `${productSku}-${nextNum}`,
        costPrice: prev.costPrice || variantsModalProduct.costPrice || '',
        sellingPrice: prev.sellingPrice || variantsModalProduct.sellingPrice || '',
      }));
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [variantsModalProduct]);

  const handleVariantSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!variantsModalProduct) return;
    setVariantError('');
    setVariantSubmitting(true);
    try {
      const token = localStorage.getItem('accessToken');
      const method = editingVariant ? 'PUT' : 'POST';
      const body = editingVariant
        ? {
            variantId: editingVariant.id,
            name: variantForm.name,
            sku: variantForm.sku,
            barcode: variantForm.barcode || null,
            costPrice: parseFloat(variantForm.costPrice) || 0,
            sellingPrice: parseFloat(variantForm.sellingPrice) || 0,
          }
        : {
            name: variantForm.name,
            sku: variantForm.sku,
            barcode: variantForm.barcode || null,
            costPrice: parseFloat(variantForm.costPrice) || 0,
            sellingPrice: parseFloat(variantForm.sellingPrice) || 0,
          };

      const res = await fetch(`/api/products/${variantsModalProduct.id}/variants`, {
        method,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (data.success) {
        setVariantSuccess(editingVariant ? 'تم تحديث المتغير' : 'تمت إضافة المتغير');
        setEditingVariant(null);
        await fetchVariants(variantsModalProduct.id);
        // إعادة ضبط الكود التلقائي
        const productSku = variantsModalProduct.sku || '';
        const nextNum = variants.length + 2;
        setVariantForm({
          name: '',
          sku: `${productSku}-${nextNum}`,
          barcode: '',
          costPrice: variantsModalProduct.costPrice || '',
          sellingPrice: variantsModalProduct.sellingPrice || '',
        });
        fetchProducts(currentPage);
      } else {
        setVariantError(data.message);
      }
    } catch {
      setVariantError('حدث خطأ في الاتصال');
    } finally {
      setVariantSubmitting(false);
    }
  };

  const handleDeleteVariant = async (v: ProductVariant) => {
    if (!variantsModalProduct) return;
    if (!confirm(`حذف المتغير "${v.name}"؟`)) return;
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch(`/api/products/${variantsModalProduct.id}/variants?variantId=${v.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) {
        setVariantSuccess('تم حذف المتغير');
        await fetchVariants(variantsModalProduct.id);
        fetchProducts(currentPage);
      } else {
        setVariantError(data.message);
      }
    } catch {
      setVariantError('حدث خطأ في الاتصال');
    }
  };

  return (
    <div className="animate-fade-in" dir="rtl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-surface-900">إدارة المنتجات</h1>
          <p className="text-surface-500 text-sm mt-1">إضافة وتعديل المنتجات وأسعارها</p>
        </div>
        <button onClick={openAdd} className="btn-primary flex items-center gap-2">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          إضافة منتج
        </button>
      </div>

      {errorMessage && (
        <div className="bg-danger-50 border border-danger-200 rounded-lg p-3 mb-4 animate-fade-in">
          <p className="text-danger-700 text-sm">{errorMessage}</p>
        </div>
      )}
      {successMessage && (
        <div className="bg-success-50 border border-success-200 rounded-lg p-3 mb-4 animate-fade-in">
          <p className="text-success-700 text-sm">{successMessage}</p>
        </div>
      )}

      {/* نموذج الإضافة/التعديل */}
      {showForm && (
        <div className="card mb-6 border-2 border-primary-200 animate-fade-in">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold text-surface-900">
              {editingProduct ? 'تعديل المنتج' : 'إضافة منتج جديد'}
            </h2>
            <button onClick={() => setShowForm(false)} className="text-surface-400 hover:text-surface-600">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="input-label">اسم المنتج <span className="text-danger-500">*</span></label>
              <input type="text" value={formName} onChange={(e) => setFormName(e.target.value)} className="input-field" placeholder="مثال: حليب طازج" required />
            </div>
            <div>
              <label className="input-label">كود المنتج (SKU) <span className="text-danger-500">*</span></label>
              <input type="text" value={formSku} onChange={(e) => setFormSku(e.target.value)} className="input-field" placeholder="مثال: MILK-001" dir="ltr" required />
            </div>
            <div>
              <label className="input-label">الباركود</label>
              <input type="text" value={formBarcode} onChange={(e) => setFormBarcode(e.target.value)} className="input-field" placeholder="مثال: 6281001000103" dir="ltr" />
            </div>
            <div>
              <label className="input-label">التصنيف</label>
              <select value={formCategoryId} onChange={(e) => setFormCategoryId(e.target.value)} className="input-field">
                <option value="">بدون تصنيف</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="input-label">سعر التكلفة <span className="text-danger-500">*</span></label>
              <input type="number" step="0.01" value={formCostPrice} onChange={(e) => setFormCostPrice(e.target.value)} className="input-field" placeholder="0.00" dir="ltr" required />
            </div>
            <div>
              <label className="input-label">سعر البيع <span className="text-danger-500">*</span></label>
              <input type="number" step="0.01" value={formSellingPrice} onChange={(e) => setFormSellingPrice(e.target.value)} className="input-field" placeholder="0.00" dir="ltr" required />
            </div>
            <div>
              <label className="input-label">سعر الجملة</label>
              <input type="number" step="0.01" value={formWholesalePrice} onChange={(e) => setFormWholesalePrice(e.target.value)} className="input-field" placeholder="0.00" dir="ltr" />
            </div>
            <div>
              <label className="input-label">نسبة الضريبة %</label>
              <input type="number" step="0.01" value={formTaxRate} onChange={(e) => setFormTaxRate(e.target.value)} className="input-field" dir="ltr" />
            </div>
            <div>
              <label className="input-label">الحد الأدنى للمخزون</label>
              <input type="number" value={formMinStock} onChange={(e) => setFormMinStock(e.target.value)} className="input-field" dir="ltr" />
            </div>
            {/* خيار المتغيرات */}
            <div className="md:col-span-3">
              <label className="flex items-center gap-3 cursor-pointer select-none w-fit">
                <input
                  type="checkbox"
                  checked={formHasVariants}
                  onChange={(e) => setFormHasVariants(e.target.checked)}
                  className="w-4 h-4 text-primary-600 rounded"
                />
                <span className="text-sm font-medium text-surface-700">
                  هذا المنتج له متغيرات (مثال: ألوان، أحجام)
                </span>
              </label>
            </div>
            <div className="md:col-span-3 flex gap-3 pt-2">
              <button type="submit" disabled={isSubmitting} className="btn-primary">
                {isSubmitting
                  ? <span className="flex items-center gap-2"><div className="spinner border-white border-t-transparent" />جاري الحفظ...</span>
                  : editingProduct ? 'حفظ التعديلات' : 'إضافة المنتج'}
              </button>
              <button type="button" onClick={() => setShowForm(false)} className="btn-secondary">إلغاء</button>
            </div>
          </form>
        </div>
      )}

      {/* شريط البحث والتصفية */}
      <div className="card mb-4">
        <div className="flex flex-wrap gap-3">
          <div className="flex-1 min-w-[200px]">
            <input
              type="text" value={search} onChange={(e) => setSearch(e.target.value)}
              className="input-field" placeholder="بحث بالاسم أو الكود أو الباركود..."
            />
          </div>
          <select value={filterCategory} onChange={(e) => setFilterCategory(e.target.value)} className="input-field w-auto min-w-[150px]">
            <option value="">كل التصنيفات</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
      </div>

      {/* جدول المنتجات */}
      {isLoading ? (
        <div className="card flex items-center justify-center py-12">
          <div className="spinner w-8 h-8 border-4 border-primary-600 border-t-transparent" />
        </div>
      ) : products.length === 0 ? (
        <div className="card text-center py-12">
          <div className="text-5xl mb-4">📦</div>
          <p className="text-surface-500 text-lg">لا توجد منتجات</p>
          <p className="text-surface-400 text-sm mt-1">أضف أول منتج للبدء</p>
        </div>
      ) : (
        <>
          <div className="table-container overflow-x-auto">
            <table className="min-w-[900px]">
              <thead className="table-header">
                <tr>
                  <th>المنتج</th>
                  <th>التصنيف</th>
                  <th>التكلفة</th>
                  <th>البيع</th>
                  <th>المخزون</th>
                  <th>المتغيرات</th>
                  <th>الحالة</th>
                  <th>إجراءات</th>
                </tr>
              </thead>
              <tbody>
                {products.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <p className="font-medium text-surface-900">{p.name}</p>
                      <p className="text-xs text-surface-400" dir="ltr">{p.sku} {p.barcode ? `| ${p.barcode}` : ''}</p>
                    </td>
                    <td className="text-surface-600 text-sm">{p.category?.name || '—'}</td>
                    <td className="text-surface-600" dir="ltr">{p.costPrice}</td>
                    <td className="font-medium text-surface-900" dir="ltr">{p.sellingPrice}</td>
                    <td>
                      <span className={`font-medium ${p.currentStock <= p.minStock ? 'text-danger-600' : 'text-surface-900'}`}>
                        {p.currentStock}
                      </span>
                      {p.currentStock <= p.minStock && p.minStock > 0 && (
                        <span className="badge-danger mr-1">منخفض</span>
                      )}
                    </td>
                    <td>
                      {p.hasVariants ? (
                        <button
                          onClick={() => openVariantsModal(p)}
                          className="text-xs bg-primary-50 text-primary-700 hover:bg-primary-100 px-2 py-1 rounded-lg transition-colors font-medium whitespace-nowrap"
                        >
                          إدارة المتغيرات
                        </button>
                      ) : (
                        <span className="text-xs text-surface-400">—</span>
                      )}
                    </td>
                    <td>
                      {p.isActive ? <span className="badge-success">نشط</span> : <span className="badge-danger">معطّل</span>}
                    </td>
                    <td>
                      <div className="flex items-center gap-1">
                        <button onClick={() => openEdit(p)} className="p-1.5 rounded-lg text-primary-600 hover:bg-primary-50" title="تعديل">
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                          </svg>
                        </button>
                        <button onClick={() => handleDelete(p)} className="p-1.5 rounded-lg text-danger-600 hover:bg-danger-50" title="حذف">
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* ترقيم الصفحات */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 mt-4">
              <button onClick={() => fetchProducts(currentPage - 1)} disabled={currentPage <= 1} className="btn-secondary text-sm py-1.5 px-3">السابق</button>
              <span className="text-sm text-surface-600">صفحة {currentPage} من {totalPages}</span>
              <button onClick={() => fetchProducts(currentPage + 1)} disabled={currentPage >= totalPages} className="btn-secondary text-sm py-1.5 px-3">التالي</button>
            </div>
          )}
        </>
      )}

      {/* ====== مودال إدارة المتغيرات ====== */}
      {variantsModalProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-3xl max-h-[90vh] overflow-hidden flex flex-col" dir="rtl">
            {/* رأس المودال */}
            <div className="p-5 border-b border-surface-100 flex items-center justify-between flex-shrink-0">
              <div>
                <h2 className="text-lg font-bold text-surface-900">
                  إدارة متغيرات — {variantsModalProduct.name}
                </h2>
                <p className="text-xs text-surface-400 mt-0.5">SKU: {variantsModalProduct.sku}</p>
              </div>
              <button
                onClick={() => { setVariantsModalProduct(null); setVariants([]); }}
                className="text-surface-400 hover:text-surface-600 p-1"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="overflow-y-auto flex-1 p-5 space-y-5">
              {/* رسائل */}
              {variantError && (
                <div className="bg-danger-50 border border-danger-200 rounded-lg p-3 text-danger-700 text-sm">
                  {variantError}
                </div>
              )}
              {variantSuccess && (
                <div className="bg-success-50 border border-success-200 rounded-lg p-3 text-success-700 text-sm">
                  ✅ {variantSuccess}
                </div>
              )}

              {/* نموذج إضافة / تعديل متغير */}
              <div className="border border-surface-200 rounded-xl p-4">
                <h3 className="text-sm font-semibold text-surface-700 mb-3">
                  {editingVariant ? `تعديل المتغير: ${editingVariant.name}` : 'إضافة متغير جديد'}
                </h3>
                <form onSubmit={handleVariantSubmit} className="grid grid-cols-2 md:grid-cols-3 gap-3">
                  <div className="col-span-2 md:col-span-1">
                    <label className="block text-xs font-medium text-surface-600 mb-1">
                      اسم المتغير <span className="text-danger-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={variantForm.name}
                      onChange={(e) => setVariantForm({ ...variantForm, name: e.target.value })}
                      className="input-field w-full text-sm"
                      placeholder="مثال: أحمر - L"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-surface-600 mb-1">
                      SKU <span className="text-danger-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={variantForm.sku}
                      onChange={(e) => setVariantForm({ ...variantForm, sku: e.target.value })}
                      className="input-field w-full text-sm"
                      dir="ltr"
                      placeholder="مثال: SHIRT-001-1"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-surface-600 mb-1">الباركود</label>
                    <input
                      type="text"
                      value={variantForm.barcode}
                      onChange={(e) => setVariantForm({ ...variantForm, barcode: e.target.value })}
                      className="input-field w-full text-sm"
                      dir="ltr"
                      placeholder="اختياري"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-surface-600 mb-1">سعر التكلفة</label>
                    <input
                      type="number"
                      step="0.01"
                      value={variantForm.costPrice}
                      onChange={(e) => setVariantForm({ ...variantForm, costPrice: e.target.value })}
                      className="input-field w-full text-sm"
                      dir="ltr"
                      placeholder="0.00"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-surface-600 mb-1">سعر البيع</label>
                    <input
                      type="number"
                      step="0.01"
                      value={variantForm.sellingPrice}
                      onChange={(e) => setVariantForm({ ...variantForm, sellingPrice: e.target.value })}
                      className="input-field w-full text-sm"
                      dir="ltr"
                      placeholder="0.00"
                    />
                  </div>
                  <div className="col-span-2 md:col-span-3 flex gap-2 pt-1">
                    <button type="submit" disabled={variantSubmitting} className="btn-primary text-sm py-2">
                      {variantSubmitting ? 'جاري الحفظ...' : editingVariant ? 'حفظ التعديلات' : 'إضافة المتغير'}
                    </button>
                    {editingVariant && (
                      <button
                        type="button"
                        onClick={resetVariantForm}
                        className="btn-secondary text-sm py-2"
                      >
                        إلغاء التعديل
                      </button>
                    )}
                  </div>
                </form>
              </div>

              {/* قائمة المتغيرات */}
              <div>
                <h3 className="text-sm font-semibold text-surface-700 mb-2">
                  المتغيرات الحالية {variants.length > 0 && `(${variants.length})`}
                </h3>
                {variantsLoading ? (
                  <div className="flex justify-center py-8">
                    <div className="spinner w-6 h-6 border-4 border-primary-600 border-t-transparent" />
                  </div>
                ) : variants.length === 0 ? (
                  <div className="text-center py-8 bg-surface-50 rounded-xl border-2 border-dashed border-surface-200">
                    <p className="text-surface-400 text-sm">لا توجد متغيرات — أضف أول متغير أعلاه</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto rounded-xl border border-surface-200">
                    <table className="w-full text-xs">
                      <thead className="bg-surface-50 border-b border-surface-200">
                        <tr>
                          {['الاسم', 'SKU', 'الباركود', 'التكلفة', 'البيع', 'المخزون', 'الحالة', 'إجراءات'].map((h) => (
                            <th key={h} className="text-right py-2.5 px-3 text-surface-500 font-medium whitespace-nowrap">{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {variants.map((v) => (
                          <tr key={v.id} className={`border-b border-surface-100 transition-colors ${editingVariant?.id === v.id ? 'bg-primary-50' : 'hover:bg-surface-50'}`}>
                            <td className="py-2.5 px-3 font-medium text-surface-800">{v.name}</td>
                            <td className="py-2.5 px-3 font-mono text-surface-500" dir="ltr">{v.sku}</td>
                            <td className="py-2.5 px-3 text-surface-400" dir="ltr">{v.barcode || '—'}</td>
                            <td className="py-2.5 px-3 text-surface-600" dir="ltr">{v.costPrice.toFixed(2)}</td>
                            <td className="py-2.5 px-3 font-medium text-surface-900" dir="ltr">{v.sellingPrice.toFixed(2)}</td>
                            <td className="py-2.5 px-3">
                              <span className={`font-medium ${v.stock === 0 ? 'text-danger-600' : 'text-surface-900'}`}>
                                {v.stock}
                              </span>
                            </td>
                            <td className="py-2.5 px-3">
                              {v.isActive
                                ? <span className="badge-success text-xs">نشط</span>
                                : <span className="badge-danger text-xs">معطّل</span>}
                            </td>
                            <td className="py-2.5 px-3">
                              <div className="flex items-center gap-1">
                                <button
                                  onClick={() => openEditVariant(v)}
                                  className="p-1 rounded text-primary-600 hover:bg-primary-50"
                                  title="تعديل"
                                >
                                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                  </svg>
                                </button>
                                <button
                                  onClick={() => handleDeleteVariant(v)}
                                  className="p-1 rounded text-danger-600 hover:bg-danger-50"
                                  title="حذف"
                                >
                                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                  </svg>
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
