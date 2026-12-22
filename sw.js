/* 天问 · AskTheOracle — Service Worker
   Copyright (C) 2026 天问 (AskTheOracle)
   SPDX-License-Identifier: LicenseRef-MITNC-1.0 */

const scope = self.registration.scope;
const prefix = 'asktheoracle:' + scope + ':';
const cacheName = prefix + 'A0.12.0';
const home = new URL('index.html', scope).href;
const files = new Set([
  'ui/base.css', 'ui/ritual.css', 'art/coins.svg', 'art/night.webp', 'art/night-portrait.webp',
  'ui/reading.css', 'vendor/type/ma.woff2', 'vendor/type/noto.woff2',
  'js/gua-data.js', 'js/plain-data.js', 'js/stroke-data.js',
  'ui/dial.js',
    'ui/motion.css', 'ui/motion.js', 'ui/daily.js', 'ui/lot.js', 'ui/forms.js', 'ui/toss.js', 'LICENSE', 'js/journal.js', 'js/bazi.js', 'js/interpretation.js', 'vendor/lunar-1.7.9/lunar.js', 'ui/app.js',
  'manifest.json', 'icon.svg', 'icon-192.png', 'icon-512.png'
].map(path => new URL(path, scope).href));

self.addEventListener('install', event => {
  // addAll is atomic. A partial deployment must leave the previous worker usable.
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.addAll([home, ...files].map(url => new Request(url, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    // CacheStorage is origin-wide. Other Pages projects can share this origin.
    const names = await caches.keys();
    await Promise.all(names
      .filter(name => name.startsWith(prefix) && name !== cacheName)
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

async function loadPage(request) {
  // Revalidate the document on every visit. Only fall back to the installed
  // shell, never save arbitrary URLs or query strings from the address bar.
  try {
    const response = await fetch(request, { cache: 'no-cache' });
    if (response.status < 500) return response;
    return (await caches.match(home, { cacheName })) || response;
  } catch (error) {
    const fallback = await caches.match(home, { cacheName });
    if (fallback) return fallback;
    throw error;
  }
}

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || request.headers.has('range')) return;
  const url = new URL(request.url);
  url.search = '';
  url.hash = '';
  if (url.href === scope || url.href === home) {
    event.respondWith(loadPage(request));
  } else if (files.has(url.href)) {
    event.respondWith(caches.match(url.href, { cacheName })
      .then(cached => cached || fetch(request)));
  }
});
