'use client';

// ============================================
// كود (Hook) فحص حالة الاتصال بالإنترنت
// يُخبرنا كل لحظة: هل النظام متصل أم لا؟
// ويُشغّل المزامنة تلقائياً عند عودة الإنترنت
// ============================================

import { useState, useEffect, useCallback, useRef } from 'react';
import { getPendingCount, getSyncStatus } from '@/lib/offline/db';
import { fullSync, isSyncInProgress } from '@/lib/offline/sync';

export interface OfflineState {
  isOnline: boolean;
  pendingCount: number;
  lastSyncAt: string | null;
  isSyncing: boolean;
  syncError: string | null;
}

export function useOffline() {
  const [state, setState] = useState<OfflineState>({
    isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
    pendingCount: 0,
    lastSyncAt: null,
    isSyncing: false,
    syncError: null,
  });

  const syncTimerRef = useRef<NodeJS.Timeout | null>(null);

  // تحديث حالة الاتصال
  const updateState = useCallback(async () => {
    try {
      const status = await getSyncStatus();
      const pending = await getPendingCount();

      setState((prev) => ({
        ...prev,
        isOnline: status.isOnline,
        pendingCount: pending,
        lastSyncAt: status.lastSyncAt,
      }));
    } catch {
      // تجاهل أخطاء IndexedDB
    }
  }, []);

  // مزامنة مع عرض النتيجة
  const doSync = useCallback(async () => {
    if (isSyncInProgress()) return;
    if (!state.isOnline) return;

    setState((prev) => ({ ...prev, isSyncing: true, syncError: null }));

    try {
      const result = await fullSync();

      if (result.errors.length > 0) {
        setState((prev) => ({
          ...prev,
          syncError: `${result.errors.length} خطأ أثناء المزامنة`,
        }));
      }

      // تحديث العدادات
      await updateState();
    } catch (error) {
      setState((prev) => ({
        ...prev,
        syncError: 'فشلت المزامنة',
      }));
    } finally {
      setState((prev) => ({ ...prev, isSyncing: false }));
    }
  }, [state.isOnline, updateState]);

  // مراقبة تغيّر حالة الاتصال
  useEffect(() => {
    const handleOnline = () => {
      setState((prev) => ({ ...prev, isOnline: true }));
      // عند عودة الإنترنت، انتظر ثانيتين ثمزامن
      if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
      syncTimerRef.current = setTimeout(() => {
        doSync();
      }, 2000);
    };

    const handleOffline = () => {
      setState((prev) => ({ ...prev, isOnline: false }));
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
    };
  }, [doSync]);

  // تحديث عدد العمليات المعلّقة كل ٥ ثوانٍ
  useEffect(() => {
    const interval = setInterval(updateState, 5000);
    updateState(); // تحديث فوري
    return () => clearInterval(interval);
  }, [updateState]);

  return {
    ...state,
    syncNow: doSync,
  };
}