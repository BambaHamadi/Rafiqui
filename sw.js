
/* ======================================
   RAFIQI BANK - PWA SERVICE WORKER
   Version 6
====================================== */

const CACHE_NAME = 'rafiqi-bank-v6';

const APP_FILES = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './supabase.js',
  './manifest.webmanifest',
  './rafiqi-portrait.png',
  './splash.jpg',
  './icon-192.png',
  './icon-512.png'
];

/* تثبيت التطبيق وحفظ الملفات */
self.addEventListener('install', event => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);

      await Promise.allSettled(
        APP_FILES.map(async file => {
          try {
            const response = await fetch(file, {
              cache: 'reload'
            });

            if (response.ok) {
              await cache.put(file, response);
            }
          } catch (error) {
            console.warn('تعذر حفظ الملف:', file);
          }
        })
      );

      await self.skipWaiting();
    })()
  );
});

/* تفعيل النسخة الجديدة */
self.addEventListener('activate', event => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();

      await Promise.all(
        keys
          .filter(key =>
            key.startsWith('rafiqi-bank-') &&
            key !== CACHE_NAME
          )
          .map(key => caches.delete(key))
      );

      await self.clients.claim();
    })()
  );
});

/* إدارة طلبات الملفات */
self.addEventListener('fetch', event => {
  const request = event.request;

  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // عدم التدخل في المواقع الخارجية
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    (async () => {
      try {
        const response = await fetch(request);

        if (response.ok && response.type === 'basic') {
          const cache = await caches.open(CACHE_NAME);

          await cache.put(
            request,
            response.clone()
          );
        }

        return response;

      } catch (error) {
        // البحث عن نسخة محفوظة
        const cached = await caches.match(request);

        if (cached) {
          return cached;
        }

        // عند فتح التطبيق دون إنترنت
        if (request.mode === 'navigate') {
          const offlinePage = await caches.match('./index.html');

          if (offlinePage) {
            return offlinePage;
          }
        }

        return new Response(
          'لا يوجد اتصال بالإنترنت. يرجى المحاولة لاحقاً.',
          {
            status: 503,
            headers: {
              'Content-Type': 'text/plain; charset=utf-8'
            }
          }
        );
      }
    })()
  );
});
