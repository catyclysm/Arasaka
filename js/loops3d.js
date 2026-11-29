// 3D "footage" loops rendered with Three.js through one shared offscreen renderer,
// then copied into each loop's 2D canvas (same pipeline as the shader loops).
//   banking       — an Arasaka Bank card floating over a live circuit board
//   manufacturing — an isometric wireframe plant with glowing red pipe runs
//   aerospace     — low orbit: planet limb and a ring station
import * as THREE from 'three';

const MAX = 1024;
let renderer = null;
function getRenderer() {
  if (renderer) return renderer;
  const c = document.createElement('canvas'); c.width = c.height = MAX;
  renderer = new THREE.WebGLRenderer({ canvas: c, antialias: true, alpha: false, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1); renderer.setSize(MAX, MAX, false);
  renderer.setClearColor(0x040203, 1);
  return renderer;
}

const RED = 0xe6202a, DEEP = 0x7a0a10;

// ------------------------------------------------------------------ helpers
const rnd = (() => { let s = 7; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
function softDot() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
}
// Manhattan polyline on the XZ plane
function trace(x, z, steps, len) {
  const pts = [new THREE.Vector3(x, 0, z)];
  let dir = rnd() < 0.5 ? 0 : 1;
  for (let i = 0; i < steps; i++) {
    const L = (0.4 + rnd() * len) * (rnd() < 0.5 ? -1 : 1);
    if (dir) z += L; else x += L;
    if (rnd() < 0.35) { const k = (0.2 + rnd() * 0.4) * Math.sign(L); if (dir) x += k; else z += k; } // 45° jog
    pts.push(new THREE.Vector3(x, 0, z)); dir = 1 - dir;
  }
  return pts;
}
function polyLen(pts) { let L = 0; for (let i = 1; i < pts.length; i++) L += pts[i].distanceTo(pts[i - 1]); return L; }
function pointAt(pts, u, out) {
  let L = polyLen(pts) * u;
  for (let i = 1; i < pts.length; i++) { const s = pts[i].distanceTo(pts[i - 1]); if (L <= s) return out.lerpVectors(pts[i - 1], pts[i], L / s); L -= s; }
  return out.copy(pts[pts.length - 1]);
}

// ------------------------------------------------------------------ BANKING
function cardTexture() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 640; const x = c.getContext('2d');
  const bg = x.createLinearGradient(0, 0, 1024, 640); bg.addColorStop(0, '#12060a'); bg.addColorStop(0.6, '#1c070b'); bg.addColorStop(1, '#09040a');
  x.fillStyle = bg; x.fillRect(0, 0, 1024, 640);
  // holographic filaments
  x.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 60; i++) {
    x.strokeStyle = `rgba(${200 + rnd() * 55},${20 + rnd() * 40},${40 + rnd() * 60},${0.05 + rnd() * 0.18})`;
    x.lineWidth = 1 + rnd() * 2.5;
    x.beginPath(); const y0 = 120 + rnd() * 120;
    x.moveTo(380 + rnd() * 60, y0);
    x.bezierCurveTo(520, y0 - 120 + rnd() * 80, 650, 80 + rnd() * 140, 720 + rnd() * 120, 120 + rnd() * 80);
    x.stroke();
  }
  x.globalCompositeOperation = 'source-over';
  // chip
  x.fillStyle = '#b9b2b0'; x.fillRect(110, 230, 150, 112);
  x.strokeStyle = '#5d5350'; x.lineWidth = 4;
  [[110, 268, 260, 268], [110, 304, 260, 304], [175, 230, 175, 342], [200, 268, 200, 304]].forEach(([a, b, cc, d]) => { x.beginPath(); x.moveTo(a, b); x.lineTo(cc, d); x.stroke(); });
  // type
  x.fillStyle = '#ff3a44'; x.shadowColor = '#e6202a'; x.shadowBlur = 18;
  x.font = '700 40px "JetBrains Mono", monospace'; x.fillText('ARASAKA BANK', 110, 110);
  x.font = '600 66px "JetBrains Mono", monospace'; x.fillText('4077 1915 ARSK 2077', 110, 450);
  x.font = '500 30px "JetBrains Mono", monospace'; x.fillText('EXECUTIVE // CLASS A', 110, 530); x.fillText('VALID 11/85', 110, 575);
  x.shadowBlur = 0;
  // emblem
  x.strokeStyle = '#ff3a44'; x.fillStyle = '#ff3a44'; x.lineWidth = 9;
  x.beginPath(); x.arc(860, 120, 62, 0, Math.PI * 2); x.stroke();
  [[860, 95, 17], [833, 122, 15], [887, 122, 15]].forEach(([a, b, r]) => { x.beginPath(); x.arc(a, b, r, 0, Math.PI * 2); x.fill(); });
  x.fillRect(855, 110, 10, 58);
  // network rings
  x.globalAlpha = 0.85; x.fillStyle = '#e6202a'; x.beginPath(); x.arc(840, 540, 54, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#7a0a10'; x.beginPath(); x.arc(900, 540, 54, 0, Math.PI * 2); x.fill(); x.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function roundRect(w, h, r) {
  const s = new THREE.Shape(); const x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s;
}
function banking() {
  const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(0x040203, 0.07);
  const cam = new THREE.PerspectiveCamera(34, 1, 0.1, 60);
  const dot = softDot();
  // Board traces
  const traces = [];
  const segs = [];
  for (let i = 0; i < 70; i++) {
    const a = rnd() * Math.PI * 2, r = 1.1 + rnd() * 0.6;
    const pts = trace(Math.cos(a) * r * 1.4, Math.sin(a) * r, 3 + ((rnd() * 4) | 0), 2.2);
    traces.push(pts);
    for (let k = 1; k < pts.length; k++) segs.push(pts[k - 1], pts[k]);
  }
  const lineGeo = new THREE.BufferGeometry().setFromPoints(segs);
  scene.add(new THREE.LineSegments(lineGeo, new THREE.LineBasicMaterial({ color: DEEP, transparent: true, opacity: 0.9 })));
  const lineGeo2 = lineGeo.clone(); lineGeo2.translate(0, 0.004, 0);
  scene.add(new THREE.LineSegments(lineGeo2, new THREE.LineBasicMaterial({ color: RED, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending })));
  // Pads + chips
  const padGeo = new THREE.BoxGeometry(0.16, 0.04, 0.1);
  const pads = new THREE.InstancedMesh(padGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }), traces.length);
  const m4 = new THREE.Matrix4(), col = new THREE.Color();
  traces.forEach((pts, i) => {
    const e = pts[pts.length - 1]; m4.makeTranslation(e.x, 0.02, e.z); pads.setMatrixAt(i, m4);
    col.set(rnd() < 0.3 ? 0xff4b5a : rnd() < 0.5 ? 0x9c0f1a : 0x4a0a14); pads.setColorAt(i, col);
  });
  scene.add(pads);
  for (let i = 0; i < 40; i++) {
    const w = 0.2 + rnd() * 0.5, d = 0.2 + rnd() * 0.4;
    const g = new THREE.BoxGeometry(w, 0.06, d);
    const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x0c0507 }));
    const a = rnd() * Math.PI * 2, r = 1.6 + rnd() * 4;
    mesh.position.set(Math.cos(a) * r * 1.3, 0.03, Math.sin(a) * r);
    scene.add(mesh);
    const ed = new THREE.LineSegments(new THREE.EdgesGeometry(g), new THREE.LineBasicMaterial({ color: rnd() < 0.2 ? RED : DEEP, transparent: true, opacity: 0.8 }));
    ed.position.copy(mesh.position); scene.add(ed);
  }
  // Pulses along traces
  const P = 46;
  const pulseGeo = new THREE.BufferGeometry(); pulseGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P * 3), 3));
  const pulses = new THREE.Points(pulseGeo, new THREE.PointsMaterial({ color: 0xff5a64, size: 0.18, map: dot, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  scene.add(pulses);
  const pulseMeta = Array.from({ length: P }, (_, i) => ({ tr: traces[i % traces.length], off: rnd(), sp: 0.12 + rnd() * 0.18 }));
  // Card
  const card = new THREE.Group();
  const cg = new THREE.ExtrudeGeometry(roundRect(2.6, 1.62, 0.12), { depth: 0.04, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2 });
  cg.translate(0, 0, -0.02);
  const tex = cardTexture();
  const faceGeo = new THREE.ShapeGeometry(roundRect(2.56, 1.58, 0.11));
  const pos = faceGeo.attributes.position, uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) { uvs[i * 2] = pos.getX(i) / 2.56 + 0.5; uvs[i * 2 + 1] = pos.getY(i) / 1.58 + 0.5; }
  faceGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  card.add(new THREE.Mesh(cg, new THREE.MeshBasicMaterial({ color: 0x0d0508 })));
  const face = new THREE.Mesh(faceGeo, new THREE.MeshBasicMaterial({ map: tex })); face.position.z = 0.031; card.add(face);
  card.add(new THREE.LineSegments(new THREE.EdgesGeometry(cg, 30), new THREE.LineBasicMaterial({ color: 0xff6a72, transparent: true, opacity: 0.95 })));
  // Light sweep across the face
  const sweepMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = position.xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform float uT; varying vec2 vUv; void main(){ float x = vUv.x + vUv.y*.6; float s = exp(-pow((x - (fract(uT*.12)*6. - 3.))*3., 2.)); gl_FragColor = vec4(vec3(1.,.45,.5)*s*.35, 1.); }',
  });
  const sweep = new THREE.Mesh(faceGeo, sweepMat); sweep.position.z = 0.033; card.add(sweep);
  card.rotation.x = -Math.PI / 2 + 0.12; card.position.set(0, 0.55, 0);
  scene.add(card);
  // Glow under the card
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: RED, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
  glow.scale.set(4.6, 3.2, 1); glow.position.set(0, 0.05, 0); scene.add(glow);
  // Foreground bokeh
  const B = 26, bg = new THREE.BufferGeometry(), bp = new Float32Array(B * 3);
  for (let i = 0; i < B; i++) { bp[i * 3] = (rnd() - 0.5) * 9; bp[i * 3 + 1] = 0.4 + rnd() * 1.2; bp[i * 3 + 2] = 2 + rnd() * 3; }
  bg.setAttribute('position', new THREE.BufferAttribute(bp, 3));
  scene.add(new THREE.Points(bg, new THREE.PointsMaterial({ color: 0xc81a3c, size: 0.7, map: dot, transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending })));
  const v = new THREE.Vector3();
  return {
    scene, cam,
    update(t, aspect) {
      cam.aspect = aspect; cam.fov = aspect < 1 ? 50 : 34; cam.updateProjectionMatrix();
      const a = 0.55 + Math.sin(t * 0.11) * 0.22;
      cam.position.set(Math.sin(a) * 5.2, 4.1 + Math.sin(t * 0.07) * 0.3, Math.cos(a) * 5.2);
      cam.lookAt(0, 0.35, 0);
      card.position.y = 0.55 + Math.sin(t * 0.9) * 0.06;
      card.rotation.z = Math.sin(t * 0.35) * 0.08; card.rotation.y = Math.sin(t * 0.5) * 0.05;
      sweepMat.uniforms.uT.value = t;
      const arr = pulseGeo.attributes.position.array;
      pulseMeta.forEach((p, i) => { pointAt(p.tr, 1 - ((p.off + t * p.sp) % 1), v); arr[i * 3] = v.x; arr[i * 3 + 1] = 0.03; arr[i * 3 + 2] = v.z; });
      pulseGeo.attributes.position.needsUpdate = true;
    },
  };
}

// ------------------------------------------------------------------ MANUFACTURING
function pipePath(pts, r = 0.35) {
  const path = new THREE.CurvePath();
  let prev = pts[0].clone();
  for (let i = 1; i < pts.length - 1; i++) {
    const a = pts[i - 1], b = pts[i], c = pts[i + 1];
    const inD = b.clone().sub(a).normalize(), outD = c.clone().sub(b).normalize();
    const p1 = b.clone().addScaledVector(inD, -r), p2 = b.clone().addScaledVector(outD, r);
    path.add(new THREE.LineCurve3(prev, p1));
    path.add(new THREE.QuadraticBezierCurve3(p1, b.clone(), p2));
    prev = p2;
  }
  path.add(new THREE.LineCurve3(prev, pts[pts.length - 1].clone()));
  return path;
}
function manufacturing() {
  const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(0x030203, 0.045);
  const cam = new THREE.PerspectiveCamera(32, 1, 0.1, 80);
  const wire = new THREE.LineBasicMaterial({ color: 0x6b4a4e, transparent: true, opacity: 0.55 });
  const wireHot = new THREE.LineBasicMaterial({ color: 0xb02a34, transparent: true, opacity: 0.6 });
  const ghost = new THREE.MeshBasicMaterial({ color: 0x0a0608, transparent: true, opacity: 0.55, depthWrite: false });
  const addWire = (geo, x, y, z, hot = false) => {
    const m = new THREE.Mesh(geo, ghost); m.position.set(x, y, z); scene.add(m);
    const e = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 12), hot ? wireHot : wire); e.position.set(x, y, z); scene.add(e);
    const w = new THREE.LineSegments(new THREE.WireframeGeometry(geo), new THREE.LineBasicMaterial({ color: 0x3a2428, transparent: true, opacity: 0.18 }));
    w.position.set(x, y, z); scene.add(w);
  };
  // Floor grid
  const grid = new THREE.GridHelper(40, 80, 0x3a1418, 0x1a0b0d); scene.add(grid);
  // Tanks, columns, buildings
  const tanks = [[-3, -2, 0.7, 2.6], [-1.6, -2.4, 0.55, 3.2], [2.4, -1.2, 0.6, 2.2], [3.8, 2.2, 0.5, 2.8], [-4.5, 2.5, 0.8, 2]];
  tanks.forEach(([x, z, r, hh], i) => {
    addWire(new THREE.CylinderGeometry(r, r, hh, 24, 6), x, hh / 2, z, i % 2 === 0);
    addWire(new THREE.CylinderGeometry(r * 0.5, r, 0.5, 24, 1), x, hh + 0.25, z);
    for (let k = 1; k < 4; k++) { const ring = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.TorusGeometry(r * 1.03, 0.03, 4, 32)), wireHot); ring.rotation.x = Math.PI / 2; ring.position.set(x, (hh / 4) * k, z); scene.add(ring); }
  });
  [[0.5, 1.5, 2.6, 1.2, 1.8], [-0.8, 3.4, 2, 0.9, 1.4], [4.6, -2.6, 1.8, 1.4, 1.6], [-5.2, -0.6, 1.4, 1.8, 2.2], [1.8, 4.2, 2.6, 1, 2]].forEach(([x, z, w, hh, d]) => addWire(new THREE.BoxGeometry(w, hh, d, 3, 2, 3), x, hh / 2, z));
  // Racks of small boxes (machinery)
  for (let i = 0; i < 26; i++) { const s = 0.25 + rnd() * 0.4; addWire(new THREE.BoxGeometry(s, s * 0.8, s), (rnd() - 0.5) * 14, s * 0.4, (rnd() - 0.5) * 12); }
  // Glowing pipe runs
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const runs = [
    [V(-3, 2.2, -2), V(-3, 2.2, -0.4), V(-0.6, 2.2, -0.4), V(-0.6, 0.6, -0.4), V(3.5, 0.6, -0.4), V(3.5, 0.6, 3), V(6, 0.6, 3)],
    [V(-1.6, 1.4, -2.4), V(-1.6, 1.4, 1), V(1.2, 1.4, 1), V(1.2, 0.35, 1), V(1.2, 0.35, 5)],
    [V(2.4, 1.8, -1.2), V(2.4, 3, -1.2), V(-2.2, 3, -1.2), V(-2.2, 3, 2.6), V(-4.5, 3, 2.6), V(-4.5, 1.2, 2.6)],
    [V(-7, 0.4, -1.6), V(-3.6, 0.4, -1.6), V(-3.6, 0.4, 4), V(3.8, 0.4, 4), V(3.8, 2, 4), V(3.8, 2, 2.2)],
    [V(6, 1.2, -4), V(4.6, 1.2, -4), V(4.6, 1.2, -1.2), V(2.4, 1.2, -1.2)],
  ];
  const pipeMats = [];
  runs.forEach((pts, i) => {
    const path = pipePath(pts);
    const len = path.getLength();
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uT: { value: 0 }, uLen: { value: len }, uOff: { value: i * 0.37 } },
      vertexShader: 'varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ vUv = uv; vec4 mv = modelViewMatrix*vec4(position,1.); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }',
      fragmentShader: `uniform float uT; uniform float uLen; uniform float uOff; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
        void main(){ float rim = pow(1. - abs(dot(vN, vV)), 1.6);
          float s = vUv.x*uLen;
          float flow = pow(.5 + .5*sin(s*2.2 - uT*3.2 + uOff*20.), 6.);
          vec3 base = vec3(.9,.1,.14); vec3 hot = vec3(1.,.62,.48);
          vec3 c = base*(.35 + rim*1.1) + hot*flow*.55;
          gl_FragColor = vec4(c, .55 + rim*.45); }`,
    });
    pipeMats.push(mat);
    scene.add(new THREE.Mesh(new THREE.TubeGeometry(path, Math.ceil(len * 14), 0.075, 12), mat));
    const halo = new THREE.Mesh(new THREE.TubeGeometry(path, Math.ceil(len * 8), 0.2, 10), new THREE.MeshBasicMaterial({ color: 0xe6202a, transparent: true, opacity: 0.07, blending: THREE.AdditiveBlending, depthWrite: false }));
    scene.add(halo);
    // Flanges at the corners
    pts.slice(1, -1).forEach((p) => { const f = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 12)), wireHot); f.position.copy(p); scene.add(f); });
  });
  // Floating spec panels (thin outlined planes)
  for (let i = 0; i < 5; i++) {
    const g = new THREE.PlaneGeometry(0.9 + rnd() * 0.6, 0.3 + rnd() * 0.3);
    const e = new THREE.LineSegments(new THREE.EdgesGeometry(g), new THREE.LineBasicMaterial({ color: RED, transparent: true, opacity: 0.55 }));
    e.position.set((rnd() - 0.5) * 8, 3 + rnd() * 1.5, (rnd() - 0.5) * 6); e.rotation.y = 0.6; scene.add(e);
  }
  return {
    scene, cam,
    update(t, aspect) {
      cam.aspect = aspect; cam.fov = aspect < 1 ? 48 : 32; cam.updateProjectionMatrix();
      const a = 0.7 + t * 0.035;
      cam.position.set(Math.sin(a) * 10.5, 6.6 + Math.sin(t * 0.09) * 0.6, Math.cos(a) * 10.5);
      cam.lookAt(0, 1.1, 0);
      pipeMats.forEach((m) => { m.uniforms.uT.value = t; });
    },
  };
}

// ------------------------------------------------------------------ AEROSPACE
// Low orbit (after the reference still): a planet limb with a burning atmosphere
// and a ring station turning on its spindle.
const NOISE = `
float h3(vec3 p){ p = fract(p*.3183099 + .1); p *= 17.; return fract(p.x*p.y*p.z*(p.x + p.y + p.z)); }
float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3. - 2.*f);
  return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fbm3(vec3 p){ float v = 0., a = .5; for (int i = 0; i < 5; i++){ v += a*n3(p); p *= 2.07; a *= .5; } return v; }`;

function aerospace() {
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(40, 1, 0.1, 300);
  const dot = softDot();
  const SUN = new THREE.Vector3(0.9, 0.35, 0.45).normalize();

  // Stars + a faint violet-red galactic band
  const N = 2600, sp = new Float32Array(N * 3), sc = new Float32Array(N * 3);
  const tmp = new THREE.Vector3(), cA = new THREE.Color(0xffe4e6), cB = new THREE.Color(0xff5a6e), cC = new THREE.Color(0x8a6cff);
  for (let i = 0; i < N; i++) {
    const band = i < 1100;
    let x = rnd() * 2 - 1, y = rnd() * 2 - 1, z = -rnd();
    if (band) { const t = rnd() * 2 - 1; x = t; y = -0.35 * t + (rnd() - 0.5) * 0.22 * (1 - Math.abs(t)) + 0.05; z = -0.9; }
    tmp.set(x, y, z).normalize().multiplyScalar(120); sp.set([tmp.x, tmp.y, tmp.z], i * 3);
    const c = band ? (rnd() < 0.5 ? cB : cC) : (rnd() < 0.85 ? cA : cB);
    const k = band ? 0.25 + rnd() * 0.35 : 0.4 + rnd() * 0.6;
    sc.set([c.r * k, c.g * k, c.b * k], i * 3);
  }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setAttribute('color', new THREE.BufferAttribute(sc, 3));
  scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ size: 0.6, map: dot, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })));

  // Planet: dark night side, crimson day side, city lights, hard bright limb
  const planetU = { uT: { value: 0 }, uSun: { value: SUN } };
  const planet = new THREE.Mesh(new THREE.SphereGeometry(9, 96, 64), new THREE.ShaderMaterial({
    uniforms: planetU,
    vertexShader: 'varying vec3 vN; varying vec3 vP; varying vec3 vV; void main(){ vN = normalize(normalMatrix*normal); vP = position; vec4 mv = modelViewMatrix*vec4(position,1.); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }',
    fragmentShader: NOISE + `
      uniform float uT; uniform vec3 uSun; varying vec3 vN; varying vec3 vP; varying vec3 vV;
      void main(){
        vec3 p = normalize(vP);
        float ca = cos(uT*.01), sa = sin(uT*.01); p.xz = mat2(ca, -sa, sa, ca)*p.xz;
        float land = smoothstep(.48, .56, fbm3(p*3.2));
        float cloud = smoothstep(.55, .8, fbm3(p*6. + vec3(uT*.006, 0., 0.)));
        float day = clamp(dot(vN, uSun)*1.4 + .15, 0., 1.);
        vec3 ocean = vec3(.05, .006, .012), ground = vec3(.32, .04, .06);
        vec3 col = (mix(ocean, ground, land)*day + vec3(.9, .35, .4)*cloud*day*.4)*.38;
        float city = step(.72, fbm3(p*40.))*land*(1. - smoothstep(0., .25, day));
        col += vec3(1., .25, .3)*city*.9;
        float rim = pow(1. - max(dot(vN, vV), 0.), 2.2);
        col += mix(vec3(.95, .14, .22), vec3(1., .82, .84), rim*rim)*rim*(.6 + day*2.4);
        gl_FragColor = vec4(col, 1.);
      }`,
  }));
  planet.position.set(-12.5, -3.2, -16);
  scene.add(planet);
  const atmo = new THREE.Mesh(new THREE.SphereGeometry(9.45, 96, 64), new THREE.ShaderMaterial({
    uniforms: { uSun: { value: SUN } }, side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vN = normalize(normalMatrix*normal); vec4 mv = modelViewMatrix*vec4(position,1.); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }',
    fragmentShader: 'uniform vec3 uSun; varying vec3 vN; varying vec3 vV; void main(){ float f = pow(1. - abs(dot(vN, vV)), 3.); float lit = clamp(dot(-vN, uSun)*.7 + .45, 0., 1.); gl_FragColor = vec4(mix(vec3(1.,.15,.25), vec3(1.,.75,.8), f)*f*lit*2.6, f); }',
  }));
  atmo.position.copy(planet.position);
  scene.add(atmo);

  // Lights for the hard-surface objects
  scene.add(new THREE.AmbientLight(0x2a0a10, 1.2));
  const sun = new THREE.DirectionalLight(0xffd6d8, 2.6); sun.position.copy(SUN).multiplyScalar(20); scene.add(sun);
  const rimL = new THREE.DirectionalLight(0xff2a40, 1.6); rimL.position.set(-10, -2, -6); scene.add(rimL);
  const hull = new THREE.MeshStandardMaterial({ color: 0x1a1416, metalness: 0.7, roughness: 0.38 });
  const pale = new THREE.MeshStandardMaterial({ color: 0x8c8486, metalness: 0.3, roughness: 0.55 });
  const edge = new THREE.LineBasicMaterial({ color: RED, transparent: true, opacity: 0.35 });
  const withEdges = (mesh) => { mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry, 25), edge)); return mesh; };

  // Ring station: spindle, two stacked habitat rings with light strips, solar wings, dish
  const station = new THREE.Group(), spin = new THREE.Group();
  station.add(spin);
  const spindle = withEdges(new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 4.2, 20), hull)); spindle.position.y = -1.3; spin.add(spindle);
  [[-3.1, 0.24], [-2.1, 0.2], [-0.6, 0.18], [0.5, 0.3]].forEach(([y, r]) => { const c = withEdges(new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.28, 20), hull)); c.position.y = y; spin.add(c); });
  const stripMats = [];
  [[0.55, 1.35], [0.2, 1.15], [-0.15, 0.85]].forEach(([y, R], i) => {
    const ring = withEdges(new THREE.Mesh(new THREE.TorusGeometry(R, 0.09, 12, 96), hull)); ring.rotation.x = Math.PI / 2; ring.position.y = y; spin.add(ring);
    const sm = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: { value: 0 }, uK: { value: i * 1.7 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'uniform float uT; uniform float uK; varying vec2 vUv; void main(){ float seg = step(.35, fract(vUv.x*48.)); float tw = .65 + .35*sin(vUv.x*90. + uT*2. + uK); vec3 c = mix(vec3(1.,.16,.28), vec3(.75,.55,1.), step(.82, fract(vUv.x*12. + uK))); gl_FragColor = vec4(c*seg*tw*2.4, 1.); }',
    });
    stripMats.push(sm);
    const strip = new THREE.Mesh(new THREE.TorusGeometry(R + 0.075, 0.022, 6, 160), sm); strip.rotation.x = Math.PI / 2; strip.position.y = y; spin.add(strip);
    const strip2 = new THREE.Mesh(new THREE.TorusGeometry(R - 0.075, 0.016, 6, 160), sm); strip2.rotation.x = Math.PI / 2; strip2.position.y = y + 0.05; spin.add(strip2);
  });
  for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; const s = withEdges(new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.04, 0.05), hull)); s.position.set(Math.cos(a) * 0.65, 0.2, Math.sin(a) * 0.65); s.rotation.y = -a; spin.add(s); }
  // Fixed (non-spinning) solar wings + dish on the upper mast
  const mast = withEdges(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 10), hull)); mast.position.set(0.2, 1.9, 0); mast.rotation.z = -0.25; station.add(mast);
  const panelMat = new THREE.MeshStandardMaterial({ color: 0x120a10, metalness: 0.4, roughness: 0.3, emissive: 0x2a0610, emissiveIntensity: 0.6 });
  for (let k = 0; k < 6; k++) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.02, 0.32), panelMat); p.add(new THREE.LineSegments(new THREE.EdgesGeometry(p.geometry), new THREE.LineBasicMaterial({ color: 0xff4a5c, transparent: true, opacity: 0.55 })));
    p.position.set(1.7, 2.2 + k * 0.24, -0.2); p.rotation.set(0.15, 0.2, -0.32); station.add(p);
  }
  const dish = withEdges(new THREE.Mesh(new THREE.SphereGeometry(0.42, 24, 8, 0, Math.PI * 2, 0, 0.9), pale)); dish.position.set(0.55, 1.6, 0.2); dish.rotation.set(-0.6, 0, 0.9); station.add(dish);
  station.position.set(3.2, -0.6, -9);
  station.rotation.set(0.35, 0.2, -0.55);
  station.scale.setScalar(1.15);
  scene.add(station);
  // Station glow
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: 0xff2a44, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false }));
  halo.scale.set(6, 6, 1); halo.position.copy(station.position); scene.add(halo);

  return {
    scene, cam,
    update(t, aspect) {
      cam.aspect = aspect; cam.fov = aspect < 1 ? 62 : 40; cam.updateProjectionMatrix();
      cam.position.set(Math.sin(t * 0.05) * 0.5, Math.sin(t * 0.04) * 0.25, 0);
      cam.lookAt(0.6 + Math.sin(t * 0.03) * 0.3, 0, -10);
      planetU.uT.value = t;
      spin.rotation.y = t * 0.18;
      station.position.y = -0.6 + Math.sin(t * 0.2) * 0.08;
      halo.position.copy(station.position);
      stripMats.forEach((m) => { m.uniforms.uT.value = t; });
    },
  };
}

const FACTORIES = { banking, manufacturing, aerospace };
export const has = (name) => name in FACTORIES;
export function create(name) { return FACTORIES[name](); }

// Render one frame of scene `s` into a 2D context.
export function draw(s, ctx, w, h, t, breach) {
  const r = getRenderer();
  w = Math.min(MAX, w | 0); h = Math.min(MAX, h | 0);
  s.update(t, w / h);
  r.setViewport(0, 0, w, h); r.setScissor(0, 0, w, h); r.setScissorTest(true);
  r.render(s.scene, s.cam);
  ctx.save();
  if (breach) ctx.filter = 'hue-rotate(205deg) saturate(1.2)';
  ctx.drawImage(r.domElement, 0, MAX - h, w, h, 0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.restore();
  // Film grain + scanlines so 3D loops match the shader loops
  ctx.globalAlpha = 0.07; ctx.fillStyle = '#000';
  for (let y = 0; y < ctx.canvas.height; y += 3) ctx.fillRect(0, y, ctx.canvas.width, 1);
  ctx.globalAlpha = 1;
  const g = ctx.createRadialGradient(ctx.canvas.width / 2, ctx.canvas.height / 2, ctx.canvas.height * 0.3, ctx.canvas.width / 2, ctx.canvas.height / 2, ctx.canvas.width * 0.75);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.6)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  return true;
}
