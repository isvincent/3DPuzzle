/* =========================================================================
   Service Worker — 1-15 數字推盤・奇幻工坊廣場
   - 本站檔案：預先快取（App Shell），之後「先用快取、背景更新」
   - 頁面導覽：網路優先，離線時退回快取的 index.html
   - CDN（three.js / Tone.js / Google Fonts）：快取優先，網址皆含版本號
   更新網站內容時，請把 VERSION 加一，使用者會看到「有新版本」提示。
   ========================================================================= */
const VERSION = 'v1.0.0';
const APP_CACHE = `puzzle15-app-${VERSION}`;
const CDN_CACHE = `puzzle15-cdn-${VERSION}`;

const APP_SHELL = [
  './',
  './index.html',
  './css/style.css',
  './js/app.js',
  './js/pwa.js',
  './manifest.webmanifest',
  './icons/favicon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png'
];

const CDN_ASSETS = [
  'https://unpkg.com/three@0.160.0/build/three.module.js',
  'https://unpkg.com/three@0.160.0/examples/jsm/controls/OrbitControls.js',
  'https://cdnjs.cloudflare.com/ajax/libs/tone/14.8.49/Tone.js'
];

const CDN_HOSTS = ['unpkg.com', 'cdnjs.cloudflare.com', 'fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const app = await caches.open(APP_CACHE);
    await app.addAll(APP_SHELL);

    // CDN 盡力預先快取：失敗不影響安裝，之後執行時會再補快取
    const cdn = await caches.open(CDN_CACHE);
    await Promise.all(CDN_ASSETS.map(async (url) => {
      try {
        const res = await fetch(url, { mode: 'cors' });
        if (res.ok) await cdn.put(url, res);
      } catch (_) {}
    }));
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keep = [APP_CACHE, CDN_CACHE];
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith('puzzle15-') && !keep.includes(k)).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (req.mode === 'navigate') {
    event.respondWith(networkFirstPage(req));
    return;
  }

  if (url.origin === self.location.origin) {
    event.respondWith(staleWhileRevalidate(req, APP_CACHE));
    return;
  }

  if (CDN_HOSTS.includes(url.hostname)) {
    // Google Fonts 的 CSS 會依瀏覽器變化，用背景更新；其餘為固定版本檔，快取優先
    event.respondWith(
      url.hostname === 'fonts.googleapis.com'
        ? staleWhileRevalidate(req, CDN_CACHE)
        : cacheFirst(req, CDN_CACHE)
    );
  }
});

function isCacheable(res) {
  return res && (res.ok || res.type === 'opaque');
}

async function networkFirstPage(req) {
  const cache = await caches.open(APP_CACHE);
  try {
    const res = await fetch(req);
    if (res.ok) cache.put('./index.html', res.clone());
    return res;
  } catch (_) {
    return (await cache.match('./index.html')) || (await cache.match('./')) || Response.error();
  }
}

async function cacheFirst(req, cacheName) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(req, { ignoreVary: true });
  if (hit) return hit;
  try {
    const res = await fetch(req);
    if (isCacheable(res)) cache.put(req, res.clone());
    return res;
  } catch (_) {
    return Response.error();
  }
}

async function staleWhileRevalidate(req, cacheName) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(req, { ignoreSearch: req.url.startsWith(self.location.origin) });
  const network = fetch(req)
    .then((res) => {
      if (isCacheable(res)) cache.put(req, res.clone());
      return res;
    })
    .catch(() => null);
  if (hit) return hit;
  return (await network) || Response.error();
}
