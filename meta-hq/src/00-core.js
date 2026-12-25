(function () {
'use strict';
/* ============================================================
   Meta HQ — core: renderer, helpers, and the site layout.
   Units are metres. +x is east, +z is south (north is -z).
   ============================================================ */
const T = THREE;
const TAU = Math.PI * 2, D2R = Math.PI / 180;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const MOBILE = matchMedia('(max-width: 760px), (pointer: coarse)').matches;
const HI = !MOBILE;
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;

function mulberry(a) {
  return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
let rand = mulberry(20261016);
const rr = (a, b) => a + (b - a) * rand();
const pick = (arr) => arr[Math.floor(rand() * arr.length)];
function hash2(x, y, s) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul((s || 0) | 0, 2147483647)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function noise2(x, y, s) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return lerp(lerp(hash2(xi, yi, s), hash2(xi + 1, yi, s), u), lerp(hash2(xi, yi + 1, s), hash2(xi + 1, yi + 1, s), u), v);
}
function fbm(x, y, o, s) { o = o || 4; let t = 0, a = 0.5, f = 1, n = 0; for (let i = 0; i < o; i++) { t += a * noise2(x * f, y * f, (s || 0) + i * 31); n += a; a *= 0.5; f *= 2.03; } return t / n; }
function pnoise(x, y, P, s) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const m = (a) => ((a % P) + P) % P;
  return lerp(lerp(hash2(m(xi), m(yi), s), hash2(m(xi + 1), m(yi), s), u), lerp(hash2(m(xi), m(yi + 1), s), hash2(m(xi + 1), m(yi + 1), s), u), v);
}
function pfbm(x, y, P, o, s) { let t = 0, a = 0.5, f = 1, n = 0; for (let i = 0; i < o; i++) { t += a * pnoise(x * f, y * f, P * f, (s || 0) + i * 7); n += a; a *= 0.5; f *= 2; } return t / n; }
function C(hex) { return new T.Color(hex).convertSRGBToLinear(); }
const idle = () => new Promise((r) => setTimeout(r, 0));
function cnv(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return [c, c.getContext('2d')]; }

/* ---------------- renderer, scene, camera ---------------- */
const canvas = document.getElementById('stage');
const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MOBILE ? 1.75 : 2));
renderer.outputEncoding = T.sRGBEncoding;
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
const MAX_ANISO = Math.min(8, renderer.capabilities.getMaxAnisotropy());
const scene = new T.Scene();
const camera = new T.PerspectiveCamera(42, 1, 1, 90000);
camera.position.set(-300, 900, 1500);
const controls = new T.OrbitControls(camera, canvas);
controls.target.set(230, 0, -40);
controls.enableDamping = true;
controls.dampingFactor = 0.075;
controls.screenSpacePanning = false;
controls.maxPolarAngle = 86 * D2R;
controls.minDistance = 4;
controls.maxDistance = 9000;
controls.rotateSpeed = 0.55;
controls.zoomSpeed = 1.1;
controls.panSpeed = 1.0;

function canvasTex(c, o) {
  o = o || {};
  const t = new T.CanvasTexture(c);
  t.encoding = o.linear ? T.LinearEncoding : T.sRGBEncoding;
  t.anisotropy = MAX_ANISO;
  if (o.repeat) { t.wrapS = t.wrapT = T.RepeatWrapping; }
  t.needsUpdate = true;
  return t;
}

/* ---------------- geometry helpers ---------------- */
function tint(g, col) {
  const c = col && col.isColor ? col : C(col);
  const n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new T.BufferAttribute(a, 3));
  return g;
}
function boxG(w, h, d, x, y, z, ry, col) {
  const g = new T.BoxGeometry(w, h, d);
  if (ry) g.rotateY(ry);
  g.translate(x, y, z);
  return col != null ? tint(g, col) : g;
}
function merge(list) {
  const parts = list.filter(Boolean).map((g) => (g.index ? g.toNonIndexed() : g));
  let n = 0; for (const g of parts) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  let o = 0;
  for (const g of parts) {
    const c = g.attributes.position.count;
    if (!g.attributes.normal) g.computeVertexNormals();
    pos.set(g.attributes.position.array, o * 3);
    nor.set(g.attributes.normal.array, o * 3);
    if (g.attributes.color) col.set(g.attributes.color.array, o * 3); else col.fill(1, o * 3, (o + c) * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2);
    o += c;
  }
  const m = new T.BufferGeometry();
  m.setAttribute('position', new T.BufferAttribute(pos, 3));
  m.setAttribute('normal', new T.BufferAttribute(nor, 3));
  m.setAttribute('color', new T.BufferAttribute(col, 3));
  m.setAttribute('uv', new T.BufferAttribute(uv, 2));
  m.computeBoundingSphere();
  return m;
}
// a thin box from point a to point b (both [x,y,z])
function beam(a, b, t, col) {
  const va = new T.Vector3(a[0], a[1], a[2]), vb = new T.Vector3(b[0], b[1], b[2]);
  const d = vb.clone().sub(va), L = d.length();
  const g = new T.BoxGeometry(t, L, t);
  const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize());
  g.applyQuaternion(q);
  g.translate((va.x + vb.x) / 2, (va.y + vb.y) / 2, (va.z + vb.z) / 2);
  return col != null ? tint(g, col) : g;
}
function shapeFrom(pts, holes) {
  const s = new T.Shape(pts.map((p) => new T.Vector2(p[0], -p[1])));
  (holes || []).forEach((h) => s.holes.push(new T.Path(h.map((p) => new T.Vector2(p[0], -p[1])))));
  return s;
}
function extrude(pts, y0, y1, holes) {
  const g = new T.ExtrudeGeometry(shapeFrom(pts, holes), { depth: y1 - y0, bevelEnabled: false, curveSegments: 1 });
  g.rotateX(-Math.PI / 2);
  g.translate(0, y0, 0);
  return g;
}
function flatShape(pts, y, holes) {
  const g = new T.ShapeGeometry(shapeFrom(pts, holes));
  g.rotateX(-Math.PI / 2);
  g.translate(0, y, 0);
  return g;
}

/* ---------------- polygons ---------------- */
function polyArea(p) { let a = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += p[j][0] * p[i][1] - p[i][0] * p[j][1]; return a / 2; }
function inPoly(x, z, p) {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const a = p[i], b = p[j];
    if ((a[1] > z) !== (b[1] > z) && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}
function bounds(p) { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const q of p) { a = Math.min(a, q[0]); b = Math.min(b, q[1]); c = Math.max(c, q[0]); d = Math.max(d, q[1]); } return { minX: a, minZ: b, maxX: c, maxZ: d }; }
function distSeg(px, pz, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1;
  const t = clamp(((px - a[0]) * dx + (pz - a[1]) * dz) / l2, 0, 1);
  return Math.hypot(px - a[0] - t * dx, pz - a[1] - t * dz);
}
function distPoly(px, pz, p, closed) {
  let m = 1e9; const n = p.length, last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) m = Math.min(m, distSeg(px, pz, p[i], p[(i + 1) % n]));
  return m;
}
// positive d moves every edge inward
function insetPoly(p, d) {
  const n = p.length, s = polyArea(p) > 0 ? 1 : -1, out = [];
  for (let i = 0; i < n; i++) {
    const a = p[(i - 1 + n) % n], b = p[i], c = p[(i + 1) % n];
    const e1 = [b[0] - a[0], b[1] - a[1]], e2 = [c[0] - b[0], c[1] - b[1]];
    const l1 = Math.hypot(e1[0], e1[1]) || 1, l2 = Math.hypot(e2[0], e2[1]) || 1;
    const n1 = [(-s * e1[1]) / l1, (s * e1[0]) / l1], n2 = [(-s * e2[1]) / l2, (s * e2[0]) / l2];
    const k = 1 / Math.max(1 + n1[0] * n2[0] + n1[1] * n2[1], 0.35);
    out.push([b[0] + (n1[0] + n2[0]) * d * k, b[1] + (n1[1] + n2[1]) * d * k]);
  }
  return out;
}
function randomInPoly(p, margin, tries) {
  const b = bounds(p);
  for (let k = 0; k < (tries || 40); k++) {
    const x = rr(b.minX, b.maxX), z = rr(b.minZ, b.maxZ);
    if (inPoly(x, z, p) && (!margin || distPoly(x, z, p, true) > margin)) return [x, z];
  }
  return null;
}
function rectPts(cx, cz, w, d, ang) {
  const c = Math.cos(ang), s = Math.sin(ang);
  return [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([u, v]) => [cx + u * c - v * s, cz + u * s + v * c]);
}
function blobPts(cx, cz, r, seed, n, rough) {
  const out = []; n = n || 28; rough = rough == null ? 0.35 : rough;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const k = 1 + (fbm(Math.cos(a) * 1.3 + seed, Math.sin(a) * 1.3 - seed, 3, seed) - 0.5) * 2 * rough;
    out.push([cx + Math.cos(a) * r * k, cz + Math.sin(a) * r * k]);
  }
  return out;
}

/* ---------------- paths ---------------- */
function smoothPts(pts, n) {
  if (pts.length < 3) return pts.map((p) => p.slice());
  const out = [], P = (i) => pts[clamp(i, 0, pts.length - 1)];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t, q = [];
      for (let d = 0; d < p1.length; d++) q.push(0.5 * (2 * p1[d] + (-p0[d] + p2[d]) * t + (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * t2 + (-p0[d] + 3 * p1[d] - 3 * p2[d] + p3[d]) * t3));
      out.push(q);
    }
  }
  out.push(pts[pts.length - 1].slice());
  return out;
}
function smoothClosed(pts, n) {
  const out = [], N = pts.length, P = (i) => pts[((i % N) + N) % N];
  for (let i = 0; i < N; i++) {
    const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t, q = [];
      for (let d = 0; d < 2; d++) q.push(0.5 * (2 * p1[d] + (-p0[d] + p2[d]) * t + (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * t2 + (-p0[d] + 3 * p1[d] - 3 * p2[d] + p3[d]) * t3));
      out.push(q);
    }
  }
  return out;
}
class Path {
  constructor(pts, closed) {
    this.p = pts.map((q) => [q[0], q[1], q[2] || 0]);
    if (closed) this.p.push(this.p[0].slice());
    this.closed = !!closed;
    this.L = [0];
    for (let i = 1; i < this.p.length; i++) { const a = this.p[i - 1], b = this.p[i]; this.L.push(this.L[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
    this.len = this.L[this.L.length - 1];
  }
  seg(s) { let lo = 0, hi = this.L.length - 2; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (this.L[m] <= s) lo = m; else hi = m - 1; } return lo; }
  at(s, off) {
    off = off || 0;
    if (this.closed) s = ((s % this.len) + this.len) % this.len; else s = clamp(s, 0, this.len);
    const i = this.seg(s), a = this.p[i], b = this.p[i + 1], sl = this.L[i + 1] - this.L[i] || 1, t = (s - this.L[i]) / sl;
    const dx = (b[0] - a[0]) / sl, dz = (b[1] - a[1]) / sl;
    return { x: lerp(a[0], b[0], t) - dz * off, z: lerp(a[1], b[1], t) + dx * off, y: lerp(a[2], b[2], t), dx, dz, ang: Math.atan2(dz, dx) };
  }
  sAtX(x) {
    for (let i = 0; i < this.p.length - 1; i++) { const a = this.p[i], b = this.p[i + 1]; if ((x - a[0]) * (x - b[0]) <= 0 && a[0] !== b[0]) return this.L[i] + ((x - a[0]) / (b[0] - a[0])) * (this.L[i + 1] - this.L[i]); }
    return x < this.p[0][0] ? 0 : this.len;
  }
  offsetPts(off, s0, s1, step) {
    s0 = s0 == null ? 0 : s0; s1 = s1 == null ? this.len : s1; step = step || 10;
    const r = [];
    for (let s = s0; s < s1; s += step) { const q = this.at(s, off); r.push([q.x, q.z, q.y]); }
    const q = this.at(s1, off); r.push([q.x, q.z, q.y]);
    return r;
  }
  dist(x, z) { let m = 1e9; for (let i = 0; i < this.p.length - 1; i++) m = Math.min(m, distSeg(x, z, this.p[i], this.p[i + 1])); return m; }
}
const atX = (path, x, off) => path.at(path.sAtX(x), off || 0);

/* ---------------- the site ---------------- */
// Bayfront Expressway (SR 84), running from Marsh Road past the campus and out over the Dumbarton Bridge.
const roadY = (x) => { const up = smooth(2330, 2560, x) * (1 - smooth(5000, 5280, x)); return up * (7.5 + 19 * Math.exp(-Math.pow((x - 3760) / 420, 2))); };
const EXPY = new Path(smoothPts([[-2600, -760], [-1900, -560], [-1000, -300], [-500, -130], [0, 25], [400, 135], [750, 212], [1100, 262], [1600, 318], [2100, 335], [2500, 250], [3300, -260], [4300, -900], [5300, -1500], [6400, -2100]], 14).map((p) => [p[0], p[1], roadY(p[0])]));
const XW = atX(EXPY, 745);
const WILLOW = new Path(smoothPts([[XW.x, XW.z], [752, 420], [772, 700], [805, 1000], [840, 1300]], 8));
const HACKER = new Path(smoothPts([[XW.x, XW.z], [741, 130], [707, 42], [652, -58], [603, -122]], 8));
const XU = atX(EXPY, 1420);
const UNIV = new Path(smoothPts([[XU.x, XU.z], [1432, 640], [1450, 1300]], 8));
const XC = atX(EXPY, -780);
const CHILCO = new Path(smoothPts([[XC.x, XC.z], [-760, 300], [-735, 700], [-720, 1100]], 8));
const FBWAY = new Path(EXPY.offsetPts(236, EXPY.sAtX(-700), EXPY.sAtX(812), 12));
const RAIL = new Path(EXPY.offsetPts(288, EXPY.sAtX(-1600), EXPY.sAtX(1700), 12));
const XB = atX(EXPY, -1000);
const BEDWELL_RD = new Path(smoothPts([[XB.x, XB.z], [-975, -400], [-930, -470], [-870, -480]], 8));

// local frame hung off the expressway: u runs with the road, v away from it (south is +v)
function frame(x, off) {
  const q = atX(EXPY, x, off), c = Math.cos(q.ang), s = Math.sin(q.ang);
  const w = (u, v) => [q.x + u * c - v * s, q.z + u * s + v * c];
  return { x: q.x, z: q.z, ang: q.ang, w, pts: (arr) => arr.map((p) => w(p[0], p[1])) };
}

// The classic campus: former Sun Microsystems buildings ringed around a pedestrian main street.
const CC = { x: 430, z: -250, rot: -8 * D2R };
const RING = { ai: 108, bi: 82, ao: 172, bo: 142, ra: 218, rb: 186 };
function ringLocal(x, z) { const c = Math.cos(CC.rot), s = Math.sin(CC.rot); return [CC.x + x * c - z * s, CC.z + x * s + z * c]; }
function ringPt(th, a, b) { return ringLocal(a * Math.cos(th), b * Math.sin(th)); }
function toRingLocal(x, z) { const dx = x - CC.x, dz = z - CC.z, c = Math.cos(-CC.rot), s = Math.sin(-CC.rot); return [dx * c - dz * s, dx * s + dz * c]; }
function inEllipse(x, z, a, b) { const l = toRingLocal(x, z); return (l[0] * l[0]) / (a * a) + (l[1] * l[1]) / (b * b) < 1; }
// wall frame on an ellipse: position plus yaw that points local +z at the courtyard
function wallFrame(th, a, b) {
  const p = ringPt(th, a, b);
  let nx = -Math.cos(th) / a, nz = -Math.sin(th) / b; const l = Math.hypot(nx, nz); nx /= l; nz /= l;
  const c = Math.cos(CC.rot), s = Math.sin(CC.rot), wx = nx * c - nz * s, wz = nx * s + nz * c;
  return { x: p[0], z: p[1], phi: Math.atan2(wx, wz), nx: wx, nz: wz };
}
const CLASSIC = [
  [47, 78, 16.8, 0, 1.0], [83, 112, 12.6, 1, 0.95], [117, 148, 16.8, 2, 1.03], [153, 185, 12.6, 3, 0.97], [190, 222, 16.8, 4, 1.0],
  [227, 255, 12.6, 5, 0.94], [260, 290, 16.8, 6, 1.03], [295, 322, 12.6, 0, 0.96], [327, 355, 16.8, 1, 1.0], [360, 393, 12.6, 2, 0.98],
].map(([a0, a1, h, ci, os], i) => {
  const pts = [], N = 12;
  for (let k = 0; k <= N; k++) { const t = lerp(a0, a1, k / N) * D2R; const sc = k > 3 && k < N - 3 ? os * 1.04 : os; pts.push(ringPt(t, RING.ao * sc, RING.bo * sc)); }
  for (let k = N; k >= 0; k--) { const t = lerp(a0, a1, k / N) * D2R; pts.push(ringPt(t, RING.ai, RING.bi)); }
  return { pts, h, ci, a0, a1, i };
});
const GARAGES = [
  { x: 128, z: -428, w: 96, d: 60, ang: -0.62, lv: 4 },
  { x: 822, z: -160, w: 70, d: 100, ang: 0.12, lv: 4 },
];
const ANNEX = [{ x: 700, z: -470, w: 72, d: 48, ang: 0.25, h: 12.6, ci: 4 }];
const SIGN = { x: 780, z: 150, ry: Math.atan2(-35, 62) };

// The west campus across the expressway: Gehry's MPK 20 and MPK 21, then MPK 22 and MPK 23.
const F20 = frame(-430, 132), F21 = frame(-60, 150), F22 = frame(232, 172), F23 = frame(452, 150), FGW = frame(622, 172);
const MPK20_L = [[-212, -50], [-40, -54], [120, -50], [212, -46], [214, 30], [190, 50], [60, 54], [-70, 48], [-120, 40], [-212, 44]];
const MPK21_L = [[-122, -62], [20, -70], [92, -66], [124, -30], [118, 58], [40, 70], [-60, 66], [-124, 40]];
const MPK21_HOLE = [[-50, -18], [25, -24], [38, 20], [-40, 26]];
const MPK22_L = [[-86, -48], [62, -50], [88, -30], [86, 48], [-70, 50], [-88, 30]];
const MPK22_HOLE = [[-34, -14], [34, -14], [34, 14], [-34, 14]];
const MPK23_L = [[-60, -36], [60, -36], [60, 36], [-60, 36]];
const P20 = F20.pts(MPK20_L), P21 = F21.pts(MPK21_L), H21 = F21.pts(MPK21_HOLE), P22 = F22.pts(MPK22_L), H22 = F22.pts(MPK22_HOLE), P23 = F23.pts(MPK23_L);
const PGW = FGW.pts([[-55, -30], [55, -30], [55, 30], [-55, 30]]);
const TUNNEL_X = 330;
const BH = frame(-250, 0); // Belle Haven street grid
const BEDWELL = { x: -830, z: -560, r: 170 };
const PYLON_LINE = [[-1080, -200], [-700, -330], [-420, -420], [-130, -520], [160, -640], [450, -690], [740, -720], [1040, -760], [1340, -800], [1640, -840]];

/* ---------------- shared registries ---------------- */
const TREES = [];      // [x, y, z, height, type]  type 0 broadleaf, 1 conifer, 2 small
const PARKED = [];     // [x, z, heading, y]
const LAMPS = [];      // [x, z, height]
const NIGHT = [];      // [material, emissive strength]
const TICKERS = [];    // per-frame callbacks (dt, t)
const ON_TIME = [];    // callbacks when the hour changes
const NOPARK = [];     // polygons where parked cars must not appear
const NOTREE = [];     // polygons where landscape trees must not appear
const WALKERS = [];    // { kind:'loop', pts, y, n } | { kind:'area', test, box, n } | { kind:'spot', x, y, z, face }
const ROOFWALK = { pts: null, y: 0 };
