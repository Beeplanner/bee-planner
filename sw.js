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

// Visitors without a code get only the page: the lessons (4 MB) are saved once a code has opened them,
// so nothing heavy competes with installing the app.
const isContent = r => /\/content-\w+\.bin$/.test(r.url);
// The page, keys2.json and the content belong together: they are replaced only once all are here.
async function update(unlocked) {
  const cache = await caches.open(CACHE), keys = await get('keys2.json');
  const want = (await keys.clone().json()).content, old = await cache.match(full('keys2.json')) || await cache.match(full('keys.json')); // keys.json: releases before 2 January 2027, whose open pages still read it
  const had = old && (await old.clone().json()).content;
  const lessons = unlocked || (await cache.keys()).some(isContent);
  if (want !== had || !await cache.match(full('./')) || (lessons && !await cache.match(full(want)))) {
    const page = await get('./');
    if (!lessons) { /* page only */ }
    else if (!await caches.match(full(want))) await cache.add(full(want));
    else if (!await cache.match(full(want))) await cache.put(full(want), await caches.match(full(want)));
    await cache.put(full('./'), page);
    const before = old ? sounds(await old.json()) : [];
    await cache.put(full('keys2.json'), keys.clone());
    // an open page may still be reading the previous content: keep it until the next version
    const keep = [want, had, ...sounds(await keys.clone().json()), ...before].filter(Boolean).map(full);
    for (const r of await cache.keys()) if (/\/(content|audio)-\w+\.bin$/.test(r.url) && !keep.includes(r.url)) await cache.delete(r);
  }
  return want;
}
const sounds = k => k.audio || [];
// The recordings are saved one by one after everything else; what is missing is fetched the next time.
async function saveSounds() {
  const cache = await caches.open(CACHE), keys = await cache.match(full('keys2.json'));
  if (keys) for (const f of sounds(await keys.json())) if (Date.now() < hold) return; else if (!await cache.match(full(f))) await cache.add(full(f));
}
let running, saving, hold = 0;
const check = unlocked => running = running || update(unlocked).finally(() => { running = null; });
async function tell(unlocked) {
  const version = await check(unlocked);
  for (const c of await self.clients.matchAll()) c.postMessage({ version });
  if (unlocked && Date.now() >= hold) await (saving = saving || saveSounds().finally(() => { saving = null; }));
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
  if (e.data === 'installing') hold = Date.now() + 120000;
  if (e.data === 'check' || e.data === 'unlocked') e.waitUntil(tell(e.data === 'unlocked').catch(() => {}));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  const own = url.href.startsWith(self.registration.scope);
  const font = url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
  if (e.request.method !== 'GET' || !(own || font)) return;
  // the order page is a separate page, not part of the app: it always comes from the network
  if (own && /^order(\/|$)/.test(url.pathname.slice(new URL(self.registration.scope).pathname.length))) return;
  const page = e.request.mode === 'navigate', key = page ? full('./') : e.request;
  if (page) e.waitUntil(tell().catch(() => {}));
  e.respondWith((async () => {
    const cache = await caches.open(CACHE), saved = await cache.match(key);
    if (saved) return saved;
    const res = await fetch(e.request);
    if ((font && (res.ok || res.type === 'opaque')) || (res.ok && /\/(content|audio)-\w+\.bin$/.test(url.pathname))) e.waitUntil(cache.put(key, res.clone()));
    return res;
  })());
});
