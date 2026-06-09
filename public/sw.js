// ============================================
// Service Worker محسّن للعمل بدون إنترنت
// ============================================

const CACHE_NAME = 'pos-erp-v2';
const STATIC_ASSETS = [
  '/',
  '/login',
  '/manifest.json',
];

// عند التثبيت
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS);
    })
  );
  self.skipWaiting();
});

// عند التفعيل
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames
          .filter((name) => name !== CACHE_NAME)
          .map((name) => caches.delete(name))
      );
    })
  );
  self.clients.claim();
});

// عند كل طلب
self.addEventListener('fetch', (event) => {
  const { request } = event;

  // تجاهل طلبات غير GET
  if (request.method !== 'GET') return;

  // تجاهل طلبات الـ API
  if (request.url.includes('/api/')) return;

  // استراتيجية: Network First مع Cache Fallback
  event.respondWith(
    fetch(request)
      .then((response) => {
        // إذا نجح الجلب من الإنترنت، نسخه في الكاش
        if (response.ok) {
          const responseClone = response.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(request, responseClone);
          });
        }
        return response;
      })
      .catch(() => {
        // إذا فشل الإنترنت، جلب من الكاش
        return caches.match(request).then((cachedResponse) => {
          if (cachedResponse) {
            return cachedResponse;
          }
          // إذا لم يكن في الكاش أيضاً، صفحة خطأ بسيطة
          return new Response(
            '<!DOCTYPE html><html dir="rtl" lang="ar"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>غير متصل</title></head><body style="font-family:Tajawal,Arial,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;background:#0f172a;color:white;text-align:center"><div><div style="font-size:4rem;margin-bottom:1rem">📡</div><h1 style="margin:0 0 0.5rem">لا يوجد اتصال بالإنترنت</h1><p style="color:#94a3b8">النظام يعمل في وضع عدم الاتصال</p><p style="color:#94a3b8;margin-top:0.5rem">يرجى التأكد من اتصالك بالإنترنت وإعادة تحميل الصفحة</p></div></body></html>',
            {
              status: 503,
              statusText: 'Service Unavailable',
              headers: { 'Content-Type': 'text/html; charset=utf-8' },
            }
          );
        });
      })
  );
});

// الاستماع لرسائل من التطبيق
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});