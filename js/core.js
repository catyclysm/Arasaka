// ARASAKA // global shell: boot intro, rail, nav, reticle cursor, transitions,
// footer, breach mode, sound, motion preferences and shared helpers.
import { DIVISIONS } from './data.js';

const html = document.documentElement;
const LS = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch {} },
};
const SS = {
  get(k) { try { return sessionStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { sessionStorage.setItem(k, v); } catch {} },
  del(k) { try { sessionStorage.removeItem(k); } catch {} },
};

// --------------------------------------------------------------------------
// State + event bus
// --------------------------------------------------------------------------
export const bus = new EventTarget();
const osReduce = matchMedia('(prefers-reduced-motion: reduce)');
export const state = {
  halted: LS.get('ak-halt') === '1',
  reduced: false,
  sound: LS.get('ak-sound') === '1',
  breach: false,
  finePointer: matchMedia('(hover: hover) and (pointer: fine)').matches,
};
function computeReduced() {
  const pref = LS.get('ak-motion');
  state.reduced = pref === 'off' ? true : pref === 'on' ? false : osReduce.matches;
  html.classList.toggle('reduce-motion', state.reduced);
}
computeReduced();
osReduce.addEventListener?.('change', () => { computeReduced(); bus.dispatchEvent(new Event('motion')); });
export const isPaused = () => state.halted || state.reduced;

// Device tier for WebGL budgets.
export const tier = (() => {
  const mem = navigator.deviceMemory || 8;
  const cores = navigator.hardwareConcurrency || 8;
  const small = Math.min(screen.width, screen.height) < 700;
  if (small || mem <= 2 || cores <= 2) return 'low';
  if (mem <= 4 || cores <= 4) return 'mid';
  return 'high';
})();
export const saveData = !!(navigator.connection && (navigator.connection.saveData || /2g/.test(navigator.connection.effectiveType || '')));

// --------------------------------------------------------------------------
// Helpers
// --------------------------------------------------------------------------
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const easeOut = (t) => 1 - Math.pow(1 - t, 4);
export function h(tag, attrs = {}, inner = '') {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') el.className = v; else if (v !== false && v != null) el.setAttribute(k, v === true ? '' : v);
  }
  if (inner) el.innerHTML = inner;
  return el;
}

const GLYPHS = 'アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲン0123456789#%&*<>/_';
const ASCII = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&*<>/_';
export const rndGlyph = (ascii) => { const s = ascii ? ASCII : GLYPHS; return s[(Math.random() * s.length) | 0]; };

// Random glyphs resolving to final text, left to right.
export function scramble(el, text = el.dataset.text || el.textContent, dur = 300, ascii = true) {
  el.dataset.text = text;
  if (state.reduced) { el.textContent = text; return Promise.resolve(); }
  return new Promise((res) => {
    const start = performance.now();
    const step = (now) => {
      const t = clamp((now - start) / dur);
      const n = Math.floor(t * text.length);
      let out = text.slice(0, n);
      for (let i = n; i < text.length; i++) out += text[i] === ' ' ? ' ' : rndGlyph(ascii);
      el.textContent = out;
      if (t < 1) requestAnimationFrame(step); else { el.textContent = text; res(); }
    };
    requestAnimationFrame(step);
  });
}

// Type text in char by char (used for readouts).
export function typeIn(el, text, cps = 60) {
  if (state.reduced) { el.textContent = text; return Promise.resolve(); }
  return new Promise((res) => {
    let i = 0;
    const id = setInterval(() => {
      i++; el.textContent = text.slice(0, i) + (i < text.length ? '▌' : '');
      if (i >= text.length) { clearInterval(id); res(); }
    }, 1000 / cps);
  });
}

// Split a headline into masked lines. Each <br>-separated chunk becomes a line.
export function splitLines(el) {
  if (el.dataset.split) return;
  const parts = el.innerHTML.split(/<br\s*\/?>/i);
  el.innerHTML = parts.map((p, i) => `<span class="ln"><span style="--i:${i}">${p.trim()}</span></span>`).join('');
  el.classList.add('lines');
  el.dataset.split = '1';
}

// Reveal-on-enter observer for [data-reveal], .lines, [data-scramble]
const revealIO = new IntersectionObserver((entries) => {
  for (const e of entries) {
    if (!e.isIntersecting) continue;
    const el = e.target;
    el.classList.add('in');
    if (el.hasAttribute('data-scramble')) scramble(el, undefined, +el.dataset.scramble || 300);
    revealIO.unobserve(el);
  }
}, { rootMargin: '0px 0px -10% 0px', threshold: 0.15 });
export function wireReveals(root = document) {
  $$('[data-lines]', root).forEach((el) => { splitLines(el); revealIO.observe(el); });
  $$('[data-reveal], [data-scramble]', root).forEach((el) => revealIO.observe(el));
}

// Per-frame scroll subscribers (one rAF loop, one scroll read).
const scrollSubs = new Set();
export function onFrame(fn) { scrollSubs.add(fn); return () => scrollSubs.delete(fn); }
let lastT = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
  const y = window.scrollY;
  for (const fn of scrollSubs) fn(y, dt, now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Progress of an element through the viewport while it is pinned (0..1).
export function pinProgress(el) {
  const r = el.getBoundingClientRect();
  const total = r.height - innerHeight;
  return total <= 0 ? (r.top <= 0 ? 1 : 0) : clamp(-r.top / total);
}

// --------------------------------------------------------------------------
// Marks
// --------------------------------------------------------------------------
export function emblem(cls = 'emblem') {
  return `<svg class="${cls}" viewBox="0 0 100 100" aria-hidden="true" fill="currentColor">
    <circle cx="50" cy="50" r="44" fill="none" stroke="currentColor" stroke-width="7"/>
    <circle cx="50" cy="30" r="12.5"/><circle cx="30.5" cy="47" r="11.5"/><circle cx="69.5" cy="47" r="11.5"/>
    <rect x="46.4" y="38" width="7.2" height="44"/>
    <path d="M50 66 L34 53 M50 66 L66 53" stroke="currentColor" stroke-width="7.2" fill="none" stroke-linecap="square"/>
  </svg>`;
}
const GLY = {
  a: 'M44 56V8H14L4 18V46L14 56H44',
  r: 'M6 56V8H36L46 18V27',
  s: 'M46 8H14L4 16V26L12 32H38L46 40V48L38 56H4',
  k: 'M6 -12V56M6 34H26L46 8M26 34L46 56',
};
function wordmarkPaths() {
  const word = 'arasaka';
  let d = '';
  [...word].forEach((c, i) => {
    const off = i * 62;
    d += `<path transform="translate(${off} 0)" d="${GLY[c]}"/>`;
    if (c === 's') d += `<path transform="translate(${off} 0)" d="M20 -14H40L33 -5H13Z" fill="currentColor" stroke="none"/>`;
  });
  return d;
}
export function wordmark(cls = 'wm', vertical = false) {
  const g = `<g fill="none" stroke="currentColor" stroke-width="9" stroke-linecap="square" stroke-linejoin="miter">${wordmarkPaths()}</g>`;
  return vertical
    ? `<svg class="${cls}" viewBox="-62 -6 84 434" aria-hidden="true"><g transform="rotate(90)">${g}</g></svg>`
    : `<svg class="${cls}" viewBox="-6 -20 434 82" aria-hidden="true">${g}</svg>`;
}

// --------------------------------------------------------------------------
// Sound (opt-in): generated UI ticks and a low drone. No samples.
// --------------------------------------------------------------------------
let actx = null, drone = null;
function audio() {
  if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
  return actx;
}
export function tick(freq = 2200, gain = 0.035) {
  if (!state.sound) return;
  const a = audio(); const t = a.currentTime;
  const o = a.createOscillator(); const g = a.createGain();
  o.type = 'square'; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(freq * 0.5, t + 0.04);
  g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
  o.connect(g).connect(a.destination); o.start(t); o.stop(t + 0.06);
}
function setDrone(on) {
  const a = audio();
  if (on && !drone) {
    const g = a.createGain(); g.gain.value = 0; g.connect(a.destination);
    const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 220; f.Q.value = 6; f.connect(g);
    const oscs = [55, 55.4, 82.5].map((fr) => { const o = a.createOscillator(); o.type = 'sawtooth'; o.frequency.value = fr; o.connect(f); o.start(); return o; });
    const lfo = a.createOscillator(); const lg = a.createGain(); lfo.frequency.value = 0.07; lg.gain.value = 90; lfo.connect(lg).connect(f.frequency); lfo.start();
    g.gain.linearRampToValueAtTime(0.05, a.currentTime + 1.5);
    drone = { g, oscs, lfo };
  } else if (!on && drone) {
    const d = drone; drone = null;
    d.g.gain.linearRampToValueAtTime(0, a.currentTime + 0.4);
    setTimeout(() => { d.oscs.forEach((o) => o.stop()); d.lfo.stop(); }, 500);
  }
}

// --------------------------------------------------------------------------
// Shell markup
// --------------------------------------------------------------------------
const NAV = [
  ['divisions', 'Divisions', 'divisions.html'],
  ['products', 'Products', 'products.html'],
  ['security', 'Security', 'security.html'],
  ['company', 'Company', 'restricted.html?s=company'],
  ['investors', 'Investors', 'restricted.html?s=investors'],
  ['careers', 'Careers', 'restricted.html?s=careers'],
];

function buildShell() {
  const page = document.body.dataset.nav || '';

  // Overlays
  const grain = h('div', { class: 'fx-grain', 'aria-hidden': 'true' });
  grain.style.backgroundImage = `url(${noiseURL()})`;
  document.body.append(h('div', { class: 'fx-vignette', 'aria-hidden': 'true' }), h('div', { class: 'fx-scan', 'aria-hidden': 'true' }), grain);

  // Left rail (decorative)
  const rail = h('aside', { class: 'rail', 'aria-hidden': 'true' }, `
    <div class="rail-mark">${wordmark('', true)}</div>
    <div class="rail-ticks">${'<i></i>'.repeat(31)}<span class="rail-progress"></span></div>
    <div class="rail-index"><b>01</b>/01</div>
    <div class="rail-code"></div>`);
  document.body.prepend(rail);

  // Nav
  const nav = h('header', { class: 'nav', id: 'nav' }, `
    <a class="nav-brand" href="index.html" aria-label="Arasaka home">${emblem('emblem')}${wordmark('wm')}</a>
    <nav aria-label="Primary"><ul class="nav-links">${NAV.map(([k, label, href]) =>
      `<li><a href="${href}" ${k === page ? 'aria-current="page"' : ''}>${label}</a></li>`).join('')}</ul></nav>
    <div class="nav-tools">
      <div class="nav-clock" aria-label="Night City time"><b id="clock-t">--:--:--</b><br><span id="clock-d">NC/TYO</span></div>
      <button class="tool" id="t-sound" type="button" aria-pressed="${state.sound}">SND:${state.sound ? 'ON' : 'OFF'}</button>
      <button class="tool" id="t-motion" type="button" aria-pressed="${!state.reduced}">MOTION:${state.reduced ? 'OFF' : 'ON'}</button>
      <a class="cta" href="restricted.html?s=access" data-cursor="ACCESS">[ACCESS]</a>
      <button class="tool nav-menu" id="t-menu" type="button" aria-expanded="false" aria-controls="nav">MENU</button>
    </div>`);
  document.body.prepend(nav);
  const skip = $('.skip-link'); if (skip) document.body.prepend(skip);

  // HALT_FEED
  const halt = h('button', { class: 'halt', id: 'halt', type: 'button', 'aria-pressed': String(state.halted) },
    `<span class="led" aria-hidden="true"></span><span class="lbl">${state.halted ? '[ RESUME_FEED ]' : '[ HALT_FEED ]'}</span>`);
  halt.setAttribute('aria-label', 'Pause all animation and video loops');
  document.body.append(halt);

  // Reticle
  const ret = h('div', { class: 'reticle', 'aria-hidden': 'true' }, '<div class="reticle-cross"></div><div class="reticle-dot"></div><div class="reticle-readout">X:0000 Y:0000</div>');
  const box = h('div', { class: 'reticle-box', 'aria-hidden': 'true' }, '<i></i><i></i><i></i><i></i>');
  document.body.append(box, ret);

  // Wipe
  document.body.append(h('div', { class: 'wipe', 'aria-hidden': 'true' }, '<div class="wipe-bar"><div class="wipe-edge"></div></div>'));

  // Breach UI
  document.body.append(
    h('div', { class: 'breach-banner', role: 'status' }, '<span>SYSTEM: BREACHED // NETRUNNER PRESENCE</span><button type="button" id="b-term">TERMINAL</button><button type="button" id="b-restore">RESTORE</button>'),
    h('div', { class: 'breach-warn', role: 'alertdialog', 'aria-modal': 'true', 'aria-labelledby': 'bw-t' },
      `<div id="bw-t">!! INTRUSION DETECTED !!</div><div style="font-size:18px;margin-top:8px">The next sequence uses glitch effects (no more than 2 flashes per second).</div>
       <div class="row"><button type="button" id="bw-go">PROCEED</button><button type="button" id="bw-no">ABORT</button></div>`),
    h('div', { class: 'breach-term', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Breached system terminal' }, `
      <div class="bt-left">${wordmark('', true)}</div>
      <div class="bt-right">
        <div class="bt-jp jp-v" aria-hidden="true">アラサカ社 荒坂社</div>
        <div class="bt-emblem" aria-hidden="true">${emblem('')}</div>
        <div class="bt-ip" aria-hidden="true">127.0.0.1</div>
        <button class="bt-restore" type="button" id="bt-restore">[ RESTORE ]</button>
        <div class="bt-box">
          <h2>System status</h2>
          <div class="bt-log" id="bt-log" aria-live="polite"></div>
          <form class="bt-form" id="bt-form" autocomplete="off"><label for="bt-in">&gt;</label><input id="bt-in" spellcheck="false" placeholder="type: shutdown" aria-label="Terminal command"></form>
        </div>
      </div>`));

  // Footer
  const footer = h('footer', { class: 'footer' }, `
    <div class="footer-grid">
      <div>
        <p class="mono kicker">ARASAKA_CORPORATION // 荒坂</p>
        <p style="max-width:34ch;color:#c4c4c8;margin:14px 0 22px">Security. Power. Control. Since 1915, from Tokyo to Night City to orbit.</p>
        <button class="loopback" type="button" id="loopback" aria-label="127.0.0.1">127.0.0.1</button>
      </div>
      <div><h4 class="mono dim">Divisions</h4><ul>${DIVISIONS.map((d) => `<li><a href="division.html?d=${d.id}">${d.name}</a></li>`).join('')}</ul></div>
      <div><h4 class="mono dim">Corporate</h4><ul>
        <li><a href="products.html">Products</a></li><li><a href="security.html">Security / Saburo Protocol</a></li>
        <li><a href="restricted.html?s=company">Company</a></li><li><a href="restricted.html?s=investors">Investors</a></li><li><a href="restricted.html?s=careers">Careers</a></li></ul></div>
      <div><h4 class="mono dim">Out of fiction</h4><ul><li><a href="case-study.html">Notice</a></li><li><a href="#" id="replay-boot">Replay boot sequence</a></li></ul></div>
    </div>
    <div class="footer-legal">
      <p><em>Arasaka and Cyberpunk 2077 are trademarks of CD PROJEKT S.A. This is an unofficial fan work, not affiliated with or endorsed by CD PROJEKT RED.</em> Non-commercial. Logos redrawn as SVG for fan use only. Forms submit nowhere.</p>
      <p class="mono dim">© 2077 Arasaka Corporation</p>
    </div>
    <div class="footer-wm" aria-hidden="true">${wordmark('')}</div>`);
  document.body.append(footer);
}

function noiseURL() {
  const c = document.createElement('canvas'); c.width = c.height = 180;
  const x = c.getContext('2d'); const d = x.createImageData(180, 180);
  for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
  x.putImageData(d, 0, 0); return c.toDataURL();
}

// --------------------------------------------------------------------------
// Controls
// --------------------------------------------------------------------------
function wireControls() {
  const halt = $('#halt');
  const setHalt = (v) => {
    state.halted = v; LS.set('ak-halt', v ? '1' : '0');
    halt.setAttribute('aria-pressed', String(v));
    halt.querySelector('.lbl').textContent = v ? '[ RESUME_FEED ]' : '[ HALT_FEED ]';
    html.classList.toggle('halted', v);
    bus.dispatchEvent(new Event('halt'));
  };
  html.classList.toggle('halted', state.halted);
  halt.addEventListener('click', () => { tick(1400); setHalt(!state.halted); });

  const ms = $('#t-motion');
  ms.addEventListener('click', () => {
    LS.set('ak-motion', state.reduced ? 'on' : 'off');
    computeReduced();
    ms.textContent = `MOTION:${state.reduced ? 'OFF' : 'ON'}`; ms.setAttribute('aria-pressed', String(!state.reduced));
    bus.dispatchEvent(new Event('motion'));
  });

  const snd = $('#t-sound');
  snd.addEventListener('click', () => {
    state.sound = !state.sound; LS.set('ak-sound', state.sound ? '1' : '0');
    snd.textContent = `SND:${state.sound ? 'ON' : 'OFF'}`; snd.setAttribute('aria-pressed', String(state.sound));
    setDrone(state.sound); tick(2600, 0.05);
  });
  // Browsers need a gesture before audio; resume the drone on first click.
  if (state.sound) addEventListener('pointerdown', () => setDrone(true), { once: true });

  const menu = $('#t-menu'), nav = $('#nav');
  menu.addEventListener('click', () => { const o = nav.classList.toggle('open'); menu.setAttribute('aria-expanded', String(o)); });

  $('#replay-boot')?.addEventListener('click', (e) => { e.preventDefault(); boot(true); });

  // Clock: Night City / Tokyo-styled, UTC+9, year set to 2077.
  const ct = $('#clock-t'), cd = $('#clock-d');
  const tickClock = () => {
    const d = new Date(Date.now() + 9 * 3600e3);
    const p = (n) => String(n).padStart(2, '0');
    ct.textContent = `${p(d.getUTCHours())}:${p(d.getUTCMinutes())}:${p(d.getUTCSeconds())}`;
    cd.textContent = `NC/TYO 2077.${p(d.getUTCMonth() + 1)}.${p(d.getUTCDate())} UTC+9`;
  };
  tickClock(); setInterval(tickClock, 1000);
}

// Rail: scroll progress + section index
function wireRail() {
  const prog = $('.rail-progress'), idx = $('.rail-index');
  const secs = $$('[data-section]');
  const total = String(Math.max(1, secs.length)).padStart(2, '0');
  let last = -1;
  onFrame((y) => {
    const max = document.documentElement.scrollHeight - innerHeight;
    prog.style.height = `${(max > 0 ? y / max : 0) * 100}%`;
    let cur = 0;
    secs.forEach((s, i) => { if (s.getBoundingClientRect().top < innerHeight * 0.5) cur = i; });
    if (cur !== last) { last = cur; idx.innerHTML = `<b>${String(cur + 1).padStart(2, '0')}</b>/${total}`; }
  });
}

// --------------------------------------------------------------------------
// Reticle cursor: follows, snaps and locks onto interactive targets.
// --------------------------------------------------------------------------
function wireReticle() {
  if (!state.finePointer) return;
  html.classList.add('has-reticle');
  const ret = $('.reticle'), box = $('.reticle-box'), ro = $('.reticle-readout');
  let mx = -100, my = -100, x = -100, y = -100, target = null;
  const SEL = 'a, button, [data-cursor], input, select, textarea, label[for], .tnode';
  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    mx = e.clientX; my = e.clientY; ret.classList.add('live'); html.classList.add('has-reticle');
  }, { passive: true });
  addEventListener('keydown', (e) => { if (e.key === 'Tab') { ret.classList.remove('live'); box.classList.remove('on'); } });
  document.addEventListener('pointerleave', () => ret.classList.remove('live'));
  document.addEventListener('pointerover', (e) => {
    const t = e.target.closest?.(SEL);
    if (t === target) return;
    target = t;
    ret.classList.toggle('locked', !!t); box.classList.toggle('on', !!t);
    if (t) tick(3200, 0.015);
  });
  onFrame(() => {
    x = lerp(x, mx, 0.35); y = lerp(y, my, 0.35);
    ret.style.transform = `translate(${x}px, ${y}px)`;
    if (target && target.isConnected) {
      const r = target.getBoundingClientRect();
      box.style.transform = `translate(${r.left - 4}px, ${r.top - 4}px)`;
      box.style.width = `${r.width + 8}px`; box.style.height = `${r.height + 8}px`;
      const label = (target.dataset.cursor || target.getAttribute('aria-label') || target.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 22).toUpperCase();
      ro.textContent = `LOCK // ${label}`;
    } else {
      if (target) { target = null; box.classList.remove('on'); ret.classList.remove('locked'); }
      ro.textContent = `X:${String(Math.round(mx)).padStart(4, '0')} Y:${String(Math.round(my)).padStart(4, '0')}`;
    }
  });
}

// --------------------------------------------------------------------------
// Page transitions: red scanline wipe + one-frame RGB split
// --------------------------------------------------------------------------
function wireTransitions() {
  const wipe = $('.wipe');
  if (SS.get('ak-wipe') && !state.reduced) {
    SS.del('ak-wipe');
    wipe.classList.add('hold');
    requestAnimationFrame(() => requestAnimationFrame(() => { wipe.classList.remove('hold'); wipe.classList.add('out'); setTimeout(() => wipe.classList.remove('out'), 520); }));
  }
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href]');
    if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (a.target === '_blank' || a.hasAttribute('download')) return;
    const url = new URL(a.href, location.href);
    if (url.origin !== location.origin) return;
    if (url.pathname === location.pathname && url.search === location.search && url.hash) return;
    if (a.getAttribute('href').startsWith('#')) return;
    tick(900, 0.05);
    if (state.reduced) return;
    e.preventDefault();
    document.body.classList.add('rgb-split');
    requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.remove('rgb-split')));
    wipe.classList.remove('out'); wipe.classList.add('in');
    SS.set('ak-wipe', '1');
    setTimeout(() => { location.href = url.href; }, 500);
  });
  // Back/forward cache restore: clear the wipe.
  addEventListener('pageshow', (e) => { if (e.persisted) wipe.className = 'wipe'; });
}

// --------------------------------------------------------------------------
// Boot intro: katakana rain resolves into the emblem. First visit only.
// --------------------------------------------------------------------------
export function boot(force = false) {
  if (!force && (LS.get('ak-booted') || state.reduced)) return;
  LS.set('ak-booted', '1');
  const el = h('div', { class: 'boot', role: 'dialog', 'aria-label': 'Arasaka network handshake' },
    `<canvas aria-hidden="true"></canvas><div class="boot-core">${emblem('')}<div class="boot-line mono" aria-live="polite"></div></div><button class="boot-skip" type="button">SKIP [ESC]</button>`);
  document.body.append(el);
  const cv = el.querySelector('canvas'), ctx = cv.getContext('2d');
  const dpr = Math.min(1.5, devicePixelRatio || 1);
  const W = cv.width = innerWidth * dpr, H = cv.height = innerHeight * dpr;
  const fs = 16 * dpr, cols = Math.ceil(W / fs);
  const drops = Array.from({ length: cols }, () => ({ y: Math.random() * -H, v: (0.4 + Math.random()) * fs * 0.9, blue: Math.random() < 0.12 }));
  const t0 = performance.now(); let raf, finished = false;
  const cx = W / 2, cy = H / 2 - 20 * dpr;
  const draw = (now) => {
    const t = (now - t0) / 1000;
    ctx.fillStyle = 'rgba(0,0,0,0.16)'; ctx.fillRect(0, 0, W, H);
    ctx.font = `${fs}px "Noto Sans JP", monospace`;
    const pull = clamp((t - 0.9) / 0.7); // converge toward the emblem
    for (let i = 0; i < cols; i++) {
      const d = drops[i];
      let x = i * fs, y = d.y;
      if (pull > 0) { const k = easeOut(pull); x = lerp(x, cx + (x - cx) * 0.08, k); y = lerp(y, cy + (y - cy) * 0.08, k); }
      ctx.fillStyle = d.blue ? '#cfe0ff' : (Math.random() < 0.08 ? '#ffd0d3' : '#e6202a');
      ctx.globalAlpha = 1 - pull * 0.9;
      ctx.fillText(rndGlyph(), x, y);
      d.y += d.v; if (d.y > H) d.y = Math.random() * -200;
    }
    ctx.globalAlpha = 1;
    if (!finished) raf = requestAnimationFrame(draw);
  };
  raf = requestAnimationFrame(draw);
  const line = el.querySelector('.boot-line');
  const tLock = setTimeout(() => { el.classList.add('lock'); tick(500, 0.06); typeIn(line, 'ARASAKA_NET // HANDSHAKE OK // WELCOME, GUEST', 70); }, 1150);
  const end = () => {
    if (finished) return; finished = true;
    clearTimeout(tLock); clearTimeout(tEnd); cancelAnimationFrame(raf);
    el.classList.add('done'); setTimeout(() => el.remove(), 600);
    removeEventListener('keydown', onKey);
    bus.dispatchEvent(new Event('booted'));
  };
  const tEnd = setTimeout(end, 2500);
  const onKey = (e) => { if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') end(); };
  addEventListener('keydown', onKey);
  el.querySelector('.boot-skip').addEventListener('click', end);
}

// --------------------------------------------------------------------------
// Breach mode: Konami code or 5 clicks on any 127.0.0.1 tag.
// --------------------------------------------------------------------------
const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
let corruptTimer = null;
function wireBreach() {
  let k = 0;
  addEventListener('keydown', (e) => {
    if (e.target.matches?.('input, textarea')) return;
    k = (e.key === KONAMI[k] || e.key.toLowerCase() === KONAMI[k]) ? k + 1 : (e.key === KONAMI[0] ? 1 : 0);
    if (k === KONAMI.length) { k = 0; armBreach(); }
  });
  let clicks = 0, clickT;
  document.addEventListener('click', (e) => {
    const t = e.target.closest('.loopback, [data-loopback]');
    if (!t) return;
    clicks++; clearTimeout(clickT); clickT = setTimeout(() => (clicks = 0), 1600);
    tick(1800 + clicks * 300, 0.05);
    t.animate?.([{ transform: 'translateX(-2px)' }, { transform: 'translateX(2px)' }, { transform: 'none' }], { duration: 120 });
    if (clicks >= 5) { clicks = 0; armBreach(); }
  });
  $('#bw-go').addEventListener('click', () => { html.classList.remove('breach-warn-open'); startBreach(); });
  $('#bw-no').addEventListener('click', () => html.classList.remove('breach-warn-open'));
  $('#b-restore').addEventListener('click', restore);
  $('#bt-restore').addEventListener('click', restore);
  $('#b-term').addEventListener('click', openTerm);
  $('#bt-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const inp = $('#bt-in'); const cmd = inp.value.trim().toLowerCase(); inp.value = '';
    const log = $('#bt-log');
    log.insertAdjacentText('beforeend', `\n> ${cmd}`);
    if (cmd === 'shutdown' || cmd === 'send shutdown command') {
      log.insertAdjacentText('beforeend', '\nSHUTDOWN ACCEPTED. PURGING INTRUDER...');
      setTimeout(restore, 900);
    } else if (cmd === 'help') {
      log.insertAdjacentText('beforeend', '\nCOMMANDS: shutdown, status, close');
    } else if (cmd === 'status') {
      log.insertAdjacentText('beforeend', '\nOVERALL SYSTEM STATUS: CRITICAL');
    } else if (cmd === 'close' || cmd === 'exit') {
      html.classList.remove('breach-term-open');
    } else {
      log.insertAdjacentText('beforeend', `\nUNKNOWN COMMAND. TRY: shutdown`);
    }
    log.scrollTop = log.scrollHeight;
  });
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && html.classList.contains('breach-term-open')) html.classList.remove('breach-term-open');
  });
}
function armBreach() {
  if (state.breach) { openTerm(); return; }
  if (state.reduced) { startBreach(); return; }
  html.classList.add('breach-warn-open');
  $('#bw-go').focus();
}
function startBreach() {
  state.breach = true;
  html.classList.add('breach');
  tick(220, 0.08); setTimeout(() => tick(180, 0.08), 120);
  $$('h1, h2, .display').forEach((el) => el.classList.add('glitchable'));
  $$('[data-status]').forEach((el) => { el.dataset.prev = el.textContent; el.textContent = 'SYSTEM: BREACHED'; el.classList.add('warn'); });
  if (!state.reduced) {
    // Corrupt one visible headline every ~2.4s (never body copy).
    corruptTimer = setInterval(() => {
      const vis = $$('main h1, main h2, main .display').filter((el) => { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight && !el.querySelector('*:not(br)'); });
      const el = vis[(Math.random() * vis.length) | 0]; if (!el) return;
      const orig = el.dataset.text || el.textContent;
      el.textContent = [...orig].map((c) => (c !== ' ' && Math.random() < 0.35 ? rndGlyph() : c)).join('');
      setTimeout(() => scramble(el, orig, 500, true), 400);
    }, 2400);
  }
  bus.dispatchEvent(new Event('breach'));
  setTimeout(openTerm, state.reduced ? 0 : 1200);
}
function openTerm() {
  html.classList.add('breach-term-open');
  const log = $('#bt-log'); log.textContent = '';
  const lines = [
    'SERVICE STATUS: RUNNING', 'SYSTEM: BREACHED', 'DATA INTEGRITY STATUS: POOR', '',
    'SECURITY:', 'dev_fingerprint0 - BREACHED', 'dev_iris0 - BREACHED', 'passcode0 - BREACHED', 'passcode1 - BREACHED', '',
    'BACKUPS:', 'no.1 - NOT ACCESSIBLE', 'no.2 - NOT ACCESSIBLE', '', 'OVERALL SYSTEM STATUS: CRITICAL', '', 'type "shutdown" to send shutdown command',
  ];
  let i = 0;
  const step = () => { if (i >= lines.length || !html.classList.contains('breach-term-open')) return; log.insertAdjacentText('beforeend', (i ? '\n' : '') + lines[i++]); setTimeout(step, state.reduced ? 0 : 70); };
  step();
  setTimeout(() => $('#bt-in').focus(), 50);
}
export function restore() {
  state.breach = false;
  clearInterval(corruptTimer);
  html.classList.remove('breach', 'breach-term-open', 'breach-warn-open');
  $$('.glitchable').forEach((el) => el.classList.remove('glitchable'));
  $$('[data-status]').forEach((el) => { if (el.dataset.prev) el.textContent = el.dataset.prev; el.classList.remove('warn'); });
  $$('[data-text]').forEach((el) => { if (el.matches('h1, h2, .display') && !el.querySelector('*')) el.textContent = el.dataset.text; });
  tick(1200, 0.05);
  bus.dispatchEvent(new Event('breach'));
}

// Shrink oversized display type so long words (MANUFACTURING) never overflow.
export function fitDisplays(root = document) {
  $$('.display', root).forEach((el) => {
    el.style.fontSize = '';
    const avail = el.clientWidth; if (!avail) return;
    const need = Math.max(el.scrollWidth, ...$$('.ln > span, span', el).map((s) => s.scrollWidth));
    if (need > avail + 1) el.style.fontSize = `${parseFloat(getComputedStyle(el).fontSize) * (avail / need) * 0.97}px`;
  });
}
let fitT; addEventListener('resize', () => { clearTimeout(fitT); fitT = setTimeout(() => fitDisplays(), 120); });
document.fonts?.ready.then(() => fitDisplays());

// Wrap media with corner brackets
export function bracketize(root = document) {
  $$('.brackets', root).forEach((el) => {
    if (el.querySelector(':scope > .bk')) return;
    el.insertAdjacentHTML('beforeend', '<span class="bk tl"></span><span class="bk tr"></span><span class="bk bl"></span><span class="bk br"></span>');
  });
}

// --------------------------------------------------------------------------
// Init
// --------------------------------------------------------------------------
buildShell();
wireControls();
wireRail();
wireReticle();
wireTransitions();
wireBreach();
wireReveals();
bracketize();
boot();
