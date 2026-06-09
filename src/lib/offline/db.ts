// ============================================
// قاعدة البيانات المحلية (IndexedDB)
// تعمل داخل المتصفح على جهاز المستخدم
// تُستخدم عندما لا يوجد إنترنت
// ============================================

import { openDB, DBSchema, IDBPDatabase } from 'idb';

// ============================================
// أنواع البيانات
// ============================================

// عملية معلّقة تنتظر المزامنة
export interface PendingAction {
  id?: number;
  offlineId: string;           // معرّف فريد عالمي للعملية
  module: string;              // مثال: sales, purchases, returns
  action: string;              // مثال: create, update, delete
  method: string;              // مثال: POST, PUT, DELETE
  url: string;                 // رابط API المطلوب
  body: unknown;               // البيانات المُرسلة
  createdAt: string;           // وقت الإنشاء
  syncAttempts: number;        // عدد محاولات المزامنة
  lastError?: string;          // آخر خطأ
  status: 'pending' | 'syncing' | 'failed' | 'completed';
}

// منتج محلي (نسخة من السيرفر)
export interface LocalProduct {
  id: string;
  companyId: string;
  name: string;
  sku: string;
  barcode: string | null;
  sellingPrice: number;
  taxRate: number;
  unitType: string;
  categoryId: string | null;
  category?: { id: string; name: string } | null;
  stock: number;
  updatedAt: string;
}

// تصنيف محلي
export interface LocalCategory {
  id: string;
  name: string;
  parentId: string | null;
}

// طريقة دفع محلية
export interface LocalPaymentMethod {
  id: string;
  name: string;
  type: string;
}

// حالة المزامنة
export interface SyncStatus {
  id: string;
  lastSyncAt: string | null;
  pendingCount: number;
  isOnline: boolean;
}

// ============================================
// تعريف قاعدة البيانات
// ============================================

interface POSDB extends DBSchema {
  pendingActions: {
    key: number;
    value: PendingAction;
    indexes: {
      'by-offlineId': string;
      'by-status': string;
      'by-createdAt': string;
    };
  };
  products: {
    key: string;
    value: LocalProduct;
    indexes: {
      'by-updatedAt': string;
    };
  };
  categories: {
    key: string;
    value: LocalCategory;
  };
  paymentMethods: {
    key: string;
    value: LocalPaymentMethod;
  };
  syncStatus: {
    key: string;
    value: SyncStatus;
  };
}

// ============================================
// فتح قاعدة البيانات
// ============================================

let dbInstance: IDBPDatabase<POSDB> | null = null;

export async function getDB(): Promise<IDBPDatabase<POSDB>> {
  if (dbInstance) return dbInstance;

  dbInstance = await openDB<POSDB>('pos-erp-offline', 1, {
    upgrade(db) {
      // جدول العمليات المعلّقة
      if (!db.objectStoreNames.contains('pendingActions')) {
        const pendingStore = db.createObjectStore('pendingActions', {
          keyPath: 'id',
          autoIncrement: true,
        });
        pendingStore.createIndex('by-offlineId', 'offlineId', { unique: true });
        pendingStore.createIndex('by-status', 'status');
        pendingStore.createIndex('by-createdAt', 'createdAt');
      }

      // جدول المنتجات المحلية
      if (!db.objectStoreNames.contains('products')) {
        const productsStore = db.createObjectStore('products', { keyPath: 'id' });
        productsStore.createIndex('by-updatedAt', 'updatedAt');
      }

      // جدول التصنيفات
      if (!db.objectStoreNames.contains('categories')) {
        db.createObjectStore('categories', { keyPath: 'id' });
      }

      // جدول طرق الدفع
      if (!db.objectStoreNames.contains('paymentMethods')) {
        db.createObjectStore('paymentMethods', { keyPath: 'id' });
      }

      // جدول حالة المزامنة
      if (!db.objectStoreNames.contains('syncStatus')) {
        db.createObjectStore('syncStatus', { keyPath: 'id' });
      }
    },
  });

  return dbInstance;
}

// ============================================
// دوال العمليات المعلّقة
// ============================================

// إضافة عملية للطابور
export async function addPendingAction(action: Omit<PendingAction, 'id' | 'syncAttempts' | 'status'>): Promise<PendingAction> {
  const db = await getDB();
  const fullAction: PendingAction = {
    ...action,
    syncAttempts: 0,
    status: 'pending',
  };
  const id = await db.add('pendingActions', fullAction);
  return { ...fullAction, id: id as number };
}

// جلب كل العمليات المعلّقة
export async function getPendingActions(): Promise<PendingAction[]> {
  const db = await getDB();
  const actions = await db.getAllFromIndex('pendingActions', 'by-createdAt');
  return actions.filter((a) => a.status === 'pending' || a.status === 'failed');
}

// تحديث حالة عملية
export async function updatePendingAction(
  id: number,
  updates: Partial<PendingAction>
): Promise<void> {
  const db = await getDB();
  const action = await db.get('pendingActions', id);
  if (action) {
    const updated = { ...action, ...updates };
    await db.put('pendingActions', updated);
  }
}

// حذف عملية مكتملة
export async function removePendingAction(id: number): Promise<void> {
  const db = await getDB();
  await db.delete('pendingActions', id);
}

// عدد العمليات المعلّقة
export async function getPendingCount(): Promise<number> {
  const db = await getDB();
  const actions = await db.getAllFromIndex('pendingActions', 'by-status');
  return actions.filter((a) => a.status === 'pending' || a.status === 'failed').length;
}

// ============================================
// دوال البيانات المحلية (منتجات، تصنيفات، طرق دفع)
// ============================================

// حفظ المنتجات محلياً
export async function saveLocalProducts(products: LocalProduct[]): Promise<void> {
  const db = await getDB();
  const tx = db.transaction('products', 'readwrite');
  for (const product of products) {
    await tx.store.put(product);
  }
  await tx.done;
}

// جلب المنتجات المحلية
export async function getLocalProducts(): Promise<LocalProduct[]> {
  const db = await getDB();
  return db.getAll('products');
}

// البحث عن منتج محلي
export async function searchLocalProducts(query: string, categoryId?: string): Promise<LocalProduct[]> {
  const products = await getLocalProducts();
  let filtered = products;

  if (query) {
    const q = query.toLowerCase();
    filtered = filtered.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        (p.barcode && p.barcode.toLowerCase().includes(q))
    );
  }

  if (categoryId) {
    filtered = filtered.filter((p) => p.categoryId === categoryId);
  }

  return filtered;
}

// حفظ التصنيفات محلياً
export async function saveLocalCategories(categories: LocalCategory[]): Promise<void> {
  const db = await getDB();
  const tx = db.transaction('categories', 'readwrite');
  for (const cat of categories) {
    await tx.store.put(cat);
  }
  await tx.done;
}

// جلب التصنيفات المحلية
export async function getLocalCategories(): Promise<LocalCategory[]> {
  const db = await getDB();
  return db.getAll('categories');
}

// حفظ طرق الدفع محلياً
export async function saveLocalPaymentMethods(methods: LocalPaymentMethod[]): Promise<void> {
  const db = await getDB();
  const tx = db.transaction('paymentMethods', 'readwrite');
  for (const method of methods) {
    await tx.store.put(method);
  }
  await tx.done;
}

// جلب طرق الدفع المحلية
export async function getLocalPaymentMethods(): Promise<LocalPaymentMethod[]> {
  const db = await getDB();
  return db.getAll('paymentMethods');
}

// ============================================
// دوال حالة المزامنة
// ============================================

export async function getSyncStatus(): Promise<SyncStatus> {
  const db = await getDB();
  let status = await db.get('syncStatus', 'main');

  if (!status) {
    status = {
      id: 'main',
      lastSyncAt: null,
      pendingCount: 0,
      isOnline: navigator.onLine,
    };
    await db.put('syncStatus', status);
  }

  status.pendingCount = await getPendingCount();
  status.isOnline = navigator.onLine;
  return status;
}

export async function updateSyncStatus(updates: Partial<SyncStatus>): Promise<void> {
  const db = await getDB();
  const status = await getSyncStatus();
  const updated = { ...status, ...updates };
  await db.put('syncStatus', updated);
}

// مسح كل البيانات المحلية (للتسجيل الخروج مثلاً)
export async function clearLocalData(): Promise<void> {
  const db = await getDB();
  await db.clear('pendingActions');
  await db.clear('products');
  await db.clear('categories');
  await db.clear('paymentMethods');
  await db.clear('syncStatus');
}