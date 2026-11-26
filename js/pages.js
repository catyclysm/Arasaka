// Inner pages: divisions index/detail, products index/detail, restricted modules.
import { state, $, $$, h, onFrame, pinProgress, clamp, scramble, typeIn, emblem, bracketize, wireReveals, fitDisplays, rndGlyph, tick } from './core.js';
import { DIVISIONS, PRODUCTS, PRODUCT_CATS } from './data.js';
import { mountLoops } from './loops.js';

const page = document.body.dataset.page;
const q = new URLSearchParams(location.search);
const pad = (n) => String(n).padStart(2, '0');

async function thumbs(root) {
  const imgs = $$('img[data-model]', root); if (!imgs.length) return;
  const { thumbnail } = await import('./models.js');
  imgs.forEach((img, i) => setTimeout(() => { img.src = thumbnail(img.dataset.model, 560); }, i * 30));
}
const productCard = (p, i) => `
  <a class="pcard brackets" href="product.html?p=${p.id}" data-cat="${p.cat}">
    <div class="pcard-media"><img class="rgb" alt="" data-model="${p.model}"><span class="chip ghost">${p.cat}</span><span class="code mono dim">${p.code}</span></div>
    <div class="pcard-body"><span class="mono dim">${pad(i + 1)} // ${p.jp}</span><h2>${p.name}</h2><p>${p.blurb}</p></div>
  </a>`;

// ------------------------------------------------------------------ Divisions index
if (page === 'divisions') {
  $('#dgrid').innerHTML = DIVISIONS.map((d) => `
    <a class="dtile brackets" href="division.html?d=${d.id}">
      <div class="loop" data-loop="${d.loop}" data-hover data-seed="0.4" aria-hidden="true"></div>
      <div class="dtile-in">
        <div style="display:flex;justify-content:space-between;align-items:start"><span class="dtile-idx" aria-hidden="true">${d.idx}</span><span class="mono dim preview">HOVER // PREVIEW</span></div>
        <div><h2 class="display">${d.name}</h2><p>${d.lines}</p></div>
      </div>
    </a>`).join('');
  bracketize();
}

// ------------------------------------------------------------------ Division detail
if (page === 'division') {
  const d = DIVISIONS.find((x) => x.id === q.get('d')) || DIVISIONS[0];
  const i = DIVISIONS.indexOf(d), next = DIVISIONS[(i + 1) % DIVISIONS.length];
  document.title = `${d.name} — Arasaka Corporation`;
  $('#d-loop').dataset.loop = d.loop;
  $('#d-crumb').textContent = d.name;
  $('#d-h1').innerHTML = d.title.join('<br>');
  $('#d-lead').textContent = d.lead;
  $('#d-stats').innerHTML = d.stats.map(([k, v]) => `<div><span class="mono dim">${k}</span><div class="num-v" style="font-size:clamp(26px,3vw,44px);margin:6px 0 0">${v}</div></div>`).join('');
  $('#ed').innerHTML = `
    <div class="ed-head"><h2 class="display">${d.name.split(' ')[0]}</h2><span style="width:56px;color:var(--accent)" aria-hidden="true">${emblem('')}</span></div>
    <div class="ed-num" aria-hidden="true"><div class="stack-num"><span>${d.idx}</span><span>${d.idx}</span></div></div>
    <div class="ed-media brackets static">
      <div class="loop" data-loop="${d.loop}" data-seed="0.77" aria-hidden="true"></div>
      <span class="mono" style="position:absolute;left:12px;bottom:10px;z-index:3">REC ● ${d.id.toUpperCase()}_FEED // CAM_0${i + 2}</span>
    </div>
    <div class="ed-side">
      <div class="leaders mono">${d.sidebar.map((s) => `<div><i></i><span>${s}</span></div>`).join('')}</div>
      <div class="display ed-split" aria-hidden="true">${d.split.map((s) => `<div class="row">${s.split(/—+/).filter(Boolean).map((x, k, arr) => `<span>${x}</span>${k < arr.length - 1 ? '<i></i>' : ''}`).join('')}</div>`).join('')}</div>
      <p class="mono" style="margin:0;color:#c9c9cd">${d.lead} ${d.lines} ${d.lines2}</p>
      <div class="checker" aria-hidden="true"></div>
    </div>
    <div class="ed-cols">
      <span class="bignum">B${i + 1}.</span>
      <p class="mono">${d.lines}<br>${d.lines2}</p>
      <p class="mono dim">Within the globe.<br>Inner exploration // ${d.jp}</p>
      <span class="mono red">ARASAKA // ${d.idx}</span>
    </div>`;
  $('#caps').innerHTML = d.caps.map(([t, p], k) => `<li data-reveal style="--i:${k}"><span class="mono red">${pad(k + 1)}</span><div><h3>${t}</h3><p>${p}</p></div></li>`).join('');
  $('#related').innerHTML = d.related.map((id) => PRODUCTS.find((p) => p.id === id)).map(productCard).join('');
  $('#next').href = `division.html?d=${next.id}`; $('#next-name').textContent = next.name; $('#next-idx').textContent = next.idx;
  bracketize(); thumbs($('#related'));
}

// ------------------------------------------------------------------ Products index (FLIP filter)
if (page === 'products') {
  const grid = $('#pgrid');
  grid.innerHTML = PRODUCTS.map(productCard).join('');
  $('#filters').innerHTML = PRODUCT_CATS.map((c, k) => `<button type="button" aria-pressed="${k === 0}" data-cat="${c}">${c} <span class="dim">${c === 'All' ? PRODUCTS.length : PRODUCTS.filter((p) => p.cat === c).length}</span></button>`).join('');
  const cards = $$('.pcard', grid), status = $('#filter-status');
  $('#filters').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    $$('#filters button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    const cat = b.dataset.cat;
    const first = new Map(cards.map((c) => [c, c.getBoundingClientRect()]));
    cards.forEach((c) => { c.hidden = !(cat === 'All' || c.dataset.cat === cat); });
    const shown = cards.filter((c) => !c.hidden);
    status.textContent = `${shown.length} result${shown.length === 1 ? '' : 's'} // ${cat.toUpperCase()}`;
    tick(1600, 0.04);
    if (state.reduced) return;
    shown.forEach((c, k) => {
      const a = first.get(c), z = c.getBoundingClientRect();
      if (a.width) {
        c.animate([{ transform: `translate(${a.left - z.left}px, ${a.top - z.top}px) scale(${a.width / z.width})` }, { transform: 'none' }], { duration: 600, easing: 'cubic-bezier(0.16,1,0.3,1)' });
      } else {
        c.animate([{ opacity: 0, transform: 'translateY(30px) scale(.96)', filter: 'blur(6px)' }, { opacity: 1, transform: 'none', filter: 'none' }], { duration: 600, delay: k * 50, easing: 'cubic-bezier(0.16,1,0.3,1)', fill: 'backwards' });
      }
    });
  });
  bracketize(); thumbs(grid);
}

// ------------------------------------------------------------------ Product detail
if (page === 'product') {
  const p = PRODUCTS.find((x) => x.id === q.get('p')) || PRODUCTS[0];
  document.title = `${p.name} — Arasaka Corporation`;
  $('#p-crumb').textContent = p.name;
  $('#p-cat').textContent = `${p.cat} // ${p.code}`;
  $('#p-h1').textContent = p.name;
  $('#p-blurb').textContent = p.blurb;
  $('#dev').innerHTML = `
    <div class="devpanel-h"><div class="ttl">${p.jp}<br>[荒坂産業]</div><div class="jp">${p.code}</div></div>
    <div class="devpanel-sub">DEVICE_OVERVIEW:</div>
    <div class="devpanel-b">
      <div>--${p.cat.toUpperCase().replace(/ /g, '_')}--</div><br>
      <div class="row"><span>STATUS:</span><span data-status>ONLINE</span></div>
      <div class="row"><span>CATEGORY:</span><span>${p.cat.toLowerCase().replace(/ /g, '_')}</span></div>
      <div class="row"><span>CURRENT_USER:</span><span>********</span></div>
      <hr>
      ${p.specs.map(([k, v]) => `<div class="row"><span>${k.toUpperCase().replace(/ /g, '_')}:</span><span class="tv" data-v="${v}">${state.reduced ? v : ''}</span></div>`).join('')}
    </div>`;
  $('#spec-table').innerHTML = `<caption class="sr-only">${p.name} specifications</caption><tbody>${p.specs.map(([k, v]) => `<tr><th scope="row">${k}</th><td>${v}</td></tr>`).join('')}</tbody>`;
  $('#others').innerHTML = PRODUCTS.filter((x) => x.id !== p.id).slice(0, 3).map(productCard).join('');
  bracketize(); thumbs($('#others'));
  import('./models.js').then(({ Viewer }) => {
    const v = new Viewer($('#p-gl'), p.model, { drag: true, auto: 0.18 });
    const sec = $('#viewer'), meter = $('#ex-bar'), exv = $('#ex-val');
    const tvs = $$('.tv'); let typed = false;
    onFrame(() => {
      const k = innerWidth > 980 ? pinProgress(sec) : 0;
      v.targetExplode = clamp((k - 0.15) / 0.55);
      meter.style.width = `${v.targetExplode * 100}%`;
      exv.textContent = `${pad(Math.round(v.targetExplode * 100))}%`;
    });
    if (!state.reduced) setTimeout(async () => { for (const el of tvs) { await typeIn(el, el.dataset.v, 80); } }, 400);
    $('#ex-toggle').addEventListener('click', (e) => {
      const on = e.currentTarget.getAttribute('aria-pressed') !== 'true';
      e.currentTarget.setAttribute('aria-pressed', String(on));
      const top = sec.getBoundingClientRect().top + scrollY;
      scrollTo({ top: on ? top + (sec.offsetHeight - innerHeight) * 0.75 : top, behavior: state.reduced ? 'auto' : 'smooth' });
    });
  });
}

// ------------------------------------------------------------------ Restricted modules (v1.1) + loyalty assessment
if (page === 'restricted') {
  const s = (q.get('s') || 'company').toLowerCase();
  const NAMES = { company: 'Company', investors: 'Investors', careers: 'Careers', access: 'Employee Access', newsroom: 'Newsroom' };
  const name = NAMES[s] || 'Module';
  document.body.dataset.nav = s;
  $$('.nav-links a').forEach((a) => { if (a.getAttribute('href').endsWith(`s=${s}`)) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  document.title = `${name} — Arasaka Corporation`;
  $('#r-name').textContent = name.toUpperCase().replace(/ /g, '_');
  const assess = s === 'careers' || s === 'access';
  $('#r-form').hidden = !assess;
  $('#r-msg').textContent = assess
    ? 'Clearance is earned. Complete the loyalty assessment to proceed. (Theatrical: this form sends nothing.)'
    : `The ${name} module is sealed for the v1.1 release of this fan site. Its archive is being decrypted.`;
  // Katakana rain
  const cv = $('#rain'), ctx = cv.getContext('2d');
  const fit = () => { cv.width = innerWidth * 0.75; cv.height = innerHeight * 0.75; };
  fit(); addEventListener('resize', fit);
  const fs = 14; let drops = [];
  const reset = () => { drops = Array.from({ length: Math.ceil(cv.width / fs) }, () => ({ y: Math.random() * cv.height, v: 0.5 + Math.random() * 1.6, b: Math.random() < 0.1 })); };
  reset(); addEventListener('resize', reset);
  onFrame(() => {
    if (state.halted || state.reduced) return;
    ctx.fillStyle = 'rgba(5,5,5,0.14)'; ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.font = `${fs}px "Noto Sans JP", monospace`;
    drops.forEach((d, i) => {
      ctx.fillStyle = state.breach || d.b ? '#cfdcff' : (Math.random() < 0.05 ? '#ffd2cf' : '#9c121a');
      ctx.fillText(rndGlyph(), i * fs, d.y); d.y += d.v * fs * 0.5; if (d.y > cv.height + 20) d.y = -20;
    });
  });
  const form = $('#r-form');
  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const out = $('#r-out'); out.hidden = false; out.textContent = '';
    form.querySelector('button[type=submit]').disabled = true;
    const lines = ['SCANNING NEURAL PROFILE...', 'CROSS-REFERENCING FAMILY RECORDS...', 'LOYALTY INDEX: 97.3%', 'RISK OF DEFECTION: NEGLIGIBLE', 'RESULT: PROVISIONALLY APPROVED', 'WELCOME TO THE FAMILY.'];
    for (const l of lines) { const el = h('div'); out.append(el); await typeIn(el, l, 60); await new Promise((r) => setTimeout(r, state.reduced ? 0 : 260)); }
    out.lastChild.classList.add('red');
    tick(700, 0.06);
  });
}

mountLoops();
wireReveals();
fitDisplays();
