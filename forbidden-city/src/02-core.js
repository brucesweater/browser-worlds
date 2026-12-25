<script type="module">
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Coordinates: metres. x = east, z = south, y = up. Origin = centre of the Forbidden City.
// Palace wall: x ±376 (753 m), z ±480 (961 m). Tiananmen sits ~590 m south of the Meridian Gate.

// ================= renderer, scene, camera =================
const app = document.getElementById('app');
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
app.appendChild(renderer.domElement);

const labelRenderer = new CSS2DRenderer();
labelRenderer.setSize(innerWidth, innerHeight);
labelRenderer.domElement.className = 'label-layer';
app.appendChild(labelRenderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 1, 16000);
camera.position.set(-640, 700, 1300);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(30, 0, 190);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.maxPolarAngle = Math.PI * 0.475;
controls.minDistance = 22;
controls.maxDistance = 4200;
controls.screenSpacePanning = false;

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.3, 0.55, 0.9);
composer.addPass(bloom);
composer.addPass(new OutputPass());

// ================= lights & sky =================
const hemi = new THREE.HemisphereLight(0xdfe8f5, 0x5c4a3a, 0.9);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff1dc, 2.6);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
sun.shadow.camera.near = 10;
sun.shadow.camera.far = 5000;
sun.shadow.bias = -0.0005;
sun.shadow.normalBias = 0.8;
scene.add(sun, sun.target);

const skyUniforms = {
  top: { value: new THREE.Color(0x3f78c2) },
  horizon: { value: new THREE.Color(0xcfe0ee) },
  ground: { value: new THREE.Color(0x9aa3a8) },
  sunDir: { value: new THREE.Vector3(0.3, 0.8, 0.4).normalize() },
  sunColor: { value: new THREE.Color(0xfff2d0) },
  sunSize: { value: 0.9995 },
  stars: { value: 0 }
};
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(12000, 48, 24),
  new THREE.ShaderMaterial({
    uniforms: skyUniforms, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position.z = gl_Position.w; }`,
    fragmentShader: `uniform vec3 top, horizon, ground, sunColor, sunDir; uniform float sunSize, stars; varying vec3 vDir;
      float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,45.164))) * 43758.5453); }
      void main(){
        vec3 d = normalize(vDir); float y = d.y;
        vec3 c = y > 0.0 ? mix(horizon, top, pow(clamp(y,0.0,1.0), 0.55)) : mix(horizon, ground, clamp(-y*6.0,0.0,1.0));
        float s = dot(d, normalize(sunDir));
        c += sunColor * smoothstep(sunSize, 1.0, s) * 1.6;
        c += sunColor * pow(max(s,0.0), 12.0) * 0.28;
        if (stars > 0.0 && y > 0.05) { vec3 q = floor(d * 380.0); float r = h(q); c += vec3(step(0.9975, r) * stars * (0.5 + 0.5*h(q+1.0))); }
        gl_FragColor = vec4(c, 1.0);
      }`
  })
);
sky.renderOrder = -1;
scene.add(sky);
scene.fog = new THREE.Fog(0xcfe0ee, 1800, 8000);

// ================= canvas textures =================
function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return t;
}
// glazed roof tiles: one barrel-tile row per texture repeat
const tileTex = canvasTex(64, 64, (g, w, h) => {
  const grd = g.createLinearGradient(0, 0, w, 0);
  grd.addColorStop(0, '#7c7c7c'); grd.addColorStop(0.16, '#c8c8c8'); grd.addColorStop(0.36, '#ffffff');
  grd.addColorStop(0.58, '#d2d2d2'); grd.addColorStop(0.8, '#9c9c9c'); grd.addColorStop(1, '#7c7c7c');
  g.fillStyle = grd; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(0,0,0,.2)';
  for (let y = 0; y < h; y += 16) g.fillRect(0, y, w, 2);
});
// lattice door leaf (三交六椀 style), gold hinge plates, solid lower panel
function drawLattice(g, w, h, glow) {
  g.fillStyle = glow ? '#000' : '#6c1c16'; g.fillRect(0, 0, w, h);
  const x0 = 12, y0 = 12, x1 = w - 12, y1 = 160;
  g.fillStyle = glow ? '#ffc070' : '#34110d'; g.fillRect(x0, y0, x1 - x0, y1 - y0);
  g.save(); g.beginPath(); g.rect(x0, y0, x1 - x0, y1 - y0); g.clip();
  g.strokeStyle = glow ? '#3a1a08' : '#c88a3c'; g.lineWidth = 2.4;
  for (let k = -20; k < 30; k++) {
    g.beginPath(); g.moveTo(x0 + k * 12, y0); g.lineTo(x0 + k * 12 + 150, y0 + 260); g.stroke();
    g.beginPath(); g.moveTo(x0 + k * 12, y0); g.lineTo(x0 + k * 12 - 150, y0 + 260); g.stroke();
  }
  for (let x = x0 + 6; x < x1; x += 12) { g.beginPath(); g.moveTo(x, y0); g.lineTo(x, y1); g.stroke(); }
  g.restore();
  if (!glow) {
    g.strokeStyle = '#d6a148'; g.lineWidth = 3; g.strokeRect(x0, y0, x1 - x0, y1 - y0);
    g.fillStyle = '#7e251c'; g.fillRect(14, 176, w - 28, 66);
    g.strokeStyle = '#d6a148'; g.lineWidth = 2; g.strokeRect(20, 182, w - 40, 54);
    g.fillStyle = '#d9a441';
    for (const y of [30, 110, 196]) { g.fillRect(0, y, 14, 8); g.fillRect(w - 14, y, 14, 8); }
  }
}
const latticeTex = canvasTex(128, 256, (g, w, h) => drawLattice(g, w, h, false));
const glowTex = canvasTex(128, 256, (g, w, h) => drawLattice(g, w, h, true));
// hexi caihua (和玺彩画) on the architrave: green ends, gold chevrons, blue centre panel
const paintTex = canvasTex(256, 64, (g, w, h) => {
  g.fillStyle = '#1f4c78'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#2d7a58'; g.fillRect(0, 0, 44, h); g.fillRect(w - 44, 0, 44, h);
  g.fillStyle = '#d9a441';
  for (const x of [10, 30, w - 36, w - 16]) g.fillRect(x, 0, 5, h);
  g.strokeStyle = '#e2b24e'; g.lineWidth = 4;
  for (const [a, dir] of [[44, 1], [w - 44, -1]]) {
    g.beginPath(); g.moveTo(a, 4); g.lineTo(a + dir * 22, h / 2); g.lineTo(a, h - 4); g.stroke();
    g.beginPath(); g.moveTo(a + dir * 20, 4); g.lineTo(a + dir * 44, h / 2); g.lineTo(a + dir * 20, h - 4); g.stroke();
  }
  g.fillStyle = '#2a6a8f'; g.fillRect(96, 10, w - 192, h - 20);
  g.strokeStyle = '#e2b24e'; g.lineWidth = 3; g.strokeRect(96, 10, w - 192, h - 20);
  g.beginPath(); for (let x = 104; x <= w - 104; x += 8) g.lineTo(x, h / 2 + Math.sin(x * 0.35) * 9); g.stroke();
  g.fillStyle = '#e2b24e'; g.fillRect(0, 0, w, 3); g.fillRect(0, h - 3, w, 3);
});
// dougong bracket band: repeated stacked brackets in blue-green with white edging
const bracketTex = canvasTex(128, 64, (g, w, h) => {
  g.fillStyle = '#16302f'; g.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 32) {
    g.fillStyle = '#2f7766'; g.fillRect(x + 12, 42, 8, 18);
    g.fillStyle = '#2b5f8a'; g.fillRect(x + 4, 30, 24, 12);
    g.fillStyle = '#2f7766'; g.fillRect(x + 8, 18, 16, 12);
    g.fillStyle = '#2b5f8a'; g.fillRect(x + 1, 6, 30, 12);
    g.strokeStyle = 'rgba(240,240,230,.7)'; g.lineWidth = 1;
    g.strokeRect(x + 4.5, 30.5, 23, 11); g.strokeRect(x + 1.5, 6.5, 29, 11);
    g.fillStyle = '#d9a441'; g.fillRect(x + 14, 10, 4, 4);
  }
  g.fillStyle = '#2d7a58'; g.fillRect(0, 0, w, 4);
});
// brick paving; one repeat = 8 m
const pavingTex = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#b3ada2'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 16) for (let x = 0; x < w; x += 32) {
    const off = (y / 16) % 2 ? 16 : 0, v = 160 + Math.random() * 30 | 0;
    g.fillStyle = `rgb(${v},${v - 5},${v - 13})`; g.fillRect((x + off) % w, y, 31, 15);
  }
});
const grassTex = canvasTex(128, 128, (g, w, h) => {
  g.fillStyle = '#6a7a44'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 1400; i++) { const v = Math.random(); g.fillStyle = v > 0.5 ? 'rgba(90,110,50,.5)' : 'rgba(130,140,80,.4)'; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
});

// ================= materials =================
const std = o => new THREE.MeshStandardMaterial(o);
const M = {
  tile: std({ color: 0xdc9e2c, map: tileTex, roughness: 0.4, metalness: 0.15 }),
  tileGreen: std({ color: 0x3f8a63, map: tileTex, roughness: 0.45, metalness: 0.1 }),
  tileBlack: std({ color: 0x3a3c40, map: tileTex, roughness: 0.5, metalness: 0.15 }),
  tileGray: std({ color: 0x74767a, map: tileTex, roughness: 0.85 }),
  ridge: std({ color: 0xcf9024, roughness: 0.42, metalness: 0.15 }),
  ridgeGreen: std({ color: 0x357652, roughness: 0.5 }),
  ridgeGray: std({ color: 0x5b5d61, roughness: 0.85 }),
  rafter: std({ color: 0x2c5c62, roughness: 0.85, side: THREE.DoubleSide }),
  red: std({ color: 0x9a281f, roughness: 0.65 }),
  wall: std({ color: 0xa8392b, roughness: 0.92 }),
  cityWall: std({ color: 0x9b4a3a, roughness: 0.95 }),
  gable: std({ color: 0x8c261d, roughness: 0.8, side: THREE.DoubleSide }),
  door: std({ color: 0xffffff, map: latticeTex, emissive: 0xffa850, emissiveMap: glowTex, emissiveIntensity: 0, roughness: 0.75 }),
  paint: std({ color: 0xffffff, map: paintTex, roughness: 0.75 }),
  bracket: std({ color: 0xffffff, map: bracketTex, roughness: 0.8 }),
  marble: std({ color: 0xe9e4d7, roughness: 0.85 }),
  stone: std({ color: 0x8f8a82, roughness: 0.95 }),
  gold: std({ color: 0xdcab3c, roughness: 0.28, metalness: 0.85 }),
  bronze: std({ color: 0x55503f, roughness: 0.38, metalness: 0.75 }),
  dark: std({ color: 0x1a1210, roughness: 1 }),
  water: std({ color: 0x2f5a5e, roughness: 0.06, metalness: 0.3 }),
  grass: std({ color: 0xffffff, map: grassTex, roughness: 1 }),
  earth: std({ color: 0x7d7556, roughness: 1 }),
  road: std({ color: 0x4d4e50, roughness: 0.95 }),
  paving: std({ color: 0xc9c1b2, map: pavingTex, roughness: 0.95 }),
  plaza: std({ color: 0xa9a398, roughness: 0.95 }),
  lamp: std({ color: 0xa3301f, emissive: 0xff8a3a, emissiveIntensity: 0, roughness: 0.6 }),
  modern: std({ color: 0xd2c6ae, roughness: 0.9 }),
  modernDark: std({ color: 0x8a7f6c, roughness: 0.9 }),
  flag: std({ color: 0xc8201c, roughness: 0.8, side: THREE.DoubleSide }),
  soilY: std({ color: 0xc9a13c, roughness: 1 }), soilG: std({ color: 0x3f6b4a, roughness: 1 }),
  soilR: std({ color: 0xa33a2a, roughness: 1 }), soilW: std({ color: 0xe6e1d4, roughness: 1 }),
  soilK: std({ color: 0x2a2624, roughness: 1 }),
  dagoba: std({ color: 0xf1eee6, roughness: 0.8 }),
};
const TILE = { yellow: [M.tile, M.ridge], green: [M.tileGreen, M.ridgeGreen], black: [M.tileBlack, M.ridgeGray], gray: [M.tileGray, M.ridgeGray] };

// ================= geometry builder (merged per material) =================
const BUCKETS = new Map();
function push(mat, g) { let a = BUCKETS.get(mat); if (!a) BUCKETS.set(mat, a = []); a.push(g); }
function prep(geo) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
  g.morphAttributes = {};
  return g;
}
const UB = prep(new THREE.BoxGeometry(1, 1, 1));
const UC = prep(new THREE.CylinderGeometry(0.5, 0.5, 1, 12, 1));
const UC6 = prep(new THREE.CylinderGeometry(0.5, 0.5, 1, 6, 1));
const US = prep(new THREE.SphereGeometry(0.5, 12, 8));
const UCONE = prep(new THREE.ConeGeometry(0.5, 1, 8, 1));
// triangular prism along x: base z −0.5..0.5 at y=0, apex y=1
const UP = (() => {
  const a = [-.5, 0, -.5], b = [-.5, 0, .5], c = [-.5, 1, 0], d = [.5, 0, -.5], e = [.5, 0, .5], f = [.5, 1, 0];
  const tris = [a, b, c, d, f, e, b, f, c, b, e, f, a, f, d, a, c, f, a, e, b, a, d, e];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(tris.flat(), 3));
  g.computeVertexNormals();
  return prep(g);
})();

let FRAME = new THREE.Matrix4();
const _o = new THREE.Object3D(), _m = new THREE.Matrix4();
function withFrame(x, z, ry, fn, y = 0) {
  const saved = FRAME;
  FRAME = saved.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(1, 1, 1)));
  try { fn(); } finally { FRAME = saved; }
}
function inst(mat, base, x, y, z, sx, sy, sz, ry = 0, rx = 0, rz = 0) {
  _o.position.set(x, y, z); _o.rotation.set(rx, ry, rz); _o.scale.set(sx, sy, sz); _o.updateMatrix();
  _m.multiplyMatrices(FRAME, _o.matrix);
  const g = base.clone(); g.applyMatrix4(_m); push(mat, g);
}
function instQ(mat, base, pos, quat, sx, sy, sz) {
  _m.compose(pos, quat, new THREE.Vector3(sx, sy, sz)).premultiply(FRAME);
  const g = base.clone(); g.applyMatrix4(_m); push(mat, g);
}
function pushGeo(mat, geo, x = 0, y = 0, z = 0, ry = 0) {
  _o.position.set(x, y, z); _o.rotation.set(0, ry, 0); _o.scale.set(1, 1, 1); _o.updateMatrix();
  _m.multiplyMatrices(FRAME, _o.matrix);
  const g = prep(geo); g.applyMatrix4(_m); push(mat, g);
}
const box = (mat, x, y0, z, sx, sy, sz, ry = 0) => inst(mat, UB, x, y0 + sy / 2, z, sx, sy, sz, ry);
const cyl = (mat, x, y0, z, r, h, cheap) => inst(mat, cheap ? UC6 : UC, x, y0 + h / 2, z, 2 * r, h, 2 * r);
const prism = (mat, x, y0, z, len, h, wid, ry = 0) => inst(mat, UP, x, y0, z, len, h, wid, ry);
const _up = new THREE.Vector3(1, 0, 0), _q = new THREE.Quaternion(), _d = new THREE.Vector3(), _p = new THREE.Vector3();
function beam(mat, a, b, w, h, lift = 0) {
  _d.subVectors(b, a); const len = _d.length(); if (len < 1e-4) return;
  _d.divideScalar(len); _q.setFromUnitVectors(_up, _d);
  _p.addVectors(a, b).multiplyScalar(0.5); _p.y += lift;
  instQ(mat, UB, _p, _q, len + w * 0.4, h, w);
}
// flat ground patch with world-scale UVs (texture repeat = `rep` metres)
function patch(mat, x, z, w, d, y = 0, rep = 8, ry = 0) {
  const g = new THREE.PlaneGeometry(w, d); g.rotateX(-Math.PI / 2);
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / rep, uv.getY(i) * d / rep);
  pushGeo(mat, g, x, y, z, ry);
}
function shapePatch(mat, pts, y = 0, rep = 8) {
  const s = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], -p[1])));
  const g = new THREE.ShapeGeometry(s, 24); g.rotateX(-Math.PI / 2);
  const pos = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / rep, pos.getZ(i) / rep);
  pushGeo(mat, g, 0, y, 0);
}

// ================= Chinese roof generator =================
// types: wudian 庑殿 (hip), xieshan 歇山 (hip-and-gable), yingshan 硬山 (gable), cuanjian 攒尖 (pyramid), skirt (lower eave of 重檐)
function gridGeo(P, nu, nt, UV, wantUp) {
  const pos = new Float32Array(P.length * 3), uv = new Float32Array(P.length * 2);
  P.forEach((p, i) => { pos[i * 3] = p[0]; pos[i * 3 + 1] = p[1]; pos[i * 3 + 2] = p[2]; uv[i * 2] = UV[i][0]; uv[i * 2 + 1] = UV[i][1]; });
  const idx = [];
  for (let j = 0; j < nt; j++) for (let i = 0; i < nu; i++) {
    const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
    idx.push(a, b, d, a, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  const mid = Math.floor(nt / 2) * (nu + 1) + Math.floor(nu / 2);
  const ny = g.attributes.normal.getY(mid);
  if ((wantUp && ny < 0) || (!wantUp && ny > 0)) {
    for (let k = 0; k < idx.length; k += 3) { const t = idx[k + 1]; idx[k + 1] = idx[k + 2]; idx[k + 2] = t; }
    g.setIndex(idx); g.computeVertexNormals();
  }
  return g;
}

function roof(o) {
  // o: x,y,z (eave base), ex,ez (eave half-extents), H (rise), type, tile ('yellow'...), rx, tg, xTop,zTop (skirt), lift, flare, beasts, chiwen, finial
  const [tileMat, ridgeMat] = TILE[o.tile || 'yellow'];
  const type = o.type, ex = o.ex, ez = o.ez, H = o.H;
  const size = Math.min(ex, ez);
  const lift = o.lift ?? (type === 'yingshan' ? 0 : size * 0.12);
  const flare = o.flare ?? (type === 'yingshan' ? 0 : size * 0.1);
  const tg = o.tg ?? 0.42;
  const gx = o.gx ?? Math.max(ex - ez * tg * 1.05, ex * 0.35);
  const rx = o.rx ?? Math.max(ex - ez * 0.9, 0);
  const prof = type === 'skirt' ? (t => 0.55 * t + 0.45 * t * t) : (t => 0.26 * t + 0.74 * t * t);
  const tl = type === 'xieshan' ? tg : type === 'skirt' ? 1.5 : 0.8;
  const gf = t => { const v = Math.max(0, 1 - t / tl); return v * v; };
  const zTop = type === 'skirt' ? o.zTop : 0;
  const xTop = type === 'wudian' ? rx : type === 'cuanjian' ? 0 : type === 'skirt' ? o.xTop : ex;
  const hz = t => ez + (zTop - ez) * t;
  const hx = type === 'xieshan' ? (t => t < tg ? ex + (gx - ex) * (t / tg) : gx) : (t => ex + (xTop - ex) * t);
  const Y = (t, c) => H * prof(t) + lift * c * c * c * gf(t);
  const FL = (t, c) => flare * c * c * c * c * gf(t);
  const tSide = ['wudian', 'cuanjian', 'skirt'].includes(type) ? 1 : type === 'xieshan' ? tg : 0;
  const big = ex > 14;
  const nu = o.nu || (big ? 22 : 12), nt = o.nt || (big ? 12 : 7);
  const thick = Math.max(0.25, size * 0.035);
  const tw = o.tileW || (big ? 0.75 : 0.5);

  const parts = [];
  const addSurface = (fn, nuu, ntt, t1, uvf) => {
    const P = [], UV = [], Pb = [];
    for (let j = 0; j <= ntt; j++) {
      const t = (j / ntt) * t1;
      for (let i = 0; i <= nuu; i++) {
        const s = -1 + (2 * i) / nuu, p = fn(s, t);
        P.push(p); UV.push(uvf(p, t)); Pb.push([p[0], p[1] - thick, p[2]]);
      }
    }
    parts.push([tileMat, gridGeo(P, nuu, ntt, UV, true)]);
    parts.push([M.rafter, gridGeo(Pb, nuu, ntt, UV, false)]);
    // eave fascia
    const F = [], FUV = [];
    for (let i = 0; i <= nuu; i++) F.push(P[i]);
    for (let i = 0; i <= nuu; i++) F.push(Pb[i]);
    for (let i = 0; i < F.length; i++) FUV.push([0, 0]);
    parts.push([M.rafter, gridGeo(F, nuu, 1, FUV, true)]);
  };
  const slopeLen = t => (ez - hz(t)) + H * prof(t);
  for (const sz of [1, -1]) {
    addSurface((s, t) => { const c = Math.abs(s), f = FL(t, c); return [s * hx(t) + Math.sign(s) * f, Y(t, c), sz * (hz(t) + f)]; },
      nu, nt, 1, (p, t) => [p[0] / tw, slopeLen(t) / tw]);
  }
  if (tSide > 0) for (const sx of [1, -1]) {
    const nuz = Math.max(6, Math.round(nu * ez / ex));
    addSurface((s, t) => { const c = Math.abs(s), f = FL(t, c); return [sx * (hx(t) + f), Y(t, c), s * hz(t) + Math.sign(s) * f]; },
      nuz, Math.max(3, Math.round(nt * tSide)), tSide, (p, t) => [p[2] / tw, ((ex - hx(t)) + H * prof(t)) / tw]);
  }
  // gables (山花)
  const gable = (xg, t0) => {
    const P = [], UV = [], n = 8;
    for (let j = 0; j <= n; j++) { const t = t0 + (1 - t0) * j / n; P.push([xg, Y(t, 1) - thick * 0.5, -hz(t)], [xg, Y(t, 1) - thick * 0.5, hz(t)]); UV.push([0, 0], [0, 0]); }
    parts.push([M.gable, gridGeo(P, 1, n, UV, true)]);
  };
  if (type === 'xieshan') { gable(gx - thick * 1.5, tg); gable(-(gx - thick * 1.5), tg); }
  if (type === 'yingshan') { gable(ex - 0.15, 0); gable(-(ex - 0.15), 0); }

  withFrame(o.x, o.z, o.ry || 0, () => {
    for (const [m, g] of parts) pushGeo(m, g, 0, 0, 0);
    // ridges
    const rw = Math.max(0.3, size * 0.045), rh = rw * 1.3;
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    const hip = (sx, sz, t0, t1, n = 8) => {
      let prev = null;
      for (let k = 0; k <= n; k++) {
        const t = t0 + (t1 - t0) * k / n, f = FL(t, 1);
        const p = V(sx * (hx(t) + f), Y(t, 1), sz * (hz(t) + f));
        if (prev) beam(ridgeMat, prev, p, rw, rh, rh * 0.3);
        prev = p;
      }
    };
    if (type !== 'yingshan') for (const sx of [1, -1]) for (const sz of [1, -1]) hip(sx, sz, 0, tSide);
    if (type === 'xieshan' || type === 'yingshan') {
      for (const sx of [1, -1]) for (const sz of [1, -1]) {
        const xg = type === 'xieshan' ? gx : ex; let prev = null;
        for (let k = 0; k <= 8; k++) {
          const t = (type === 'xieshan' ? tg : 0) + (1 - (type === 'xieshan' ? tg : 0)) * k / 8;
          const p = V(sx * xg, Y(t, 1), sz * hz(t)); if (prev) beam(ridgeMat, prev, p, rw, rh, rh * 0.3); prev = p;
        }
      }
      if (type === 'xieshan') for (const sx of [1, -1]) beam(ridgeMat, V(sx * gx, Y(tg, 1), -hz(tg)), V(sx * gx, Y(tg, 1), hz(tg)), rw, rh * 0.8, rh * 0.2);
    }
    if (type === 'skirt') {
      const yT = Y(1, 1);
      for (const sz of [1, -1]) beam(ridgeMat, V(-o.xTop, yT, sz * o.zTop), V(o.xTop, yT, sz * o.zTop), rw, rh * 0.8, 0);
      for (const sx of [1, -1]) beam(ridgeMat, V(sx * o.xTop, yT, -o.zTop), V(sx * o.xTop, yT, o.zTop), rw, rh * 0.8, 0);
    }
    const rl = type === 'wudian' ? rx : type === 'xieshan' ? gx : type === 'yingshan' ? ex : 0;
    if (rl > 0) {
      beam(ridgeMat, V(-rl, H, 0), V(rl, H, 0), rw * 1.3, rh * 1.8, rh * 0.7);
      if (o.chiwen !== false) for (const sx of [1, -1]) {
        const cw = rh * (big ? 3.2 : 2.4);
        inst(ridgeMat, UB, sx * (rl - cw * 0.15), H + cw * 0.55, 0, cw * 0.55, cw * 1.35, rw * 1.6);
        inst(ridgeMat, UB, sx * (rl - cw * 0.45), H + cw * 1.05, 0, cw * 0.55, cw * 0.35, rw * 1.3, 0, 0, sx * 0.5);
      }
    }
    if (type === 'cuanjian' || o.finial) {
      const fr = Math.max(0.5, size * 0.07);
      cyl(M.gold, 0, H - 0.2, 0, fr * 0.6, fr * 1.2);
      inst(M.gold, US, 0, H + fr * 1.6, 0, fr * 1.6, fr * 2, fr * 1.6);
    }
    // roof figurines 走兽 along the lower hips; count encodes rank
    const nb = o.beasts || 0;
    if (nb && type !== 'yingshan') for (const sx of [1, -1]) for (const sz of [1, -1]) {
      for (let k = 0; k <= nb; k++) {
        const t = 0.03 + k * (0.3 * Math.min(tSide, 0.9)) / (nb + 1), f = FL(t, 1);
        const s = k === 0 ? rh * 0.95 : rh * 0.7;
        inst(k === 0 ? M.ridge : ridgeMat, UB, sx * (hx(t) + f), Y(t, 1) + rh * 0.8 + s * 0.4, sz * (hz(t) + f), s * 0.8, s * 1.2, s * 0.8);
      }
    }
  }, o.y);
  return { top: o.y + H };
}

// round pavilion roof via lathe-like grid
function roundRoof(x, y, z, R, H, tile = 'yellow') {
  const [tileMat] = TILE[tile];
  const nu = 28, nt = 8, P = [], UV = [], Pb = [];
  for (let j = 0; j <= nt; j++) {
    const t = j / nt, r = R * (1 - t), yy = H * (0.26 * t + 0.74 * t * t);
    for (let i = 0; i <= nu; i++) {
      const a = (i / nu) * Math.PI * 2;
      P.push([Math.cos(a) * r, yy, Math.sin(a) * r]); Pb.push([Math.cos(a) * r, yy - 0.25, Math.sin(a) * r]);
      UV.push([(i / nu) * R * 6.28 / 0.5, t * R * 2]);
    }
  }
  pushGeo(tileMat, gridGeo(P, nu, nt, UV, true), x, y, z);
  pushGeo(M.rafter, gridGeo(Pb, nu, nt, UV, false), x, y, z);
  cyl(M.gold, x, y + H - 0.2, z, R * 0.05, R * 0.14);
  inst(M.gold, US, x, y + H + R * 0.14, z, R * 0.16, R * 0.2, R * 0.16);
}
