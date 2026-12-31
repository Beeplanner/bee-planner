// Opens instantly from the saved copy and checks for a new version each time the app
// is opened or comes back to the screen. The page is told when a new version is ready.
const CACHE = 'bee-planner-v2';
const FILES = ['manifest.webmanifest', 'icons/logo.png', 'icons/icon-192.png', 'icons/icon-512.png'];
const full = u => new URL(u, self.registration.scope).href;
const get = async u => {
  const r = await fetch(full(u), { cache: 'no-cache' });
  if (!r.ok) throw Error(u + ' ' + r.status);
  return r;
};

// The page, keys.json and the content belong together: they are replaced only once all are here.
async function update() {
  const cache = await caches.open(CACHE), keys = await get('keys.json');
  const want = (await keys.clone().json()).content, old = await cache.match(full('keys.json'));
  const had = old && (await old.json()).content;
  if (want !== had || !await cache.match(full('./'))) {
    const page = await get('./');
    if (!await caches.match(full(want))) await cache.add(full(want));
    else if (!await cache.match(full(want))) await cache.put(full(want), await caches.match(full(want)));
    await cache.put(full('./'), page);
    await cache.put(full('keys.json'), keys);
    // an open page may still be reading the previous content: keep it until the next version
    const keep = [want, had].filter(Boolean).map(full);
    for (const r of await cache.keys()) if (/\/content-\w+\.bin$/.test(r.url) && !keep.includes(r.url)) await cache.delete(r);
  }
  return want;
}
let running;
const check = () => running = running || update().finally(() => { running = null; });
async function tell() {
  const version = await check();
  for (const c of await self.clients.matchAll()) c.postMessage({ version });
}

self.addEventListener('install', e => {
  e.waitUntil(Promise.all([caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(full(f), { cache: 'no-cache' })))), check()])
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const old = (await caches.keys()).filter(k => k.startsWith('bee-planner-') && k !== CACHE);
    await self.clients.claim();
    for (const k of old) await caches.delete(k);
    // pages of the first release cannot update themselves: reopen them once.
    // Not awaited: the reopened page itself waits for this activation to end.
    if (old.length) for (const c of await self.clients.matchAll({ type: 'window' })) c.navigate(c.url).catch(() => {});
  })());
});
self.addEventListener('message', e => {
  if (e.data === 'check') e.waitUntil(tell().catch(() => {}));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  const own = url.href.startsWith(self.registration.scope);
  const font = url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
  if (e.request.method !== 'GET' || !(own || font)) return;
  const page = e.request.mode === 'navigate', key = page ? full('./') : e.request;
  if (page) e.waitUntil(tell().catch(() => {}));
  e.respondWith((async () => {
    const cache = await caches.open(CACHE), saved = await cache.match(key);
    if (saved) return saved;
    const res = await fetch(e.request);
    if (font && (res.ok || res.type === 'opaque')) e.waitUntil(cache.put(key, res.clone()));
    return res;
  })());
});
