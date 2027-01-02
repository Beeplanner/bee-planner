/* The order form. Prices, delivery fees and the final answer always come from the endpoint:
   success is shown only after it confirms that the order is written in the sheet. */
(() => {
const $ = i => document.getElementById(i), API = window.BEE_ORDER.endpoint, form = $('form');
/* a no-break space keeps the digits in one left-to-right number inside Arabic text */
const money = n => `${String(Math.round(n)).replace(n >= 1e4 ? /\B(?=(\d{3})+$)/g : /$^/, '\u00a0')}\u00a0دج`;
const store = { get(k) { try { return JSON.parse(sessionStorage.getItem(k)); } catch (e) { return null; } }, set(k, v) { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ } } };
let cfg = null, dz = [], fees = null, state = API ? 'loading' : 'closed', list = [];

async function call(q, body, ms = 20000) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), ms);
  try {
    /* a plain text body needs no CORS preflight, which Apps Script cannot answer */
    const r = await fetch(API + q, body ? { method: 'POST', body: JSON.stringify(body), signal: c.signal } : { signal: c.signal });
    if (!r.ok) throw Error('http ' + r.status);
    return await r.json();
  } finally { clearTimeout(t); }
}

/* where the visitor came from: first address of this visit */
const from = store.get('bee-src') || (() => {
  const p = new URLSearchParams(location.search), v = k => (p.get(k) || '').slice(0, 120); let ref = ''; try { ref = new URL(document.referrer).hostname; } catch (e) { /* direct */ }
  const s = { source: v('utm_source') || (p.has('fbclid') ? 'facebook' : ref !== location.hostname && ref) || 'direct', campaign: [v('utm_medium'), v('utm_campaign'), v('utm_content')].filter(Boolean).join(' / '), fbclid: v('fbclid') && p.get('fbclid').slice(0, 400), at: Date.now() };
  store.set('bee-src', s); return s; })();

/* prices */
const type = () => form.type.value;
const fee = (t = type()) => { const f = fees && fees.find(x => x.id === +$('wilaya').value); return f ? f[t] : null; };
function totals() {
  const p = (cfg && cfg.price) || window.BEE_ORDER.price, s = fee();
  return { price: p || null, shipping: s, total: p && s != null ? p + s : null };
}
function sum() {
  const t = totals(), w = $('wilaya').value;
  $('sprice').innerHTML = t.price ? (cfg && cfg.oldPrice > t.price ? `<s>${money(cfg.oldPrice)}</s>` : '') + money(t.price) : state === 'loading' ? '…' : 'يُعلن قريباً';
  $('tprice').textContent = t.price ? money(t.price) : '—'; $('total').hidden = !w;
  $('sship').textContent = !w ? 'اختر الولاية' : t.shipping != null ? (t.shipping ? money(t.shipping) : 'مجاني') : ''; $('sship').parentNode.hidden = t.shipping == null; /* unknown fee: no row */
  const was = $('stotal').textContent;
  $('stotal').textContent = t.total != null ? money(t.total) : t.price && w ? `${money(t.price)} + التوصيل` : '—';
  if (w && was !== $('stotal').textContent) { const b = $('total'); b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); }
  for (const k of ['home', 'desk']) { const f = fee(k), r = form.querySelector(`[value=${k}]`); $('f' + k).textContent = !w ? '' : f != null ? (f ? money(f) : 'مجاني') : fees ? 'غير متاح لهذه الولاية' : ''; r.disabled = !!(w && fees && f == null); }
}
function fixType() { if (form.querySelector('[name=type]:checked').disabled) { const o = form.querySelector('[name=type]:not(:disabled)'); if (o) { o.checked = true; return true; } } return false; }

/* wilayas and communes */
const opt = (v, t) => { const o = document.createElement('option'); o.value = v; o.textContent = t; return o; };
const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
function wilayas() {
  const s = $('wilaya'), old = s.value, rows = fees ? fees.filter(f => f.home != null || f.desk != null).map(f => [f.id, (dz.find(d => d[0] === f.id) || [0, f.name])[1]]) : dz.map(d => [d[0], d[1]]);
  s.replaceChildren(opt('', 'اختر الولاية'), ...rows.sort((a, b) => a[0] - b[0]).map(r => opt(r[0], `${String(r[0]).padStart(2, '0')} ${r[1]}`))); s.value = rows.some(r => String(r[0]) === old) ? old : '';
}
function arabic(name, w) { const k = plain(name), same = dz.find(d => d[0] === w), f = l => l && l.find(c => plain(c[1]) === k); const hit = f(same && same[3]) || f(dz.flatMap(d => d[3])); return hit ? hit[0] : ''; }
let turn = 0;
async function communes() {
  const s = $('commune'), w = +$('wilaya').value, me = ++turn; list = []; s.disabled = true;
  if (!w) return s.replaceChildren(opt('', 'اختر الولاية أولاً'));
  const local = () => (dz.find(d => d[0] === w) || [0, 0, 0, []])[3].map(c => ({ v: c[1], t: c[0], d: true }));
  if (fees) {
    s.replaceChildren(opt('', 'جاري تحميل البلديات…'));
    try { const r = await call(`?action=communes&w=${w}`); if (!r.ok || !r.communes.length) throw Error(r.error); if (me !== turn) return; list = r.communes.map(c => { const a = arabic(c.n, w); return { v: c.n, t: a ? `${a} (${c.n})` : c.n, d: c.d }; }); }
    catch (e) { if (me !== turn) return; list = local(); }
  } else list = local();
  show();
}
function show() {
  const s = $('commune'), old = s.value, desk = type() === 'desk', l = desk ? list.filter(c => c.d) : list;
  $('addrbox').hidden = desk; document.querySelector('label[for=commune]').textContent = desk ? 'بلدية المكتب' : 'البلدية';
  if (!$('wilaya').value) return;
  s.replaceChildren(opt('', l.length ? 'اختر البلدية' : 'لا توجد بلدية فيها مكتب في هذه الولاية'), ...l.sort((a, b) => a.t.localeCompare(b.t, 'ar')).map(c => opt(c.v, c.t))); s.disabled = !l.length; if (l.some(c => c.v === old)) s.value = old;
}
$('wilaya').onchange = () => { sum(); fixType(); sum(); communes(); };
form.querySelectorAll('[name=type]').forEach(r => r.onchange = () => { show(); sum(); });

/* checks, the same rules as the server */
const digits = s => String(s).replace(/[٠-٩]/g, d => d.charCodeAt(0) - 0x660).replace(/[۰-۹]/g, d => d.charCodeAt(0) - 0x6f0);
const phone = s => digits(s).replace(/[^\d+]/g, '').replace(/^(?:\+|00)213/, '0').replace(/^213(?=[567]\d{8}$)/, '0').replace(/^00(?=[567])/, '0');
const RULE = {
  name: v => v.trim().length >= 3 ? '' : 'أدخل الاسم واللقب.',
  phone: v => /^0[567]\d{8}$/.test(phone(v)) ? '' : 'أدخل رقم هاتفك الذي تستعمله يومياً.',
  wilaya: v => v ? '' : 'اختر الولاية.',
  commune: v => v ? '' : 'اختر البلدية.'
};
function check(k, say = true) { const f = $(k), m = RULE[k](f.value), b = f.closest('.f'); if (say || !m) { b.classList.toggle('bad', !!m); b.querySelector('.e').textContent = m; f.setAttribute('aria-invalid', !!m); } return !m; }
Object.keys(RULE).forEach(k => { $(k).addEventListener('blur', () => $(k).value && check(k)); $(k).addEventListener('input', () => check(k, false)); });

/* review */
const dlg = $('dlg'), send = $('send'), msg = $('msg');
function rows() {
  const t = totals(), lb = s => s.options[s.selectedIndex].textContent;
  const r = [['الاسم', form.name.value.trim()], ['الهاتف', phone($('phone').value)], ['الولاية', lb($('wilaya'))], [type() === 'desk' ? 'بلدية المكتب' : 'البلدية', lb($('commune'))], ['التوصيل', type() === 'desk' ? 'إلى المكتب' : 'إلى المنزل']];
  if (type() === 'home' && $('address').value.trim()) r.push(['العنوان', $('address').value.trim()]);
  r.push(['السعر', t.price ? money(t.price) : 'يُعلن قريباً'], ...(t.shipping != null ? [['مصاريف التوصيل', t.shipping ? money(t.shipping) : 'مجاني']] : []), ['المجموع', t.total != null ? money(t.total) : t.price ? `${money(t.price)} + التوصيل` : '—']);
  $('dlgl').replaceChildren(...r.map(([a, b], i) => { const d = document.createElement('div'), x = document.createElement('dt'), y = document.createElement('dd'); x.textContent = a; y.textContent = b; if (a === 'الهاتف') y.dir = 'ltr'; if (i === r.length - 1) d.className = 'tot'; d.append(x, y); return d; }));
}
form.onsubmit = e => {
  e.preventDefault();
  const bad = Object.keys(RULE).filter(k => !check(k)); if (bad.length) return $(bad[0]).focus();
  sum(); rows(); send.textContent = 'تأكيد الطلب'; ready(); dlg.showModal();
};
function ready() {
  send.disabled = state !== 'open';
  msg.textContent = state === 'open' ? '' : state === 'loading' ? 'جاري تحميل السعر ومصاريف التوصيل…' : state === 'down' ? 'تعذّر الاتصال بخدمة الطلبات. تحقق من الإنترنت، ثم أعد فتح الصفحة.' : 'استقبال الطلبات لم يُفتح بعد، ولم تُرسل معلوماتك.';
}
$('edit').onclick = () => { if (!busy) dlg.close(); }; dlg.addEventListener('cancel', e => { if (busy) e.preventDefault(); });

/* sending. The request key belongs to this exact order: a retry after a lost answer finds the recorded order */
let busy = false;
const key = s => { const k = store.get('bee-req'); if (k && k.s === s) return k.k; const n = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join(''); store.set('bee-req', { s, k: n }); mem = { s, k: n }; return n; };
let mem = null;
const cookie = n => (document.cookie.match('(?:^|; )' + n + '=([^;]*)') || [])[1] || '';
send.onclick = async () => {
  if (busy || state !== 'open') return; busy = true; send.disabled = true; $('edit').disabled = true; send.textContent = 'جاري التسجيل…'; send.classList.add('wait'); msg.textContent = '';
  const t = totals(), o = { name: form.name.value.trim(), phone: phone($('phone').value), wilaya: +$('wilaya').value, commune: $('commune').value, type: type(), address: type() === 'home' ? $('address').value.trim() : '', notes: $('notes').value.trim(), website: $('website').value };
  const s = JSON.stringify(o), k = mem && mem.s === s ? mem.k : key(s), ads = window.PIXEL.agreed();
  let r = null;
  try {
    r = await call('', { ...o, key: k, wilayaName: (dz.find(d => d[0] === o.wilaya) || [])[1] || '', quote: { price: t.price, shipping: t.shipping, total: t.total }, source: from.source, campaign: from.campaign, eventId: 'lead-' + k, later: 1,
      fbp: ads ? cookie('_fbp') : '', fbc: ads ? cookie('_fbc') || (from.fbclid ? `fb.1.${from.at}.${from.fbclid}` : '') : '' }, 45000);
  } catch (e) { /* no answer: r stays null */ }
  busy = false; send.disabled = false; send.classList.remove('wait'); $('edit').disabled = false; send.textContent = 'تأكيد الطلب';
  /* the order is recorded: ask for the owner's message without keeping the customer waiting; it goes out even if the page is closed */
  if (r && r.ok && r.later) { const tell = () => fetch(API, { method: 'POST', body: JSON.stringify({ announce: k }), keepalive: true }); tell().catch(() => setTimeout(() => tell().catch(() => {}), 1500)); }
  if (r && r.ok && r.orderId) { if (!r.quiet) { window.PIXEL.track('Lead', { currency: 'DZD', value: r.total || r.price || 0, content_name: 'Bee Language' }, 'lead-' + k); window.PIXEL.track('Purchase', { ...ev, value: r.price || 0, num_items: 1 }, 'purchase-' + k); } dlg.close(); return done(r); }
  if (!r) { send.textContent = 'أعد المحاولة'; msg.textContent = 'لم يصلنا تأكيد بتسجيل طلبك. أعد المحاولة بأمان، فلن يُسجَّل الطلب مرتين.'; return; }
  if (r.error === 'price_changed' && r.quote) { cfg.price = r.quote.price; const f = fees && fees.find(x => x.id === o.wilaya); if (r.quote.shipping == null) fees = null; else if (f) f[o.type] = r.quote.shipping; else await load(); sum(); rows(); msg.textContent = 'تغيّر السعر أو مصاريف التوصيل منذ فتحت الصفحة. راجع المجموع الجديد ثم أكّد.'; return; }
  if (r.error === 'invalid') { dlg.close(); const k2 = (r.fields || []).find(f => RULE[f]); if (k2) { const b = $(k2).closest('.f'); b.classList.add('bad'); b.querySelector('.e').textContent = 'تحقق من هذه المعلومة.'; $(k2).focus(); } return; }
  msg.textContent = r.error === 'rate' ? 'وصلتنا عدة طلبات من هذا الرقم خلال دقائق. انتظر قليلاً ثم أعد المحاولة.' : r.error === 'closed' ? 'استقبال الطلبات متوقف حالياً، ولم يُسجَّل طلبك.' : 'لم يُسجَّل طلبك بسبب خلل مؤقت. أعد المحاولة بعد لحظات.';
};
/* the numbers the customer will be called from */
const CALLERS = ['0676027208', '0663405085'];
function done(r) {
  const d = $('done'); document.querySelector('.ogrid').hidden = $('pricebox').hidden = true; d.hidden = false;
  d.innerHTML = '<svg viewBox="0 0 88 88" aria-hidden="true"><path d="M44 3l36 20.5v41L44 85 8 64.5v-41z" fill="#f4ae1a"/><path d="M29 45l11 11 21-24" fill="none" stroke="#141a3c" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></svg><h2>سُجّل طلبك</h2><p class="wish">نتمنى لك التوفيق والتميز، زبوننا الكريم</p><p class="id"></p><p class="t">سنتصل بك من أحد هذين الرقمين لتأكيد طلبيتك:</p><p class="tels">' + CALLERS.map((n, i) => `<a class="hl${i ? ' b' : ''}" href="tel:${n}" dir="ltr">${n.replace(/^(\d{4})(\d\d)(\d\d)(\d\d)$/, '$1 $2 $3 $4')}</a>`).join('<span>أو</span>') + '</p>';
  d.querySelector('.id').textContent = r.orderId;
  form.reset(); mem = null; store.set('bee-req', null);
  $('ordersub').hidden = true; d.focus(); d.scrollIntoView({ block: 'center' });
}

/* events: the product was really seen, and the form really started */
const ev = { currency: 'DZD', content_name: 'Bee Language', content_type: 'product' };
new IntersectionObserver((es, io) => { if (es.some(e => e.isIntersecting)) { io.disconnect(); window.PIXEL.track('ViewContent', ev); } }, { threshold: .25 }).observe($('units'));
form.addEventListener('input', () => window.PIXEL.track('InitiateCheckout', { ...ev, ...(cfg && cfg.price ? { value: cfg.price } : {}) }), { once: true });

async function load() {
  if (!API) return;
  try {
    const r = await call('?action=config'); if (!r.ok) throw Error(r.error);
    cfg = r; fees = r.shipping; state = r.price ? 'open' : 'closed';
    if (r.promo) { $('promo').textContent = r.promo; $('promo').hidden = false; } $('cod').hidden = !r.cod;
    window.PIXEL.start(r.pixelId);
  } catch (e) { if (!cfg) state = 'down'; }
}
(async () => {
  sum();
  const a = fetch('data/dz.json').then(r => r.json()).then(j => { dz = j; wilayas(); }).catch(() => {});
  const old = $('wilaya').value; await Promise.all([a, load()]); wilayas(); sum(); if ($('wilaya').value !== old || fees) communes(); if (dlg.open) { rows(); ready(); }
})();
})();
