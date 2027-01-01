/* The page itself: stars, the climbing bee, two sliders, the honey jar and the entrances. */
(() => {
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], { TEX, SCENE } = window.ART;
const still = matchMedia('(prefers-reduced-motion:reduce)').matches, each = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
const see = (els, f, o) => { const io = new IntersectionObserver(es => es.forEach(e => f(e, io)), o); els.forEach(e => io.observe(e)); };
document.documentElement.classList.add('js');

$('.stars').innerHTML = each(46, i => { const z = 1.5 + i % 3; return `<i style="left:${(i * 37.7) % 100}%;top:${(i * 23.3) % 96}%;width:${z}px;height:${z}px;animation-delay:${-i * .7}s"></i>`; });

/* hero: five steps, and the bee that climbs them */
$('#climb').innerHTML = [['كلمة', '#9d8cff', '#5b45d6'], ['جملة', '#5cb8ff', '#2b62cf'], ['قاعدة', '#35c9a5', '#0f7a78'], ['تمرين', '#ff8fb8', '#b83a86'], ['تعبير', '#ffa45c', '#c9443f']]
  .map(([t, a, b], i) => `<div class="hex" style="--i:${i};--a:${a};--b:${b}"><span>${t}</span></div>`).join('')
  + '<div class="bee"><svg viewBox="0 0 80 60" aria-hidden="true"><g stroke="#2a1a00" stroke-width="2"><g class="wg"><ellipse cx="38" cy="18" rx="11" ry="17" fill="#fff" fill-opacity=".85" transform="rotate(-24 38 18)"/><ellipse cx="50" cy="18" rx="9" ry="15" fill="#fff" fill-opacity=".7" transform="rotate(16 50 18)"/></g><ellipse cx="42" cy="38" rx="25" ry="15" fill="#ffc43d"/><path d="M34 24v28M45 23v29" stroke-width="6"/><path d="M64 28q6-12 12-10M66 32q8-8 13-4" fill="none"/></g><circle cx="60" cy="35" r="2.5" fill="#2a1a00"/></svg></div>';

/* features: each one shows itself */
const F = [
  ['كلمات الوحدات', 'إنجليزية وفرنسية، بترجمتها العربية.', '#9a89ff', '#4630b8', '<div class="swap"><bdi class="pill">Gravity</bdi><bdi class="pill ar">الجاذبية</bdi></div>'],
  ['استمع وكرّر', 'الكلمات والجمل والوضعيات بصوت مسجّل.', '#ff9a78', '#b23268', `<div class="wav">${each(13, i => `<i style="--i:${i};--s:${[.35, .6, .9, .5, 1, .7, .95, .45, .85, .6, 1, .5, .3][i]}"></i>`)}</div><div class="two" dir="rtl"><span class="pill s">كلمة</span><span class="pill s">جملة</span><span class="pill s">وضعية</span></div>`],
  ['قواعد مشروحة', 'شرح بسيط بالأمثلة، لا حفظ جاف.', '#36c9b4', '#0c6480', '<div class="gr"><span><b>She</b><i>فاعل</i></span><span><b>has</b><i>مساعد</i></span><span><b>finished</b><i>فعل</i></span></div>'],
  ['تصريف الأفعال', 'أزمنة الأفعال مرتّبة أمامك في جداول.', '#5fb4ff', '#2750c0', '<div class="cj"><bdi>go</bdi><bdi>went</bdi><bdi>gone</bdi><bdi>je vais</bdi><bdi>tu vas</bdi><bdi>il va</bdi><bdi>see</bdi><bdi>saw</bdi><bdi>seen</bdi></div>'],
  ['تمارين تفاعلية', 'جرّب الآن: اختر الإجابة.', '#ff8fc0', '#96307f', '<div class="qz"><p>The Moon ___ sunlight.</p><button type="button">eats</button><button type="button" data-ok>reflects</button></div>'],
  ['تدقيق إملائي', 'اكتب الكلمة، واكتشف خطأك فوراً.', '#ffb45c', '#a8431f', '<bdi class="pill sp"><del>enviroment</del></bdi><bdi class="pill sp">enviro<mark>n</mark>ment</bdi>'],
  ['جمل ووضعيات', 'عبارات جاهزة ونماذج للتعبير الكتابي.', '#4fd08f', '#0f6a62', `<div class="tk">In my opinion, …${each(4, i => `<i style="--i:${i};width:${[100, 88, 95, 60][i]}%"></i>`)}</div>`],
  ['تابع تقدّمك', 'إحصائيات تريك أين وصلت وما ينقصك.', '#b08cff', '#8a3490', `<div class="bars">${each(7, i => `<i style="--i:${i};--v:${[24, 36, 32, 52, 60, 78, 100][i]}%"></i>`)}</div>`]];
$('#fs .track').innerHTML = F.map(([t, p, a, b, d]) => `<article class="slide" style="--a:${a};--b:${b}"><div class="demo">${d}</div><h3>${t}</h3><p>${p}</p></article>`).join('');
$$('.qz button').forEach(b => b.onclick = () => { $$('.qz button').forEach(x => x.className = ''); b.className = b.hasAttribute('data-ok') ? 'y' : 'n'; });

/* themes: the unit's own world inside each panel */
$('#us .track').innerHTML = window.UNITS.map(u => `<article class="slide" data-u="${u.k}"><div class="sky"></div><div class="tex"></div><div class="art" aria-hidden="true">${SCENE[u.k]()}</div><div class="nm"><bdi lang="${u.lang}">${u.name}</bdi><span>${u.ar}</span></div></article>`).join('');
$$('#us .slide').forEach(s => s.style.setProperty('--tex', TEX[s.dataset.u]));

/* a slider: swipe, drag, arrows and keys. It shows that it moves: neighbours peek in, a hand swipes, and it advances until touched */
function slider(box, ms) {
  const t = box.querySelector('.track'), S = [...t.children], N = S.length, c = document.createElement('div'); let at = -1, goal = null, mine = false, timer, raf, run;
  c.className = 'ctrl'; c.innerHTML = `<button class="ar" type="button" aria-label="السابق"><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg></button><div class="dots" aria-hidden="true">${each(N, () => '<i></i>')}</div><button class="ar" type="button" aria-label="التالي"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button>`;
  box.append(c); box.insertAdjacentHTML('beforeend', '<svg class="hand" viewBox="0 0 60 70" aria-hidden="true"><path d="M22 36V12a6 6 0 0112 0v18l15 4q7 2 6 9l-3 15q-2 9-11 9H30q-6 0-10-6L8 44q-3-5 1-8t8 1z" fill="#fff" stroke="#1d1a4a" stroke-width="3" stroke-linejoin="round"/></svg>');
  const [prev, next] = c.querySelectorAll('.ar'), dots = [...c.querySelectorAll('i')], off = s => { const a = s.getBoundingClientRect(), b = t.getBoundingClientRect(); return a.left + a.width / 2 - b.left - b.width / 2; };
  const spot = i => S[i].offsetLeft - S[0].offsetLeft; /* fixed places, so a press in mid-movement cannot add up */
  const go = i => { i = Math.max(0, Math.min(N - 1, i)); goal = i; t.scrollTo({ left: spot(i), behavior: still ? 'auto' : 'smooth' }); };
  function moved() {
    const w = S[0].offsetWidth || 1, d = S.map(off); let i = 0; d.forEach((x, j) => { if (Math.abs(x) < Math.abs(d[i])) i = j; S[j].style.setProperty('--p', Math.max(-1, Math.min(1, x / w)).toFixed(3)); S[j].style.setProperty('--q', Math.min(1, Math.abs(x) / w).toFixed(3)); });
    if (i === goal && Math.abs(d[i]) < 3) goal = null;
    if (i === at) return; at = i; S.forEach((s, j) => s.classList.toggle('act', j === i)); dots.forEach((x, j) => x.classList.toggle('on', j === i)); prev.disabled = !i; next.disabled = i === N - 1;
  }
  const from = () => goal ?? at; /* quick presses count from where the slider is heading */
  for (const n of ['pointerdown', 'wheel']) t.addEventListener(n, () => goal = null, { passive: true });
  const touch = () => { mine = true; clearInterval(timer); box.classList.remove('hint'); };
  t.addEventListener('scroll', () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(moved); }, { passive: true }); new ResizeObserver(() => { if (at > 0) t.scrollTo({ left: spot(at), behavior: 'instant' }); moved(); }).observe(t);
  prev.onclick = () => { touch(); go(from() - 1); }; next.onclick = () => { touch(); go(from() + 1); };
  box.addEventListener('keydown', e => { const d = { ArrowLeft: 1, ArrowRight: -1 }[e.key]; if (d) { e.preventDefault(); touch(); go(from() + d); } });
  for (const n of ['pointerdown', 'wheel', 'focusin']) box.addEventListener(n, e => { if (n !== 'wheel' || Math.abs(e.deltaX) > Math.abs(e.deltaY)) touch(); }, { passive: true });
  S.forEach((s, i) => s.addEventListener('click', () => { if (i !== at) go(i); }));
  /* mouse drag; fingers scroll natively */
  let f = null;
  t.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && !e.button) { clearTimeout(run); f = { x: e.clientX, l: t.scrollLeft, i: at, on: false }; } });
  addEventListener('pointermove', e => { if (!f) return; const d = e.clientX - f.x; if (!f.on && Math.abs(d) < 6) return; f.on = true; t.classList.add('drag'); t.scrollLeft = f.l - d; });
  addEventListener('pointerup', e => { if (!f) return; const g = f, d = e.clientX - g.x; f = null; if (!g.on) return; t.classList.remove('drag'); t.classList.add('move'); go(Math.abs(d) > 50 && at === g.i ? g.i + Math.sign(d) : at); run = setTimeout(() => t.classList.remove('move'), still ? 0 : 560); });
  t.addEventListener('dragstart', e => e.preventDefault());
  see([box], e => { box.classList.toggle('rest', !e.isIntersecting); clearInterval(timer); if (!e.isIntersecting || mine || still) return; box.classList.add('hint'); timer = setInterval(() => { if (document.hidden) return; if (at === N - 1) return touch(); go(at + 1); }, ms); }, { threshold: .55 });
}
slider($('#fs'), 3800); slider($('#us'), 3000);

/* the jar: a drop for each day */
const week = $('#week'), days = week.querySelector('.days'); let fill, n = 0;
days.innerHTML = [['س', 'السبت'], ['ح', 'الأحد'], ['ن', 'الاثنين'], ['ث', 'الثلاثاء'], ['ر', 'الأربعاء'], ['خ', 'الخميس'], ['ج', 'الجمعة']].map(([a, b]) => `<button type="button" aria-label="${b}" aria-pressed="false">${a}</button>`).join('');
const put = k => { n = k; week.style.setProperty('--f', k / 7); [...days.children].forEach((d, i) => { d.classList.toggle('on', i < k); d.setAttribute('aria-pressed', i < k); }); };
[...days.children].forEach((d, i) => d.onclick = () => { clearInterval(fill); put(n === i + 1 ? i : i + 1); });
see([week], (e, io) => { if (!e.isIntersecting) return; io.disconnect(); if (still) return put(7); fill = setInterval(() => { put(n + 1); if (n === 7) clearInterval(fill); }, 520); }, { threshold: .5 });

/* entrances, resting animations and the floating button */
const rv = $$('main h2,.day figure,.week,.app li,.app>p,.head p,.price,.ogrid>*');
rv.forEach(e => { e.classList.add('rv'); e.style.setProperty('--rd', ([...e.parentNode.children].indexOf(e) % 3) * .1 + 's'); });
see(rv, (e, io) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }, { rootMargin: '0px 0px -6%' });
see([$('.hero'), $('.daily'), $('.app')], e => e.target.classList.toggle('rest', !e.isIntersecting));
const fl = $('#float'), scrolled = () => fl.classList.toggle('show', $('#daily').getBoundingClientRect().top < innerHeight * .6 && $('#order').getBoundingClientRect().top > innerHeight * .8);
addEventListener('scroll', scrolled, { passive: true }); scrolled();
})();
