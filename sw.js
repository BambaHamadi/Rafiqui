
/* ======================================
   RAFIQI BANK - PWA SERVICE WORKER
   Version 7
====================================== */

const CACHE_NAME = 'rafiqi-bank-v7';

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

const toCacheUrl = path => new URL(path, self.registration.scope).href;

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);

    await Promise.allSettled(
      APP_FILES.map(async path => {
        const url = toCacheUrl(path);

        try {
          const response = await fetch(url, { cache: 'reload' });

          if (response.ok) {
            await cache.put(url, response);
          }
        } catch (error) {
          console.warn('تعذر حفظ الملف:', path);
        }
      })
    );

    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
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
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;

  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  if (url.origin !== self.location.origin) return;

  // مفتاح موحد للملف مع تجاهل معاملات الإصدار مثل ?v=21
  const cacheUrl = url.origin + url.pathname;

  event.respondWith((async () => {
    try {
      const response = await fetch(request);

      if (response.ok && response.type === 'basic') {
        const cache = await caches.open(CACHE_NAME);
        await cache.put(cacheUrl, response.clone());
      }

      return response;

    } catch (error) {
      const cached = await caches.match(cacheUrl);

      if (cached) return cached;

      if (request.mode === 'navigate') {
        const offlinePage = await caches.match(
          toCacheUrl('./index.html')
        );

        if (offlinePage) return offlinePage;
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
  })());
});
