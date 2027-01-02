/**
 * Bee Language – orders backend (Google Apps Script, bound to the orders sheet).
 * Receives orders from the page, writes one row per order, then notifies Telegram.
 * Nothing here is secret: every key is typed in the sheet, menu "Bee Language" > "الإعدادات",
 * and kept in the script properties. Visitors can read the price and delivery fees, never the orders.
 * Setup steps: README.md beside this file.
 */
const TAB = 'الطلبات', PRODUCT = 'Bee Language', ZONE = 'Africa/Algiers';
const COLS = ['Order ID', 'Date', 'Customer Name', 'Phone', 'Wilaya', 'Commune', 'Delivery Type', 'Address', 'Product', 'Quantity', 'Product Price', 'Shipping Price', 'Total', 'Status', 'Tracking Number', 'Source',
  'Campaign', 'Notes', 'Review', 'Telegram', 'Wilaya Code', 'Request Key', 'Event ID', 'FBP', 'FBC', 'Follow-up'];
const C = COLS.reduce((o, n, i) => { o[n] = i + 1; return o; }, {});
const STATUS = ['جديد', 'مؤكد', 'لا يرد', 'أُرسل للتوصيل', 'تم التسليم', 'مرتجع', 'ملغى', 'وهمي', 'تحقق يدوياً'];
const HOME = 'إلى المنزل', DESK = 'إلى المكتب', CONFIRM_LATER = 'يُؤكَّد هاتفياً';
const COLORS = { 'جديد': '#fff2cc', 'مؤكد': '#cfe2ff', 'لا يرد': '#ffd9ec', 'أُرسل للتوصيل': '#e3d7ff', 'تم التسليم': '#d3f2dc', 'مرتجع': '#ffe0cc', 'ملغى': '#e6e6e6', 'وهمي': '#c9c9c9', 'تحقق يدوياً': '#ffc9c9' };
/* the delivery prices the owner types; an empty cell means "not offered", 0 means free */
const FEES_TAB = 'أسعار التوصيل', FEES_COLS = ['رقم الولاية', 'الولاية', 'إلى المنزل', 'إلى المكتب'];
const WILAYAS = 'أدرار، الشلف، الأغواط، أم البواقي، باتنة، بجاية، بسكرة، بشار، البليدة، البويرة، تمنراست، تبسة، تلمسان، تيارت، تيزي وزو، الجزائر، الجلفة، جيجل، سطيف، سعيدة، سكيكدة، سيدي بلعباس، عنابة، قالمة، قسنطينة، المدية، مستغانم، المسيلة، معسكر، ورقلة، وهران، البيض، إليزي، برج بوعريريج، بومرداس، الطارف، تندوف، تيسمسيلت، الوادي، خنشلة، سوق أهراس، تيبازة، ميلة، عين الدفلى، النعامة، عين تموشنت، غرداية، غليزان، تيميمون، برج باجي مختار، أولاد جلال، بني عباس، عين صالح، عين قزام، تقرت، جانت، المغير، المنيعة، أفلو، الأبيض سيدي الشيخ، العريشة، القنطرة، بريكة، بوسعادة، بير العاتر، قصر البخاري، قصر الشلالة، عين وسارة، مسعد'.split('، ');
/* this web app's own public address: Telegram calls it when a button under an order is pressed */
const WEB_APP = 'https://script.google.com/macros/s/AKfycbwf_qQk8x8hFnLkPkSUQhxivDSDDKmAD-WMW3z_oM0-PsQf3zWHO6DNvUkm1w7r_cVB/exec', VERSION = 5;
const BUTTONS = { ok: ['✅', 'مؤكد', '✅ مؤكد'], no: ['❌', 'ملغى', '❌ ملغى'], na: ['📵', 'لا يرد', '📵 الزبون لا يرد'], bad: ['🚫', 'وهمي', '🚫 طلب وهمي'] };
/* a phone with an order marked FAKE is blocked: its next orders are kept in the sheet, but nobody is notified */
const FAKE = 'وهمي', HELD = 'محجوب', WAITING = 'في الانتظار';
const SECRETS = ['ECO_TOKEN', 'TG_TOKEN'], SETTINGS = ['PRICE', 'OLD_PRICE', 'PROMO', 'COD', 'PIXEL_ID', 'ECO_URL', 'TG_CHAT'];

/* ───────── visitors ───────── */

function doGet(e) {
  const p = (e && e.parameter) || {};
  try {
    if (p.action === 'config') { const a = config_(); try { forgotten_(); } catch (err) { log_('telegram', err); } return json_(a); }
    if (p.action === 'communes') return json_(communesAnswer_(p.w));
    return json_({ ok: false, error: 'unknown' });
  } catch (err) { log_('get', err); return json_({ ok: false, error: 'server' }); }
}

function doPost(e) {
  /* Telegram needs a plain 200 answer; only an HTML output gives one without a redirect */
  if (e && e.parameter && e.parameter.tg != null) { try { pressed_(e); } catch (err) { log_('button', err); } return HtmlService.createHtmlOutput('ok'); }
  let o, saved;
  try {
    const raw = (e && e.postData && e.postData.contents) || '';
    if (!raw || raw.length > 6000) return json_({ ok: false, error: 'invalid', fields: [] });
    o = JSON.parse(raw);
  } catch (err) { return json_({ ok: false, error: 'invalid', fields: [] }); }
  if (o && o.announce) { try { announce_(byKey_(sheet_(), String(o.announce))); } catch (err) { log_('telegram', err); } return json_({ ok: true }); }
  try { saved = order_(o); } catch (err) { log_('order', err); return json_({ ok: false, error: 'server' }); }
  /* only a recorded, new order is announced; a Telegram failure never changes the customer's answer.
     The page asks for the message itself right after it has its answer, so the customer does not wait for Telegram */
  if (saved.ok && saved.waiting && o.later) saved.later = true;
  else if (saved.ok && !saved.duplicate && !saved.quiet) { try { notify_(saved.orderId); } catch (err) { log_('telegram', err); } }
  delete saved.waiting; return json_(saved);
}
/* sends the message of an order that still waits for it, once */
function announce_(o) {
  if (!o || !o.waiting) return; const c = CacheService.getScriptCache(), k = 'ann-' + o.orderId, lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) return; try { if (c.get(k)) return; c.put(k, '1', 60); } finally { lock.releaseLock(); }
  notify_(o.orderId);
}
/* a page that was closed before asking: the next visit sends the message */
function forgotten_() {
  const p = props_(), old = Object.keys(p).find(k => k.startsWith('W_') && Date.now() - Number(p[k]) > 45000); if (!old) return;
  const sh = sheet_(), r = findRow_(sh, 'Order ID', old.slice(2)); PropertiesService.getScriptProperties().deleteProperty(old);
  if (r) announce_({ orderId: old.slice(2), waiting: sh.getRange(r, C.Telegram).getValue() === WAITING });
}

function config_() {
  const p = props_(), price = num_(p.PRICE);
  return { ok: true, v: VERSION, price: price, oldPrice: num_(p.OLD_PRICE), promo: p.PROMO || '', cod: p.COD === '1', pixelId: p.PIXEL_ID || '', shipping: fees_() };
}

/* ───────── recording an order ───────── */

function order_(o) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return { ok: false, error: 'invalid', fields: [] };
  if (o.website) return { ok: false, error: 'rejected' };
  const x = clean_(o), bad = [];
  if (!/^[0-9a-f]{32}$/.test(x.key)) bad.push('key');
  if (x.name.length < 3) bad.push('name');
  if (!/^0[567]\d{8}$/.test(x.phone)) bad.push('phone');
  if (!(x.wilaya >= 1 && x.wilaya <= 69)) bad.push('wilaya');
  if (!x.commune) bad.push('commune');
  if (x.type !== 'home' && x.type !== 'desk') bad.push('type');
  const p = props_(), price = num_(p.PRICE);
  if (bad.length) return { ok: false, error: 'invalid', fields: bad };

  /* a retry of an order that is already in the sheet gets the same answer, before any other check */
  const sh = sheet_(), before = byKey_(sh, x.key); if (before) return before;
  if (!price) return { ok: false, error: 'closed' };
  const fees = fees_(), f = fees && fees.find(w => w.id === x.wilaya), known = fees ? communes_(x.wilaya) : null;
  if (fees && (!f || f[x.type] == null)) return { ok: false, error: 'invalid', fields: ['wilaya'] };
  if (known && !known.some(c => c.n === x.commune && (x.type === 'home' || c.d))) return { ok: false, error: 'invalid', fields: ['commune'] };
  const ship = f ? f[x.type] : null, total = ship == null ? null : price * x.qty + ship, q = o.quote || {};
  if (q.price !== price || (q.shipping == null ? null : q.shipping) !== ship) return { ok: false, error: 'price_changed', quote: { price: price, shipping: ship, total: total } };
  if (tooMany_('p' + x.phone, 5) || tooMany_('all', 120)) return { ok: false, error: 'rate' };

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, error: 'busy' };
  try {
    fresh_(sh);
    /* one reading of the sheet serves every check */
    const all = rows_(sh), again = all.find(v => v[C['Request Key'] - 1] === x.key); if (again) return saved_(again);
    const id = newId_(all), now = new Date(), row = [], past = history_(all, x.phone, now);
    const put = (n, v) => { row[C[n] - 1] = v; };
    COLS.forEach(n => put(n, ''));
    put('Order ID', id); put('Date', Utilities.formatDate(now, ZONE, 'yyyy-MM-dd HH:mm:ss')); put('Customer Name', text_(x.name)); put('Phone', "'" + x.phone);
    put('Wilaya', text_(String(x.wilaya).padStart(2, '0') + ' ' + ((f && f.name) || x.wilayaName))); put('Commune', text_(x.commune)); put('Delivery Type', x.type === 'desk' ? DESK : HOME); put('Address', text_(x.address));
    put('Product', PRODUCT); put('Quantity', x.qty); put('Product Price', price); put('Shipping Price', ship == null ? CONFIRM_LATER : ship); put('Total', total == null ? '' : total);
    put('Status', past.blocked ? FAKE : STATUS[0]); put('Source', text_(x.source)); put('Campaign', text_(x.campaign)); put('Notes', text_(x.notes)); put('Review', past.text); put('Telegram', past.blocked ? HELD : WAITING);
    put('Wilaya Code', x.wilaya); put('Request Key', x.key); put('Event ID', text_(x.eventId)); put('FBP', text_(x.fbp)); put('FBC', text_(x.fbc));
    if (!past.blocked && o.later) PropertiesService.getScriptProperties().setProperty('W_' + id, String(Date.now()));
    const at = all.length + 2;
    sh.getRange(at, 1, 1, COLS.length).setValues([row]); SpreadsheetApp.flush();
    /* read it back: the page says "recorded" only when the row is really there */
    if (sh.getRange(at, C['Order ID']).getValue() !== id) throw Error('row not written');
    return { ok: true, orderId: id, price: price, qty: x.qty, shipping: ship, total: total, quiet: past.blocked, waiting: !past.blocked };
  } finally { lock.releaseLock(); }
}

function clean_(o) {
  const s = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
  return { key: s(o.key, 40), name: s(o.name, 80), phone: s(o.phone, 20).replace(/\D/g, ''), wilaya: Number(o.wilaya), wilayaName: s(o.wilayaName, 40), commune: s(o.commune, 80), type: s(o.type, 5), address: s(o.address, 160),
    qty: 1, /* one per order */ notes: s(o.notes, 300), source: s(o.source, 120), campaign: s(o.campaign, 360), eventId: s(o.eventId, 60), fbp: s(o.fbp, 120), fbc: s(o.fbc, 460) };
}
/* text that starts like a formula stays text */
function text_(s) { return /^[=+\-@']/.test(s) ? "'" + s : s; }
function num_(v) { const n = Number(v); return v != null && v !== '' && isFinite(n) && n > 0 ? n : null; }

function rows_(sh) { const n = sh.getLastRow() - 1; return n > 0 ? sh.getRange(2, 1, n, COLS.length).getValues() : []; }
function findRow_(sh, col, v) {
  const n = sh.getLastRow() - 1; if (n < 1) return 0;
  const hit = sh.getRange(2, C[col], n, 1).createTextFinder(v).matchEntireCell(true).findNext();
  return hit ? hit.getRow() : 0;
}
function byKey_(sh, key) {
  const r = findRow_(sh, 'Request Key', key); if (!r) return null;
  return saved_(sh.getRange(r, 1, 1, COLS.length).getValues()[0]);
}
function saved_(v) {
  const g = n => v[C[n] - 1], ship = g('Shipping Price');
  return { ok: true, duplicate: true, orderId: g('Order ID'), price: g('Product Price'), qty: g('Quantity'), shipping: typeof ship === 'number' ? ship : null, total: g('Total') === '' ? null : g('Total'), quiet: g('Telegram') === HELD, waiting: g('Telegram') === WAITING };
}
function newId_(all) {
  const abc = '23456789ABCDEFGHJKMNPQRSTUVWXYZ', day = Utilities.formatDate(new Date(), ZONE, 'yyMMdd');
  for (let i = 0; i < 20; i++) {
    const hex = Utilities.getUuid().replace(/-/g, ''); let c = '';
    for (let j = 0; j < 5; j++) c += abc[parseInt(hex.substr(j * 2, 2), 16) % abc.length];
    const id = 'BL-' + day + '-' + c; if (!all.some(v => v[0] === id)) return id;
  }
  throw Error('no id');
}
/* what this phone ordered before. A new order is still accepted: the history is only shown */
const phone_ = v => String(v).replace(/\D/g, '').padStart(10, '0');
function history_(all, phone, now) {
  const old = all.filter(r => r[0] && phone_(r[C.Phone - 1]) === phone); if (!old.length) return { text: '', blocked: false };
  const last = old[old.length - 1], today = Utilities.formatDate(now, ZONE, 'yyyy-MM-dd'), d = last[C.Date - 1], day = d instanceof Date ? Utilities.formatDate(d, ZONE, 'yyyy-MM-dd') : String(d).slice(0, 10);
  const n = STATUS.map(t => [old.filter(r => r[C.Status - 1] === t).length, t]).filter(x => x[0]).map(x => x[0] + ' ' + x[1]).join('، ');
  return { text: (day === today ? 'طلب آخر في نفس اليوم. ' : '') + 'طلبات سابقة لهذا الرقم: ' + (n || old.length) + ' (آخرها ' + last[C['Order ID'] - 1] + ')', blocked: old.some(r => r[C.Status - 1] === FAKE) };
}
/* lifts the block of a phone. Its newest held order becomes new again and its id is returned, to be announced; the rest are cancelled */
function release_(sh, phone) {
  let id = ''; const all = rows_(sh);
  for (let i = all.length - 1; i >= 0; i--) {
    const v = all[i]; if (!v[0] || v[C.Status - 1] !== FAKE || phone_(v[C.Phone - 1]) !== phone) continue;
    const wake = !id && v[C.Telegram - 1] === HELD; if (wake) id = v[0];
    sh.getRange(i + 2, C.Status).setValue(wake ? STATUS[0] : 'ملغى'); if (wake) sh.getRange(i + 2, C.Telegram).setValue(WAITING);
  }
  SpreadsheetApp.flush(); return id;
}
/* after an update of this file, the sheet gets the new statuses and colours once */
function fresh_(sh) {
  const st = PropertiesService.getScriptProperties(); if (st.getProperty('SHEET_V') === String(VERSION)) return;
  try { style_(sh); st.setProperty('SHEET_V', String(VERSION)); } catch (err) { log_('style', err); }
}
/* counts within 10 minutes */
function tooMany_(k, max) { const c = CacheService.getScriptCache(), key = 'rate-' + k, n = Number(c.get(key) || 0) + 1; c.put(key, String(n), 600); return n > max; }

/* ───────── EcoTrack: GET get/wilayas, get/communes?wilaya_id=, get/fees · POST create/order · Bearer token ───────── */

function eco_(path, opt) {
  const p = props_(); if (!p.ECO_URL || !p.ECO_TOKEN) return null;
  const r = UrlFetchApp.fetch(p.ECO_URL + '/api/v1/' + path, Object.assign({ muteHttpExceptions: true, followRedirects: false, headers: { Authorization: 'Bearer ' + p.ECO_TOKEN, Accept: 'application/json' } }, opt || {}));
  let body = null; try { body = JSON.parse(r.getContentText()); } catch (err) { /* not JSON */ }
  return { code: r.getResponseCode(), body: body };
}
const list_ = v => Array.isArray(v) ? v : v && typeof v === 'object' ? Object.values(v) : [];

/* [{id,name,home,desk}], or null when EcoTrack is not set or never answered. A fee that is missing or 0 means "not offered". */
function fees_() { return ownFees_() || ecoFees_(); }
/* kept for 10 minutes; an edit of the prices tab clears it at once */
function ownFees_() {
  const c = CacheService.getScriptCache(), hit = c.get('own-fees'); if (hit) return JSON.parse(hit);
  const f = sheetFees_(); c.put('own-fees', JSON.stringify(f), 600); return f;
}
function onEdit(e) { if (e && e.range && e.range.getSheet().getName() === FEES_TAB) CacheService.getScriptCache().remove('own-fees'); }
/* the owner's own list comes first; while it is empty the prices come from EcoTrack */
function sheetFees_() {
  const fee = v => { const t = String(v == null ? '' : v).replace(/دج|\s/g, ''); return /^\d+(\.\d+)?$/.test(t) ? Number(t) : null; };
  try {
    const sh = book_().getSheetByName(FEES_TAB), n = sh ? sh.getLastRow() - 1 : 0; if (n < 1) return null;
    const out = sh.getRange(2, 1, n, 4).getValues().map(v => ({ id: Number(v[0]), name: String(v[1] || ''), home: fee(v[2]), desk: fee(v[3]) })).filter(x => x.id >= 1 && x.id <= 69 && x.name && (x.home != null || x.desk != null));
    return out.length ? out : null;
  } catch (err) { log_('fees sheet', err); return null; }
}
function ecoFees_() {
  const p = props_(); if (!p.ECO_URL || !p.ECO_TOKEN) return null;
  const c = CacheService.getScriptCache(), hit = c.get('fees'); if (hit) return JSON.parse(hit);
  try {
    const f = eco_('get/fees'), w = eco_('get/wilayas'); if (f.code !== 200 || w.code !== 200 || !f.body) throw Error('ecotrack ' + f.code + '/' + w.code);
    const names = {}; list_(w.body).forEach(x => { names[Number(x.wilaya_id)] = String(x.wilaya_name || ''); });
    const out = list_(f.body.livraison).map(x => ({ id: Number(x.wilaya_id), name: names[Number(x.wilaya_id)] || '', home: num_(x.tarif), desk: num_(x.tarif_stopdesk) })).filter(x => x.id && x.name && (x.home != null || x.desk != null));
    if (!out.length) throw Error('ecotrack no fees');
    const s = JSON.stringify(out); c.put('fees', s, 3600); PropertiesService.getScriptProperties().setProperty('FEES_LAST', s);
    return out;
  } catch (err) { log_('fees', err); if (p.FEES_LAST) { c.put('fees', p.FEES_LAST, 300); return JSON.parse(p.FEES_LAST); } return null; }
}
function communes_(w) {
  const c = CacheService.getScriptCache(), k = 'communes-' + w, hit = c.get(k); if (hit) return JSON.parse(hit);
  try {
    const r = eco_('get/communes?wilaya_id=' + w); if (!r || r.code !== 200) throw Error('ecotrack communes ' + (r && r.code));
    const out = list_(r.body).filter(x => x.nom && Number(x.wilaya_id) === w && (x.is_active == null || Number(x.is_active))).map(x => ({ n: String(x.nom), d: !!Number(x.has_stop_desk) }));
    if (!out.length) return null; c.put(k, JSON.stringify(out), 21600); return out;
  } catch (err) { log_('communes', err); return null; }
}
function communesAnswer_(w) {
  w = Number(w); const f = Number.isInteger(w) && w >= 1 && w <= 69 && fees_(); if (!f || !f.some(x => x.id === w)) return { ok: false, error: 'none' };
  const l = communes_(w); return l ? { ok: true, communes: l } : { ok: false, error: 'none' };
}

/* ───────── Telegram ───────── */

function tg_(method, payload) {
  const t = props_().TG_TOKEN; if (!t) return null;
  const r = UrlFetchApp.fetch('https://api.telegram.org/bot' + t + '/' + method, { method: 'post', contentType: 'application/json', payload: JSON.stringify(payload || {}), muteHttpExceptions: true });
  try { return JSON.parse(r.getContentText()); } catch (err) { return { ok: false }; }
}
function notify_(id) {
  const sh = sheet_(), r = findRow_(sh, 'Order ID', id), p = props_(); if (!r) return false;
  const cell = sh.getRange(r, C.Telegram); if (!p.TG_TOKEN || !p.TG_CHAT) { cell.setValue('غير مضبوط'); return false; }
  const msg = { chat_id: p.TG_CHAT, text: orderText_(sh, r), reply_markup: keys_(id) };
  let ok = false;
  try {
    let a = tg_('sendMessage', msg); const moved = a && !a.ok && a.parameters && a.parameters.migrate_to_chat_id;
    /* Telegram gives a growing group a new number once */
    if (moved) { msg.chat_id = String(moved); PropertiesService.getScriptProperties().setProperty('TG_CHAT', msg.chat_id); a = tg_('sendMessage', msg); }
    ok = !!(a && a.ok);
  } catch (err) { log_('telegram', Error('network')); }
  cell.setValue(ok ? 'أُرسل' : 'فشل'); if (p['W_' + id]) PropertiesService.getScriptProperties().deleteProperty('W_' + id);
  if (ok && p.TG_HOOK_ON !== '1') { try { hookOn_(); } catch (err) { log_('hook', Error('network')); } }
  return ok;
}
function orderText_(sh, r) {
  const v = sh.getRange(r, 1, 1, COLS.length).getValues()[0], g = n => v[C[n] - 1], da = n => typeof n === 'number' ? n + ' دج' : CONFIRM_LATER;
  const lines = ['🐝 طلب جديد', g('Order ID'), '', 'الاسم: ' + g('Customer Name'), 'الهاتف: ' + g('Phone'), 'الولاية: ' + g('Wilaya'), 'البلدية: ' + g('Commune'), 'التوصيل: ' + g('Delivery Type')];
  /* Telegram turns an international number into a link that offers to call; it must stay free of any hidden mark */
  const tel = phone_(g('Phone')); if (/^0[567]\d{8}$/.test(tel)) lines.splice(5, 0, '📞 +213' + tel.slice(1));
  if (g('Address')) lines.push('العنوان: ' + g('Address'));
  lines.push('', 'المنتج: ' + g('Product') + ' × ' + g('Quantity'), 'سعر المنتج: ' + da(g('Product Price')), 'التوصيل: ' + da(g('Shipping Price')), 'المجموع: ' + da(g('Total')));
  if (g('Notes')) lines.push('', 'ملاحظات: ' + g('Notes')); if (g('Review')) lines.push('', (/ملغى|مرتجع|لا يرد|وهمي|نفس اليوم/.test(g('Review')) ? '⚠️ ' : 'ℹ️ ') + g('Review'));
  const b = Object.values(BUTTONS).find(x => x[1] === g('Status')); if (b && g('Follow-up')) lines.push('', b[0] + ' ' + g('Follow-up'));
  return lines.join('\n');
}
function keys_(id) { const k = n => ({ text: BUTTONS[n][2], callback_data: n + '|' + id }); return { inline_keyboard: [[k('ok'), k('no')], [k('na')], [k('bad')]] }; }

/* Telegram sends button presses to this web app, with a random word that only Telegram knows */
function hookOn_() {
  const st = PropertiesService.getScriptProperties(); let w = st.getProperty('TG_HOOK'); if (!w) { w = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, ''); st.setProperty('TG_HOOK', w); }
  const a = tg_('setWebhook', { url: WEB_APP + '?tg=' + w, allowed_updates: ['callback_query'], max_connections: 5 }), ok = !!(a && a.ok);
  ok ? st.setProperty('TG_HOOK_ON', '1') : st.deleteProperty('TG_HOOK_ON'); return ok;
}
function pressed_(e) {
  const p = props_(); if (!p.TG_HOOK || e.parameter.tg !== p.TG_HOOK) return;
  const u = JSON.parse(e.postData.contents), q = u.callback_query; if (!q || !q.message) return;
  const say = (t, big) => tg_('answerCallbackQuery', { callback_query_id: q.id, text: t, show_alert: !!big });
  if (String(q.message.chat.id) !== p.TG_CHAT) return say('هذه المحادثة غير مربوطة بالطلبات.', true);
  const at = { chat_id: q.message.chat.id, message_id: q.message.message_id };
  if (q.data === 'test') { say('الأزرار تعمل ✅'); return tg_('editMessageText', Object.assign(at, { text: '🐝 تجربة ناجحة: الإشعارات والأزرار تعمل ✅' })); }
  const m = String(q.data || '').match(/^(ok|no|na|bad)\|(BL-\d{6}-\w{5})$/); if (!m) return say('زر غير معروف.');
  const c = CacheService.getScriptCache(), seen = 'tg-' + u.update_id; if (c.get(seen)) return;
  const lock = LockService.getScriptLock(); if (!lock.tryLock(15000)) return say('النظام مشغول، اضغط مرة أخرى.', true);
  let text, done, wake = '';
  try {
    const sh = sheet_(), r = findRow_(sh, 'Order ID', m[2]); if (!r) return say('لم أجد هذا الطلب في الجدول.', true);
    fresh_(sh);
    const now = sh.getRange(r, C.Status).getValue(), b = BUTTONS[m[1]];
    /* after the parcel exists, only the owner changes the status, in the sheet */
    if (now !== STATUS[0] && !Object.values(BUTTONS).some(x => x[1] === now)) return say('حالة الطلب الآن «' + now + '»، ولا تتغيّر من هنا.', true);
    const cell = sh.getRange(r, C['Follow-up']), old = String(cell.getValue()), who = [q.from.first_name, q.from.last_name].filter(Boolean).join(' ').replace(/\s+/g, ' ').slice(0, 40);
    /* unanswered calls are counted; a double tap within a minute is one call */
    let n = Number((old.match(/^لا يرد ×(\d+)/) || [])[1] || 0); if (m[1] === 'na' && !c.get('na-' + m[2])) { n++; c.put('na-' + m[2], '1', 60); }
    sh.getRange(r, C.Status).setValue(b[1]); cell.setValue((m[1] === 'na' ? 'لا يرد ×' + n : b[1]) + ' · ' + who + ' · ' + Utilities.formatDate(new Date(), ZONE, 'dd/MM HH:mm')); SpreadsheetApp.flush();
    if (sh.getRange(r, C.Status).getValue() !== b[1]) throw Error('status not written');
    /* a wrong "fake" is corrected by pressing the right button: the phone is no longer blocked */
    if (now === FAKE && b[1] !== FAKE) wake = release_(sh, phone_(sh.getRange(r, C.Phone).getValue()));
    c.put(seen, '1', 21600); text = orderText_(sh, r); done = b[0] + ' ' + b[1] + (m[1] === 'na' ? ' ×' + n : '') + (m[1] === 'bad' ? ' — حُظر هذا الرقم' : now === FAKE ? ' — رُفع الحظر عن الرقم' : ' — سُجّل في الجدول');
  } catch (err) { log_('button', err); return say('لم تُسجَّل الحالة. اضغط مرة أخرى.', true); } finally { lock.releaseLock(); }
  say(done); tg_('editMessageText', Object.assign(at, { text: text, reply_markup: keys_(m[2]) }));
  if (wake) notify_(wake);
}

/* ───────── the owner's menu ───────── */

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Bee Language')
    .addItem('الإعدادات', 'openSettings').addItem('إرسال الطلبات المحددة إلى EcoTrack', 'sendSelected')
    .addItem('إعادة إشعارات Telegram الفاشلة', 'retryTelegram')
    .addItem('رفع الحظر عن رقم الطلب المحدد', 'unblockSelected').addToUi();
}
let BOOK_; /* opened once per run */
function book_() { if (BOOK_) return BOOK_; const id = PropertiesService.getScriptProperties().getProperty('SHEET_ID'); return BOOK_ = id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet(); }
function sheet_() {
  const ss = book_();
  return ss.getSheetByName(TAB) || makeSheet_(ss);
}
function makeSheet_(ss) {
  const sh = ss.insertSheet(TAB); sh.setRightToLeft(true); sh.setFrozenRows(1);
  sh.getRange(1, 1, 1, COLS.length).setValues([COLS]).setFontWeight('bold').setBackground('#141a3c').setFontColor('#ffffff');
  return style_(sh);
}
function style_(sh) {
  sh.getRange(1, C['Follow-up']).setValue('Follow-up').setFontWeight('bold').setBackground('#141a3c').setFontColor('#ffffff');
  sh.getRange(2, C.Status, sh.getMaxRows() - 1, 1).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(STATUS, true).build());
  const col = sh.getRange(2, C.Status, sh.getMaxRows() - 1, 1);
  sh.setConditionalFormatRules(STATUS.map(t => SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo(t).setBackground(COLORS[t]).setRanges([col]).build()));
  sh.hideColumns(C['Wilaya Code'], C.FBC - C['Wilaya Code'] + 1);
  return sh;
}
function feesSheet_() {
  const ss = book_(), old = ss.getSheetByName(FEES_TAB); if (old) return old;
  const sh = ss.insertSheet(FEES_TAB); sh.setRightToLeft(true); sh.setFrozenRows(1);
  sh.getRange(1, 1, 1, 4).setValues([FEES_COLS]).setFontWeight('bold').setBackground('#141a3c').setFontColor('#ffffff');
  sh.getRange(2, 1, WILAYAS.length, 4).setValues(WILAYAS.map((n, i) => [i + 1, n, '', '']));
  return sh;
}
function openSettings() {
  PropertiesService.getScriptProperties().setProperty('SHEET_ID', SpreadsheetApp.getActiveSpreadsheet().getId()); feesSheet_(); style_(sheet_());
  SpreadsheetApp.getUi().showModalDialog(HtmlService.createHtmlOutput(FORM_).setWidth(480).setHeight(640), 'إعدادات Bee Language');
}
/* the secrets themselves never go back to the screen, only whether they are set */
function readSettings() { const p = props_(), o = {}; SETTINGS.forEach(k => { o[k] = p[k] || ''; }); SECRETS.forEach(k => { o[k] = !!p[k]; }); o.PRICE = o.PRICE || '2100'; /* suggested; counts only once saved */ return o; }
function saveSettings(o) {
  const st = PropertiesService.getScriptProperties(), v = k => String(o[k] == null ? '' : o[k]).trim();
  ['PRICE', 'OLD_PRICE'].forEach(k => { if (v(k) && !num_(v(k))) throw Error('أدخل رقماً صحيحاً: ' + k); });
  if (v('PIXEL_ID') && !/^\d{5,20}$/.test(v('PIXEL_ID'))) throw Error('Pixel ID أرقام فقط');
  let url = v('ECO_URL'); if (url) { const m = url.match(/^(?:https:\/\/)?([a-z0-9-]+(?:\.[a-z0-9-]+)+)(?:\/.*)?$/i); if (!m) throw Error('رابط EcoTrack غير صحيح'); url = 'https://' + m[1].toLowerCase(); }
  /* a token is never sent to a new address by accident: a changed address asks for the token again */
  if (url !== (st.getProperty('ECO_URL') || '') && !v('ECO_TOKEN')) st.deleteProperty('ECO_TOKEN');
  SETTINGS.forEach(k => { const x = k === 'ECO_URL' ? url : v(k); x ? st.setProperty(k, x) : st.deleteProperty(k); });
  SECRETS.forEach(k => { if (v(k)) st.setProperty(k, v(k)); });
  if (v('TG_TOKEN')) st.deleteProperty('TG_HOOK_ON');
  st.deleteProperty('FEES_LAST'); CacheService.getScriptCache().remove('fees');
  return readSettings();
}
function testEcotrack() {
  const r = eco_('get/wilayas'); if (!r) return 'أدخل رابط EcoTrack والـ Token ثم احفظ.';
  if (r.code === 401 || r.code === 403) return 'رفض EcoTrack الـ Token. تأكد منه.'; if (r.code !== 200) return 'رد EcoTrack برمز ' + r.code + '. تأكد من الرابط.';
  CacheService.getScriptCache().remove('fees'); const f = ecoFees_(); if (!f) return 'الـ Token صحيح، لكن قائمة الأسعار فارغة أو غير متاحة.';
  const c = communes_(f[0].id) || [];
  return 'متصل. الولايات المسعّرة: ' + f.length + '، منها للمكتب: ' + f.filter(x => x.desk != null).length + '. مثال: ' + f[0].name + '، بلديات ' + c.length + '، فيها مكتب ' + c.filter(x => x.d).length + '.';
}
/* the chat that last wrote to the bot */
function findChat(token) {
  if (String(token || '').trim()) PropertiesService.getScriptProperties().setProperty('TG_TOKEN', String(token).trim());
  /* the chat search and the buttons cannot work at the same moment: the buttons come back in useChat */
  if (tg_('deleteWebhook', {})) PropertiesService.getScriptProperties().deleteProperty('TG_HOOK_ON');
  const r = tg_('getUpdates', { allowed_updates: ['message', 'channel_post', 'my_chat_member'] }); if (!r) return { msg: 'الصق Token البوت أولاً.' }; if (!r.ok) return { msg: 'رفض Telegram الـ Token. تأكد منه.' };
  const m = (r.result || []).map(u => u.message || u.channel_post || u.my_chat_member).filter(Boolean).pop();
  return m ? { id: String(m.chat.id), msg: 'وُجدت محادثة باسم: ' + (m.chat.title || m.chat.first_name || m.chat.id) + '. هل هي محادثتك؟' } : { msg: 'اكتب الآن للبوت في Telegram (في المجموعة: ‎/start@اسم_البوت)، ثم اضغط الزر مرة أخرى.' };
}
function useChat(id) {
  if (!/^-?\d{1,20}$/.test(String(id))) throw Error('رقم المحادثة غير صحيح');
  PropertiesService.getScriptProperties().setProperty('TG_CHAT', String(id));
  const on = hookOn_(), t = testTelegram(); return on ? t : t + ' لكن الأزرار لم تُفعَّل، اضغط «اربط Telegram» مرة أخرى.';
}
function testTelegram() { const p = props_(); if (!p.TG_TOKEN || !p.TG_CHAT) return 'أدخل Token البوت والمحادثة ثم احفظ.'; const r = tg_('sendMessage', { chat_id: p.TG_CHAT, text: '🐝 تجربة: الإشعارات تعمل. اضغط الزر لتجربة الأزرار.', reply_markup: { inline_keyboard: [[{ text: '👆 جرّب الزر', callback_data: 'test' }]] } }); return r && r.ok ? 'وصلت الرسالة إلى Telegram. اضغط الزر الذي تحتها للتجربة.' : 'لم تُرسل: ' + ((r && r.description) || 'خطأ'); }

function retryTelegram() {
  let n = 0, ok = 0; rows_(sheet_()).forEach(r => { if (r[0] && r[C.Telegram - 1] !== 'أُرسل' && r[C.Telegram - 1] !== HELD) { n++; if (notify_(r[0])) ok++; } });
  SpreadsheetApp.getUi().alert(n ? 'أُرسل ' + ok + ' من ' + n : 'لا توجد إشعارات فاشلة.');
}

function unblockSelected() {
  const ui = SpreadsheetApp.getUi(), sh = sheet_(), act = SpreadsheetApp.getActiveSheet(), r = act.getName() === TAB ? act.getActiveRange().getRow() : 0;
  const v = r > 1 ? sh.getRange(r, 1, 1, COLS.length).getValues()[0] : []; if (!v[0]) return ui.alert('افتح ورقة ' + TAB + ' وحدد طلباً من هذا الرقم أولاً.');
  const phone = phone_(v[C.Phone - 1]); if (!rows_(sh).some(x => x[C.Status - 1] === FAKE && phone_(x[C.Phone - 1]) === phone)) return ui.alert('هذا الرقم غير محظور: ' + phone);
  if (ui.alert('رفع الحظر عن ' + phone + '؟', 'آخر طلب محجوب لهذا الرقم يرجع «جديد» ويصل إشعاره. الطلبات الأخرى المسجلة «وهمي» تصبح «ملغى».', ui.ButtonSet.YES_NO) !== ui.Button.YES) return;
  const lock = LockService.getScriptLock(); if (!lock.tryLock(20000)) return ui.alert('النظام مشغول، أعد المحاولة.');
  let id; try { id = release_(sh, phone); } finally { lock.releaseLock(); }
  if (id) { try { notify_(id); } catch (err) { log_('telegram', err); } }
  ui.alert('رُفع الحظر عن ' + phone + '.');
}

/* Shipments are created only here, by the owner, for rows marked "مؤكد" */
function sendSelected() {
  const ui = SpreadsheetApp.getUi(), sh = sheet_(), act = SpreadsheetApp.getActiveSheet(); if (act.getName() !== TAB) return ui.alert('افتح ورقة ' + TAB + ' وحدد الطلبات أولاً.');
  if (!eco_('get/wilayas')) return ui.alert('اضبط EcoTrack من الإعدادات أولاً.');
  const sel = act.getActiveRange(), ids = [], skip = [];
  for (let r = Math.max(2, sel.getRow()); r < sel.getRow() + sel.getNumRows(); r++) {
    const v = sh.getRange(r, 1, 1, COLS.length).getValues()[0]; if (!v[0]) continue;
    if (v[C['Tracking Number'] - 1]) skip.push(v[0] + ': له رقم تتبع'); else if (v[C.Status - 1] !== 'مؤكد') skip.push(v[0] + ': حالته ليست «مؤكد»'); else if (!num_(v[C.Total - 1])) skip.push(v[0] + ': أكمل خانة Total'); else ids.push(v[0]);
  }
  if (!ids.length) return ui.alert('لا يوجد طلب جاهز للإرسال.\n' + skip.join('\n'));
  if (ui.alert('إنشاء ' + ids.length + ' شحنة حقيقية في EcoTrack؟', ids.concat(skip.length ? ['', 'لن تُرسل:'].concat(skip) : []).join('\n'), ui.ButtonSet.YES_NO) !== ui.Button.YES) return;
  ui.alert(ids.map(id => id + ': ' + ship_(id)).join('\n'));
}
function ship_(id) {
  const lock = LockService.getScriptLock(); if (!lock.tryLock(20000)) return 'مشغول، أعد المحاولة';
  try {
    const sh = sheet_(), r = findRow_(sh, 'Order ID', id); if (!r) return 'غير موجود';
    const v = sh.getRange(r, 1, 1, COLS.length).getValues()[0], g = n => v[C[n] - 1], set = (n, x) => sh.getRange(r, C[n]).setValue(x);
    if (g('Tracking Number') || g('Status') !== 'مؤكد' || !num_(g('Total'))) return 'لم يُرسل';
    const desk = g('Delivery Type') === DESK;
    /* marked before sending: if the answer is lost, nobody sends it twice without checking */
    set('Status', 'تحقق يدوياً'); SpreadsheetApp.flush();
    let a; try {
      a = eco_('create/order', { method: 'post', payload: { reference: id, nom_client: String(g('Customer Name')), telephone: String(g('Phone')), adresse: String(g('Address') || g('Commune')), commune: String(g('Commune')), code_wilaya: String(g('Wilaya Code')),
        montant: String(g('Total')), remarque: String(g('Notes')).slice(0, 255), produit: g('Product') + ' x' + g('Quantity'), type: '1', stop_desk: desk ? '1' : '0' } });
    } catch (err) { return 'انقطع الاتصال. ابحث عن المرجع ' + id + ' في EcoTrack قبل أي إعادة'; }
    const t = a.body && a.body.success !== false && a.body.tracking;
    if (a.code >= 200 && a.code < 300 && t) { set('Tracking Number', text_(String(t))); set('Status', 'أُرسل للتوصيل'); return 'تم، ' + t; }
    if ((a.code >= 400 && a.code < 500) || (a.body && a.body.success === false)) { set('Status', 'مؤكد'); return 'رفضه EcoTrack (' + a.code + '): ' + String((a.body && a.body.message) || '').slice(0, 200) + ' ' + Object.keys((a.body && a.body.errors) || {}).join('، '); }
    return 'رد غير واضح (' + a.code + '). ابحث عن المرجع ' + id + ' في EcoTrack قبل أي إعادة';
  } finally { lock.releaseLock(); }
}

/* ───────── small tools ───────── */

function props_() { return PropertiesService.getScriptProperties().getProperties(); }
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
/* errors go to the script's log without customer data or keys (an address may carry the bot token) */
function log_(where, err) { console.error(where + ': ' + String((err && err.message) || err).replace(/https?:\/\/\S+/g, '[url]').replace(/\d{6,}/g, '[n]').slice(0, 200)); }

const FORM_ = `<!doctype html><html dir="rtl" lang="ar"><meta charset="utf-8"><style>
body{font:15px/1.7 Tahoma,sans-serif;color:#141a3c;margin:4px 8px}fieldset{border:0;border-top:2px solid #f4ae1a;padding:8px 0 14px;margin:0}legend{font-weight:bold;padding-inline-end:10px}
label{display:block;margin-top:8px}input:not([type=checkbox]){width:100%;box-sizing:border-box;padding:8px;border:1px solid #b9bfd6;border-radius:8px;font:inherit}button{font:inherit;padding:8px 16px;border:0;border-radius:8px;background:#141a3c;color:#fff;margin:8px 0 0 6px;cursor:pointer}[hidden]{display:none}summary{cursor:pointer;padding:8px 0;color:#4b5275}button.s{background:#e5e8f6;color:#141a3c}#m{position:sticky;bottom:0;background:#fff6df;padding:8px;border-radius:8px;margin-top:10px;min-height:26px}small{color:#4b5275}</style>
<fieldset><legend>السعر</legend><label>السعر (دج)<input id="PRICE" inputmode="numeric"></label><label>السعر قبل التخفيض <small>(اختياري)</small><input id="OLD_PRICE" inputmode="numeric"></label><label>نص العرض <small>(اختياري)</small><input id="PROMO" maxlength="120"></label><label><input id="COD" type="checkbox"> الدفع عند الاستلام متاح</label></fieldset>
<fieldset><legend>Telegram</legend><label>Token البوت <small id="sTG_TOKEN"></small><input id="TG_TOKEN" type="password" autocomplete="off" dir="ltr"></label><input id="TG_CHAT" type="hidden"><small>اكتب أولاً للبوت من هاتفك، أو داخل المجموعة، ثم:</small><br><button onclick="chat()">اربط Telegram</button><button id="mine" onclick="mine()" hidden>نعم، هذه محادثتي</button><button class="s" onclick="run('testTelegram')">أرسل رسالة تجربة</button></fieldset>
<details><summary>إعدادات لاحقة: EcoTrack وMeta Pixel</summary><fieldset><legend>EcoTrack</legend><label>رابط المنصة<input id="ECO_URL" dir="ltr" placeholder="https://company.ecotrack.dz"></label><label>API Token <small id="sECO_TOKEN"></small><input id="ECO_TOKEN" type="password" autocomplete="off" dir="ltr"></label><button class="s" onclick="run('testEcotrack')">جرّب الاتصال</button></fieldset>
<fieldset><legend>Meta Pixel</legend><label>Pixel ID<input id="PIXEL_ID" dir="ltr" inputmode="numeric"></label></fieldset></details>
<button onclick="save()">حفظ</button><div id="m" role="status"></div><script>
const $=i=>document.getElementById(i),T=['PRICE','OLD_PRICE','PROMO','PIXEL_ID','ECO_URL','TG_CHAT'],S=['TG_TOKEN','ECO_TOKEN'],say=t=>{$('m').textContent=t},bad=e=>say(e.message);let found='';
function fill(o){T.forEach(k=>$(k).value=o[k]);$('COD').checked=o.COD==='1';S.forEach(k=>{$(k).value='';$('s'+k).textContent=o[k]?'(محفوظ، اتركه فارغاً للإبقاء عليه)':'(غير محفوظ)'})}
function save(){say('جاري الحفظ…');const o={COD:$('COD').checked?'1':''};T.concat(S).forEach(k=>o[k]=$(k).value);google.script.run.withFailureHandler(bad).withSuccessHandler(r=>{fill(r);say('حُفظت الإعدادات.')}).saveSettings(o)}
function run(f){say('لحظة…');google.script.run.withFailureHandler(bad).withSuccessHandler(say)[f]()}
function chat(){say('لحظة…');google.script.run.withFailureHandler(bad).withSuccessHandler(r=>{found=r.id;$('mine').hidden=!r.id;say(r.msg)}).findChat($('TG_TOKEN').value)}
function mine(){say('لحظة…');google.script.run.withFailureHandler(bad).withSuccessHandler(t=>{$('TG_CHAT').value=found;$('TG_TOKEN').value='';$('sTG_TOKEN').textContent='(محفوظ، اتركه فارغاً للإبقاء عليه)';$('mine').hidden=true;say(t)}).useChat(found)}
google.script.run.withFailureHandler(bad).withSuccessHandler(fill).readSettings();
<\/script></html>`;
