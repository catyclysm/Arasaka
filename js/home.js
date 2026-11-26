import { state, bus, $, $$, h, onFrame, pinProgress, clamp, lerp, easeOut, scramble, typeIn, emblem, bracketize, wireReveals, fitDisplays } from './core.js';
import { DIVISIONS, PRODUCTS, NEWS, SUBSIDIARIES } from './data.js';
import { mountLoops } from './loops.js';
import { stylize } from './herofx.js';

// ---------------------------------------------------------------- Hero: in-game footage loop
{
  const hero = $('.hero'), video = $('.hero-video'), seam = $('.hero-seam'), tc = $('#feed-tc');
  // Serve by viewport and connection (PRD playback rules): posters only on Save-Data / 2G.
  const conn = navigator.connection || {};
  const postersOnly = conn.saveData || /2g/.test(conn.effectiveType || '');
  if (!postersOnly) video.src = innerWidth > 900 && devicePixelRatio * innerWidth > 1000 ? 'assets/video/hero-1280.mp4' : 'assets/video/hero-720.mp4';
  let inView = true;
  const sync = () => {
    const run = inView && !state.halted && !state.reduced && !postersOnly;
    if (run && video.paused) video.play().catch(() => {});
    else if (!run && !video.paused) video.pause();
  };
  new IntersectionObserver(([e]) => { inView = e.intersectionRatio >= 0.25; sync(); }, { threshold: [0, 0.25, 0.5] }).observe(hero);
  bus.addEventListener('halt', sync); bus.addEventListener('motion', sync);
  video.addEventListener('canplay', sync, { once: true });
  // Mask the loop point with a scanline glitch (once per loop, well under 3 flashes/s).
  let armed = true;
  video.addEventListener('timeupdate', () => {
    const left = video.duration - video.currentTime;
    if (armed && left < 0.45 && !state.reduced) { armed = false; seam.classList.remove('on'); void seam.offsetWidth; seam.classList.add('on'); }
    if (left > 1) armed = true;
    const t = Math.floor(video.currentTime), f = Math.floor((video.currentTime % 1) * 30);
    tc.textContent = `00:${String(t).padStart(2, '0')}:${String(f).padStart(2, '0')}`;
  });
  // Subtle mouse parallax on the footage
  hero.addEventListener('pointermove', (e) => {
    if (state.reduced) return;
    const r = hero.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width - 0.5) * -14, y = ((e.clientY - r.top) / r.height - 0.5) * -10;
    fx.style.transform = `scale(1.06) translate(${x}px, ${y}px)`;
  });
  // Minimal neon-wireframe pass over the footage (falls back to the graded video).
  const fx = $('.hero-fx');
  if (!stylize(video, fx)) fx.remove(); else hero.classList.add('fx-on');
}

// ---------------------------------------------------------------- Manifesto: word-by-word scrub
{
  const p = $('#manifesto');
  const HOT = new Set(['order', 'chaos.', 'soul', 'time.']);
  p.innerHTML = p.textContent.split(' ').map((w) => `<span class="w${HOT.has(w.toLowerCase()) ? ' hot-w' : ''}">${w}</span>`).join(' ');
  const words = $$('.w', p), sec = $('.manifesto'), bar = $('.manifesto-bar span');
  let last = -1;
  onFrame(() => {
    if (state.reduced) return;
    const k = clamp(pinProgress(sec) * 1.15);
    const n = Math.round(k * words.length);
    bar.style.width = `${k * 100}%`;
    if (n === last) return; last = n;
    words.forEach((w, i) => { w.classList.toggle('on', i < n); w.classList.toggle('hot', i < n && w.classList.contains('hot-w')); });
  });
}

// ---------------------------------------------------------------- Divisions: pinned horizontal scroll
{
  const track = $('#div-track');
  track.innerHTML = DIVISIONS.map((d, i) => `
    <article class="dpanel" aria-labelledby="dp-${d.id}">
      <div class="loop" data-loop="${d.loop}" data-seed="${(i * 0.17 + 0.1).toFixed(2)}" aria-hidden="true"></div>
      <div class="dpanel-inner">
        <div class="dpanel-top"><div class="dpanel-idx" data-n="${d.idx}" aria-hidden="true">${d.idx}</div><div class="dpanel-jp jp-v" aria-hidden="true">${d.jp}</div></div>
        <h3 class="display" id="dp-${d.id}">${d.name.replace(' / ', '/<br>')}</h3>
        <div class="dpanel-foot">
          <p>${d.lines}<br><span class="dim">${d.lines2}</span></p>
          <a class="btn" href="division.html?d=${d.id}">Enter division <span class="arr">→</span></a>
        </div>
      </div>
    </article>`).join('');
  const sec = $('#divisions'), stick = $('.hscroll-stick', sec);
  const panels = $$('.dpanel', track), count = $('#div-count'), bar = $('#div-bar');
  const desktop = () => innerWidth > 980;
  const layout = () => { sec.style.height = desktop() ? `${panels.length * 100}vh` : 'auto'; sec.style.marginLeft = desktop() ? 'calc(-1 * var(--rail))' : ''; };
  layout(); addEventListener('resize', layout);
  let cur = 0;
  onFrame(() => {
    if (!desktop()) return;
    const k = pinProgress(sec);
    const max = track.scrollWidth - innerWidth;
    track.style.transform = `translate3d(${-k * max}px,0,0)`;
    bar.style.width = `${k * 100}%`;
    const i = Math.min(panels.length - 1, Math.round(k * (panels.length - 1)));
    if (i !== cur) { cur = i; count.textContent = `${String(i + 1).padStart(2, '0')} / ${String(panels.length).padStart(2, '0')}`; }
  });
  const goTo = (i) => {
    i = clamp(i, 0, panels.length - 1);
    const top = sec.getBoundingClientRect().top + scrollY;
    const total = sec.offsetHeight - innerHeight;
    scrollTo({ top: top + (i / (panels.length - 1)) * total, behavior: state.reduced ? 'auto' : 'smooth' });
  };
  $('#div-prev').addEventListener('click', () => goTo(cur - 1));
  $('#div-next').addEventListener('click', () => goTo(cur + 1));
  sec.addEventListener('keydown', (e) => {
    if (!desktop()) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); goTo(cur + 1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); goTo(cur - 1); }
  });
  // Tabbing into a panel scrolls it into view.
  track.addEventListener('focusin', (e) => { if (!desktop()) return; const p = e.target.closest('.dpanel'); if (p) goTo(panels.indexOf(p)); });
}

// ---------------------------------------------------------------- Numbers + circuit traces
{
  const svg = $('#circuit'); const W = 1400, H = 800;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  let rnd = 9; const r = () => ((rnd = (rnd * 16807) % 2147483647) / 2147483647);
  const paths = [];
  const trace = () => {
    let x = Math.round(r() * 30) * 20 + 20, y = Math.round(r() * 38) * 20 + 20;
    let d = `M${x} ${y}`; const dirs = [[1, 0], [0, 1], [0, -1], [1, 1], [1, -1]];
    let [dx, dy] = dirs[(r() * dirs.length) | 0];
    const steps = 4 + ((r() * 6) | 0);
    for (let i = 0; i < steps; i++) {
      const len = (2 + ((r() * 7) | 0)) * 20;
      x += dx * len; y += dy * len; x = Math.min(W / 2 - 20, Math.max(20, x)); y = Math.min(H - 20, Math.max(20, y));
      d += ` L${x} ${y}`;
      [dx, dy] = dirs[(r() * dirs.length) | 0];
    }
    return { d, end: [x, y] };
  };
  let inner = '';
  const half = [];
  for (let i = 0; i < 46; i++) half.push(trace());
  const mirror = (d) => d.replace(/([ML])(\d+(?:\.\d+)?) (\d+(?:\.\d+)?)/g, (m, c, x, y) => `${c}${W - x} ${y}`);
  half.forEach((t, i) => {
    const cls = i % 9 === 0 ? 'pulse' : '';
    inner += `<path class="${cls}" d="${t.d}"/><path class="${cls}" d="${mirror(t.d)}"/>`;
    inner += `<circle cx="${t.end[0]}" cy="${t.end[1]}" r="4"/><circle cx="${W - t.end[0]}" cy="${t.end[1]}" r="4"/>`;
  });
  // Bus pads like moodboard image 4
  inner += `<path class="thick" d="M520 40 L560 80 L840 80 L880 40"/><path class="thick" d="M520 760 L560 720 L840 720 L880 760"/>`;
  inner += `<path class="thick" d="M640 80 L640 260 L700 320 L760 260 L760 80"/><path class="thick" d="M640 720 L640 540 L700 480 L760 540 L760 720"/>`;
  svg.innerHTML = inner;
  const all = $$('path', svg);
  all.forEach((p) => { const L = p.getTotalLength(); p.dataset.len = L; p.style.strokeDasharray = L; p.style.strokeDashoffset = L; });
  const pulses = all.filter((p) => p.classList.contains('pulse'));
  pulses.forEach((p) => { p.style.strokeDasharray = `14 ${p.dataset.len}`; });
  const sec = svg.parentElement;
  let pt = 0;
  onFrame((y, dt) => {
    const rr = sec.getBoundingClientRect();
    if (rr.bottom < 0 || rr.top > innerHeight) return;
    const k = state.reduced ? 1 : clamp((innerHeight - rr.top) / (innerHeight * 0.9));
    all.forEach((p, i) => { if (!p.classList.contains('pulse')) p.style.strokeDashoffset = p.dataset.len * (1 - clamp(k * 1.3 - (i % 7) * 0.04)); });
    if (!state.reduced && !state.halted) pt += dt;
    pulses.forEach((p, i) => { p.style.strokeDashoffset = -((pt * 160 + i * 90) % (+p.dataset.len + 14)); });
  });
  // Counters
  const fmt = (v, dec) => v.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec });
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return; io.unobserve(e.target);
    const el = e.target, to = +el.dataset.count, dec = +(el.dataset.dec || 0), pre = el.dataset.pre || '';
    if (state.reduced) { el.textContent = pre + fmt(to, dec); return; }
    const t0 = performance.now();
    const step = (now) => { const t = clamp((now - t0) / 1600); el.textContent = pre + fmt(to * easeOut(t), dec); if (t < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }), { threshold: 0.6 });
  $$('[data-count]').forEach((el) => io.observe(el));
}

// ---------------------------------------------------------------- Featured product: pinned model
{
  const prod = PRODUCTS.find((p) => p.id === 'optic');
  const list = $('#feat-specs');
  list.innerHTML = prod.specs.map((s, i) => `<li><span class="i">${String(i + 1).padStart(2, '0')}</span><span class="k">${s[0]}</span><span class="v" data-v="${s[1]}">${state.reduced ? s[1] : '—'}</span></li>`).join('');
  const items = $$('li', list);
  const sec = $('#feature'), rot = $('#feat-rot'), ex = $('#feat-ex');
  let viewer = null;
  import('./models.js').then(({ Viewer }) => { viewer = new Viewer($('#feature-gl'), 'optic', { auto: 0 }); });
  onFrame(() => {
    if (!viewer) return;
    const k = innerWidth > 980 ? pinProgress(sec) : 0.5;
    viewer.scrollYaw = k * Math.PI * 2 + (state.reduced ? 0.6 : 0);
    viewer.targetExplode = clamp((k - 0.3) / 0.45) * (1 - clamp((k - 0.9) / 0.1) * 0.6);
    rot.textContent = `${String(Math.round((k * 360) % 360)).padStart(3, '0')}°`;
    ex.textContent = `${String(Math.round(viewer.targetExplode * 100)).padStart(2, '0')}%`;
    items.forEach((li, i) => {
      const on = state.reduced || innerWidth <= 980 || k > 0.05 + (i / items.length) * 0.7;
      if (on && !li.classList.contains('on')) { li.classList.add('on'); const v = li.querySelector('.v'); typeIn(v, v.dataset.v, 50); }
    });
  });
}

// ---------------------------------------------------------------- Subsidiaries marquee
{
  const marks = [
    (c) => `<circle cx="16" cy="16" r="13" fill="none" stroke="currentColor" stroke-width="2.5"/><rect x="10" y="10" width="12" height="12" fill="currentColor"/>`,
    (c) => `<path d="M3 26 L16 4 L29 26 Z" fill="none" stroke="currentColor" stroke-width="2.5"/><path d="M10 26 L16 15 L22 26" fill="currentColor"/>`,
    (c) => `<rect x="4" y="4" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.5"/><path d="M4 16 H28 M16 4 V28" stroke="currentColor" stroke-width="2.5"/>`,
    (c) => `<path d="M16 3 L29 16 L16 29 L3 16 Z" fill="none" stroke="currentColor" stroke-width="2.5"/><circle cx="16" cy="16" r="4" fill="currentColor"/>`,
  ];
  const item = ([name, code], i) => `<span class="sub">${i % 3 === 0 ? emblem('') : `<svg viewBox="0 0 32 32" aria-hidden="true">${marks[i % 4]()}</svg>`}<b>${name}</b><i>${code}</i></span>`;
  const track = $('#marquee-track');
  const html = SUBSIDIARIES.map(item).join('');
  track.innerHTML = html + html;
  $$('.sub', track).slice(SUBSIDIARIES.length).forEach((s) => s.setAttribute('aria-hidden', 'true'));
  let x = 0, speed = 1, target = 1;
  const mq = $('#marquee');
  mq.addEventListener('pointerenter', () => (target = 0.18));
  mq.addEventListener('pointerleave', () => (target = 1));
  onFrame((y, dt) => {
    if (state.reduced || state.halted) return;
    speed = lerp(speed, target, 0.06);
    x -= dt * 60 * speed;
    const w = track.scrollWidth / 2; if (-x > w) x += w;
    track.style.transform = `translate3d(${x}px,0,0)`;
  });
}

// ---------------------------------------------------------------- Newsroom
{
  $('#news').innerHTML = NEWS.map((n, i) => `
    <article class="card brackets">
      <div class="card-media"><div class="loop rgb" data-loop="${n.loop}" data-seed="${(0.31 + i * 0.23).toFixed(2)}" aria-hidden="true"></div><span class="chip">${n.tag}</span></div>
      <div class="card-body"><span class="mono dim">${n.date}</span><h3><a href="restricted.html?s=newsroom">${n.title}</a></h3><p>${n.body}</p></div>
      <div class="card-foot mono"><span class="dim">PR_${String(2077110 + i)}</span><span class="red">READ →</span></div>
    </article>`).join('');
  bracketize($('#news'));
}

// ---------------------------------------------------------------- CTA scramble
{
  const a = $('#join-a'), b = $('#join-b');
  const run = () => { scramble(a, 'Join the', 500, false); setTimeout(() => scramble(b, 'Family', 700, false), 150); };
  const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) run(); }, { threshold: 0.5 });
  io.observe($('.join'));
  $('.join h2').addEventListener('pointerenter', run);
  setInterval(() => { if (!state.reduced && !state.halted && $('.join').getBoundingClientRect().top < innerHeight) scramble(b, 'Family', 500, false); }, 4200);
}

mountLoops();
wireReveals();
fitDisplays();
