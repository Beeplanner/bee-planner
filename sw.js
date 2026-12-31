// Opens instantly from the saved copy, then refreshes in the background:
// a new version (or a stopped code) takes effect the next time the app is opened.
const CACHE = 'bee-planner-v1';
const FILES = ['./', 'manifest.webmanifest', 'icons/logo.png', 'icons/icon-192.png', 'icons/icon-512.png'];
const full = u => new URL(u, self.registration.scope).href;

// keys.json and its content file belong together: save the content first.
async function refreshKeys() {
  const cache = await caches.open(CACHE);
  const res = await fetch(full('keys.json'), { cache: 'no-cache' });
  if (!res.ok) return res;
  const want = full((await res.clone().json()).content), old = await cache.match(full('keys.json'));
  // the page being opened may still be reading the previous content: keep it until the next refresh
  const keep = [want, old && full((await old.json()).content)];
  if (!await cache.match(want)) await cache.add(want);
  await cache.put(full('keys.json'), res.clone());
  for (const r of await cache.keys()) if (/\/content-\w+\.bin$/.test(r.url) && !keep.includes(r.url)) await cache.delete(r);
  return res;
}

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(self.clients.claim().then(() => refreshKeys()).catch(() => {}));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  const own = url.href.startsWith(self.registration.scope);
  const font = url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
  if (e.request.method !== 'GET' || !(own || font)) return;
  const page = e.request.mode === 'navigate', key = page ? full('./') : e.request;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE), saved = await cache.match(key);
    if (url.href === full('keys.json')) {
      if (!saved) return fetch(e.request);
      e.waitUntil(refreshKeys().catch(() => {}));
      return saved;
    }
    if (saved && (font || url.pathname.endsWith('.bin'))) return saved;
    const fresh = fetch(page ? full('./') : e.request, own ? { cache: 'no-cache' } : undefined).then(async res => {
      if (res.ok && !url.pathname.endsWith('.bin')) await cache.put(key, res.clone());
      return res;
    });
    if (!saved) return fresh;
    e.waitUntil(fresh.catch(() => {}));
    return saved;
  })());
});
