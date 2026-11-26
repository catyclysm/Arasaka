// Video loops. Each `.loop` element plays either a real muted MP4/WebM
// (when it has data-src) or a procedural "footage" shader rendered through one
// shared WebGL context. Playback rules from the PRD:
//   - plays only when >= 25% in view, pauses when out (IntersectionObserver)
//   - at most two loops decode/render at once
//   - Save-Data / 2G, HALT_FEED and reduced motion get the still poster frame
import { state, bus, tier, saveData, $$, h, onFrame } from './core.js';

// --------------------------------------------------------------------------
// Shaders
// --------------------------------------------------------------------------
const PRELUDE = `
precision highp float;
uniform vec2 uRes; uniform float uTime; uniform float uSeed; uniform float uBreach;
const vec3 RED = vec3(.902,.125,.165); const vec3 DEEP = vec3(.478,.039,.063);
const vec3 BLUE = vec3(.624,.706,1.); const vec3 VIO = vec3(.231,.165,.561);
float hash(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float v=0., a=.5; for(int i=0;i<5;i++){ v+=a*noise(p); p=p*2.03+1.7; a*=.5; } return v; }
float line(float d, float w){ return 1. - smoothstep(0., w, abs(d)); }
vec3 finish(vec3 col, vec2 uv){
  col = mix(col, vec3(col.r*.35+col.b*.3, col.r*.55+col.g, col.r*1.1+col.b), uBreach);
  float g = hash(uv*uRes + fract(uTime*7.31)*91.) - .5; col += g*.08;
  col *= .9 + .1*sin(uv.y*uRes.y*1.7);
  vec2 q = uv - .5; col *= 1. - dot(q,q)*1.3;
  return max(col, 0.);
}
`;

const SCENES = {
  // Aerial night city: blocks, traffic, a sweeping searchlight, HUD scan.
  security: `
void main(){
  vec2 uv = gl_FragCoord.xy/uRes; vec2 p = (gl_FragCoord.xy-.5*uRes)/uRes.y;
  float T = uTime + uSeed*10.;
  float hz = .30;
  vec3 col = mix(vec3(.012,.006,.01), VIO*.22 + DEEP*.12, smoothstep(-.2,.45,p.y));
  if (p.y < hz) {
    float z = .42/(hz - p.y + .015);
    vec2 g = vec2(p.x*z*.9, z + T*.45);
    vec2 gs = g*1.6; vec2 cell = floor(gs); vec2 f = fract(gs);
    float road = max(step(.84, f.x), step(.84, f.y));
    float hgt = hash(cell);
    vec2 wc = floor(g*14.);
    float win = step(.62, hash(wc + floor(T*.35 + hash(wc)*9.)));
    vec3 c = vec3(.025,.015,.02) + vec3(.03,.01,.012)*hgt;
    c += mix(RED, vec3(1.,.75,.7), step(.93,hash(wc+3.)))*win*(1.-road)*(.18+.5*hgt);
    float laneX = step(.86, f.x)*step(f.x, .94);
    float laneY = step(.86, f.y)*step(f.y, .94);
    float carsY = step(.93, fract(g.y*2.2 - T*1.6*sign(hash(vec2(cell.x,1.))-.5) + hash(vec2(cell.x,7.))));
    float carsX = step(.93, fract(g.x*2.2 + T*1.2 + hash(vec2(cell.y,3.))));
    c += (RED*1.8 + .25)*(carsY*laneX + carsX*laneY);
    c += DEEP*road*.18;
    vec2 sl = vec2(sin(T*.37)*1.3, 3.4 + T*.45 + cos(T*.29)*1.1);
    float d = length((g - sl)*vec2(1.,.8));
    c += vec3(1.,.82,.82)*smoothstep(1.1, .0, d)*.42;
    c += RED*line(d - .9, .03)*.8;
    float fog = exp(-z*.11);
    col = mix(VIO*.10 + DEEP*.14, c, fog);
  }
  col += RED*line(uv.y - fract(-T*.08), .002)*.7;
  vec2 tgt = vec2(.42 + sin(T*.21)*.05, -.02 + cos(T*.17)*.03);
  vec2 b = abs(p - tgt) - vec2(.12, .08);
  float corner = step(-.035, b.x)*step(-.035, b.y);
  col += RED*line(max(b.x, b.y), .0025)*corner*.95;
  col += RED*line(length(p - tgt) - .006, .002);
  gl_FragColor = vec4(finish(col, uv), 1.);
}`,

  // Arasaka AV hangar (after the in-game footage): a slow dolly down a slatted bay
  // toward a hovering AV under a ceiling light slit.
  aerospace: `
float hitPlane(vec3 d, vec3 n, float c){ float dn = dot(n, d); return dn > 1e-4 ? c/dn : 1e9; }
void main(){
  vec2 uv = gl_FragCoord.xy/uRes; vec2 p = (gl_FragCoord.xy-.5*uRes)/uRes.y;
  float T = uTime + uSeed*10.;
  vec3 d = normalize(vec3(p.x, p.y + .06, 1.25));
  float tf = hitPlane(d, vec3(0.,-1.,0.), 1.);
  float twr = hitPlane(d, normalize(vec3(1.,.35,0.)), 1.25*.943);
  float twl = hitPlane(d, normalize(vec3(-1.,.35,0.)), 1.25*.943);
  float tcr = hitPlane(d, normalize(vec3(.45,1.,0.)), 1.15*.912);
  float tcl = hitPlane(d, normalize(vec3(-.45,1.,0.)), 1.15*.912);
  float t = min(min(tf, min(twr, twl)), min(tcr, tcl));
  vec3 h = d*t; float z = h.z + T*.9;
  vec3 warm = vec3(1., .5, .4); vec3 col = vec3(0.);
  if (t == tf) {
    float strips = line(abs(h.x) - .32, .012*t) + line(abs(h.x) - .95, .014*t)*.8 + line(abs(h.x) - 1.42, .016*t)*.6;
    float seams = line(fract(z*.35) - .5, .01*t)*.25;
    float refl = exp(-abs(h.x)*2.2)*.22;
    col = vec3(.05,.02,.018) + RED*strips*1.3 + warm*strips*.35 + DEEP*seams*1.6 + warm*refl*1.4;
  } else if (t == twr || t == twl) {
    float slat = line(fract(z*1.6) - .5, .035);
    float seamLow = exp(-(h.y + 1.)*14.)*1.2;
    float rib = line(fract(z*.4) - .5, .05);
    col = vec3(.08,.03,.026)*(.55 + .45*slat) + DEEP*slat*.6 + warm*rib*.22 + RED*seamLow*1.1 + warm*seamLow*.35;
    col += warm*exp(-abs(h.y - .8)*5.)*.22 + warm*exp(-t*.25)*.06;
  } else {
    float slit = smoothstep(.2, .14, abs(h.x));
    float panel = line(fract(z*.8) - .5, .02)*.4;
    col = vec3(.04,.02,.016) + DEEP*panel + warm*exp(-(abs(h.x) - .14)*5.)*.55;
    col = mix(col, vec3(1., .78, .7)*1.6, slit);
  }
  col = mix(col, DEEP*.45 + warm*.06, 1. - exp(-t*.07));
  float shaft = exp(-abs(p.x)*7.)*smoothstep(-.35, .45, p.y)*.32;
  col += warm*shaft;
  for (int i = 0; i < 18; i++) {
    float fi = float(i);
    vec2 mp = vec2(hash(vec2(fi, 1.))*.8 - .4, fract(hash(vec2(fi, 2.)) - T*.02*(.5 + hash(vec2(fi,3.))))*1.1 - .5);
    col += warm*smoothstep(.004, .0, length(p - mp))*.7*exp(-abs(mp.x)*3.);
  }
  vec2 q = (p - vec2(0., -.17 + sin(T*1.1)*.006))*1.8;
  float body = length(max(abs(q) - vec2(.11, .018), 0.)) - .03;
  float wing = length(max(abs(q - vec2(0., .004)) - vec2(.26, .006), 0.)) - .004;
  float nac = min(length((q - vec2(.27, -.012))/vec2(1., 1.6)) - .032, length((q - vec2(-.27, -.012))/vec2(1., 1.6)) - .032);
  float cab = length(max(abs(q - vec2(0., .04)) - vec2(.045, .012), 0.)) - .012;
  float av = min(min(body, wing), min(nac, cab));
  col = mix(col, vec3(.012,.008,.008), smoothstep(.003, .0, av));
  col += RED*line(av, .0025)*.9 + warm*line(av, .0015)*.25*step(0., q.y);
  col += RED*(exp(-length(q - vec2(.27, -.045))*40.) + exp(-length(q - vec2(-.27, -.045))*40.))*(.8 + .2*sin(T*7.));
  col += DEEP*exp(-length((p - vec2(0., -.3))*vec2(1., 6.))*6.)*.5;
  gl_FragColor = vec4(finish(col, uv), 1.);
}`,

  // Neural filaments, engram pulses, scanning ring.
  relic: `
void main(){
  vec2 uv = gl_FragCoord.xy/uRes; vec2 p = (gl_FragCoord.xy-.5*uRes)/uRes.y;
  float T = uTime + uSeed*10.;
  vec2 q = p*2.1; float t = T*.09;
  vec2 w = vec2(fbm(q + vec2(t, 0.)), fbm(q + vec2(0., t) + 5.2));
  float n = fbm(q*1.4 + w*2.6);
  float fil = pow(1. - abs(sin(n*17. - T*.4)), 14.);
  float pulse = smoothstep(.62, .78, fbm(q*.7 + vec2(T*.25, -T*.18)));
  vec3 col = DEEP*.22*n + VIO*.18*w.x + RED*fil*.75 + BLUE*fil*pulse*1.6;
  float r = length(p);
  float ph = fract(T*.18);
  col += RED*line(r - ph*1.3, .004)*(1.-ph)*.8;
  col += BLUE*line(r - .34, .002)*.35 + RED*line(r - .36, .0015)*.4;
  float ang = atan(p.y, p.x);
  col += RED*step(.5, fract(ang*20./6.2831))*line(r - .4, .01)*.5;
  gl_FragColor = vec4(finish(col, uv), 1.);
}`,

  // Smoke: red-violet fog with drifting embers.
  smoke: `
void main(){
  vec2 uv = gl_FragCoord.xy/uRes; vec2 p = (gl_FragCoord.xy-.5*uRes)/uRes.y;
  float T = uTime + uSeed*10.;
  vec2 q = p*1.6 + vec2(0., -T*.05);
  float n = fbm(q + fbm(q + T*.04)*1.8);
  vec3 col = mix(vec3(.01,.005,.01), mix(DEEP, VIO, smoothstep(.3,.8,uv.x)), smoothstep(.35,.95,n))*1.1;
  col += RED*pow(n, 6.)*1.2;
  vec2 e = p*40.; vec2 ei = floor(e + vec2(0., T*2.));
  col += RED*step(.985, hash(ei))*smoothstep(.4,.0,length(fract(e + vec2(0., T*2.))-.5))*1.5;
  gl_FragColor = vec4(finish(col, uv), 1.);
}`,
};

// --------------------------------------------------------------------------
// Shared GL renderer
// --------------------------------------------------------------------------
const MAX = 1024;
let gl = null, glCanvas = null, quad = null;
const programs = {};
function initGL() {
  if (gl !== null) return gl;
  glCanvas = document.createElement('canvas'); glCanvas.width = glCanvas.height = MAX;
  gl = glCanvas.getContext('webgl', { antialias: false, alpha: false, preserveDrawingBuffer: true }) || false;
  if (!gl) return gl;
  quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  return gl;
}
function program(name) {
  if (programs[name]) return programs[name];
  const vs = 'attribute vec2 aPos; void main(){ gl_Position = vec4(aPos, 0., 1.); }';
  const mk = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.warn(name, gl.getShaderInfoLog(s)); return s; };
  const p = gl.createProgram();
  gl.attachShader(p, mk(gl.VERTEX_SHADER, vs));
  gl.attachShader(p, mk(gl.FRAGMENT_SHADER, PRELUDE + (SCENES[name] || SCENES.smoke)));
  gl.linkProgram(p);
  programs[name] = { p, aPos: gl.getAttribLocation(p, 'aPos'),
    uRes: gl.getUniformLocation(p, 'uRes'), uTime: gl.getUniformLocation(p, 'uTime'),
    uSeed: gl.getUniformLocation(p, 'uSeed'), uBreach: gl.getUniformLocation(p, 'uBreach') };
  return programs[name];
}

// Scenes that need real 3D (banking card, manufacturing pipes) render via Three.js.
const THREE_SCENES = new Set(['banking', 'manufacturing']);
let three3d = null, loading3d = null; const scenes3d = {};
function render3d(name, ctx2d, w, hgt, time) {
  if (!three3d) { loading3d ||= import('./loops3d.js').then((m) => { three3d = m; }); return false; }
  scenes3d[name] ||= three3d.create(name);
  return three3d.draw(scenes3d[name], ctx2d, w, hgt, time, state.breach);
}

export function renderScene(name, ctx2d, w, hgt, time, seed = 0) {
  if (THREE_SCENES.has(name)) return render3d(name, ctx2d, w, hgt, time + seed * 20);
  if (!initGL()) return false;
  w = Math.min(MAX, w | 0); hgt = Math.min(MAX, hgt | 0);
  const pr = program(name);
  gl.viewport(0, 0, w, hgt);
  gl.useProgram(pr.p);
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.enableVertexAttribArray(pr.aPos); gl.vertexAttribPointer(pr.aPos, 2, gl.FLOAT, false, 0, 0);
  gl.uniform2f(pr.uRes, w, hgt); gl.uniform1f(pr.uTime, time); gl.uniform1f(pr.uSeed, seed);
  gl.uniform1f(pr.uBreach, state.breach ? 1 : 0);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  ctx2d.drawImage(glCanvas, 0, MAX - hgt, w, hgt, 0, 0, ctx2d.canvas.width, ctx2d.canvas.height);
  return true;
}

// --------------------------------------------------------------------------
// Loop manager
// --------------------------------------------------------------------------
const SCALE = { high: 0.62, mid: 0.48, low: 0.36 }[tier];
const loops = [];
const MAX_ACTIVE = 2;

const io = new IntersectionObserver((entries) => {
  for (const e of entries) { const l = e.target._loop; if (l) l.ratio = e.isIntersecting ? e.intersectionRatio : 0; }
}, { threshold: [0, 0.1, 0.25, 0.4, 0.6, 0.8, 1] });

class Loop {
  constructor(el) {
    this.el = el; el._loop = this;
    this.scene = el.dataset.loop || 'smoke';
    this.seed = parseFloat(el.dataset.seed || Math.random().toFixed(3));
    this.t = this.seed * 7;
    this.ratio = 0; this.drawn = false; this.userPlay = false; this.force = el.hasAttribute('data-force');
    this.src = el.dataset.src && !saveData ? el.dataset.src : null;
    if (this.src) {
      this.video = h('video', { muted: true, playsinline: true, loop: true, preload: 'none', poster: el.dataset.poster || null, 'aria-hidden': 'true' });
      this.video.muted = true;
      this.src.split(',').forEach((s) => this.video.append(h('source', { src: s.trim(), type: s.trim().endsWith('.webm') ? 'video/webm' : 'video/mp4' })));
      this.video.addEventListener('error', () => this.fallback(), true);
      el.prepend(this.video);
    } else {
      this.canvas = h('canvas', { 'aria-hidden': 'true' });
      el.prepend(this.canvas);
      this.ctx = this.canvas.getContext('2d');
    }
    const btn = h('button', { class: 'loop-play', type: 'button', 'aria-pressed': 'false' }, '▶ PLAY LOOP');
    btn.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); this.userPlay = !this.userPlay; btn.setAttribute('aria-pressed', String(this.userPlay)); btn.textContent = this.userPlay ? '❚❚ PAUSE LOOP' : '▶ PLAY LOOP'; });
    el.append(btn);
    // Hover previews: only play while the parent tile is hovered or focused.
    this.hoverOnly = el.hasAttribute('data-hover'); this.hover = false;
    if (this.hoverOnly) {
      const host = el.closest('a, article') || el;
      const on = () => { this.hover = true; }, off = () => { this.hover = false; };
      host.addEventListener('pointerenter', on); host.addEventListener('pointerleave', off);
      host.addEventListener('focusin', on); host.addEventListener('focusout', off);
    }
    io.observe(el);
  }
  fallback() {
    if (this.canvas) return;
    this.video?.remove(); this.video = null; this.src = null;
    this.canvas = h('canvas', { 'aria-hidden': 'true' }); this.el.prepend(this.canvas); this.ctx = this.canvas.getContext('2d');
  }
  size() {
    const r = this.el.getBoundingClientRect();
    let w = Math.max(64, r.width * SCALE), hh = Math.max(64, r.height * SCALE);
    const k = Math.min(1, 900 / w, 900 / hh); w *= k; hh *= k;
    if (this.canvas.width !== (w | 0) || this.canvas.height !== (hh | 0)) { this.canvas.width = w | 0; this.canvas.height = hh | 0; }
  }
  draw() { this.size(); this.drawn = renderScene(this.scene, this.ctx, this.canvas.width, this.canvas.height, this.t, this.seed) !== false; }
  canPlay() { return (!state.reduced || this.userPlay) && !state.halted && !saveData && (!this.hoverOnly || this.hover); }
}

let paused = false;
function update(dt) {
  const visible = loops.filter((l) => (l.ratio >= 0.25 || (l.force && l.ratio > 0)) && l.canPlay());
  visible.sort((a, b) => (b.hover - a.hover) || (b.ratio - a.ratio));
  const active = new Set(visible.slice(0, MAX_ACTIVE));
  for (const l of loops) {
    const on = active.has(l);
    if (l.video) {
      if (on && l.video.paused) l.video.play().catch(() => {});
      else if (!on && !l.video.paused) l.video.pause();
      continue;
    }
    if (on) { l.t += dt; l.draw(); }
    else if (!l.drawn && l.ratio > 0) l.draw(); // poster frame: never a black box
  }
}
onFrame((y, dt) => { if (loops.length) update(dt); });
bus.addEventListener('breach', () => loops.forEach((l) => { if (l.canvas) l.draw(); }));
addEventListener('resize', () => loops.forEach((l) => { if (l.canvas && l.ratio > 0) l.draw(); }));

export function mountLoops(root = document) {
  $$('.loop', root).forEach((el) => { if (!el._loop) loops.push(new Loop(el)); });
}

// One-off still for cards and thumbnails.
export function still(canvas, scene, t = 3, seed = 0.3) {
  const ctx = canvas.getContext('2d');
  return renderScene(scene, ctx, canvas.width, canvas.height, t, seed);
}
