// RAFIQI BANK - Service Worker
// يتيح تثبيت التطبيق على الشاشة الرئيسية، ويحفظ ملفات الواجهة لتعمل بسرعة.
// الاستجابة من الشبكة أولاً، والنسخة المحفوظة عند انقطاع الإنترنت.

const CACHE = 'rafiqi-v4';

const ASSETS = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './supabase.js',
  './manifest.webmanifest',
  './rafiqi-portrait.png',
  './icon-192.png',
  './icon-512.png'
];

self.addEventListener('install', event => {
  // كل ملف يُحفظ على حدة، فإذا فشل ملف واحد لا تفشل بقية الملفات ولا يفشل التثبيت
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => Promise.allSettled(ASSETS.map(url => cache.add(url))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const request = event.request;

  // نخزّن الطلبات الناجحة من موقعنا فقط، ولا نلمس طلبات Supabase أو الخطوط
  if (request.method !== 'GET') return;
  if (new URL(request.url).origin !== self.location.origin) return;

  event.respondWith(
    fetch(request)
      .then(response => {
        const copy = response.clone();
        caches.open(CACHE).then(cache => cache.put(request, copy));
        return response;
      })
      .catch(() => caches.match(request))
  );
});
