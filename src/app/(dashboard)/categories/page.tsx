'use client';

// ============================================
// صفحة إدارة التصنيفات
// ============================================

import { useState, useEffect, useCallback } from 'react';

interface Category {
  id: string;
  name: string;
  description: string | null;
  parentId: string | null;
  image: string | null;
  sortOrder: number;
  isActive: boolean;
  _count: { products: number; children: number };
}

export default function CategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingCat, setEditingCat] = useState<Category | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const [formName, setFormName] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formParentId, setFormParentId] = useState('');
  const [formSortOrder, setFormSortOrder] = useState(0);

  const fetchCategories = useCallback(async () => {
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch('/api/categories', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) setCategories(data.data);
    } catch {
      setErrorMessage('حدث خطأ في تحميل التصنيفات');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => { fetchCategories(); }, [fetchCategories]);
  useEffect(() => {
    if (successMessage) {
      const t = setTimeout(() => setSuccessMessage(''), 3000);
      return () => clearTimeout(t);
    }
  }, [successMessage]);

  const openAdd = (parentId?: string) => {
    setEditingCat(null);
    setFormName('');
    setFormDescription('');
    setFormParentId(parentId || '');
    setFormSortOrder(0);
    setErrorMessage('');
    setShowForm(true);
  };

  const openEdit = (cat: Category) => {
    setEditingCat(cat);
    setFormName(cat.name);
    setFormDescription(cat.description || '');
    setFormParentId(cat.parentId || '');
    setFormSortOrder(cat.sortOrder);
    setErrorMessage('');
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setIsSubmitting(true);

    try {
      const token = localStorage.getItem('accessToken');
      const method = editingCat ? 'PUT' : 'POST';
      const body = editingCat
        ? { id: editingCat.id, name: formName, description: formDescription, parentId: formParentId || null, sortOrder: formSortOrder }
        : { name: formName, description: formDescription, parentId: formParentId || null, sortOrder: formSortOrder };

      const res = await fetch('/api/categories', {
        method,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (data.success) {
        setSuccessMessage(editingCat ? 'تم تحديث التصنيف' : 'تم إضافة التصنيف');
        setShowForm(false);
        fetchCategories();
      } else {
        setErrorMessage(data.message);
      }
    } catch {
      setErrorMessage('حدث خطأ في الاتصال');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (cat: Category) => {
    if (!confirm(`حذف تصنيف "${cat.name}"؟`)) return;
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch(`/api/categories?id=${cat.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) {
        setSuccessMessage('تم حذف التصنيف');
        fetchCategories();
      } else {
        setErrorMessage(data.message);
      }
    } catch {
      setErrorMessage('حدث خطأ في الاتصال');
    }
  };

  // التصنيفات الرئيسية فقط (بدون أب)
  const mainCategories = categories.filter((c) => !c.parentId);
  // دالة جلب الأبناء
  const getChildren = (parentId: string) => categories.filter((c) => c.parentId === parentId);

  // عرض تصنيف مع أبنائه
  const renderCategory = (cat: Category, depth: number = 0) => {
    const children = getChildren(cat.id);
    return (
      <div key={cat.id}>
        <div
          className="flex items-center gap-3 px-4 py-3 hover:bg-surface-50 transition-colors border-b border-surface-100"
          style={{ paddingRight: `${depth * 32 + 16}px` }}
        >
          {depth > 0 && (
            <svg className="w-4 h-4 text-surface-300 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          )}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <p className="font-medium text-surface-900 truncate">{cat.name}</p>
              {!cat.isActive && <span className="badge-danger">معطّل</span>}
            </div>
            {cat.description && <p className="text-xs text-surface-400 truncate">{cat.description}</p>}
          </div>
          <div className="flex items-center gap-2 text-xs text-surface-400 flex-shrink-0">
            <span>{cat._count.products} منتج</span>
            {children.length > 0 && <span>{children.length} فرعي</span>}
          </div>
          <div className="flex items-center gap-1 flex-shrink-0">
            <button onClick={() => openAdd(cat.id)} className="p-1.5 rounded-lg text-success-600 hover:bg-success-50" title="إضافة فرعي">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
            </button>
            <button onClick={() => openEdit(cat)} className="p-1.5 rounded-lg text-primary-600 hover:bg-primary-50" title="تعديل">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
              </svg>
            </button>
            <button onClick={() => handleDelete(cat)} className="p-1.5 rounded-lg text-danger-600 hover:bg-danger-50" title="حذف">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
            </button>
          </div>
        </div>
        {children.map((child) => renderCategory(child, depth + 1))}
      </div>
    );
  };

  return (
    <div className="animate-fade-in">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-surface-900">إدارة التصنيفات</h1>
          <p className="text-surface-500 text-sm mt-1">تنظيم المنتجات في تصنيفات هرمية</p>
        </div>
        <button onClick={() => openAdd()} className="btn-primary flex items-center gap-2">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          إضافة تصنيف
        </button>
      </div>

      {errorMessage && <div className="bg-danger-50 border border-danger-200 rounded-lg p-3 mb-4 animate-fade-in"><p className="text-danger-700 text-sm">{errorMessage}</p></div>}
      {successMessage && <div className="bg-success-50 border border-success-200 rounded-lg p-3 mb-4 animate-fade-in"><p className="text-success-700 text-sm">{successMessage}</p></div>}

      {showForm && (
        <div className="card mb-6 border-2 border-primary-200 animate-fade-in">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold text-surface-900">{editingCat ? 'تعديل التصنيف' : 'إضافة تصنيف جديد'}</h2>
            <button onClick={() => setShowForm(false)} className="text-surface-400 hover:text-surface-600">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
          </div>
          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="input-label">اسم التصنيف <span className="text-danger-500">*</span></label>
              <input type="text" value={formName} onChange={(e) => setFormName(e.target.value)} className="input-field" placeholder="مثال: مشروبات" required />
            </div>
            <div>
              <label className="input-label">التصنيف الأب</label>
              <select value={formParentId} onChange={(e) => setFormParentId(e.target.value)} className="input-field">
                <option value="">تصنيف رئيسي (بدون أب)</option>
                {categories.filter((c) => !c.parentId && c.id !== editingCat?.id).map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="input-label">الوصف</label>
              <input type="text" value={formDescription} onChange={(e) => setFormDescription(e.target.value)} className="input-field" placeholder="وصف مختصر" />
            </div>
            <div>
              <label className="input-label">ترتيب العرض</label>
              <input type="number" value={formSortOrder} onChange={(e) => setFormSortOrder(parseInt(e.target.value) || 0)} className="input-field" dir="ltr" />
            </div>
            <div className="md:col-span-2 flex gap-3 pt-2">
              <button type="submit" disabled={isSubmitting} className="btn-primary">
                {isSubmitting ? <span className="flex items-center gap-2"><div className="spinner border-white border-t-transparent" />جاري الحفظ...</span> : editingCat ? 'حفظ التعديلات' : 'إضافة التصنيف'}
              </button>
              <button type="button" onClick={() => setShowForm(false)} className="btn-secondary">إلغاء</button>
            </div>
          </form>
        </div>
      )}

      {isLoading ? (
        <div className="card flex items-center justify-center py-12"><div className="spinner w-8 h-8 border-4 border-primary-600 border-t-transparent" /></div>
      ) : mainCategories.length === 0 ? (
        <div className="card text-center py-12">
          <div className="text-5xl mb-4">📁</div>
          <p className="text-surface-500 text-lg">لا توجد تصنيفات بعد</p>
          <p className="text-surface-400 text-sm mt-1">أضف أول تصنيف لتنظيم منتجاتك</p>
        </div>
      ) : (
        <div className="table-container">
          <div className="divide-y divide-surface-100">
            {mainCategories.map((cat) => renderCategory(cat))}
          </div>
        </div>
      )}
    </div>
  );
}