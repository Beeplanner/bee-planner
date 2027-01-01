/* The page itself: cards, the word lab, the units gallery, the five steps and the reveals. */
(() => {
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], U = window.UNITS, { TEX, SCENE } = window.ART;
const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
document.documentElement.classList.add('js');

/* unit colours and texture on any element */
const wear = (e, k) => { e.dataset.u = k; e.style.setProperty('--tex', TEX[k]); return e; };
/* the emblem of a unit is a piece of its own world */
const PIECE = { astro: '.saturn svg', ethics: '.scale', ads: '.mega svg', ancient: '.land svg', edu: '.books svg', feel: '.heart svg', hist: '.rose svg', argu: '.say svg', appel: '.flag svg' }, kept = {};
function emblem(k) {
  if (!kept[k]) {
    const t = document.createElement('div'); t.innerHTML = SCENE[k]();
    const e = t.querySelector(PIECE[k]);
    if (k === 'ancient') { e.setAttribute('viewBox', '985 40 350 300'); e.removeAttribute('preserveAspectRatio'); }
    kept[k] = e.outerHTML;
  }
  return kept[k];
}
const mark = (s, w) => { const i = s.toLowerCase().indexOf(w.toLowerCase()); return i < 0 ? esc(s) : esc(s.slice(0, i)) + '<mark>' + esc(s.slice(i, i + w.length)) + '</mark>' + esc(s.slice(i + w.length)); };
function faces(u, w, pic) {
  const long = w[0].length > 9 ? ' long' : '', l = u.lang;
  return `<span class="face front">${u.photo ? `<img class="photo" src="${esc(u.photo)}" alt="" loading="lazy">` : `<span class="tag1"><bdi>${l === 'en' ? 'English' : 'Français'}</bdi></span><span class="pic">${pic || emblem(u.k)}</span><bdi class="word${long}" lang="${l}">${esc(w[0])}</bdi><span class="un"><bdi lang="${l}">${esc(u.name)}</bdi></span>`}</span>`
    + `<span class="face back"><span class="ar1">${esc(w[1])}</span><span class="ex1" dir="ltr" lang="${l}">${w[2] ? mark(w[2], w[0]) : esc(w[0])}</span></span>`;
}
const by = k => U.find(u => u.k === k);

/* hero: cards dealt from both languages */
$('#fan').innerHTML = [['edu', -66, 5, -11, 12], ['hist', 66, 5, 11, 12], ['astro', 0, -2, 0, 30]]
  .map(([k, x, y, r, d], n) => `<div class="card" data-u="${k}" style="--x:${x};--y:${y};--r:${r};--d:${d};--n:${n}">${faces(by(k), by(k).words[0])}</div>`).join('');
$$('#fan .card').forEach(c => wear(c, c.dataset.u));
if (!still && matchMedia('(hover:hover)').matches) $('.hero').addEventListener('pointermove', e => {
  const f = $('#fan'); f.style.setProperty('--mx', (e.clientX / innerWidth - .5).toFixed(3)); f.style.setProperty('--my', (e.clientY / innerHeight - .5).toFixed(3)); }, { passive: true });

/* the lab: one word alone, then inside a sentence */
const LAB = [
  { l: 'fr', w: 'appel', t: 'L’auteur lance un ~appel à la paix.', q: 'مكالمة؟ نداء؟ استدعاء؟', a: 'هنا معناها <b>نداء</b>: «يوجّه الكاتب نداءً من أجل السلام.»' },
  { l: 'en', w: 'reflect', t: 'The Moon ~reflects sunlight.', q: 'يتأمّل؟ يعبّر؟ يعكس؟', a: 'هنا معناها <b>يعكس</b>: «يعكس القمر ضوء الشمس.»' },
  { l: 'en', w: 'hole', t: 'Nothing escapes a black ~hole.', q: 'حفرة؟ فجوة؟ ثقب؟', a: 'هنا <b>ثقب أسود</b>: «لا شيء يفلت من الثقب الأسود.»' }];
let li = 0, inCtx = false;
const sent = $('.sent'), btn = $('#flipctx');
function lab() {
  const x = LAB[li]; sent.lang = x.l; sent.classList.toggle('alone', !inCtx);
  sent.innerHTML = inCtx ? x.t.split(' ').map((w, i) => `<span style="--i:${i}"${w[0] === '~' ? ' class="key"' : ''}>${esc(w.replace('~', ''))}</span>`).join(' ') : `<span class="key">${esc(x.w)}</span>`;
  $('.mean').innerHTML = inCtx ? x.a : x.q; btn.textContent = inCtx ? 'أعد الكلمة وحدها' : 'ضع الكلمة في جملة';
  $$('.picks button').forEach((b, i) => b.setAttribute('aria-pressed', i === li));
}
$('.picks').innerHTML = LAB.map(x => `<button type="button" lang="${x.l}" dir="ltr">${x.w}</button>`).join('');
$$('.picks button').forEach((b, i) => b.onclick = () => { li = i; inCtx = false; lab(); });
btn.onclick = () => { inCtx = !inCtx; lab(); }; lab();

/* features */
$('#strip').innerHTML = U.map(u => `<i data-u="${u.k}"></i>`).join(''); $$('#strip i').forEach(e => wear(e, e.dataset.u));
wear($('#sketch'), 'astro').innerHTML = emblem('astro');

/* units gallery */
const track = $('#track'), sec = $('#units'), N = U.length;
track.innerHTML = U.map((u, i) => `<article class="slide" data-u="${u.k}" data-i="${i}" aria-label="${i + 1} من ${N}"><div class="stack"><div class="under"></div><div class="under"></div><button class="card" type="button" aria-pressed="false" aria-label="اقلب البطاقة"></button></div>
<div class="info"><p class="l"><i></i>الوحدة ${i + 1}، ${u.lang === 'en' ? 'الإنجليزية' : 'الفرنسية'}</p><h3><bdi lang="${u.lang}">${esc(u.name)}</bdi></h3><p class="sub1">${esc(u.ar)}</p><p class="ab">${esc(u.about)}</p><p class="ex2">${u.from === 'unit' ? 'من مفردات الوحدة' : 'من عنوان الوحدة'}</p><div class="chips">${u.words.map(w => `<button type="button" lang="${u.lang}" dir="ltr">${esc(w[0])}</button>`).join('')}</div></div></article>`).join('');
const slides = $$('.slide'), ticks = $('#ticks');
slides.forEach((s, i) => {
  const u = U[i], card = s.querySelector('.card'), chips = [...s.querySelectorAll('.chips button')]; wear(s, u.k);
  const put = n => { card.innerHTML = faces(u, u.words[n]); card.setAttribute('aria-pressed', 'false'); chips.forEach((c, j) => c.setAttribute('aria-pressed', j === n)); };
  card.onclick = () => card.setAttribute('aria-pressed', card.getAttribute('aria-pressed') !== 'true');
  chips.forEach((c, n) => c.onclick = () => put(n)); put(0);
});
ticks.innerHTML = U.map((u, i) => `<button type="button" data-u="${u.k}" aria-label="الوحدة ${i + 1}: ${esc(u.ar)}"></button>`).join('');
let at = -1;
const go = i => { i = Math.max(0, Math.min(N - 1, i)); track.scrollTo({ left: -i * track.clientWidth, behavior: still ? 'auto' : 'smooth' }); };
function world(k) {
  const box = $('#worlds'), w = wear(document.createElement('div'), k); w.className = 'world';
  w.innerHTML = `<div class="sky"></div><div class="tex"></div><div class="art">${SCENE[k]()}</div><div class="veil"></div>`;
  [...box.children].forEach(o => { o.classList.remove('on'); setTimeout(() => o.remove(), 950); });
  box.append(w); void w.offsetWidth; w.classList.add('on');
}
function moved() {
  const x = Math.abs(track.scrollLeft) / (track.clientWidth || 1), i = Math.round(x);
  slides.forEach((s, j) => { const p = Math.max(-1, Math.min(1, x - j)); s.style.setProperty('--p', p.toFixed(3)); s.style.setProperty('--q', Math.abs(p).toFixed(3)); });
  if (i === at || !U[i]) return; at = i;
  world(U[i].k); $('#count').textContent = `${i + 1} من ${N}`; $('#prev').disabled = !i; $('#next').disabled = i === N - 1;
  slides.forEach((s, j) => { s.inert = j !== i; });
  [...ticks.children].forEach((t, j) => t.setAttribute('aria-current', j === i));
}
let raf; track.addEventListener('scroll', () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(moved); }, { passive: true });
new ResizeObserver(() => { if (at > 0) track.scrollLeft = -at * track.clientWidth; moved(); }).observe(track);
[...ticks.children].forEach((t, i) => t.onclick = () => go(i));
$('#prev').onclick = () => go(at - 1); $('#next').onclick = () => go(at + 1);
sec.addEventListener('keydown', e => { const d = { ArrowLeft: 1, ArrowRight: -1 }[e.key]; if (d) { e.preventDefault(); go(at + d); } });
/* mouse drag (touch scrolls natively) */
let from = null;
track.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && e.button === 0) from = { x: e.clientX, l: track.scrollLeft, i: at, on: false }; });
addEventListener('pointermove', e => { if (!from) return; const d = e.clientX - from.x; if (!from.on && Math.abs(d) < 6) return; from.on = true; track.classList.add('drag'); track.scrollLeft = from.l - d; });
addEventListener('pointerup', e => { if (!from) return; const f = from, d = e.clientX - f.x; from = null; if (!f.on) return;
  addEventListener('click', x => { x.stopPropagation(); x.preventDefault(); }, { capture: true, once: true }); setTimeout(() => dispatchEvent(new Event('click')), 0);
  go(f.i + (Math.abs(d) > 60 ? Math.sign(d) : 0)); setTimeout(() => track.classList.remove('drag'), still ? 0 : 520); });
track.addEventListener('dragstart', e => e.preventDefault());

/* five steps with one card */
const demo = $('#demo'), steps = $$('#steps button'), g = by('astro');
const DRAW = '<svg class="dr" viewBox="0 0 200 150" aria-hidden="true"><circle cx="100" cy="205" r="105" fill="#2f7fc4"/><path d="M34 124q26-20 52-12t30 4 46 12q-10 20-36 14t-46 8-46-26z" fill="#5fbf7a"/><g fill="none" stroke="#ffdc85" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><path d="M52 24v46M42 60l10 11 10-11M148 24v46M138 60l10 11 10-11"/></g><path d="M100 34q-22-12-24 12 2 26 18 26 6-3 12 0 16 0 18-26-2-24-24-12z" fill="#e8564a"/><path d="M100 34q0-12 9-17" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/></svg>';
demo.innerHTML = `<div class="pick" aria-hidden="true">${U.map(u => `<i data-u="${u.k}"></i>`).join('')}</div><div class="card" aria-hidden="true">${faces(g, g.words[0], ' ')}</div><div class="days" aria-hidden="true"><span>اليوم</span><span>بعد 3 أيام</span><span>بعد أسبوع</span></div>`;
demo.querySelectorAll('.pick i').forEach(e => wear(e, e.dataset.u)); wear(demo.querySelector('.card'), 'astro').querySelector('.back').insertAdjacentHTML('afterbegin', DRAW);
let auto;
function step(i) { demo.dataset.s = i; demo.querySelector('.card').classList.toggle('t', i > 1); steps.forEach((b, j) => j === i ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current')); }
steps.forEach((b, i) => b.onclick = () => { clearInterval(auto); step(i); }); step(0);

/* small card in the summary */
$('#mini').innerHTML = `<div class="card">${faces(g, g.words[0])}</div>`; wear($('#mini .card'), 'astro');

/* reveals, header, floating button, resting scenes */
const see = (els, f, o) => { const io = new IntersectionObserver(es => es.forEach(e => f(e, io)), o); els.forEach(e => io.observe(e)); };
const rv = $$('.head,.lab,.ladder .lead,.ladder li,.bento article,.demo,.steps li,.why>div>div,.scenes li,.ogrid>*');
rv.forEach(e => { e.classList.add('rv'); e.style.setProperty('--rd', ([...e.parentNode.children].indexOf(e) % 3) * .08 + 's'); });
see(rv, (e, io) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }, { rootMargin: '0px 0px -8%' });
see([sec], e => sec.classList.toggle('rest', !e.isIntersecting));
see([demo], (e, io) => { if (!e.isIntersecting) return; io.disconnect(); if (still) return step(1); let i = 0; auto = setInterval(() => { step(++i); if (i === 4) clearInterval(auto); }, 2600); }, { threshold: .6 });
const fl = $('#float'), ord = $('#order');
const scrolled = () => { $('.top').classList.toggle('stuck', scrollY > 20); const o = ord.getBoundingClientRect(); fl.classList.toggle('show', sec.getBoundingClientRect().bottom < innerHeight * .5 && o.top > innerHeight * .75); };
addEventListener('scroll', scrolled, { passive: true }); scrolled();
})();
