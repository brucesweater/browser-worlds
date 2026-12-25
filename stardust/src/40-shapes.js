// ───────────────────────── shapes ─────────────────────────
// Each shape fills a Float32Array(N*4) with xyz targets (w unused). Units: the cloud spans roughly ±3.
const rnd = Math.random;
function gauss(){ let u = 0, v = 0; while (u === 0) u = rnd(); while (v === 0) v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
function rotX(a, y, z, c = Math.cos(a), s = Math.sin(a)){ return [y * c - z * s, y * s + z * c]; }
function rotZ(a, x, y, c = Math.cos(a), s = Math.sin(a)){ return [x * c - y * s, x * s + y * c]; }

function shapeGalaxy(N){
  const a = new Float32Array(N * 4);
  for (let i = 0; i < N; i++){
    let x, y, z;
    if (rnd() < 0.13){ // bulge
      const r = Math.abs(gauss()) * 0.5; const th = rnd() * Math.PI * 2; const ph = Math.acos(2 * rnd() - 1);
      x = r * Math.sin(ph) * Math.cos(th); z = r * Math.sin(ph) * Math.sin(th); y = r * Math.cos(ph) * 0.55;
    } else {
      const t = Math.pow(rnd(), 0.72); const r = 0.3 + t * 3.5; const arm = i % 3;
      const spread = 0.13 + 0.38 * (1 - t);
      const th = r * 1.3 + arm * (Math.PI * 2 / 3) + gauss() * spread;
      x = r * Math.cos(th); z = r * Math.sin(th);
      y = gauss() * 0.085 * (1.4 - t * 0.7);
    }
    [y, z] = rotX(1.0, y, z); [x, y] = rotZ(-0.25, x, y);
    a[i * 4] = x; a[i * 4 + 1] = y; a[i * 4 + 2] = z;
  }
  return a;
}

function shapeSaturn(N){
  const a = new Float32Array(N * 4);
  const tilt = 0.6, roll = 0.25;
  for (let i = 0; i < N; i++){
    let x, y, z;
    if (rnd() < 0.62){
      let gx = gauss(), gy = gauss(), gz = gauss(); const l = Math.hypot(gx, gy, gz) || 1;
      const r = 1.65 + gauss() * 0.025;
      x = gx / l * r; y = gy / l * r; z = gz / l * r;
      // banded brightness is a color job; here just a few latitude ridges
      y += Math.sin(y * 9.0) * 0.012;
    } else {
      let r;
      do { r = 2.35 + rnd() * 1.75; } while ((r > 3.05 && r < 3.22 && rnd() < 0.9) || (r > 3.6 && rnd() < 0.5));
      const th = rnd() * Math.PI * 2;
      x = r * Math.cos(th); z = r * Math.sin(th); y = gauss() * 0.02;
    }
    [y, z] = rotX(tilt, y, z); [x, y] = rotZ(roll, x, y);
    a[i * 4] = x; a[i * 4 + 1] = y; a[i * 4 + 2] = z;
  }
  return a;
}

function shapeKnot(N){
  const a = new Float32Array(N * 4);
  const p = 2, q = 3, R0 = 2.0, r1 = 0.78, tube = 0.3;
  const curve = (t) => { const r = R0 + r1 * Math.cos(q * t); return [r * Math.cos(p * t), r * Math.sin(p * t), r1 * Math.sin(q * t)]; };
  for (let i = 0; i < N; i++){
    const t = rnd() * Math.PI * 2; const e = 1e-3;
    const c = curve(t), c2 = curve(t + e);
    let tx = c2[0] - c[0], ty = c2[1] - c[1], tz = c2[2] - c[2]; const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
    // normal = T x up
    let nx = ty * 1 - tz * 0, ny = tz * 0 - tx * 1, nz = tx * 0 - ty * 0; // cross(T,(0,0,1)) = (ty, -tx, 0)
    nx = ty; ny = -tx; nz = 0; const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
    const bx = ty * nz - tz * ny, by = tz * nx - tx * nz, bz = tx * ny - ty * nx;
    const ang = rnd() * Math.PI * 2; const rr = tube * (0.7 + 0.3 * Math.sqrt(rnd()));
    const ca = Math.cos(ang) * rr, sa = Math.sin(ang) * rr;
    let x = c[0] + nx * ca + bx * sa, y = c[1] + ny * ca + by * sa, z = c[2] + nz * ca + bz * sa;
    [y, z] = rotX(1.05, y, z);
    a[i * 4] = x; a[i * 4 + 1] = y; a[i * 4 + 2] = z;
  }
  return a;
}

function shapeHeart(N){
  const a = new Float32Array(N * 4);
  const f = (x, y, z) => { const q = x * x + 2.25 * z * z + y * y - 1; return q * q * q - x * x * y * y * y - 0.1125 * z * z * y * y * y; };
  let i = 0, tries = 0, maxTries = N * 80;
  while (i < N && tries < maxTries){
    tries++;
    const x = (rnd() * 2 - 1) * 1.35, y = rnd() * 2.65 - 1.25, z = (rnd() * 2 - 1) * 0.8;
    const v = f(x, y, z);
    if (v <= 0 && (v >= -0.12 || rnd() < 0.08)){ a[i * 4] = x * 2.05; a[i * 4 + 1] = (y - 0.05) * 2.05; a[i * 4 + 2] = z * 2.05; i++; }
  }
  while (i < N){ // fallback fill (never expected)
    const x = (rnd() * 2 - 1) * 1.35, y = rnd() * 2.65 - 1.25, z = (rnd() * 2 - 1) * 0.8;
    if (f(x, y, z) <= 0){ a[i * 4] = x * 2.05; a[i * 4 + 1] = (y - 0.05) * 2.05; a[i * 4 + 2] = z * 2.05; i++; }
  }
  return a;
}

function shapeHelix(N){
  const a = new Float32Array(N * 4);
  const H = 3.4, turns = 2.3, rad = 1.05, rungs = 22;
  const strand = (y, s) => { const th = (y / (2 * H)) * Math.PI * 2 * turns + s * Math.PI; return [Math.cos(th) * rad, Math.sin(th) * rad]; };
  for (let i = 0; i < N; i++){
    let x, y, z;
    if (rnd() < 0.56){
      y = (rnd() * 2 - 1) * H; const s = i & 1; const [sx, sz] = strand(y, s);
      x = sx + gauss() * 0.075; z = sz + gauss() * 0.075; y += gauss() * 0.03;
    } else {
      const k = Math.floor(rnd() * rungs); y = -H + (k + 0.5) * (2 * H / rungs);
      const [ax, az] = strand(y, 0), [bx, bz] = strand(y, 1); const u = rnd();
      x = ax + (bx - ax) * u + gauss() * 0.035; z = az + (bz - az) * u + gauss() * 0.035; y += gauss() * 0.035;
    }
    [x, z] = rotZ(0.0, x, z); // keep upright
    a[i * 4] = x; a[i * 4 + 1] = y; a[i * 4 + 2] = z;
  }
  return a;
}

function shapeLorenz(N){
  const a = new Float32Array(N * 4);
  const sig = 10, rho = 28, beta = 8 / 3, dt = 0.0045, traj = 6, per = Math.ceil(N / traj);
  let i = 0;
  for (let t = 0; t < traj && i < N; t++){
    let x = 0.1 + t * 0.37, y = 0.2 - t * 0.21, z = 20 + t * 1.3;
    for (let w = 0; w < 1500; w++){ const dx = sig * (y - x), dy = x * (rho - z) - y, dz = x * y - beta * z; x += dx * dt; y += dy * dt; z += dz * dt; }
    for (let k = 0; k < per && i < N; k++, i++){
      const dx = sig * (y - x), dy = x * (rho - z) - y, dz = x * y - beta * z; x += dx * dt; y += dy * dt; z += dz * dt;
      a[i * 4] = x * 0.125 + gauss() * 0.012; a[i * 4 + 1] = (z - 26) * 0.125 + gauss() * 0.012; a[i * 4 + 2] = y * 0.125 + gauss() * 0.012;
    }
  }
  return a;
}

function shapeLattice(N){
  const a = new Float32Array(N * 4);
  const n = Math.max(2, Math.floor(Math.cbrt(N))); const side = 5.0, step = side / (n - 1);
  let i = 0;
  for (let xi = 0; xi < n && i < N; xi++) for (let yi = 0; yi < n && i < N; yi++) for (let zi = 0; zi < n && i < N; zi++, i++){
    a[i * 4] = -side / 2 + xi * step; a[i * 4 + 1] = -side / 2 + yi * step; a[i * 4 + 2] = -side / 2 + zi * step;
  }
  for (; i < N; i++){ a[i * 4] = (rnd() - 0.5) * side; a[i * 4 + 1] = (rnd() - 0.5) * side; a[i * 4 + 2] = (rnd() - 0.5) * side; }
  return a;
}

async function shapeText(N, text = 'STARDUST'){
  const a = new Float32Array(N * 4);
  const W = 2048, H = 512;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d', { willReadFrequently: true });
  try { await document.fonts.load('800 200px Syne'); } catch (e) { /* fallback font */ }
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  let size = 230; ctx.font = `800 ${size}px Syne, 'Arial Black', Impact, sans-serif`;
  const spacing = 0.12;
  const measure = () => { let w = 0; for (const ch of text) w += ctx.measureText(ch).width + size * spacing; return w - size * spacing; };
  while (measure() > W * 0.92 && size > 60){ size -= 6; ctx.font = `800 ${size}px Syne, 'Arial Black', Impact, sans-serif`; }
  let x = (W - measure()) / 2;
  for (const ch of text){ const w = ctx.measureText(ch).width; ctx.fillText(ch, x + w / 2, H / 2 + size * 0.04); x += w + size * spacing; }
  const data = ctx.getImageData(0, 0, W, H).data;
  const cand = [];
  for (let p = 0; p < W * H; p++) if (data[p * 4 + 3] > 110) cand.push(p);
  if (cand.length === 0) return shapeGalaxy(N);
  const scale = 9.2 / W;
  for (let i = 0; i < N; i++){
    const p = cand[Math.floor(rnd() * cand.length)];
    const px = (p % W) + rnd(), py = Math.floor(p / W) + rnd();
    a[i * 4] = (px - W / 2) * scale; a[i * 4 + 1] = (H / 2 - py) * scale; a[i * 4 + 2] = gauss() * 0.11;
  }
  return a;
}

const SHAPES = [
  { name: 'Galaxy',     sub: 'three arms · dust lane',       make: shapeGalaxy,  turb: 1.0, spring: 1.0 },
  { name: 'Knot',       sub: 'torus knot 2 · 3',             make: shapeKnot,    turb: 0.8, spring: 1.1 },
  { name: 'Heart',      sub: 'taubin surface',               make: shapeHeart,   turb: 0.7, spring: 1.2 },
  { name: 'Helix',      sub: 'double strand · 22 rungs',     make: shapeHelix,   turb: 0.6, spring: 1.2 },
  { name: 'Saturn',     sub: 'ring gap at 3.1 radii',        make: shapeSaturn,  turb: 0.75, spring: 1.1 },
  { name: 'Lorenz',     sub: 'σ 10 · ρ 28 · β 8⁄3',          make: shapeLorenz,  turb: 0.9, spring: 1.0 },
  { name: 'Lattice',    sub: '64 × 64 × 64',                 make: shapeLattice, turb: 0.35, spring: 1.4 },
  { name: 'Stardust',   sub: 'the name in light',            make: shapeText,    turb: 0.5, spring: 1.3 },
];

const PALETTES = [
  { name: 'Nebula',  a: '#4f7cff', b: '#ff4fd8', c: '#ffffff' },
  { name: 'Ember',   a: '#ff3d00', b: '#ffc400', c: '#fff3c0' },
  { name: 'Aurora',  a: '#00ffa3', b: '#5b3cff', c: '#c8fff4' },
  { name: 'Ice',     a: '#a8e8ff', b: '#2a4bff', c: '#ffffff' },
  { name: 'Rose',    a: '#ff7eb6', b: '#7a1fff', c: '#ffe4f3' },
  { name: 'Toxic',   a: '#c6ff00', b: '#00e5ff', c: '#ffffff' },
];
