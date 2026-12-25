// ───────────────────────────────────────────────────────────────────────────
// DIMENSIONAL COLLAPSE // 维度坍缩
// 10 · core — constants, springs, renderer, camera, shared uniforms, lights
// ───────────────────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const QS = new URLSearchParams(location.search);
const SILENT = QS.has('silent');
const DEG = Math.PI / 180;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function mulberry(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const rnd = mulberry(20261213);
const rr = (a, b) => a + (b - a) * rnd();
const pick = arr => arr[Math.floor(rnd() * arr.length) % arr.length];

// ── Optics ────────────────────────────────────────────────────────────────
// Dolly zoom: the frustum height H at the focal plane never changes.
//   d = H / (2·tan(θ/2))
// θ runs 1.8° → 68°. tan(θ/2) is interpolated geometrically so the camera
// distance changes by a constant ratio per unit of phase (even-feeling zoom).
const OPT = {
  H: 10.0,                       // metres of world visible top-to-bottom at the subject
  fov0: 1.8 * DEG, fov1: 68 * DEG,
  t0: Math.tan(0.9 * DEG), t1: Math.tan(34 * DEG),
};
function solveDolly(p) {
  const tanHalf = OPT.t0 * Math.pow(OPT.t1 / OPT.t0, clamp(p, 0, 1));
  return { theta: 2 * Math.atan(tanHalf), dist: OPT.H / (2 * tanHalf), tanHalf };
}

// ── Critically damped spring (exact closed-form step, stable at any dt) ───
class Spring {
  constructor(x = 0, omega = 6) { this.x = x; this.v = 0; this.t = x; this.w = omega; }
  step(dt) {
    const w = this.w, d = this.x - this.t, e = Math.exp(-w * dt), k = (this.v + w * d) * dt;
    this.x = this.t + (d + k) * e;
    this.v = (this.v - w * k) * e;
    return this.x;
  }
  snap(x) { this.x = this.t = x; this.v = 0; }
}

// ── Renderer ──────────────────────────────────────────────────────────────
const canvas = document.getElementById('gl');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false, depth: false });
  if (!renderer.capabilities.isWebGL2) throw new Error('webgl2');
} catch (e) {
  document.getElementById('err').style.display = 'flex';
  throw e;
}
renderer.toneMapping = THREE.NoToneMapping;          // ACES is done by hand in the final pass
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.autoClear = false;
renderer.setClearColor(0x000000, 0);

const Q = { scale: 1, maxPixels: 2.4e6, msaa: 4 };   // quality governor state
function pixelRatioFor(w, h) {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  return Math.max(0.5, Math.min(dpr, Math.sqrt(Q.maxPixels / Math.max(1, w * h))) * Q.scale);
}

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(1.8, 1, 1, 2000);
camera.layers.enableAll();
const L_MAIN = 0, L_NOREFL = 1;                        // layer 1 is skipped by the mirror pass

const HERO = new THREE.Vector3(0, 1.15, 0);            // wave origin: the protagonist's chest (follows him)
// ── Shared uniforms (same objects referenced by every material) ───────────
const NL = 10;                                         // neon / practical lights
const U = {
  uTime: { value: 0 }, uRainT: { value: 0 }, uP: { value: 0 },
  uMirror: { value: 1 }, uFlat: { value: 1 }, uFocus: { value: 300 },
  uRes: { value: new THREE.Vector2(1, 1) }, uEye: { value: new THREE.Vector3() },
  uFlash: { value: 0 }, uGlitch: { value: 0 }, uInk: { value: 1 }, uBullet: { value: 0 },
  uLPos: { value: [] }, uLCol: { value: [] }, uLDir: { value: [] },
  uAmb: { value: new THREE.Color(0.0016, 0.004, 0.0055) },
  uHazeA: { value: new THREE.Color(0.0022, 0.009, 0.013) },      // teal night air
  uHazeB: { value: new THREE.Color(0.8, 0.21, 0.022) },         // sodium haze down the alley
  uHazeDir: { value: new THREE.Vector3(0, 0.06, -1).normalize() },
  uFog: { value: 0.0085 }, uScat: { value: 0.00021 },
  tMirror: { value: null }, tAtlas: { value: null },
  uWet: { value: 1 }, uFogStart: { value: 0 }, uWaveR: { value: 0 },
  uHeroW: { value: HERO }, uRainV: { value: 1 },                 // where he is; signed rain speed (negative = falling upward)
  uFold: { value: new THREE.Vector4(0, -99, 0, 0) },             // FLATLAND sphere: centre, radius
  uCeil: { value: 1e4 },                                         // bird view cuts every building down to this height
  tB: { value: null },                                           // per-building cut planes + slide (see 33-destroy)
  uRainC: { value: new THREE.Vector2(0, -19) },                  // centre of the rain volume: ahead of the lens
};

// Practical lights: a pool for the whole district; the ten that matter most to the current view are live.
// pos.w = range (m). dir = which way the fixture throws light
// ((0,0,0) = omni). Colours are HDR radiant intensity; flicker is applied per frame.
const LIGHTS = [
  { p: [-7.6, 6.4, -8.0, 46], c: [1.00, 0.05, 0.42], i: 420, d: [0.25, -0.25, 1], f: 0.10 },   // hot magenta wall of neon, left
  { p: [7.2, 5.2, -8.0, 44], c: [0.02, 0.82, 1.00], i: 340, d: [-0.25, -0.2, 1], f: 0.06 },    // cyan, right
  { p: [-2.9, 4.6, -19, 34], c: [1.00, 0.06, 0.04], i: 250, d: [1, -0.3, 0.5], f: 0.35 },      // blood red, alley left
  { p: [2.8, 6.5, -33, 40], c: [1.00, 0.52, 0.10], i: 280, d: [-1, -0.5, 0.4], f: 0.04 },      // sodium lamp, alley right
  { p: [0, 14, -74, 150], c: [1.00, 0.34, 0.05], i: 2600, d: [0, -0.2, 1], f: 0.02 },          // far furnace glow
  { p: [-5.9, 1.5, -8.1, 16], c: [0.20, 1.00, 0.42], i: 70, d: [0, 0, 1], f: 0.55 },          // sick green vending light
  { p: [3.25, 2.75, -6.25, 13], c: [1.00, 0.03, 0.02], i: 30, d: [0, 0, 1], f: 0.0 },          // red "wait" signal
  { p: [3.7, 7.8, -6.6, 30], c: [0.62, 0.78, 1.00], i: 190, d: [-0.2, -1, 0.3], f: 0.03 },     // cold street lamp
  { p: [-2.7, 8.5, -52, 44], c: [0.55, 0.10, 1.00], i: 300, d: [1, -0.4, 0.6], f: 0.22 },      // violet, deep alley
  { p: [11.5, 3.4, -8.1, 22], c: [1.00, 0.72, 0.30], i: 80, d: [0, -0.1, 1], f: 0.08 },       // warm shop spill
  // south street
  { p: [-3.4, 5.0, 20, 30], c: [1.00, 0.42, 0.08], i: 230, d: [1, -0.4, 0], f: 0.08 },        // lantern amber
  { p: [3.6, 6.0, 38, 32], c: [0.05, 0.90, 0.75], i: 240, d: [-1, -0.4, 0], f: 0.12 },        // teal
  { p: [-3.2, 4.2, 52, 26], c: [1.00, 0.10, 0.50], i: 200, d: [1, -0.3, 0.3], f: 0.30 },      // pink, dying
  // plaza
  { p: [0, 24, 102, 85], c: [0.55, 0.75, 1.00], i: 1500, d: [0, -0.35, -1], f: 0.03 },        // the terminal's cold wall of light
  { p: [0, 9, 81, 40], c: [0.90, 0.15, 1.00], i: 380, d: [0, 0, 0], f: 0.15 },                // monument hologram
  { p: [-24, 7, 70, 38], c: [1.00, 0.50, 0.10], i: 300, d: [1, -0.4, 0.2], f: 0.06 },
  { p: [24, 8, 92, 38], c: [0.10, 1.00, 0.50], i: 260, d: [-1, -0.4, -0.2], f: 0.20 },
  // near side of the avenue
  { p: [-14, 6.5, 8.0, 40], c: [0.10, 0.50, 1.00], i: 320, d: [0.2, -0.3, -1], f: 0.07 },
  { p: [15, 5.5, 8.0, 40], c: [1.00, 0.20, 0.10], i: 300, d: [-0.2, -0.3, -1], f: 0.10 },
  // avenue west and east
  { p: [-48, 7, -8.0, 46], c: [0.70, 0.20, 1.00], i: 560, d: [0, -0.3, 1], f: 0.10 },
  { p: [-74, 6, 8.0, 46], c: [1.00, 0.75, 0.20], i: 520, d: [0, -0.3, -1], f: 0.05 },
  { p: [-99, 16, 0, 90], c: [1.00, 0.10, 0.30], i: 1700, d: [1, -0.3, 0], f: 0.04 },          // west end wall
  { p: [-62, 8, 6.9, 34], c: [0.62, 0.78, 1.00], i: 300, d: [0, -1, -0.3], f: 0.03 },         // cold street lamp, west
  { p: [46, 7, 8.0, 46], c: [0.10, 1.00, 0.80], i: 540, d: [0, -0.3, -1], f: 0.10 },
  { p: [72, 6.5, -8.0, 46], c: [1.00, 0.30, 0.60], i: 540, d: [0, -0.3, 1], f: 0.25 },
  { p: [99, 16, 0, 90], c: [0.20, 0.60, 1.00], i: 1700, d: [-1, -0.3, 0], f: 0.04 },          // east end wall
  { p: [62, 8, -6.9, 34], c: [0.62, 0.78, 1.00], i: 300, d: [0, -1, 0.3], f: 0.03 },          // cold street lamp, east
];
for (const l of LIGHTS) l.dn = new THREE.Vector3(...l.d).normalize();
for (let k = 0; k < NL; k++) {
  const l = LIGHTS[k];
  U.uLPos.value.push(new THREE.Vector4(...l.p));
  U.uLCol.value.push(new THREE.Vector3(l.c[0] * l.i, l.c[1] * l.i, l.c[2] * l.i));
  U.uLDir.value.push(l.dn.clone());
}
const LSEL = LIGHTS.map((l, i) => i), LSC = new Float32Array(LIGHTS.length);
const hash1 = x => { const s = Math.sin(x * 127.1) * 43758.5453; return s - Math.floor(s); };
// Rank the pool by distance from the subject (less half the light's reach, plus a penalty for sitting
// behind the lens) and fade each live light out before it would lose its slot, so nothing pops.
function updateLights(t, glitch, over = 1, fx = 0, fz = 0, cam = null, dx = 0, dz = -1) {
  for (let i = 0; i < LIGHTS.length; i++) {
    const p = LIGHTS[i].p, along = cam ? (p[0] - cam.x) * dx + (p[2] - cam.z) * dz : 10;
    LSC[i] = Math.hypot(p[0] - fx, p[2] - fz) - 0.5 * p[3] + 45 * sstep(4, -10, along);
  }
  LSEL.sort((a, b) => LSC[a] - LSC[b]);
  const cut = LSC[LSEL[NL]];
  for (let k = 0; k < NL; k++) {
    const i = LSEL[k], l = LIGHTS[i];
    let f = clamp((cut - LSC[i]) / 10, 0, 1);
    if (l.f > 0) {
      const a = hash1(Math.floor(t * 17) + i * 9.1), b = 0.5 + 0.5 * Math.sin(t * (2.1 + i) + i);
      f *= 1 - l.f * (a > 0.82 ? 0.9 : 0.12 * b);         // buzz + rare drop-outs
    }
    f *= (1 - 0.75 * glitch * hash1(Math.floor(t * 31) + i * 3.3)) * over;
    U.uLPos.value[k].set(l.p[0], l.p[1], l.p[2], l.p[3]); U.uLDir.value[k].copy(l.dn);
    U.uLCol.value[k].set(l.c[0] * l.i * f, l.c[1] * l.i * f, l.c[2] * l.i * f);
  }
}
