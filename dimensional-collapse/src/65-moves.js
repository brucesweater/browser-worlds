// ───────────────────────────────────────────────────────────────────────────
// 65 · Walking, and five moves that each repeal one law of the picture
//
//   01 距离 FOLD STEP  — distance is void: he folds into a line and unfolds elsewhere
//   02 空间 SEVER      — the picture plane itself is cut; the halves slide apart
//   03 重力 UPFALL     — gravity reverses: the rain rises and he leaves the ground
//   04 维度 FLATLAND   — a sphere where 3D becomes a drawing and a drawing becomes 3D
//   00 归零 ZERO       — every surface falls back to paper, then the world detonates out of him
//   (hold the pointer: STASIS — time stops for everything but him)
//   SEVER also cuts the buildings it crosses (33-destroy); ZERO puts them back.
// ───────────────────────────────────────────────────────────────────────────
const KEYS = new Set(), PAD = { x: 0, y: 0, id: null };
const MOVES = {
  step:   { cd: 0.5,  han: '折步',   en: 'Rule 01 · Distance',  nm: 'Fold Step' },
  sever:  { cd: 0.28, han: '次元斩', en: 'Rule 02 · Space',     nm: 'Sever' },
  upfall: { cd: 1.1,  han: '逆雨',   en: 'Rule 03 · Gravity',   nm: 'Upfall' },
  flat:   { cd: 0.9,  han: '降维',   en: 'Rule 04 · Dimension', nm: 'Flatland' },
  zero:   { cd: 7.5,  han: '归零',   en: 'Rule 00 · Every law', nm: 'Zero' },
};
const MS = {
  cd: { step: 0, sever: 0, upfall: 0, flat: 0, zero: 0 },
  step: null,
  cuts: [0, 1, 2].map(() => ({ t: 9, x: 0.5, y: 0.5, ang: 0, open: new Spring(0, 26), live: false })), cutN: 0,
  grav: new Spring(0, 2.4), gravT: 0,
  fold: new THREE.Vector3(0, -99, 0), foldR: new Spring(0, 6), foldT: 0,
  zeroT: -1, zmode: 0, zr0: 0, fired: false, zoom: new Spring(0, 5.5), cap: -1, gate: 0, inv: 0, tscale: 1, audP: 1,
  over: 0, ca: 0, glitch: 0, pose: [], poseT: 0,
};
const foldMesh = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), foldMat);
foldMesh.frustumCulled = false; foldMesh.renderOrder = 6; foldMesh.visible = false; scene.add(foldMesh);

// ── where he may walk: the avenue strip and the alley slot, plus a few posts to bump into ──
// the avenue, the north alley, the market street and the plaza (minus its monument)
const walkable = (x, z) => (Math.abs(z) <= 7.3 && Math.abs(x) <= 98) || (Math.abs(x) <= 2.7 && z < -7.3 && z >= -100)
  || (Math.abs(x) <= 3.5 && z > 7.3 && z <= 59.4) || (Math.abs(x) <= 24.6 && z > 59 && z <= 102.6 && Math.hypot(x, z - 81) > 3.4);
const POSTS = poles.map(p => [p.x, p.z, 0.4]).concat([[4.7, -6.45, 0.35], [3.25, -6.4, 0.3]], lamps.map(l => [l[0], l[1], 0.35]));
function walkTick(dt, camYaw) {
  const K = k => KEYS.has(k);
  let ix = (K('d') || K('arrowright') ? 1 : 0) - (K('a') || K('arrowleft') ? 1 : 0) + PAD.x;
  let iz = (K('s') || K('arrowdown') ? 1 : 0) - (K('w') || K('arrowup') ? 1 : 0) + PAD.y;
  const m = Math.hypot(ix, iz); if (m > 1) { ix /= m; iz /= m; }
  HS.ix = ix; HS.iz = iz;                                  // the chase camera steers with forward-and-sideways input
  const rooted = MS.step || MS.zmode === 1 || MS.zmode === 2;
  const cy = Math.cos(camYaw), sy = Math.sin(camYaw), sp = rooted ? 0 : lerp(3.0, 4.6, HS.lev);   // input is screen-relative
  const k = 1 - Math.exp(-(m > 0.01 ? 9 : 7.5) * dt);
  HS.vx += ((ix * cy + iz * sy) * sp - HS.vx) * k; HS.vz += ((-ix * sy + iz * cy) * sp - HS.vz) * k;
  let nx = HS.x + HS.vx * dt, nz = HS.z + HS.vz * dt;
  if (!walkable(nx, nz)) {                                 // slide along walls
    if (walkable(nx, HS.z)) { nz = HS.z; HS.vz = 0; } else if (walkable(HS.x, nz)) { nx = HS.x; HS.vx = 0; } else { nx = HS.x; nz = HS.z; HS.vx = HS.vz = 0; }
  }
  if (HS.lev < 0.5) for (const [px, pz, pr] of POSTS) { const dx = nx - px, dz = nz - pz, d = Math.hypot(dx, dz); if (d < pr && d > 1e-4) { nx = px + dx / d * pr; nz = pz + dz / d * pr; } }
  HS.x = nx; HS.z = nz; HS.speed = Math.hypot(HS.vx, HS.vz);
  if (HS.speed > 0.25) { const d = Math.atan2(-HS.vx, -HS.vz) - HS.yaw; HS.yaw += Math.atan2(Math.sin(d), Math.cos(d)) * (1 - Math.exp(-11 * dt)); }
  HS.gait += ((HS.speed > 0.3 ? 1 : 0) - HS.gait) * (1 - Math.exp(-8 * dt));
}

// ── body language: a queue of [seconds, umbrella pitch, umbrella roll, body twist, lift] ──
function pose(...seq) { MS.pose = seq; MS.poseT = 0; }
function poseTick(dt) {
  let g = [0, 0, 0, 0, 0];
  if (MS.pose.length) {
    MS.poseT += dt;
    while (MS.pose.length && MS.poseT > MS.pose[0][0]) { MS.poseT -= MS.pose[0][0]; MS.pose.shift(); }
    if (MS.pose.length) g = MS.pose[0];
  }
  HS.rx.t = g[1]; HS.rz.t = g[2]; HS.tw.t = g[3]; HS.up.t = g[4];
  HS.rx.step(dt); HS.rz.step(dt); HS.tw.step(dt); HS.up.step(dt);
}

// ── the title card ──
const callEl = document.getElementById('call'), barBtns = {};
function callout(M) {
  callEl.querySelector('.k').textContent = M.han; callEl.querySelector('.e').textContent = M.en + ' // ' + M.nm;
  callEl.classList.remove('go'); void callEl.offsetWidth; callEl.classList.add('go');
}

// 01 · FOLD STEP
function castStep() {
  let dx = HS.vx, dz = HS.vz, m = Math.hypot(dx, dz);
  if (m < 0.4) { dx = -Math.sin(HS.yaw); dz = -Math.cos(HS.yaw); m = 1; }
  dx /= m; dz /= m;
  let tx = HS.x, tz = HS.z;
  for (let s = 0.5; s <= 7.5; s += 0.5) { const qx = HS.x + dx * s, qz = HS.z + dz * s; if (!walkable(qx, qz)) break; tx = qx; tz = qz; }
  MS.step = { t: 0, x0: HS.x, z0: HS.z, x1: tx, z1: tz, dx, dz, done: false };
  HS.yaw = Math.atan2(-dx, -dz); AUDIO.fx('step');
}
function stepTick(dt) {
  const s = MS.step; if (!s) return;
  s.t += dt;
  if (!s.done) {
    HS.sq = lerp(1, 0.05, clamp(s.t / 0.07, 0, 1));         // folded edge-on to the camera: a single ink line
    if (s.t >= 0.07) {
      s.done = true;
      [0, 0.22, 0.45, 0.68, 0.9].forEach((f, i) => ghostSpawn(i, lerp(s.x0, s.x1, f), HS.levY, lerp(s.z0, s.z1, f), 0.55 + f * 0.5, 1.15 - f * 0.45));
      HS.x = s.x1; HS.z = s.z1; HS.vx = s.dx * 2; HS.vz = s.dz * 2;
      S.kick.v += 2.6; MS.ca = Math.max(MS.ca, 0.85);
    }
  } else { HS.sq = lerp(0.05, 1, sstep(0, 0.16, s.t - 0.07)); if (s.t > 0.24) { HS.sq = 1; MS.step = null; } }
}

// 02 · SEVER
function castSever() {
  const k = MS.cutN++, c = MS.cuts[k % 3], sgn = k % 2 ? 1 : -1, h = FU.uHeroS.value;
  c.t = 0; c.live = true; c.open.snap(0);
  c.ang = [-0.42, 0.5, -0.12, 0.8, -0.72, 0.24][k % 6] + (Math.random() - 0.5) * 0.16;
  c.x = h.x + (Math.random() - 0.5) * 0.08; c.y = Math.min(h.y + 0.25 + Math.random() * 0.1, 0.9);   // the wound opens over his head, never through him
  MS.hits = severWorld(c.x, c.y, c.ang, sgn);                   // the same line, as a plane through the city: buildings on it are cut
  pose([0.06, 0.9, -0.9 * sgn, 0.55 * sgn, 0.1], [0.2, -1.75, 0.9 * sgn, -0.7 * sgn, 0]);   // wind up, then the stroke
  S.kick.v += 3.4; FX.shockT = 0; FX.shockK = 0.5; MS.glitch = 1; MS.ca = Math.max(MS.ca, 0.7);
  AUDIO.fx('sever');
}
function severTick(dt) {
  MS.cuts.forEach((c, i) => {
    const u = FU.uCut.value[i];
    if (!c.live) { u.w = 0; FU.uCutF.value[i] = 0; return; }
    c.t += dt;
    const closing = c.t > 0.95;
    c.open.w = closing ? 4.6 : 26; c.open.t = c.t > 0.05 && !closing ? 1 : 0;      // snaps open, heals slowly
    const o = Math.max(0, c.open.step(dt));
    u.set(c.x, c.y, c.ang, o); FU.uCutF.value[i] = 1.6 * Math.exp(-c.t * 13);
    if (closing && o < 0.002) c.live = false;
  });
}

// 03 · UPFALL (press again to let gravity back)
function castUpfall() {
  if (MS.gravT > 0) { MS.gravT = 0; AUDIO.fx('downfall'); return { han: '落雨', en: 'Rule 03 · Gravity', nm: 'Restored' }; }
  MS.gravT = 10; pose([0.6, 0.25, 0, 0, 0.26]);
  FX.shockT = 0; FX.shockK = 0.4; S.kick.v -= 2.2; AUDIO.fx('upfall');
}

// 04 · FLATLAND
function castFlat() {
  const fx = -Math.sin(HS.yaw), fz = -Math.cos(HS.yaw);
  MS.fold.set(HS.x + fx * 3.2, 1.1 + HS.levY, HS.z + fz * 3.2); MS.foldT = 9; MS.foldR.snap(0); MS.foldR.v = 72;   // overshoots, then settles
  pose([0.3, -1.25, 0, 0, 0.05]); S.kick.v += 1.6; MS.ca = Math.max(MS.ca, 0.4); AUDIO.fx('flat');
}

// 00 · ZERO
function castZero() {
  MS.zeroT = 0; MS.zr0 = Math.min(U.uWaveR.value, 170); MS.fired = false; MS.reset = false; MS.gravT = 0; MS.foldT = 0;
  pose([1.3, 0.35, 0.07, 0, 0.3], [0.22, -1.2, 0, 0, 0]); AUDIO.fx('zeroIn');
}
function zeroTick(dt) {
  if (MS.zeroT < 0) { MS.zmode = 0; MS.cap = -1; MS.gate = 0; MS.tscale = 1; MS.audP = 1; MS.inv = 0; MS.zoom.t = 0; return; }
  const t = MS.zeroT += dt;
  if (t < 0.95) {                                          // A · every surface falls back into the page, from the horizon inward
    MS.zmode = 1; MS.cap = Math.max(0, (MS.zr0 + 1) * Math.exp(-7 * t) - 1);
    MS.gate = 1; MS.tscale = 1 - 0.97 * sstep(0, 0.5, t); MS.audP = 1 - sstep(0, 0.8, t); MS.zoom.t = 1;
  } else if (t < 1.4) {                                    // B · zero: one frozen sheet, flipped twice to its negative
    MS.zmode = 2; MS.cap = 0; MS.gate = 0; MS.tscale = 0; MS.audP = 0; MS.zoom.t = 1;
    if (!MS.reset) { MS.reset = true; restoreAll(); }      // zero means zero: every building stands again
    MS.inv = (t > 1.12 && t < 1.22) || (t > 1.3 && t < 1.34) ? 1 : 0;
  } else {                                                 // C · detonation: the world comes back all at once, out of him
    if (!MS.fired) {
      MS.fired = true; MS.inv = 0; IN.pt = 1; IN.pv = 0;
      FX.shockT = 0; FX.shockK = 1.6; FX.flashT = 0; S.kick.v += 9; MS.over = 1; MS.ca = 1; MS.glitch = 1; AUDIO.fx('zeroOut');
    }
    const u = t - 1.4;
    MS.zmode = 3; MS.cap = 0.6 * (Math.exp(4.6 * u) - 1); MS.gate = 1 - sstep(1.2, 1.7, u);
    MS.tscale = 1 + 2.5 * Math.exp(-3 * u); MS.audP = sstep(0, 0.5, u); MS.zoom.t = 0;
    if (u > 1.75) MS.zeroT = -1;
  }
}

const CAST = { step: castStep, sever: castSever, upfall: castUpfall, flat: castFlat, zero: castZero };
function cast(name) {
  const M = MOVES[name];
  if (!M || MS.cd[name] > 0 || (MS.zeroT >= 0 && MS.zeroT < 1.5)) return false;      // nothing interrupts Zero
  MS.cd[name] = M.cd;
  callout(CAST[name]() || M);
  return true;
}

function movesTick(dt, camYaw) {
  for (const k in MS.cd) if (MS.cd[k] > 0) MS.cd[k] = Math.max(0, MS.cd[k] - dt);
  zeroTick(dt);
  // gravity
  if (MS.gravT > 0) MS.gravT -= dt;
  MS.grav.t = MS.gravT > 0 ? 1 : 0;
  const g = clamp(MS.grav.step(dt), 0, 1);
  HS.lev = g; HS.levY = g * (1.25 + 0.1 * Math.sin(wall * 1.15));
  U.uRainV.value = lerp(1, -1.35, g);
  // flatland
  if (MS.foldT > 0) MS.foldT -= dt;
  MS.foldR.t = MS.foldT > 0 ? 6.2 : 0;
  const fr = Math.max(0, MS.foldR.step(dt));
  U.uFold.value.set(MS.fold.x, MS.fold.y, MS.fold.z, fr); foldMesh.visible = fr > 0.03;
  severTick(dt); stepTick(dt); walkTick(dt, camYaw); poseTick(dt); ghostsUpdate(dt);
  MS.over *= Math.exp(-2.2 * dt); MS.ca *= Math.exp(-5 * dt); MS.glitch *= Math.exp(-6 * dt);
  for (const k in barBtns) {                               // cooldown wipes and "still active" states on the skill bar
    const b = barBtns[k], v = Math.round(clamp(MS.cd[k] / MOVES[k].cd, 0, 1) * 20);
    if (b._v !== v) { b._v = v; b.style.setProperty('--cd', v / 20); }
    const on = (k === 'upfall' && MS.gravT > 0) || (k === 'flat' && MS.foldT > 0) || (k === 'zero' && MS.zeroT >= 0);
    if (b._on !== on) { b._on = on; b.classList.toggle('on', on); }
  }
}

// ── controls: skill buttons and the touch stick (keys are wired in 70-main) ──
document.querySelectorAll('#bar button[data-m]').forEach(b => {
  barBtns[b.dataset.m] = b;
  b.addEventListener('pointerdown', e => { e.stopPropagation(); e.preventDefault(); wake(); cast(b.dataset.m); });
});
{
  const stick = document.getElementById('stick'), knob = stick.firstElementChild;
  const move = e => {
    const r = stick.getBoundingClientRect(), R = r.width / 2;
    let x = (e.clientX - r.left - R) / (R * 0.7), y = (e.clientY - r.top - R) / (R * 0.7);
    const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; }
    PAD.x = x; PAD.y = y; knob.style.transform = `translate(${(x * R * 0.55).toFixed(1)}px,${(y * R * 0.55).toFixed(1)}px)`;
  };
  const end = e => { if (PAD.id !== e.pointerId) return; PAD.id = null; PAD.x = PAD.y = 0; knob.style.transform = ''; };
  stick.addEventListener('pointerdown', e => {
    e.stopPropagation(); e.preventDefault(); PAD.id = e.pointerId; wake(); move(e);
    try { stick.setPointerCapture(e.pointerId); } catch (err) { /* pointer already gone */ }
  });
  stick.addEventListener('pointermove', e => { if (PAD.id === e.pointerId) move(e); });
  stick.addEventListener('pointerup', end); stick.addEventListener('pointercancel', end);
}
