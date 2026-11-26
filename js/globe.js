// Security threat map: dotted globe, company sites, hostile intrusions and
// animated trace arcs. Nodes are real <button>s projected over the canvas, so
// hover, focus and keyboard all reveal the same readout.
import * as THREE from 'three';
import { state, bus, tier, $, h, onFrame, lerp, scramble, tick } from './core.js';
import { NODES } from './data.js';

const LAND = [ // [lat, lon, rLat, rLon] rough continental blobs
  [48, -102, 20, 30], [62, -110, 12, 35], [30, -95, 10, 14], [17, -95, 7, 9], [72, -42, 9, 18],
  [-12, -58, 20, 14], [-35, -66, 12, 7],
  [50, 14, 10, 18], [62, 20, 8, 14], [40, -4, 5, 6], [54, -3, 4, 3],
  [8, 18, 20, 20], [-15, 25, 16, 13], [26, 12, 8, 22],
  [52, 85, 16, 50], [64, 110, 10, 45], [32, 105, 12, 20], [22, 79, 9, 8], [28, 50, 8, 12],
  [10, 104, 8, 8], [-2, 115, 6, 14], [36, 138, 5, 4], [43, 143, 3, 3],
  [-25, 134, 11, 17], [-42, 172, 5, 3],
];
function isLand(lat, lon) {
  for (const [a, b, ra, rb] of LAND) {
    let dl = lon - b; if (dl > 180) dl -= 360; if (dl < -180) dl += 360;
    const v = ((lat - a) / ra) ** 2 + (dl / rb) ** 2;
    if (v < 1 + Math.sin(lat * 0.7 + lon * 0.5) * 0.18) return true;
  }
  return false;
}
const toVec = (lat, lon, r = 1) => {
  const phi = (90 - lat) * Math.PI / 180, th = (lon + 180) * Math.PI / 180;
  return new THREE.Vector3(-r * Math.sin(phi) * Math.cos(th), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(th));
};

const dotVS = `
uniform float uPx; uniform float uBreach; attribute float aLand; varying float vA; varying vec3 vC;
void main(){
  vec4 mv = modelViewMatrix*vec4(position, 1.);
  vec3 n = normalize((modelMatrix*vec4(position,0.)).xyz);
  float facing = dot(n, normalize(cameraPosition));
  gl_Position = projectionMatrix*mv;
  gl_PointSize = uPx*(aLand > .5 ? 2.2 : 1.3);
  vA = (aLand > .5 ? .95 : .16)*smoothstep(-.15, .35, facing);
  vC = mix(mix(vec3(.9,.13,.17), vec3(.48,.04,.06), 1.-aLand), vec3(.62,.71,1.), uBreach);
}`;
const dotFS = `varying float vA; varying vec3 vC; void main(){ vec2 c = gl_PointCoord-.5; if (dot(c,c) > .25) discard; gl_FragColor = vec4(vC, vA); }`;
const arcVS = `attribute float aT; varying float vT; void main(){ vT = aT; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`;
const arcFS = `
uniform float uTime; uniform float uOff; uniform vec3 uColor; varying float vT;
void main(){ float head = fract(uTime*.35 + uOff); float d = head - vT; float pulse = smoothstep(.18, 0., d)*step(0., d);
  gl_FragColor = vec4(uColor, .14 + pulse*.95); }`;

export function initGlobe() {
  const root = $('.threat'); const canvas = $('canvas', root);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  const px = Math.min(1.5, devicePixelRatio || 1); renderer.setPixelRatio(px);
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(32, 1, 0.1, 100); cam.position.set(0, 0.35, 4.6); cam.lookAt(0, 0, 0);
  const globe = new THREE.Group(); scene.add(globe);

  // Fibonacci dots
  const N = { high: 22000, mid: 14000, low: 8000 }[tier];
  const pos = new Float32Array(N * 3), land = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const y = 1 - (i / (N - 1)) * 2, r = Math.sqrt(1 - y * y), th = i * Math.PI * (3 - Math.sqrt(5));
    const x = Math.cos(th) * r, z = Math.sin(th) * r;
    pos.set([x, y, z], i * 3);
    const lat = Math.asin(y) * 180 / Math.PI; let lon = Math.atan2(z, -x) * 180 / Math.PI - 180; if (lon < -180) lon += 360;
    land[i] = isLand(lat, lon) ? 1 : 0;
  }
  const dg = new THREE.BufferGeometry();
  dg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); dg.setAttribute('aLand', new THREE.BufferAttribute(land, 1));
  const uBreach = { value: 0 };
  globe.add(new THREE.Points(dg, new THREE.ShaderMaterial({ vertexShader: dotVS, fragmentShader: dotFS, transparent: true, depthWrite: false, uniforms: { uPx: { value: px }, uBreach } })));
  // Occluder + atmosphere ring
  globe.add(new THREE.Mesh(new THREE.SphereGeometry(0.985, 48, 32), new THREE.MeshBasicMaterial({ color: 0x050505 })));
  const ringMat = new THREE.LineBasicMaterial({ color: 0xe6202a, transparent: true, opacity: 0.5 });
  const ringPts = []; for (let i = 0; i <= 128; i++) { const a = (i / 128) * Math.PI * 2; ringPts.push(new THREE.Vector3(Math.cos(a) * 1.18, 0, Math.sin(a) * 1.18)); }
  const orbit = new THREE.Line(new THREE.BufferGeometry().setFromPoints(ringPts), ringMat); orbit.rotation.set(0.45, 0, 0.25); scene.add(orbit);
  const sat = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffd2cf })); orbit.add(sat);

  // Arcs
  const uTime = { value: 0 };
  const assets = NODES.filter((n) => n.kind === 'asset'), hostiles = NODES.filter((n) => n.kind === 'hostile');
  const pairs = [];
  assets.forEach((a, i) => { if (i) pairs.push([assets[0], a, 0xe6202a]); });
  pairs.push([assets[1], assets[2], 0xe6202a]);
  hostiles.forEach((hn, i) => { pairs.push([hn, assets[i % 2 === 0 ? 3 : 1], 0x9fb4ff]); pairs.push([hn, assets[4], 0x9fb4ff]); });
  const arcMats = [];
  pairs.forEach(([a, b, col], i) => {
    const va = toVec(a.lat, a.lon), vb = toVec(b.lat, b.lon);
    const mid = va.clone().add(vb).multiplyScalar(0.5); const lift = 1 + va.distanceTo(vb) * 0.38; mid.normalize().multiplyScalar(lift);
    const curve = new THREE.QuadraticBezierCurve3(va, mid, vb); const pts = curve.getPoints(80);
    const g = new THREE.BufferGeometry().setFromPoints(pts);
    g.setAttribute('aT', new THREE.BufferAttribute(new Float32Array(pts.map((_, k) => k / 80)), 1));
    const m = new THREE.ShaderMaterial({ vertexShader: arcVS, fragmentShader: arcFS, transparent: true, depthWrite: false,
      uniforms: { uTime, uOff: { value: i * 0.137 }, uColor: { value: new THREE.Color(col) } } });
    m.userData.base = new THREE.Color(col); arcMats.push(m);
    globe.add(new THREE.Line(g, m));
  });
  bus.addEventListener('breach', () => { uBreach.value = state.breach ? 1 : 0; ringMat.color.set(state.breach ? 0x9fb4ff : 0xe6202a); arcMats.forEach((m) => m.uniforms.uColor.value.copy(state.breach ? new THREE.Color(0x9fb4ff) : m.userData.base)); });

  // Node buttons + readout
  const layer = $('.threat-nodes', root);
  const readout = h('div', { class: 'readout panel', 'aria-live': 'polite' });
  root.append(readout);
  let hover = null, focusRot = null;
  const nodes = NODES.map((n) => {
    const b = h('button', { class: `tnode ${n.kind}`, type: 'button', 'aria-label': `${n.name}: ${n.level}` });
    layer.append(b);
    const show = () => { hover = n; tick(2600, 0.02);
      readout.innerHTML = `<div class="panel-h"><span>${n.kind === 'hostile' ? 'THREAT' : 'ASSET'}_${n.id.toUpperCase()}</span><span>${n.lat.toFixed(2)}, ${n.lon.toFixed(2)}</span></div>
        <div class="panel-b"><div class="row"><span>Site</span><span class="t1">${n.name}</span></div><div class="row"><span>Level</span><span class="${n.kind === 'hostile' ? 'warn' : 'ok'}">${n.level}</span></div>
        <div class="row"><span>Load</span><span>${n.load}%</span></div><p style="margin:8px 0 0;text-transform:none;letter-spacing:0;font-family:var(--f-body);font-size:13px;color:#cfcfd3">${n.detail}</p></div>`;
      scramble(readout.querySelector('.t1'), n.name, 300);
      readout.classList.add('on'); };
    const hide = () => { if (hover === n) { hover = null; readout.classList.remove('on'); } };
    b.addEventListener('pointerenter', show); b.addEventListener('focus', show);
    b.addEventListener('pointerleave', hide); b.addEventListener('blur', hide);
    return { n, b, v: toVec(n.lat, n.lon, 1.01) };
  });
  // Side list: focuses the globe on a node
  const list = $('#node-list');
  if (list) list.innerHTML = NODES.map((n) => `<li><button type="button" data-id="${n.id}"><span>${n.name}</span><span class="${n.kind === 'hostile' ? 'warn' : 'ok'}">${n.level}</span></button></li>`).join('');
  list?.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-id]'); if (!btn) return;
    const nd = nodes.find((x) => x.n.id === btn.dataset.id);
    focusRot = -((nd.n.lon + 90) * Math.PI / 180);
    setTimeout(() => nd.b.focus(), 700);
  });

  const resize = () => { const w = root.clientWidth, hh = canvas.clientHeight || root.clientHeight; renderer.setSize(w, hh, false); cam.aspect = w / hh; const wide = cam.aspect > 1.2; cam.position.z = wide ? 5.0 : 6.6; globe.position.x = orbitX = wide ? 0.95 : 0; orbit.position.x = orbitX; cam.updateProjectionMatrix(); };
  let orbitX = 0;
  resize(); addEventListener('resize', resize);

  // Drag to spin
  let drag = false, sx = 0, rotY = -2.1, vel = 0, tilt = 0.32;
  canvas.addEventListener('pointerdown', (e) => { drag = true; sx = e.clientX; canvas.setPointerCapture(e.pointerId); focusRot = null; });
  canvas.addEventListener('pointermove', (e) => { if (!drag) return; const d = (e.clientX - sx) * 0.006; sx = e.clientX; rotY += d; vel = d; });
  const up = () => (drag = false); canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);

  let visible = true; new IntersectionObserver(([e]) => (visible = e.isIntersecting)).observe(root);
  const v = new THREE.Vector3(), camDir = new THREE.Vector3();
  let t = 0;
  onFrame((y, dt) => {
    if (!visible) return;
    const moving = !state.reduced && !state.halted;
    if (moving) t += dt;
    uTime.value = t;
    if (focusRot !== null) { let d = focusRot - rotY; d = Math.atan2(Math.sin(d), Math.cos(d)); rotY += d * 0.08; if (Math.abs(d) < 0.002) focusRot = null; }
    else if (!drag && !hover && moving) { vel *= 0.94; rotY += vel + dt * 0.08; }
    globe.rotation.set(tilt, rotY, 0);
    sat.position.set(Math.cos(t * 0.4) * 1.18, 0, Math.sin(t * 0.4) * 1.18);
    renderer.render(scene, cam);
    const w = canvas.clientWidth, hh = canvas.clientHeight, off = canvas.offsetTop;
    camDir.copy(cam.position).normalize();
    nodes.forEach((nd) => {
      v.copy(nd.v).applyMatrix4(globe.matrixWorld);
      const facing = v.clone().normalize().dot(camDir);
      nd.b.hidden = facing < 0.15;
      v.project(cam);
      const x = (v.x * 0.5 + 0.5) * w, yy = (-v.y * 0.5 + 0.5) * hh + off;
      nd.b.style.transform = `translate(${x}px, ${yy}px)`;
      if (hover === nd.n) {
        const rx = Math.min(w - 290, x + 22), ry = Math.max(80, yy - 60);
        readout.style.left = `${rx}px`; readout.style.top = `${ry}px`;
      }
    });
  });
}
