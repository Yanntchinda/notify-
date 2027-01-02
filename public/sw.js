'use strict';

/* Service worker minimal : coquille hors ligne, API toujours en réseau. */
const CACHE = 'travex-shell-v261';
const SHELL = [
  '/',
  '/index.html',
  '/css/styles.css?v=261',
  '/vendor/supabase/supabase.js?v=261',
  '/js/i18n.js?v=261',
  '/js/config.js?v=261',
  '/js/api-supabase.js?v=261',
  '/js/api.js?v=261',
  '/js/local-api.js?v=261',
  '/js/content-policy.js?v=261',
  '/js/ui.js?v=261',
  '/js/geo.js?v=261',
  '/js/app.js?v=261',
  '/js/pickup-pricing.js?v=261',
  '/js/roro-pricing.js?v=261',
  '/data/cities.json',
  '/data/gazetteer.json',
  '/data/demo-content.json',
  '/img/icon-192.png?v=261',
  '/img/icon-512.png?v=261',
  '/img/icon-maskable-192.png?v=261',
  '/img/icon-maskable-512.png?v=261',
  '/img/brand/travex-logo.jpg?v=261',
  '/fonts/roboto-latin-500.woff2?v=261',
  '/fonts/roboto-latin-ext-500.woff2?v=261',
  '/fonts/bricolage-grotesque-latin.woff2?v=261',
  '/fonts/manrope-latin.woff2?v=261',
  '/fonts/manrope-latin-ext.woff2?v=261',
  '/fonts/plus-jakarta-sans-latin.woff2?v=261',
  '/js/tvx-login.js?v=261',
  '/img/slider/slide4.jpg?v=261',
  '/img/slider/slide-camion.jpg?v=261',
  '/img/slider/slide-partenaires.jpg?v=261',
  '/img/slider/slide-ports.jpg?v=261',
  '/img/slider/slide-conteneur-nouveau.jpg?v=261',
  '/img/containers-port.jpg?v=261',
  '/img/partners/africa-express-line.jpg',
  '/img/partners/sallaum-lines.webp',
  '/img/partners/grimaldi-lines.png',
  '/img/partners/cma-cgm.jpg',
  '/img/partners/msc.jpg',
  '/img/partners/hapag-lloyd.png',
  '/img/login/accueil-v2.jpg?v=261',
  '/img/login/vehicule.jpg?v=261',
  '/img/login/roro.jpg?v=261',
  '/img/login/conteneurs.jpg?v=261',
  '/manifest.webmanifest',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

async function networkFirst(request) {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(request);
    if (response.ok) cache.put(request, response.clone()).catch(() => {});
    return response;
  } catch (err) {
    const cached = await caches.match(request) || await caches.match(request, { ignoreSearch: true });
    if (cached) return cached;
    throw err;
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) {
    event.respondWith(fetch(request));
    return;
  }
  const isShell =
    url.pathname === '/' ||
    url.pathname === '/index.html' ||
    url.pathname.startsWith('/js/') ||
    url.pathname.startsWith('/css/') ||
    url.pathname.endsWith('.webmanifest');
  if (isShell) {
    event.respondWith(networkFirst(request));
    return;
  }
  if (url.pathname.startsWith('/img/') || url.pathname.startsWith('/uploads/')) {
    event.respondWith(
      caches.match(request).then(async (cached) => {
        cached = cached || await caches.match(request, { ignoreSearch: true });
        if (cached) return cached;
        return fetch(request).then((response) => {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy)).catch(() => {});
          return response;
        });
      })
    );
    return;
  }
  event.respondWith(networkFirst(request));
});
