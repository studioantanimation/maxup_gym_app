// Service worker of the web app (copied to dist/sw.js by scripts/build-web.mjs, which fills in the version).
// Page: from the internet, or the saved one when there is no answer in 3 seconds. Files under _expo and assets have a hash
// in their name and never change, so they come from the device. Everything else, Supabase included, is left alone.
const PAGE = 'maxup-page', FILES = 'maxup-files', VERSION = '25884cdd615a';
const HOME = new URL('./', self.location).href;

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(PAGE).then((c) => c.add(new Request(HOME, { cache: 'reload' }))).catch(() => {}));
});
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    // files of versions before the last one: the page that is open may still need the last one's
    const seen = await (await caches.open(PAGE)).match(HOME + 'versions');
    const old = seen ? await seen.json() : [];
    if (old.length > 1) await caches.delete(FILES);
    await (await caches.open(PAGE)).put(HOME + 'versions', new Response(JSON.stringify(old.length > 1 ? [VERSION] : [...old, VERSION])));
    await self.clients.claim();
  })());
});

async function page(request) {
  const cache = await caches.open(PAGE), saved = await cache.match(HOME);
  const fresh = fetch(request).then((r) => { if (r.ok) cache.put(HOME, r.clone()); return r; });
  if (!saved) return fresh;
  fresh.catch(() => {});
  return Promise.race([fresh.catch(() => saved), new Promise((done) => setTimeout(() => done(saved), 3000))]);
}
async function file(request) {
  const cache = await caches.open(FILES), saved = await cache.match(request);
  if (saved) return saved;
  const r = await fetch(request);
  if (r.status === 200) cache.put(request, r.clone());
  return r;
}
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin || !url.href.startsWith(HOME)) return;
  const path = url.href.slice(HOME.length).split(/[?#]/)[0];
  if (e.request.mode === 'navigate') { if (!path || path === 'index.html') e.respondWith(page(e.request)); }
  else if (/^(_expo|assets)\//.test(path)) e.respondWith(file(e.request));
});
