// ============================================
// محرك المزامنة
// يُرسل العمليات المعلّقة للسيرفر عندما يعود الإنترنت
// ويجلب البيانات الجديدة من السيرفر ويحفظها محلياً
// ============================================

import {
  getPendingActions,
  updatePendingAction,
  removePendingAction,
  saveLocalProducts,
  saveLocalCategories,
  saveLocalPaymentMethods,
  updateSyncStatus,
  type PendingAction,
} from './db';

// الحد الأقصى لمحاولات المزامنة لكل عملية
const MAX_SYNC_ATTEMPTS = 5;

// هل يوجد عملية مزامنة جارية الآن؟
let isSyncing = false;

// ============================================
// مزامنة العمليات المعلّقة (إرسال للسيرفر)
// ============================================
export async function syncPendingActions(): Promise<{
  uploaded: number;
  uploadFailed: number;
  errors: string[];
}> {
  if (isSyncing) {
    return { uploaded: 0, uploadFailed: 0, errors: [] };
  }

  isSyncing = true;
  let successCount = 0;
  let failedCount = 0;
  const errors: string[] = [];

  try {
    const actions = await getPendingActions();

    for (const action of actions) {
      if (action.syncAttempts >= MAX_SYNC_ATTEMPTS) {
        await updatePendingAction(action.id!, {
          status: 'failed',
          lastError: 'تجاوز الحد الأقصى لمحاولات المزامنة',
        });
        failedCount++;
        errors.push(`${action.module}/${action.action}: تجاوز الحد الأقصى`);
        continue;
      }

      await updatePendingAction(action.id!, {
        status: 'syncing',
        syncAttempts: action.syncAttempts + 1,
      });

      try {
        const token = localStorage.getItem('accessToken');
        if (!token) {
          throw new Error('لا يوجد توكن دخول');
        }

        const response = await fetch(action.url, {
          method: action.method,
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`,
            'X-Offline-Id': action.offlineId,
          },
          body: JSON.stringify(action.body),
        });

        const data = await response.json();

        if (data.success) {
          await removePendingAction(action.id!);
          successCount++;
        } else {
          await updatePendingAction(action.id!, {
            status: 'failed',
            lastError: data.message,
          });
          failedCount++;
          errors.push(`${action.module}/${action.action}: ${data.message}`);
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : 'خطأ في الاتصال';
        await updatePendingAction(action.id!, {
          status: 'pending',
          lastError: message,
        });
        failedCount++;
      }
    }

    await updateSyncStatus({
      lastSyncAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error('خطأ في محرك المزامنة:', error);
  } finally {
    isSyncing = false;
  }

  return { uploaded: successCount, uploadFailed: failedCount, errors };
}

// ============================================
// مزامنة البيانات من السيرفر (جلب للجهاز)
// ============================================
export async function syncFromServer(): Promise<void> {
  const token = localStorage.getItem('accessToken');
  if (!token) return;

  try {
    const productsRes = await fetch('/api/pos?limit=1000', {
      headers: { Authorization: `Bearer ${token}` },
    });
    const productsData = await productsRes.json();
    if (productsData.success) {
      await saveLocalProducts(
        productsData.data.map((p: { id: string; companyId: string; name: string; sku: string; barcode: string | null; sellingPrice: string; taxRate: string; unitType: string; category: { id: string; name: string } | null; stock: number }) => ({
          id: p.id,
          companyId: p.companyId,
          name: p.name,
          sku: p.sku,
          barcode: p.barcode,
          sellingPrice: parseFloat(p.sellingPrice),
          taxRate: parseFloat(p.taxRate),
          unitType: p.unitType,
          categoryId: p.category?.id || null,
          category: p.category,
          stock: p.stock,
          updatedAt: new Date().toISOString(),
        }))
      );
    }

    const categoriesRes = await fetch('/api/categories', {
      headers: { Authorization: `Bearer ${token}` },
    });
    const categoriesData = await categoriesRes.json();
    if (categoriesData.success) {
      await saveLocalCategories(
        categoriesData.data.map((c: { id: string; name: string; parentId: string | null }) => ({
          id: c.id,
          name: c.name,
          parentId: c.parentId,
        }))
      );
    }

    await updateSyncStatus({
      lastSyncAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error('خطأ في جلب البيانات من السيرفر:', error);
  }
}

// ============================================
// مزامنة كاملة (إرسال + جلب)
// ============================================
export async function fullSync(): Promise<{
  uploaded: number;
  uploadFailed: number;
  errors: string[];
}> {
  const result = await syncPendingActions();
  if (result.uploaded > 0) {
    await syncFromServer();
  }
  return result;
}

// هل يوجد مزامنة جارية؟
export function isSyncInProgress(): boolean {
  return isSyncing;
}