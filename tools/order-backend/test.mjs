/* Runs Code.gs against in-memory stand-ins for the Google services, Telegram and EcoTrack.
   Nothing here contacts a real service.   node tools/order-backend/test.mjs */
import vm from 'vm'; import fs from 'fs'; import crypto from 'crypto'; import assert from 'assert/strict'; import { fileURLToPath } from 'url';

const ECO = { wilayas: [[9, 'Blida'], [16, 'Alger'], [33, 'Illizi']], fees: { 9: [450, 300], 16: [500, 350], 33: [1200, 0] }, communes: { 9: [['Blida', 1], ['Boufarik', 0]], 16: [['Alger Centre', 1], ['Hydra', 0]], 33: [['Illizi', 0]] } };

export function gas() {
  const S = { tabs: {}, props: {}, cache: new Map(), tg: [], alerts: [], calls: [], logs: [], parcels: [] };
  const norm = v => typeof v === 'string' ? (v[0] === "'" ? v.slice(1) : /^[=+]/.test(v) ? { formula: v } : v) : v;
  const range = (s, r, c, n = 1, m = 1) => ({
    getValues: () => Array.from({ length: n }, (_, i) => Array.from({ length: m }, (_, j) => (s.d[r - 1 + i] || [])[c - 1 + j] ?? '')),
    getValue() { return this.getValues()[0][0]; }, setValue(v) { return this.setValues([[v]]); },
    setValues(a) { if (!(S.failWrite && r > 1)) a.forEach((row, i) => row.forEach((v, j) => { (s.d[r - 1 + i] ??= [])[c - 1 + j] = norm(v); })); return this; },
    setFontWeight() { return this; }, setBackground() { return this; }, setFontColor() { return this; }, setDataValidation() { return this; }, getRow: () => r, getNumRows: () => n,
    createTextFinder: t => ({ matchEntireCell() { return this; }, findNext() { for (let i = 0; i < n; i++) if (String((s.d[r - 1 + i] || [])[c - 1] ?? '').toLowerCase() === t.toLowerCase()) return range(s, r + i, c); return null; } })
  });
  const tab = n => ({ d: [], getName: () => n, getRange(...a) { return range(this, ...a); }, getLastRow() { let l = 0; this.d.forEach((r, i) => { if (r && r.some(v => v !== '' && v != null)) l = i + 1; }); return l; }, getMaxRows: () => 1000, setRightToLeft() {}, setFrozenRows() {}, hideColumns() {}, setConditionalFormatRules(a) { this.rules = a; }, getActiveRange() { return range(this, S.sel[0], 1, S.sel[1], 1); } });
  const book = { getId: () => 'sheet1', getSheetByName: n => S.tabs[n] || null, insertSheet: n => S.tabs[n] = tab(n) };
  const ui = { Button: { YES: 1 }, ButtonSet: { YES_NO: 1 }, alert(...a) { S.alerts.push(a.slice(0, 2).join(' | ')); return S.no ? 0 : 1; } };
  const res = (code, b) => ({ getResponseCode: () => code, getContentText: () => JSON.stringify(b) });
  function eco(u, o) {
    if (S.ecoDown) throw Error('Address unavailable: ' + u);
    if (o.headers.Authorization !== 'Bearer eco-test') return res(401, { message: 'Unauthenticated.' });
    const p = u.pathname.replace('/api/v1/', '');
    if (p === 'get/wilayas') return res(200, ECO.wilayas.map(([i, n]) => ({ wilaya_id: i, wilaya_name: n })));
    if (p === 'get/fees') return res(200, { livraison: Object.entries(ECO.fees).map(([w, [h, d]]) => ({ wilaya_id: +w, tarif: String(h), tarif_stopdesk: String(d) })) });
    if (p === 'get/communes') { const w = +u.searchParams.get('wilaya_id'); return res(200, Object.fromEntries((ECO.communes[w] || []).map(([n, d], i) => [i, { nom: n, wilaya_id: w, has_stop_desk: d, is_active: 1 }]))); }
    if (p === 'create/order' && o.method === 'post') {
      const b = o.payload, bad = ['nom_client', 'telephone', 'adresse', 'commune', 'code_wilaya', 'montant', 'type'].filter(k => !b[k]);
      if (bad.length || S.ecoRefuse) return res(422, { message: 'The given data was invalid.', errors: { commune: ['x'] } });
      S.parcels.push(b); if (S.ecoLose) throw Error('Timeout: ' + u); return res(200, { success: true, tracking: 'ECTEST' + S.parcels.length });
    }
    return res(404, {});
  }
  const ctx = {
    console: { error: m => S.logs.push(m) },
    PropertiesService: { getScriptProperties: () => ({ getProperties: () => ({ ...S.props }), getProperty: k => S.props[k] ?? null, setProperty(k, v) { S.props[k] = String(v); }, deleteProperty(k) { delete S.props[k]; } }) },
    CacheService: { getScriptCache: () => ({ get: k => S.cache.get(k) ?? null, put(k, v) { S.cache.set(k, v); }, remove(k) { S.cache.delete(k); } }) },
    LockService: { getScriptLock: () => ({ tryLock: () => !S.locked, releaseLock() {} }) },
    SpreadsheetApp: { getUi: () => ui, getActiveSpreadsheet: () => book, openById: () => book, getActiveSheet: () => S.tabs['الطلبات'], flush() {}, newDataValidation: () => ({ requireValueInList() { return this; }, build() {} }), newConditionalFormatRule: () => ({ whenTextEqualTo(t) { this.t = t; return this; }, setBackground(c) { this.c = c; return this; }, setRanges() { return this; }, build() { return [this.t, this.c]; } }) },
    HtmlService: { createHtmlOutput: t => ({ html: t }) },
    ContentService: { MimeType: {}, createTextOutput: t => ({ t, setMimeType() { return this; } }) },
    Utilities: { getUuid: () => crypto.randomUUID(), formatDate(d, z, f) { const s = new Date(+d + 36e5).toISOString(); return f.replace('yyyy', s.slice(0, 4)).replace('yy', s.slice(2, 4)).replace('MM', s.slice(5, 7)).replace('dd', s.slice(8, 10)).replace('HH', s.slice(11, 13)).replace('mm', s.slice(14, 16)).replace('ss', s.slice(17, 19)); } },
    UrlFetchApp: { fetch(u, o = {}) {
      if (!u.startsWith('https://api.telegram.org/')) return eco(new URL(u), o);
      if (S.tgDown) throw Error('DNS error: ' + u); if (S.tgRefuse) return res(400, { ok: false, description: 'chat not found' });
      const m = u.split('/').pop(); S.calls.push([m, JSON.parse(o.payload)]); if (m === 'setWebhook') S.hook = JSON.parse(o.payload).url; if (m === 'deleteWebhook') S.hook = ''; if (!['getUpdates', 'sendMessage'].includes(m)) return res(200, { ok: true, result: true }); if (m === 'sendMessage' && S.moved && JSON.parse(o.payload).chat_id !== S.moved) return res(400, { ok: false, parameters: { migrate_to_chat_id: Number(S.moved) } });
      if (u.endsWith('/getUpdates')) return res(200, { ok: true, result: S.updates || [] }); S.tg.push(JSON.parse(o.payload)); return res(200, { ok: true }); } }
  };
  vm.createContext(ctx); vm.runInContext(fs.readFileSync(new URL('./Code.gs', import.meta.url), 'utf8'), ctx);
  const d = () => S.tabs['الطلبات']?.d || [];
  return { S, ctx, get: p => JSON.parse(ctx.doGet({ parameter: p }).t), post: b => JSON.parse(ctx.doPost({ postData: { contents: typeof b === 'string' ? b : JSON.stringify(b) } }).t),
    rows: () => d().slice(1).map(r => Object.fromEntries(d()[0].map((h, i) => [h, r[i]]))), set(i, col, v) { d()[i + 1][d()[0].indexOf(col)] = v; } };
}
export const FULL = { PRICE: '2500', TG_TOKEN: '123456:tg-test', TG_CHAT: '777', ECO_URL: 'https://x.ecotrack.dz', ECO_TOKEN: 'eco-test', COD: '1' };
const key = () => crypto.randomBytes(16).toString('hex');
export const order = (o = {}) => ({ key: key(), name: 'أمينة تجريبية', phone: '0550000001', wilaya: 16, commune: 'Hydra', type: 'home', address: 'حي الاختبار 1', notes: '', website: '', source: 'facebook', campaign: 'cpc / bac', quote: { price: 2500, shipping: 500, total: 3000 }, ...o });

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const T = {
    'order is written, with server-side totals, then announced'() {
      const g = gas(); g.S.props = { ...FULL }; const r = g.post(order()), [w] = g.rows();
      assert.ok(r.ok); assert.match(r.orderId, /^BL-\d{6}-\w{5}$/); assert.equal(r.total, 3000); assert.equal(w['Order ID'], r.orderId); assert.equal(w.Phone, '0550000001'); assert.equal(w.Total, 3000); assert.equal(w.Status, 'جديد'); assert.equal(w.Source, 'facebook');
      assert.equal(g.S.tg.length, 1); assert.ok(g.S.tg[0].text.includes('الهاتف: 0550000001\n📞 +213550000001\nالولاية')); for (const x of [r.orderId, 'أمينة', '0550000001', 'Alger', 'Hydra', '× 1', '2500', '500', '3000']) assert.ok(g.S.tg[0].text.includes(x), x); assert.equal(w.Telegram, 'أُرسل'); assert.equal(g.S.parcels.length, 0);
    },
    'the same request twice gives one row and one message'() { const g = gas(); g.S.props = { ...FULL }; const o = order(), a = g.post(o), b = g.post(o); assert.equal(b.orderId, a.orderId); assert.ok(b.duplicate); assert.equal(b.total, 3000); assert.equal(g.rows().length, 1); assert.equal(g.S.tg.length, 1); },
    'a real second order is accepted and marked'() { const g = gas(); g.S.props = { ...FULL }; const a = g.post(order()); assert.ok(g.post(order()).ok); assert.equal(g.rows().length, 2); assert.ok(g.rows()[1].Review.includes(a.orderId)); },
    'a failed write is never a success and is not announced'() { const g = gas(); g.S.props = { ...FULL }; g.ctx.sheet_(); g.S.failWrite = true; assert.deepEqual(g.post(order()), { ok: false, error: 'server' }); assert.equal(g.S.tg.length, 0); },
    'a busy lock is never a success'() { const g = gas(); g.S.props = { ...FULL }; g.S.locked = true; assert.equal(g.post(order()).error, 'busy'); assert.equal(g.rows().length, 0); },
    'Telegram down: order kept, marked, sent again later, token not logged'() { const g = gas(); g.S.props = { ...FULL }; g.S.tgDown = true; assert.ok(g.post(order()).ok); assert.equal(g.rows()[0].Telegram, 'فشل'); assert.ok(!g.S.logs.join().includes('tg-test')); g.S.tgDown = false; g.ctx.retryTelegram(); assert.equal(g.rows()[0].Telegram, 'أُرسل'); },
    'a changed price asks for a new confirmation'() { const g = gas(); g.S.props = { ...FULL, PRICE: '2700' }; const r = g.post(order()); assert.equal(r.error, 'price_changed'); assert.deepEqual(r.quote, { price: 2700, shipping: 500, total: 3200 }); assert.equal(g.rows().length, 0); },
    'bad data is refused on the server'() { const g = gas(); g.S.props = { ...FULL }; for (const [o, f] of [[{ name: 'a' }, 'name'], [{ phone: '021000000' }, 'phone'], [{ wilaya: 99 }, 'wilaya'], [{ commune: 'Boufarik' }, 'commune'], [{ type: 'x' }, 'type'], [{ key: 'x' }, 'key']]) assert.ok(g.post(order(o)).fields.includes(f), f); assert.equal(g.post('{').error, 'invalid'); assert.equal(g.post('[]').error, 'invalid'); assert.equal(g.post('x'.repeat(7000)).error, 'invalid'); assert.equal(g.rows().length, 0); },
    'home address is optional, and an order is always one piece'() { const g = gas(); g.S.props = { ...FULL }; const r = g.post(order({ address: '', qty: 50 })); assert.ok(r.ok); assert.equal(r.total, 3000); assert.equal(g.rows()[0].Quantity, 1); assert.equal(g.rows()[0].Address, ''); assert.ok(!g.S.tg[0].text.includes('العنوان')); g.set(0, 'Status', 'مؤكد'); g.S.sel = [2, 1]; g.ctx.sendSelected(); assert.equal(g.S.parcels[0].adresse, 'Hydra'); },
    'office delivery only where the commune has one'() { const g = gas(); g.S.props = { ...FULL }; const q = { price: 2500, shipping: 350, total: 2850 }; assert.ok(g.post(order({ type: 'desk', address: '', quote: q })).fields.includes('commune')); assert.equal(g.post(order({ type: 'desk', address: '', commune: 'Alger Centre', quote: q })).total, 2850); assert.ok(g.post(order({ wilaya: 33, commune: 'Illizi', type: 'desk' })).fields.includes('wilaya')); },
    'honeypot and rate limit'() { const g = gas(); g.S.props = { ...FULL }; assert.equal(g.post(order({ website: 'x' })).error, 'rejected'); const r = Array.from({ length: 7 }, () => g.post(order())); assert.equal(r.filter(x => x.ok).length, 5); assert.equal(r[6].error, 'rate'); assert.ok(g.post(order({ phone: '0660000002' })).ok); },
    'formulas stay text'() { const g = gas(); g.S.props = { ...FULL }; g.post(order({ name: '=IMPORTXML("x")', address: '+1+1 rue', notes: '@x' })); const [w] = g.rows(); assert.equal(w['Customer Name'], '=IMPORTXML("x")'); assert.equal(w.Address, '+1+1 rue'); },
    'visitors can read prices only'() { const g = gas(); g.S.props = { ...FULL, PIXEL_ID: '1234567890' }; g.post(order()); const c = g.get({ action: 'config' }), t = JSON.stringify(c); assert.equal(c.price, 2500); assert.equal(c.shipping.length, 3); assert.equal(c.shipping[2].desk, null); for (const s of ['eco-test', 'tg-test', '777', '0550000001', 'أمينة']) assert.ok(!t.includes(s), s); assert.equal(g.get({ action: 'orders' }).error, 'unknown'); assert.equal(g.get({}).error, 'unknown'); assert.equal(g.get({ action: 'communes', w: '16' }).communes.length, 2); assert.equal(g.get({ action: 'communes', w: '../x' }).ok, false); assert.ok(!JSON.stringify(g.ctx.readSettings()).includes('eco-test')); },
    'EcoTrack down: last fees are used; never set: confirmed by phone'() { const g = gas(); g.S.props = { ...FULL }; g.get({ action: 'config' }); g.S.cache.clear(); g.S.ecoDown = true; assert.equal(g.get({ action: 'config' }).shipping.length, 3); assert.ok(g.post(order()).ok); const h = gas(); h.S.props = { PRICE: '2500' }; assert.equal(h.get({ action: 'config' }).shipping, null); const r = h.post(order({ wilayaName: 'الجزائر', quote: { price: 2500, shipping: null, total: null } })); assert.ok(r.ok); assert.equal(r.total, null); assert.equal(h.rows()[0].Wilaya, '16 الجزائر'); assert.equal(h.rows()[0].Telegram, 'غير مضبوط'); },
    'the owner\'s own delivery prices: empty list ignored, then used first'() {
      const g = gas(); g.S.props = { ...FULL }; g.ctx.feesSheet_(); const t = g.S.tabs['أسعار التوصيل'].d; assert.equal(t.length, 70); assert.equal(t[16][1], 'الجزائر'); assert.equal(g.get({ action: 'config' }).shipping.length, 3);
      t[16][2] = 600; t[16][3] = '400 دج'; t[9][2] = 0; t[33][2] = 'غير متاح'; g.ctx.onEdit({ range: { getSheet: () => g.S.tabs['أسعار التوصيل'] } }); const s = g.get({ action: 'config' }).shipping; assert.deepEqual(s, [{ id: 9, name: 'البليدة', home: 0, desk: null }, { id: 16, name: 'الجزائر', home: 600, desk: 400 }]);
      const r = g.post(order({ quote: { price: 2500, shipping: 600, total: 3100 } })); assert.equal(r.total, 3100); assert.equal(g.rows()[0].Wilaya, '16 الجزائر'); assert.equal(g.post(order()).error, 'price_changed'); assert.ok(g.post(order({ wilaya: 33, commune: 'Illizi' })).fields.includes('wilaya'));
      assert.equal(g.S.tabs['الطلبات'].rules.length, 9); assert.ok(g.S.tabs['الطلبات'].rules.every(x => x[1]));
    },
    'Telegram is linked from one button, and the token stays hidden'() {
      const g = gas(); assert.match(g.ctx.findChat('').msg, /الصق/); assert.match(g.ctx.findChat(' 123456:tg-test ').msg, /اكتب الآن/); g.S.updates = [{ message: { chat: { id: 777, first_name: 'أمينة' } } }]; const f = g.ctx.findChat(''); assert.equal(f.id, '777'); assert.match(f.msg, /أمينة/); assert.equal(g.S.props.TG_CHAT, undefined);
      assert.match(g.ctx.useChat('777'), /^وصلت/); assert.equal(g.S.tg[0].chat_id, '777'); assert.throws(() => g.ctx.useChat('x')); assert.ok(!JSON.stringify(g.ctx.readSettings()).includes('tg-test')); g.ctx.saveSettings({ PRICE: '2100', TG_CHAT: '777' }); assert.equal(g.S.props.TG_TOKEN, '123456:tg-test');
    },
    'buttons: the agent sets the status from Telegram, and nobody else can'() {
      const g = gas(); g.S.props = { ...FULL }; const id = g.post(order()).orderId; assert.ok(g.S.hook.startsWith('https://script.google.com/macros/s/') && g.S.hook.includes('/exec?tg=')); assert.equal(g.S.props.TG_HOOK_ON, '1');
      const word = g.S.hook.split('tg=')[1]; assert.ok(word.length >= 60); assert.deepEqual(g.S.tg[0].reply_markup.inline_keyboard.flat().map(b => b.callback_data), ['ok|' + id, 'no|' + id, 'na|' + id, 'bad|' + id]); assert.ok(g.S.tg[0].reply_markup.inline_keyboard.flat().every(b => Buffer.byteLength(b.callback_data) <= 64));
      let n = 0; const press = (k, o = {}) => { g.S.calls.length = 0; const a = g.ctx.doPost({ parameter: { tg: o.word ?? word }, postData: { contents: JSON.stringify({ update_id: o.u ?? ++n, callback_query: { id: 'c', from: { first_name: 'أحمد' }, data: o.data ?? k + '|' + id, message: { message_id: 5, chat: { id: o.chat ?? 777 } } } }) } }); assert.equal(a.html, 'ok'); return g.S.calls; }, row = () => g.rows()[0];
      assert.equal(press('ok', { word: 'x' }).length, 0); assert.equal(row().Status, 'جديد'); assert.equal(press('ok', { chat: 5 }).length, 1); assert.equal(row().Status, 'جديد'); press('', { data: 'ok|BL-000000-XXXXX' }); press('', { data: '=1' }); assert.equal(row().Status, 'جديد');
      let c = press('na'); assert.equal(row().Status, 'لا يرد'); assert.match(row()['Follow-up'], /^لا يرد ×1 · أحمد · \d\d\/\d\d \d\d:\d\d$/); assert.equal(c[1][0], 'editMessageText'); assert.ok(c[1][1].text.includes('📵 لا يرد ×1') && c[1][1].text.includes('0550000001')); press('na'); assert.match(row()['Follow-up'], /×1/); g.S.cache.delete('na-' + id); press('na'); assert.match(row()['Follow-up'], /×2/);
      const last = n; press('ok'); assert.equal(row().Status, 'مؤكد'); press('na', { u: last }); assert.equal(row().Status, 'مؤكد'); press('no'); assert.equal(row().Status, 'ملغى'); press('ok'); g.S.sel = [2, 1]; g.ctx.sendSelected(); assert.equal(row().Status, 'أُرسل للتوصيل'); c = press('no'); assert.equal(row().Status, 'أُرسل للتوصيل'); assert.equal(c[0][1].show_alert, true); assert.equal(c.length, 1);
      g.S.locked = true; c = press('ok'); assert.match(c[0][1].text, /مشغول/); g.S.locked = false; assert.ok(!JSON.stringify([g.get({ action: 'config' }), g.ctx.readSettings()]).includes(word)); assert.ok(!g.S.logs.join().includes(word));
    },
    'group: linked again after the buttons, and a moved group is followed'() {
      const g = gas(); g.S.props = { ...FULL, TG_HOOK_ON: '1' }; g.S.updates = [{ message: { chat: { id: 777, first_name: 'x' } } }, { my_chat_member: { chat: { id: -55, title: 'طلبات Bee' } } }]; const f = g.ctx.findChat(''); assert.equal(g.S.hook, ''); assert.equal(f.id, '-55'); assert.match(f.msg, /طلبات Bee/); g.ctx.useChat(f.id); assert.ok(g.S.hook); assert.equal(g.S.tg.at(-1).reply_markup.inline_keyboard[0][0].callback_data, 'test');
      g.S.moved = '-10055'; g.post(order()); assert.equal(g.S.props.TG_CHAT, '-10055'); assert.equal(g.rows()[0].Telegram, 'أُرسل');
    },
    'a sheet from the first version gets the new column and status'() { const g = gas(); g.S.props = { ...FULL }; g.post(order()); const t = g.S.tabs['الطلبات']; t.d[0].length = 25; t.rules = []; g.ctx.style_(t); assert.equal(t.d[0][25], 'Follow-up'); assert.equal(t.rules.length, 9); assert.equal(g.rows()[0].FBC, ''); },
    'history: the past of a phone is shown, and the order is still accepted'() {
      const g = gas(); g.S.props = { ...FULL }; g.post(order()); assert.equal(g.rows()[0].Review, ''); for (const t of ['تم التسليم', 'مرتجع', 'ملغى']) { g.set(g.rows().length - 1, 'Status', t); g.S.cache.clear(); assert.ok(g.post(order()).ok); }
      const w = g.rows().at(-1); assert.match(w.Review, /نفس اليوم/); for (const t of ['1 تم التسليم', '1 مرتجع', '1 ملغى']) assert.ok(w.Review.includes(t), t); assert.ok(g.S.tg.at(-1).text.includes('⚠️ طلب آخر')); assert.equal(w.Status, 'جديد');
      const h = gas(); h.S.props = { ...FULL }; h.post(order()); h.set(0, 'Status', 'تم التسليم'); h.set(0, 'Date', '2026-01-01 10:00:00'); h.set(0, 'Phone', 550000001); h.post(order()); assert.ok(h.S.tg.at(-1).text.includes('ℹ️ طلبات سابقة لهذا الرقم: 1 تم التسليم')); h.post(order({ phone: '0660000002' })); assert.equal(h.rows().at(-1).Review, '');
    },
    'fake: the phone is blocked quietly, and the block can be lifted'() {
      const mk = () => { const g = gas(); g.S.props = { ...FULL }; const id = g.post(order()).orderId, word = g.S.hook.split('tg=')[1]; let n = 0; return { g, id, press: (k, i = id) => { g.S.calls.length = 0; g.ctx.doPost({ parameter: { tg: word }, postData: { contents: JSON.stringify({ update_id: ++n, callback_query: { id: 'c', from: { first_name: 'x' }, data: k + '|' + i, message: { message_id: 5, chat: { id: 777 } } } }) } }); return g.S.calls[0][1].text; } }; };
      let { g, press } = mk(); assert.match(press('bad'), /حُظر/); assert.equal(g.rows()[0].Status, 'وهمي'); assert.equal(g.S.props.SHEET_V, '5');
      const o = order(), a = g.post(o); assert.ok(a.ok && a.orderId && a.quiet); assert.ok(g.post(o).quiet); g.post(order()); assert.equal(g.rows().length, 3); assert.equal(g.rows()[1].Status, 'وهمي'); assert.equal(g.rows()[1].Telegram, 'محجوب'); assert.equal(g.S.tg.length, 1);
      assert.equal(g.post(order({ phone: '0660000002' })).quiet, false); assert.equal(g.S.tg.length, 2); g.ctx.retryTelegram(); assert.equal(g.S.tg.length, 2);
      g.S.sel = [3, 1]; g.S.no = true; g.ctx.unblockSelected(); assert.equal(g.rows()[2].Status, 'وهمي'); g.S.no = false; g.ctx.unblockSelected(); assert.deepEqual(g.rows().map(r => r.Status), ['ملغى', 'ملغى', 'جديد', 'جديد']); assert.equal(g.S.tg.length, 3); assert.ok(g.S.tg[2].text.includes(g.rows()[2]['Order ID'])); assert.equal(g.rows()[2].Telegram, 'أُرسل'); g.ctx.retryTelegram(); assert.equal(g.S.tg.length, 3); g.ctx.unblockSelected(); assert.match(g.S.alerts.at(-1), /غير محظور/); assert.equal(g.post(order()).quiet, false);
      ({ g, press } = mk()); press('bad'); g.post(order()); assert.match(press('ok'), /رُفع الحظر/); assert.deepEqual(g.rows().map(r => r.Status), ['مؤكد', 'جديد']); assert.equal(g.S.tg.length, 2); g.S.sel = [2, 1]; press('bad'); g.ctx.sendSelected(); assert.equal(g.S.parcels.length, 0);
    },
    'the customer does not wait for Telegram, and the message still goes out exactly once'() {
      const g = gas(); g.S.props = { ...FULL }; const o = order({ later: 1 }), a = g.post(o); assert.ok(a.ok && a.later && !('waiting' in a)); assert.equal(g.S.tg.length, 0); assert.equal(g.rows()[0].Telegram, 'في الانتظار'); assert.ok(g.post(o).later); assert.equal(g.rows().length, 1);
      g.post({ announce: 'x' }); g.post({ announce: key() }); assert.equal(g.S.tg.length, 0); g.post({ announce: o.key }); g.post({ announce: o.key }); assert.equal(g.S.tg.length, 1); assert.ok(g.S.tg[0].text.includes(a.orderId)); assert.equal(g.rows()[0].Telegram, 'أُرسل'); assert.ok(!Object.keys(g.S.props).some(k => k.startsWith('W_'))); assert.equal(g.post(o).later, undefined);
      const b = g.post(order({ later: 1, phone: '0660000002' })); g.get({ action: 'config' }); assert.equal(g.S.tg.length, 1); g.S.props['W_' + b.orderId] = String(Date.now() - 60000); assert.ok(g.get({ action: 'config' }).ok); g.get({ action: 'config' }); assert.equal(g.S.tg.length, 2); assert.ok(g.S.tg[1].text.includes(b.orderId));
      g.set(0, 'Status', 'وهمي'); const c = g.post(order({ later: 1 })); assert.ok(c.quiet && !c.later); assert.equal(g.S.tg.length, 2); g.S.tgDown = true; const d = order({ later: 1, phone: '0770000003' }); g.post(d); g.post({ announce: d.key }); assert.equal(g.rows().at(-1).Telegram, 'فشل');
    },
    'own prices are kept for speed, and an edit shows at once'() { const g = gas(); g.S.props = { ...FULL }; g.ctx.feesSheet_(); const t = g.S.tabs['أسعار التوصيل']; assert.equal(g.get({ action: 'config' }).shipping.length, 3); t.d[16][2] = 600; g.ctx.onEdit({ range: { getSheet: () => t } }); assert.deepEqual(g.get({ action: 'config' }).shipping.map(x => x.home), [600]); },
    'no price: closed'() { const g = gas(); assert.equal(g.post(order()).error, 'closed'); },
    'shipments: only confirmed rows, once, after approval'() {
      const g = gas(); g.S.props = { ...FULL }; const a = g.post(order()); g.S.sel = [2, 1]; g.ctx.sendSelected(); assert.equal(g.S.parcels.length, 0); g.set(0, 'Status', 'مؤكد'); g.S.no = true; g.ctx.sendSelected(); assert.equal(g.S.parcels.length, 0); g.S.no = false; g.ctx.sendSelected();
      assert.equal(g.S.parcels.length, 1); assert.equal(g.S.parcels[0].montant, '3000'); assert.equal(g.S.parcels[0].reference, a.orderId); assert.equal(g.rows()[0]['Tracking Number'], 'ECTEST1'); assert.equal(g.rows()[0].Status, 'أُرسل للتوصيل'); g.ctx.sendSelected(); assert.equal(g.S.parcels.length, 1);
    },
    'shipments: refusal can be retried, a lost answer cannot'() { const g = gas(); g.S.props = { ...FULL }; g.post(order()); g.set(0, 'Status', 'مؤكد'); g.S.sel = [2, 1]; g.S.ecoRefuse = true; g.ctx.sendSelected(); assert.equal(g.rows()[0].Status, 'مؤكد'); g.S.ecoRefuse = false; g.S.ecoLose = true; g.ctx.sendSelected(); assert.equal(g.rows()[0].Status, 'تحقق يدوياً'); g.S.ecoLose = false; g.ctx.sendSelected(); assert.equal(g.S.parcels.length, 1); },
    'settings are checked; a new EcoTrack address drops the old token'() { const g = gas(); g.S.props = { ...FULL }; assert.throws(() => g.ctx.saveSettings({ PRICE: 'abc' })); assert.throws(() => g.ctx.saveSettings({ PRICE: '1', PIXEL_ID: 'x' })); g.ctx.saveSettings({ PRICE: '2600', ECO_URL: 'x.ecotrack.dz/login', TG_CHAT: '777' }); assert.equal(g.S.props.ECO_TOKEN, 'eco-test'); assert.equal(g.S.props.ECO_URL, 'https://x.ecotrack.dz'); assert.match(g.ctx.testEcotrack(), /^متصل/); g.ctx.saveSettings({ PRICE: '2600', ECO_URL: 'https://other.example' }); assert.equal(g.S.props.ECO_TOKEN, undefined); }
  };
  let bad = 0; for (const [n, f] of Object.entries(T)) { try { f(); console.log('ok   ' + n); } catch (e) { bad++; console.log('FAIL ' + n + '\n     ' + e.message.slice(0, 400)); } }
  console.log(`${Object.keys(T).length - bad} of ${Object.keys(T).length} passed`); process.exitCode = bad ? 1 : 0;
}
