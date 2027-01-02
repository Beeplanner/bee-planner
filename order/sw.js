/* Only for phones that used the Bee Planner app before this page existed: their saved app opens in place of
   this page, and asks for "sw.js" beside this address. This file answers: it takes over order/ alone and
   reopens the address once. It saves nothing and has no fetch handler, so this page always comes from the
   network. New visitors never load it, and the app's own sw.js is not touched. Keep this file. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  await self.clients.claim();
  /* not awaited: the reopened page waits for this activation to end */
  for (const c of await self.clients.matchAll({ type: 'window' })) c.navigate(c.url).catch(() => {});
})()));
