/* Meta Pixel. Loads only when a Pixel ID is set and the visitor agreed. Each event goes out once with its own
   event ID, so the Conversions API can later send the same event without it being counted twice.
   Lead and Purchase go out once per order, only after the order is written in the sheet (the owner's choice:
   Purchase counts confirmed requests, so an order later cancelled or returned stays counted). */
window.PIXEL = (() => {
const KEY = 'bee-ads', get = (s, k) => { try { return s.getItem(k); } catch (e) { return null; } }, set = (s, k, v) => { try { s.setItem(k, v); } catch (e) { /* private mode */ } };
const box = document.getElementById('consent'), again = document.getElementById('privacy');
let id = '', on = false; const waiting = new Map(), sent = new Set();
const uuid = () => crypto.randomUUID ? crypto.randomUUID() : [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
const agreed = () => get(localStorage, KEY) === 'yes';
const one = (name, eid) => name === 'Lead' || name === 'Purchase' ? eid : name; /* per order, or per visit */
function fire(name, data, eid) { const k = one(name, eid); if (sent.has(k)) return; sent.add(k); window.fbq('track', name, data, { eventID: eid }); }
/* events that happen before the answer wait for it, and are dropped on a refusal */
function track(name, data = {}, eid = uuid()) { if (on) fire(name, data, eid); else if (!waiting.has(one(name, eid))) waiting.set(one(name, eid), [name, data, eid]); return eid; }
function load() {
  if (on || !id || !agreed()) return; on = true;
  /* the standard Meta loader */
  const f = window.fbq = function () { f.callMethod ? f.callMethod.apply(f, arguments) : f.queue.push(arguments); };
  window._fbq = f; f.push = f; f.loaded = true; f.version = '2.0'; f.queue = [];
  const s = document.createElement('script'); s.async = true; s.src = 'https://connect.facebook.net/en_US/fbevents.js'; document.head.append(s);
  f('set', 'autoConfig', false, id); f('init', id);
  waiting.forEach(([n, d, e]) => fire(n, d, e)); waiting.clear();
}
function answer(v) { set(localStorage, KEY, v); box.hidden = true; if (v === 'yes') load(); else { waiting.clear(); if (on) { window.fbq('consent', 'revoke'); location.reload(); } } }
document.getElementById('yes').onclick = () => answer('yes'); document.getElementById('no').onclick = () => answer('no');
again.onclick = () => { box.hidden = false; };
track('PageView');
return {
  track, agreed: () => on,
  start(pixel) { if (!/^\d{5,20}$/.test(pixel || '')) return; id = pixel; again.hidden = false; if (agreed()) load(); else if (get(localStorage, KEY) !== 'no') box.hidden = false; }
};
})();
