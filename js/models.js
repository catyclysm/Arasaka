// Procedural product models with an exploded-view rig, rendered as dark solids
// with red hidden-line edges and vertex glints. One Viewer per canvas.
import * as THREE from 'three';
import { state, bus, onFrame, lerp, clamp } from './core.js';

const RED = new THREE.Color('#e6202a'), PALE = new THREE.Color('#ffd2cf'), BLUE = new THREE.Color('#9fb4ff'), WHITE = new THREE.Color('#e8eeff');
const mats = {
  fill: new THREE.MeshBasicMaterial({ color: 0x0b0507, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }),
  edge: new THREE.LineBasicMaterial({ color: RED.clone(), transparent: true, opacity: 0.95 }),
  accent: new THREE.LineBasicMaterial({ color: PALE.clone(), transparent: true, opacity: 0.9 }),
  dots: new THREE.PointsMaterial({ color: RED.clone(), size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0.85, depthWrite: false }),
  glow: new THREE.MeshBasicMaterial({ color: RED.clone(), transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
};
bus.addEventListener('breach', () => {
  mats.edge.color.copy(state.breach ? BLUE : RED); mats.dots.color.copy(state.breach ? BLUE : RED);
  mats.accent.color.copy(state.breach ? WHITE : PALE); mats.glow.color.copy(state.breach ? BLUE : RED); mats.fill.color.set(state.breach ? 0x05060d : 0x0b0507);
});

function part(geo, { pos = [0, 0, 0], rot = [0, 0, 0], ex = [0, 0, 0], exRot = [0, 0, 0], exScale = 0, accent = false, edgeAngle = 25, dots = true, fill = true, glow = false } = {}) {
  const g = new THREE.Group();
  if (fill) g.add(new THREE.Mesh(geo, glow ? mats.glow : mats.fill));
  g.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, edgeAngle), accent ? mats.accent : mats.edge));
  if (dots) g.add(new THREE.Points(geo, mats.dots));
  g.position.set(...pos); g.rotation.set(...rot);
  g.userData = { base: new THREE.Vector3(...pos), baseRot: new THREE.Euler(...rot), ex: new THREE.Vector3(...ex), exRot: new THREE.Vector3(...exRot), exScale };
  return g;
}
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (rt, rb, h, s = 32, open = false) => new THREE.CylinderGeometry(rt, rb, h, s, 1, open);
const torus = (R, r, s = 48, ts = 8, arc = Math.PI * 2) => new THREE.TorusGeometry(R, r, ts, s, arc);
const X90 = [Math.PI / 2, 0, 0], Z90 = [0, 0, Math.PI / 2];
// Trace a side silhouette in reference-image pixels (y down) and extrude it to a given thickness.
function tracer(k, cx, cy) {
  const pt = (x, y) => [(x - cx) * k, -(y - cy) * k];
  const v = ([x, y]) => new THREE.Vector2(...pt(x, y));
  const ext = (pts, depth, holes = []) => {
    const sh = new THREE.Shape(pts.map(v));
    holes.forEach((h) => sh.holes.push(new THREE.Path(h.map(v))));
    const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 1, steps: 1 });
    g.translate(0, 0, -depth / 2);
    return g;
  };
  return { pt, ext };
}

const BUILD = {
  optic() {
    const m = new THREE.Group();
    m.add(part(cyl(0.95, 1.05, 0.55, 64, true), { rot: X90, ex: [0, 0, -0.3] }));
    m.add(part(torus(1.0, 0.07, 64), { pos: [0, 0, 0.3], ex: [0, 0, 0.9], accent: true, dots: false }));
    m.add(part(torus(0.82, 0.04, 64), { pos: [0, 0, 0.22], ex: [0, 0, 1.35], dots: false }));
    m.add(part(new THREE.SphereGeometry(0.72, 40, 12, 0, Math.PI * 2, 0, 0.55), { pos: [0, 0, -0.32], rot: X90, ex: [0, 0, 2.0], accent: true }));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      m.add(part(box(0.5, 0.13, 0.02), { pos: [Math.cos(a) * 0.38, Math.sin(a) * 0.38, 0.08], rot: [0, 0, a + 1.1], ex: [Math.cos(a) * 0.55, Math.sin(a) * 0.55, 0.6], dots: false }));
    }
    m.add(part(cyl(0.55, 0.55, 0.3, 48, true), { pos: [0, 0, -0.1], rot: X90, ex: [0, 0, 0.15] }));
    m.add(part(box(1.5, 1.5, 0.06), { pos: [0, 0, -0.42], ex: [0, 0, -1.3] }));
    m.add(part(box(0.5, 0.5, 0.12), { pos: [0.2, -0.15, -0.5], ex: [0.35, -0.3, -1.9], accent: true }));
    m.add(part(box(0.25, 0.18, 0.1), { pos: [-0.4, 0.35, -0.5], ex: [-0.6, 0.6, -1.9] }));
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, -0.4, -0.5), new THREE.Vector3(0, -0.9, -0.9), new THREE.Vector3(0.4, -1.3, -1.4), new THREE.Vector3(1.1, -1.4, -1.6)]);
    m.add(part(new THREE.TubeGeometry(curve, 40, 0.06, 8), { ex: [0, -0.5, -1.4], dots: false }));
    m.rotation.set(0, -0.6, 0);
    return m;
  },
  // JKE-X2 Kenshin: side silhouette traced from the in-game model, muzzle pointing left.
  pistol() {
    const m = new THREE.Group();
    const T = tracer(0.0034, 400, 360);
    // Slide with stepped nose and rear chamfer
    m.add(part(T.ext([[80, 118], [690, 118], [722, 138], [722, 232], [86, 232], [62, 214], [62, 168], [48, 150], [48, 132], [64, 118]], 0.34), { ex: [0, 0.75, 0], accent: true }));
    // Raised top rib carrying the logo
    m.add(part(T.ext([[150, 98], [548, 98], [572, 118], [128, 118]], 0.22), { ex: [0, 1.25, 0] }));
    // Rear sight + front sight
    m.add(part(T.ext([[650, 104], [700, 104], [706, 118], [650, 118]], 0.26), { ex: [0.2, 1.45, 0] }));
    m.add(part(T.ext([[110, 106], [132, 106], [132, 118], [110, 118]], 0.1), { ex: [-0.1, 1.45, 0] }));
    // Rear slide serrations (three proud slats)
    for (let i = 0; i < 3; i++) m.add(part(T.ext([[600 + i * 34, 142], [624 + i * 34, 142], [618 + i * 34, 206], [594 + i * 34, 206]], 0.37), { ex: [0.12 + i * 0.05, 0.85, 0], dots: false }));
    // Muzzle crown
    m.add(part(cyl(0.085, 0.085, 0.16, 28), { pos: [...T.pt(40, 152), 0], rot: Z90, ex: [-0.9, 0.75, 0], accent: true }));
    m.add(part(torus(0.085, 0.018, 28), { pos: [...T.pt(30, 152), 0], rot: [0, Math.PI / 2, 0], ex: [-1.05, 0.75, 0], dots: false }));
    // Frame with trigger guard opening
    m.add(part(T.ext([[70, 232], [710, 232], [710, 282], [560, 292], [532, 336], [396, 340], [372, 292], [70, 292]], 0.3, [[[412, 292], [512, 292], [500, 322], [418, 324]]]), { ex: [0, 0, 0] }));
    // Under-barrel accessory / light module
    m.add(part(T.ext([[72, 292], [300, 292], [300, 344], [96, 344], [72, 326]], 0.28), { ex: [-0.35, -0.55, 0] }));
    m.add(part(T.ext([[78, 300], [92, 300], [92, 336], [78, 336]], 0.2), { ex: [-0.7, -0.55, 0], accent: true, dots: false }));
    // Trigger
    m.add(part(T.ext([[450, 292], [468, 292], [478, 320], [462, 322]], 0.06), { ex: [0, -0.35, 0.45], accent: true, dots: false }));
    // Slide release / decocker knurl
    m.add(part(cyl(0.06, 0.06, 0.05, 20), { pos: [...T.pt(390, 258), 0.17], rot: X90, ex: [0, 0.2, 0.55] }));
    // Grip: chunky, swept back, with palm swell
    m.add(part(T.ext([[548, 282], [704, 282], [744, 322], [770, 470], [764, 566], [726, 604], [604, 604], [590, 570], [612, 474], [566, 362]], 0.38), { ex: [0.35, -0.55, 0] }));
    // Grip panel with screws
    m.add(part(T.ext([[620, 400], [720, 400], [736, 540], [640, 548]], 0.4), { ex: [0.45, -0.6, 0.35], accent: true }));
    // Magazine baseplate
    m.add(part(T.ext([[604, 604], [726, 604], [738, 648], [594, 648]], 0.32), { ex: [0.45, -1.35, 0], accent: true }));
    m.rotation.set(0.08, 0.62, 0);
    return m;
  },
  // HJSH-18 Masamune (bullpup): side silhouette traced from the in-game model.
  rifle() {
    const m = new THREE.Group();
    const T = tracer(0.00175, 937, 560);
    // Main receiver
    m.add(part(T.ext([[245, 350], [1000, 350], [1006, 334], [1582, 330], [1590, 350], [1640, 350], [1640, 512], [245, 512]], 0.3), { accent: true }));
    // Upper rail housing
    m.add(part(T.ext([[245, 266], [855, 266], [930, 292], [930, 350], [245, 350]], 0.24), { ex: [-0.2, 0.7, 0] }));
    // Sights
    m.add(part(T.ext([[296, 232], [308, 232], [312, 266], [292, 266]], 0.1), { ex: [-0.3, 1.1, 0], dots: false }));
    m.add(part(T.ext([[856, 232], [868, 232], [872, 266], [852, 266]], 0.1), { ex: [0, 1.1, 0], dots: false }));
    // Charging knob
    m.add(part(cyl(0.075, 0.075, 0.12, 24), { pos: [...T.pt(805, 325), 0.17], rot: X90, ex: [0, 0.8, 0.5] }));
    // Lower handguard with angled nose
    m.add(part(T.ext([[258, 512], [612, 512], [612, 560], [332, 560], [286, 600], [258, 600]], 0.26), { ex: [-0.45, -0.3, 0] }));
    // Muzzle brake with ports
    m.add(part(T.ext([[100, 405], [245, 405], [245, 482], [100, 482]], 0.18, [[[126, 420], [150, 420], [150, 467], [126, 467]], [[166, 420], [190, 420], [190, 467], [166, 467]]]), { ex: [-1.0, 0, 0], accent: true }));
    // Skeleton frame: trigger guard + grip strut
    m.add(part(T.ext([[612, 530], [1230, 530], [1230, 560], [1186, 724], [722, 866], [660, 682], [612, 640]], 0.2,
      [[[692, 560], [884, 560], [884, 624], [692, 624]], [[786, 690], [880, 650], [1010, 726], [820, 800]], [[1040, 600], [1196, 600], [1170, 700], [1080, 722]]]), { ex: [0, -0.55, 0] }));
    // Textured grip
    m.add(part(T.ext([[884, 600], [972, 600], [1086, 702], [1084, 740], [1040, 744], [944, 664], [892, 642]], 0.28), { ex: [0.15, -0.85, 0.25] }));
    // Trigger
    m.add(part(T.ext([[760, 566], [790, 566], [800, 612], [774, 614]], 0.06), { ex: [0, -0.7, 0.45], accent: true, dots: false }));
    // Magazine (red in the reference) behind the grip
    m.add(part(T.ext([[1236, 516], [1420, 546], [1366, 896], [1176, 872]], 0.2), { ex: [0.35, -1.35, 0], accent: true }));
    // Stock block
    m.add(part(T.ext([[1640, 350], [1770, 350], [1772, 724], [1642, 724], [1642, 660], [1576, 540], [1640, 540]], 0.28), { ex: [0.9, 0, 0] }));
    // Butt pad
    m.add(part(T.ext([[1772, 364], [1786, 364], [1786, 712], [1772, 712]], 0.24), { ex: [1.3, 0, 0], accent: true, dots: false }));
    // Ejection window + side cover plates (proud of the receiver face, both sides)
    for (const side of [1, -1]) {
      m.add(part(T.ext([[1256, 420], [1436, 420], [1436, 466], [1256, 466]], 0.02), { pos: [0, 0, side * 0.16], ex: [0.2, 0.3, side * 0.5], dots: false }));
      m.add(part(T.ext([[1004, 334], [1582, 330], [1582, 360], [1004, 364]], 0.02), { pos: [0, 0, side * 0.12], ex: [0.1, 0.55, side * 0.35], dots: false }));
    }
    m.rotation.set(0.1, 0.6, 0);
    return m;
  },
  // Rayfield Excalibur: long, low wedge with outboard wheel pods (from the reference model).
  excalibur() {
    const m = new THREE.Group();
    const X = (pts) => pts.map(([x, y]) => new THREE.Vector2(x, y));
    const ext = (pts, depth, holes = []) => {
      const sh = new THREE.Shape(X(pts)); holes.forEach((h) => sh.holes.push(new THREE.Path(X(h))));
      const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 1, steps: 1 });
      g.translate(0, 0, -depth / 2); return g;
    };
    // Main hull profile
    m.add(part(ext([[-2.0, 0.2], [-1.9, 0.32], [-1.3, 0.42], [-0.5, 0.54], [0.4, 0.66], [1.2, 0.78], [1.72, 0.86], [1.96, 0.8], [2.02, 0.6], [1.96, 0.28], [1.76, 0.14], [0.9, 0.1], [-1.0, 0.07], [-1.78, 0.1]], 0.86), { accent: true }));
    // Canopy / glass band
    m.add(part(ext([[-1.15, 0.41], [-0.35, 0.6], [0.6, 0.73], [1.3, 0.83], [1.32, 0.74], [0.55, 0.64], [-1.0, 0.4]], 0.66), { ex: [0, 0.75, 0] }));
    // Rear fin
    m.add(part(ext([[1.45, 0.85], [1.96, 0.97], [2.02, 0.86], [1.7, 0.84]], 0.5), { ex: [0.4, 0.9, 0] }));
    // Doors (both sides) swing outward on explode
    for (const s of [1, -1]) {
      m.add(part(ext([[-0.7, 0.16], [0.9, 0.14], [0.95, 0.6], [0.4, 0.64], [-0.6, 0.5]], 0.03), { pos: [0, 0, s * 0.45], ex: [0, 0.1, s * 0.75], exRot: [0, s * -0.35, 0] }));
      // Wheel pods: front small, rear large, outboard of the hull
      [[-1.38, 0.24, 0.26], [1.52, 0.32, 0.36]].forEach(([wx, wy, r], i) => {
        m.add(part(cyl(r, r, 0.22, 36), { pos: [wx, wy, s * 0.56], rot: X90, ex: [i ? 0.35 : -0.35, -0.2, s * 0.7] }));
        m.add(part(torus(r * 0.62, 0.025, 36), { pos: [wx, wy, s * 0.68], ex: [i ? 0.35 : -0.35, -0.2, s * 0.9], accent: true, dots: false }));
        m.add(part(new THREE.CylinderGeometry(r + 0.07, r + 0.07, 0.3, 32, 1, true, 0, Math.PI), { pos: [wx, wy, s * 0.56], rot: [Math.PI / 2, 0, 0], ex: [i ? 0.35 : -0.35, 0.35, s * 0.5], dots: false }));
      });
    }
    // Underglow strip
    m.add(part(box(3.2, 0.03, 0.6), { pos: [0, 0.05, 0], ex: [0, -0.6, 0], accent: true, dots: false }));
    m.scale.setScalar(0.8);
    m.rotation.set(0.3, 0.5, 0);
    return m;
  },
  // Arasaka Replicator: chamfered fabricator housing with a glowing print chamber.
  replicator() {
    const m = new THREE.Group();
    const oct = (w, h, c) => [[-w / 2 + c, -h / 2], [w / 2 - c, -h / 2], [w / 2, -h / 2 + c], [w / 2, h / 2 - c], [w / 2 - c, h / 2], [-w / 2 + c, h / 2], [-w / 2, h / 2 - c], [-w / 2, -h / 2 + c]];
    const ext = (pts, depth, holes = []) => {
      const sh = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))); holes.forEach((h) => sh.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y)))));
      const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 1 });
      g.translate(0, 0, -depth / 2); return g;
    };
    // Housing shell with the chamber opening through the front
    m.add(part(ext(oct(2.5, 1.0, 0.28), 1.55, [oct(1.9, 0.5, 0.12)]), { accent: true }));
    // Chamber glow (back wall) and print bed
    m.add(part(box(1.86, 0.46, 0.04), { pos: [0, 0, -0.6], ex: [0, 0, -0.8], glow: true, dots: false }));
    m.add(part(box(1.2, 0.06, 0.9), { pos: [0, -0.2, 0], ex: [0, -0.15, 1.6], glow: true }));
    m.add(part(box(0.7, 0.1, 0.5), { pos: [-0.1, -0.12, 0.05], ex: [0, -0.05, 1.6] }));
    // Gantry + laser head
    m.add(part(box(1.7, 0.04, 0.05), { pos: [0, 0.18, 0.1], ex: [0, 0.4, 1.2], accent: true, dots: false }));
    m.add(part(box(0.12, 0.1, 0.12), { pos: [0.35, 0.12, 0.1], ex: [0.2, 0.4, 1.2] }));
    m.add(part(box(0.008, 0.3, 0.008), { pos: [0.35, -0.05, 0.1], rot: [0, 0, 0.35], ex: [0.2, 0.3, 1.2], glow: true, dots: false }));
    // Lid panels with hinge latches
    for (const s of [-1, 1]) {
      m.add(part(box(1.05, 0.05, 1.3), { pos: [s * 0.55, 0.53, 0], ex: [s * 0.25, 0.9, 0], exRot: [0, 0, s * -0.25] }));
      m.add(part(box(0.32, 0.05, 0.16), { pos: [s * 0.55, 0.57, 0.5], ex: [s * 0.25, 1.2, 0.2], accent: true, dots: false }));
    }
    // Corner bumpers
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      m.add(part(ext(oct(0.34, 0.9, 0.1), 0.24), { pos: [sx * 1.22, 0, sz * 0.7], ex: [sx * 0.55, 0, sz * 0.45] }));
    }
    // Emblem on the front brow
    m.add(part(torus(0.11, 0.012, 32), { pos: [0, 0.35, 0.79], ex: [0, 0.2, 0.7], accent: true, dots: false }));
    m.add(part(new THREE.CircleGeometry(0.035, 16), { pos: [0, 0.385, 0.79], ex: [0, 0.2, 0.7], dots: false }));
    m.add(part(new THREE.CircleGeometry(0.03, 16), { pos: [-0.045, 0.34, 0.79], ex: [0, 0.2, 0.7], dots: false }));
    m.add(part(new THREE.CircleGeometry(0.03, 16), { pos: [0.045, 0.34, 0.79], ex: [0, 0.2, 0.7], dots: false }));
    // Hazard stripes on the side bumpers
    for (const sx of [-1, 1]) for (let i = 0; i < 4; i++) {
      m.add(part(box(0.01, 0.06, 0.04), { pos: [sx * 1.4, -0.25 + i * 0.12, 0.62], rot: [0.6, 0, 0], ex: [sx * 0.7, 0, 0.45], accent: true, dots: false }));
    }
    m.scale.setScalar(0.95);
    m.rotation.set(0.38, -0.55, 0);
    return m;
  },
  ice() {
    const m = new THREE.Group();
    const o = { fill: false, edgeAngle: 1 };
    m.add(part(new THREE.OctahedronGeometry(0.32, 0), { ...o, fill: true, accent: true, exScale: 0.2, exRot: [0, 1.2, 0] }));
    m.add(part(new THREE.IcosahedronGeometry(0.62, 0), { ...o, exScale: 0.8, exRot: [0.4, 0.8, 0] }));
    m.add(part(new THREE.IcosahedronGeometry(0.95, 1), { ...o, exScale: 1.0, exRot: [-0.3, -0.6, 0.2] }));
    m.add(part(new THREE.IcosahedronGeometry(1.3, 1), { ...o, exScale: 0.9, exRot: [0.2, 0.5, -0.3], accent: true, dots: false }));
    m.add(part(torus(1.6, 0.012, 96, 4), { ...o, rot: [1.2, 0.2, 0], exScale: 0.5, exRot: [0.5, 0, 0], dots: false }));
    m.add(part(torus(1.75, 0.012, 96, 4), { ...o, rot: [0.3, 1.1, 0.4], exScale: 0.6, exRot: [0, 0.6, 0], dots: false }));
    return m;
  },
};

function applyExplode(model, k) {
  model.traverse((o) => {
    const u = o.userData; if (!u || !u.base) return;
    o.position.copy(u.base).addScaledVector(u.ex, k);
    o.rotation.set(u.baseRot.x + u.exRot.x * k, u.baseRot.y + u.exRot.y * k, u.baseRot.z + u.exRot.z * k);
    o.scale.setScalar(1 + u.exScale * k);
  });
}

export function buildModel(id) { return (BUILD[id] || BUILD.optic)(); }

export class Viewer {
  constructor(canvas, modelId, { drag = false, auto = 0.25, dist = 9 } = {}) {
    this.canvas = canvas; this.dist = dist;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(1.5, devicePixelRatio || 1));
    this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
    this.cam.position.set(0, 1.2, dist); this.cam.lookAt(0, 0, 0);
    this.pivot = new THREE.Group(); this.scene.add(this.pivot);
    this.model = buildModel(modelId); this.pivot.add(this.model);
    // Ground ring + crosshair for the HUD feel
    const ring = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.RingGeometry(1.9, 1.92, 96)), mats.edge);
    ring.rotation.x = -Math.PI / 2; ring.position.y = -1.35; this.scene.add(ring);
    const ticks = new THREE.Group();
    for (let i = 0; i < 72; i++) {
      const a = (i / 72) * Math.PI * 2, l = i % 6 === 0 ? 0.18 : 0.07;
      const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(Math.cos(a) * 2.0, 0, Math.sin(a) * 2.0), new THREE.Vector3(Math.cos(a) * (2.0 + l), 0, Math.sin(a) * (2.0 + l))]);
      ticks.add(new THREE.Line(g, mats.edge));
    }
    ticks.position.y = -1.35; this.scene.add(ticks); this.ticks = ticks;
    this.explode = 0; this.targetExplode = 0;
    this.yaw = 0; this.targetYaw = 0; this.pitch = 0; this.targetPitch = 0; this.scrollYaw = 0;
    this.auto = auto; this.visible = false; this.dirty = true; this.dragging = false;
    this.io = new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; }); this.io.observe(canvas);
    if (drag) this.wireDrag();
    this.resize(); addEventListener('resize', () => this.resize());
    bus.addEventListener('breach', () => { this.dirty = true; });
    onFrame((y, dt) => this.frame(dt));
  }
  wireDrag() {
    const el = this.canvas.parentElement;
    let sx = 0, sy = 0, by = 0, bp = 0;
    el.addEventListener('pointerdown', (e) => { this.dragging = true; sx = e.clientX; sy = e.clientY; by = this.targetYaw; bp = this.targetPitch; el.setPointerCapture(e.pointerId); });
    el.addEventListener('pointermove', (e) => { if (!this.dragging) return; this.targetYaw = by + (e.clientX - sx) * 0.01; this.targetPitch = clamp(bp + (e.clientY - sy) * 0.006, -0.6, 0.6); });
    const up = () => { this.dragging = false; };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    el.tabIndex = 0;
    el.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') { this.targetYaw -= 0.3; e.preventDefault(); }
      if (e.key === 'ArrowRight') { this.targetYaw += 0.3; e.preventDefault(); }
      if (e.key === 'ArrowUp') { this.targetPitch = clamp(this.targetPitch - 0.2, -0.6, 0.6); e.preventDefault(); }
      if (e.key === 'ArrowDown') { this.targetPitch = clamp(this.targetPitch + 0.2, -0.6, 0.6); e.preventDefault(); }
    });
  }
  resize() {
    const r = this.canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    this.renderer.setSize(r.width, r.height, false);
    this.cam.aspect = r.width / r.height;
    this.cam.position.z = this.dist * Math.max(1, 1 / this.cam.aspect); this.cam.lookAt(0, 0, 0);
    this.cam.updateProjectionMatrix(); this.dirty = true;
  }
  frame(dt) {
    if (!this.visible) return;
    const moving = !state.reduced && !state.halted;
    if (moving && !this.dragging && this.auto) this.targetYaw += dt * this.auto;
    this.yaw = lerp(this.yaw, this.targetYaw, 0.12); this.pitch = lerp(this.pitch, this.targetPitch, 0.12);
    this.explode = lerp(this.explode, this.targetExplode, state.reduced ? 1 : 0.12);
    this.pivot.rotation.set(this.pitch, this.yaw + this.scrollYaw, 0);
    if (moving) this.ticks.rotation.y -= dt * 0.15;
    applyExplode(this.model, this.explode);
    this.renderer.render(this.scene, this.cam);
  }
}

// Static thumbnail for grids (one shared renderer).
let thumbR = null;
export function thumbnail(id, size = 640) {
  if (!thumbR) thumbR = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  thumbR.setPixelRatio(1); thumbR.setSize(size, size, false);
  const scene = new THREE.Scene(); const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  cam.position.set(0, 1.2, 7.2); cam.lookAt(0, 0, 0);
  const m = buildModel(id); applyExplode(m, 0); scene.add(m);
  thumbR.render(scene, cam);
  return thumbR.domElement.toDataURL('image/png');
}
