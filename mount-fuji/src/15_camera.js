/* ============================== 16. CAMERA & CONTROLS ==============================
   Orbit (drag / wheel / pinch / right-drag pan) with damping and terrain collision, free-fly
   (WASD + mouse, Space / Shift), animated presets, Diamond-Fuji solver, cinematic tour. */
const Cam = {
  cam: null, mode: 'orbit',
  target: V3(0, 3000, 0), dist: 19000, az: 0, pol: 1.5,            // current orbit state
  gTarget: V3(0, 3000, 0), gDist: 19000, gAz: 0, gPol: 1.5,        // goal (damped toward)
  fov: CONFIG.camera.fov, gFov: CONFIG.camera.fov,
  fly: { pos: V3(0, 4000, 4000), yaw: 0, pitch: -0.2, vel: V3(0, 0, 0), speed: CONFIG.camera.flySpeed },
  keys: {}, anim: null, shake: V3(0, 0, 0), shakeAmp: 0, tour: null, userTouched: 0
};

function initCamera(canvas) {
  const C = CONFIG.world;
  Cam.cam = new THREE.PerspectiveCamera(Cam.fov, 1, C.camNear, C.camFar);
  Cam.cam.matrixAutoUpdate = true;
  const ptr = new Map(); let lastPinch = 0, lastMid = null;
  const stopAuto = () => { if (Cam.anim && Cam.anim.user) Cam.anim = null; Cam.userTouched = performance.now(); if (Cam.tour) stopTour(); };
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('pointerdown', e => {
    canvas.setPointerCapture(e.pointerId); ptr.set(e.pointerId, { x: e.clientX, y: e.clientY, b: e.button, shift: e.shiftKey }); stopAuto();
    if (ptr.size === 2) { const p = [...ptr.values()]; lastPinch = Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y); lastMid = { x: (p[0].x + p[1].x) / 2, y: (p[0].y + p[1].y) / 2 }; }
    if (typeof Compare !== 'undefined' && Compare.pointerDown(e)) { ptr.delete(e.pointerId); }
  });
  const end = e => { ptr.delete(e.pointerId); if (typeof Compare !== 'undefined') Compare.pointerUp(e); };
  canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('pointermove', e => {
    if (typeof Compare !== 'undefined' && Compare.pointerMove(e)) return;
    const p = ptr.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    const h = canvas.clientHeight || 1;
    if (ptr.size === 1) {
      if (Cam.mode === 'fly') { Cam.fly.yaw -= dx * 0.0032; Cam.fly.pitch = clamp(Cam.fly.pitch - dy * 0.0032, -1.5, 1.5); }
      else if (p.b === 2 || p.shift) panOrbit(dx, dy, h);
      else { Cam.gAz -= dx * 0.0052; Cam.gPol = clamp(Cam.gPol - dy * 0.0042, 0.03, 2.2); }
    } else if (ptr.size === 2) {
      const q = [...ptr.values()], d = Math.hypot(q[0].x - q[1].x, q[0].y - q[1].y), mid = { x: (q[0].x + q[1].x) / 2, y: (q[0].y + q[1].y) / 2 };
      if (lastPinch > 0) zoomBy(lastPinch / Math.max(d, 1));
      if (lastMid && Cam.mode === 'orbit') panOrbit((mid.x - lastMid.x) * 0.5, (mid.y - lastMid.y) * 0.5, h);
      lastPinch = d; lastMid = mid;
    }
  });
  canvas.addEventListener('wheel', e => { e.preventDefault(); stopAuto();
    const k = Math.exp(clamp(e.deltaY, -240, 240) * (e.ctrlKey ? 0.01 : 0.0016));
    if (Cam.mode === 'fly') Cam.fly.speed = clamp(Cam.fly.speed / k, 8, 12000); else zoomBy(k); }, { passive: false });
  addEventListener('keydown', e => { if (e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return; Cam.keys[e.code] = true; });
  addEventListener('keyup', e => { Cam.keys[e.code] = false; });
  addEventListener('blur', () => { Cam.keys = {}; });
}
/** lowest allowed eye height at x,z: the ground, or the surface of a lake / the sea */
function camFloor(x, z) {
  const ex = U.uExag.value; let g = Math.max(groundY(x, z), 0);
  for (const l of CONFIG.geo.lakes) if (lakeCapsuleDist(l, x, z) < 600 && groundRaw(x, z) < l.level) g = Math.max(g, l.level * ex);
  return g;
}
function zoomBy(k) { Cam.gDist = clamp(Cam.gDist * k, CONFIG.camera.minDist, CONFIG.camera.maxDist); }
function panOrbit(dx, dy, h) {
  const s = Cam.dist * 2 * Math.tan(Cam.fov * DEG / 2) / h;
  const rx = Math.cos(Cam.az), rz = -Math.sin(Cam.az);             // camera right (xz)
  const fx = -Math.sin(Cam.az), fz = -Math.cos(Cam.az);            // camera forward on the ground
  const k = 1 / Math.max(Math.cos(Math.min(Cam.pol, 1.45)), 0.25);
  Cam.gTarget.x += (-dx * rx + dy * fx * k) * s; Cam.gTarget.z += (-dx * rz + dy * fz * k) * s;
  const lim = CONFIG.world.farHalf * 1.4; Cam.gTarget.x = clamp(Cam.gTarget.x, -lim, lim); Cam.gTarget.z = clamp(Cam.gTarget.z, -lim, lim);
  Cam.gTarget.y = Math.max(groundY(Cam.gTarget.x, Cam.gTarget.z), 0);
}
/** set orbit state from an eye position and a look-at point */
function orbitFrom(pos, look, snap) {
  const d = new THREE.Vector3().subVectors(pos, look), dist = Math.max(d.length(), 1);
  Cam.gTarget.copy(look); Cam.gDist = dist; Cam.gPol = Math.acos(clamp(d.y / dist, -1, 1));
  let az = Math.atan2(d.x, d.z); az = Cam.az + Math.atan2(Math.sin(az - Cam.az), Math.cos(az - Cam.az)); Cam.gAz = az;
  if (snap) { Cam.target.copy(look); Cam.dist = dist; Cam.pol = Cam.gPol; Cam.az = Cam.gAz; }
}
const _cp = new THREE.Vector3(), _cl = new THREE.Vector3(), _cq = new THREE.Vector3();
function updateCamera(dt) {
  const cam = Cam.cam, C = CONFIG.camera;
  if (Cam.anim) {                                   // animated fly-to (presets, cinematic tour)
    const a = Cam.anim; a.t += dt / a.dur; const t = Math.min(a.t, 1), e = t * t * t * (t * (6 * t - 15) + 10);
    _cp.lerpVectors(a.p0, a.p1, e); _cl.lerpVectors(a.l0, a.l1, e);
    _cp.y += Math.sin(Math.PI * e) * a.lift;
    Cam.fov = Cam.gFov = lerp(a.f0, a.f1, e);
    const g = camFloor(_cp.x, _cp.z) + C.eye; if (_cp.y < g) _cp.y = g;
    cam.position.copy(_cp); cam.up.set(0, 1, 0); cam.lookAt(_cl);
    orbitFrom(_cp, _cl, true); Cam.fly.pos.copy(_cp);
    if (a.t >= 1) { Cam.anim = null; if (a.done) a.done(); }
  } else if (Cam.mode === 'fly') {
    const f = Cam.fly, k = Cam.keys, cy = Math.cos(f.yaw), sy = Math.sin(f.yaw), cp = Math.cos(f.pitch), sp = Math.sin(f.pitch);
    const fw = _cp.set(-sy * cp, sp, -cy * cp), rt = _cl.set(cy, 0, -sy);
    let mx = (k.KeyD ? 1 : 0) - (k.KeyA ? 1 : 0), mz = (k.KeyW ? 1 : 0) - (k.KeyS ? 1 : 0), my = (k.Space ? 1 : 0) - ((k.ShiftLeft || k.ShiftRight) ? 1 : 0);
    const boost = k.ControlLeft ? 4 : 1, agl = Math.max(f.pos.y - groundY(f.pos.x, f.pos.z), 2);
    const sp2 = f.speed * boost * clamp(agl / 150, 0.25, 40);
    _cq.set(0, 0, 0).addScaledVector(fw, mz).addScaledVector(rt, mx); _cq.y += my; if (_cq.lengthSq() > 0) _cq.normalize().multiplyScalar(sp2);
    f.vel.lerp(_cq, 1 - Math.exp(-dt * 6)); f.pos.addScaledVector(f.vel, dt);
    const lim = CONFIG.world.farHalf * 1.6; f.pos.x = clamp(f.pos.x, -lim, lim); f.pos.z = clamp(f.pos.z, -lim, lim);
    const g = camFloor(f.pos.x, f.pos.z) + C.eye; if (f.pos.y < g) { f.pos.y = g; if (f.vel.y < 0) f.vel.y = 0; }
    f.pos.y = Math.min(f.pos.y, 120000);
    cam.position.copy(f.pos); cam.up.set(0, 1, 0); _cq.copy(f.pos).add(fw); cam.lookAt(_cq);
  } else {
    const r = 1 - Math.exp(-dt * 7);
    Cam.target.lerp(Cam.gTarget, r); Cam.dist += (Cam.gDist - Cam.dist) * r; Cam.az += (Cam.gAz - Cam.az) * r; Cam.pol += (Cam.gPol - Cam.pol) * r; Cam.fov += (Cam.gFov - Cam.fov) * r;
    const sp = Math.sin(Cam.pol);
    _cp.set(Cam.target.x + Cam.dist * sp * Math.sin(Cam.az), Cam.target.y + Cam.dist * Math.cos(Cam.pol), Cam.target.z + Cam.dist * sp * Math.cos(Cam.az));
    const g = camFloor(_cp.x, _cp.z) + C.eye; if (_cp.y < g) _cp.y = g;            // never below the terrain
    cam.position.copy(_cp); cam.up.set(0, 1, 0); cam.lookAt(Cam.target);
    Cam.fly.pos.copy(_cp);
  }
  // earthquake / blast shake (reduced for prefers-reduced-motion)
  if (Cam.shakeAmp > 0.0005) {
    const a = Cam.shakeAmp * (REDUCED_MOTION ? 0.12 : 1), t = performance.now() * 0.001;
    cam.position.x += Math.sin(t * 43.1) * Math.sin(t * 17.3) * a; cam.position.y += Math.sin(t * 51.7 + 1.3) * Math.sin(t * 13.1) * a * 0.7; cam.position.z += Math.sin(t * 37.9 + 2.1) * Math.sin(t * 19.7) * a;
    cam.rotation.z += Math.sin(t * 29.3) * a * 0.0006;
  }
  if (cam.fov !== Cam.fov) { cam.fov = Cam.fov; }
  cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
}
function flyTo(pos, look, fov, dur, user, done) {
  const cam = Cam.cam, dir = new THREE.Vector3(); cam.getWorldDirection(dir);
  const p0 = cam.position.clone(), l0 = p0.clone().addScaledVector(dir, Math.max(Cam.mode === 'orbit' ? Cam.dist : 3000, 500));
  const d = p0.distanceTo(pos);
  Cam.anim = { p0: p0, p1: pos.clone(), l0: l0, l1: look.clone(), f0: Cam.fov, f1: fov || CONFIG.camera.fov, t: 0, dur: dur || 3.5, lift: Math.min(d * 0.16, 9000), user: !!user, done: done };
  if (Cam.mode === 'fly') setFlyMode(false);
}
function setFlyMode(on) {
  if (on && Cam.mode !== 'fly') { const dir = new THREE.Vector3(); Cam.cam.getWorldDirection(dir); Cam.fly.pos.copy(Cam.cam.position); Cam.fly.yaw = Math.atan2(-dir.x, -dir.z); Cam.fly.pitch = Math.asin(clamp(dir.y, -1, 1)); Cam.fly.vel.set(0, 0, 0); Cam.mode = 'fly'; }
  else if (!on && Cam.mode === 'fly') { const dir = new THREE.Vector3(); Cam.cam.getWorldDirection(dir);
    // look target = point on the ground ahead (or 4 km out)
    let t = 4000; for (let s = 50; s < 40000; s *= 1.25) { const x = Cam.cam.position.x + dir.x * s, y = Cam.cam.position.y + dir.y * s, z = Cam.cam.position.z + dir.z * s; if (y < groundY(x, z)) { t = s; break; } }
    const look = Cam.cam.position.clone().addScaledVector(dir, t); Cam.mode = 'orbit'; orbitFrom(Cam.cam.position, look, true); }
}

/* ---- presets ---- */
function shorePoint(li, dirx, dirz, back) {
  const l = CONFIG.geo.lakes[li]; let x = (l.a[0] + l.b[0]) * 500, z = (l.a[1] + l.b[1]) * 500;
  for (let i = 0; i < 400; i++) { if (groundRaw(x, z) > l.level + 0.4) break; x += dirx * 10; z += dirz * 10; }
  return [x - dirx * back, z - dirz * back];
}
const PRESETS = [
  { id: 'kawaguchi', label: 'Lake Kawaguchi · 逆さ富士', get() {
      const l = CONFIG.geo.lakes[1]; let x = 2100, z = -17350; for (let i = 0; i < 300; i++) { if (groundRaw(x, z) > l.level + 0.4) break; z -= 8; }
      z += 14; return { pos: V3(x, Math.max(groundY(x, z), l.level * U.uExag.value) + 2.4, z), look: V3(150, (l.level + 520) * U.uExag.value, 0), fov: 40 }; } },
  { id: 'chureito', label: 'Chūreitō pagoda · 忠霊塔', get() {
      const p = km(CONFIG.geo.pagoda), n = Math.hypot(p[0], p[1]), fx = -p[0] / n, fz = -p[1] / n, lx = fz, lz = -fx;       // f: toward the summit, l: to the left
      const x = p[0] - fx * 74 + lx * 21, z = p[1] - fz * 74 + lz * 21, y = Math.max(groundY(x, z) + 4, groundY(p[0], p[1]) + 25);
      return { pos: V3(x, y, z), look: V3(x + fx * 3000 - lx * 330, y + 95, z + fz * 3000 - lz * 330), fov: 40 }; } },
  { id: 'shoji', label: 'Lake Shōji · 子抱き富士', get() {
      const l = CONFIG.geo.lakes[3], cx = (l.a[0] + l.b[0]) * 500, cz = (l.a[1] + l.b[1]) * 500, n = Math.hypot(cx, cz);
      const s = shorePoint(3, cx / n, cz / n, 12);
      return { pos: V3(s[0], Math.max(groundY(s[0], s[1]), l.level * U.uExag.value) + 2.2, s[1]), look: V3(0, 2150 * U.uExag.value, 0), fov: 27 }; } },
  { id: 'summit', label: 'Summit crater · 大内院', get() { const e = U.uExag.value; return { pos: V3(-980, 4230 * e, -1180), look: V3(40, 3590 * e, 60), fov: 52 }; } },
  { id: 'hoei', label: 'Hōei crater · 宝永火口', get() {
      const c = CONFIG.geo.hoei.craters[0], p = azr(c[0], c[1]), q = azr(c[0] + 14, c[1] + 2300), e = U.uExag.value;
      return { pos: V3(q[0], groundY(q[0], q[1]) + 950, q[1]), look: V3(p[0], 2560 * e, p[1]), fov: 46 }; } },
  { id: 'yoshida', label: 'Yoshida trail · 吉田ルート', get() {
      const tr = World.trails[0], a = [0, 0], b = [0, 0]; let s = tr.total * 0.42;
      for (let i = 0; i < 200; i++) { trailPoint(tr, s, a); if (groundRaw(a[0], a[1]) > 3080) break; s += tr.total * 0.004; }
      trailPoint(tr, s + 260, b);
      return { pos: V3(a[0], groundY(a[0], a[1]) + 1.9, a[1]), look: V3(b[0] * 0.55, groundY(b[0], b[1]) + 190, b[1] * 0.55), fov: 62 }; } },
  { id: 'tea', label: 'South · tea fields 茶畑', get() {
      // look for the best patch of fields on the south-south-west foothills (the Hōei shoulder shows on the skyline from here)
      let best = azr(209, 12800), bs = -1;
      for (let az = 203; az <= 216; az += 1.5) for (let r = 11500; r <= 17000; r += 400) { const p = azr(az, r), h = groundRaw(p[0], p[1]);
        const sc = maskAt(p[0], p[1], 1) + maskAt(p[0] * 0.97, p[1] * 0.97, 1) * 0.7 - maskAt(p[0], p[1], 0) * 2 - (h > 760 ? 1 : 0); if (sc > bs) { bs = sc; best = p; } }
      return { pos: V3(best[0], groundY(best[0], best[1]) + 7, best[1]), look: V3(300, 2100 * U.uExag.value, 0), fov: 33 }; } },
  { id: 'satellite', label: 'Satellite · 衛星', get() { return { pos: V3(2000, 64000, 30000), look: V3(0, 1200, -2500), fov: 40 }; } },
  { id: 'diamond', label: 'Diamond Fuji · ダイヤモンド富士', get() { return solveDiamondFuji(); } }
];
function goPreset(id, dur) {
  const p = PRESETS.find(q => q.id === id); if (!p) return;
  const v = p.get(); if (!v) return;
  if (v.time !== undefined && typeof setTime === 'function') setTime(v.time);
  flyTo(v.pos, v.look, v.fov, dur === undefined ? 3.6 : dur, true);
  if (typeof UI !== 'undefined' && UI.toast) UI.toast(p.label + (v.note ? ' — ' + v.note : ''));
}
/** Diamond Fuji: find a ground viewpoint and a time today at which the sun's centre sits exactly on the summit.
    For each minute near sunrise / sunset the viewpoint must lie on the anti-solar ray through the summit;
    walk outward along that ray until the terrain (plus eye height, with earth curvature) meets it. */
function solveDiamondFuji() {
  const out = { sun: {}, moon: {} }, exag = U.uExag.value, pk = World.peak, top = pk.h * exag, Rr = CONFIG.world.earthR;
  let best = null;
  const pm = S.time >= 12;
  for (let pass = 0; pass < 2 && !best; pass++) {
    const evening = pass === 0 ? pm : !pm;
    for (let t = evening ? 14 : 4; t < (evening ? 19.5 : 9); t += 1 / 60) {
      Astro.compute(S.month, t, out); const s = out.sun; if (s.y < 0.03 || s.y > 0.26) continue;
      const hl = Math.hypot(s.x, s.z), dx = -s.x / hl, dz = -s.z / hl, tanA = s.y / hl;
      for (let d = 9000; d < 34000; d += 60) {
        const x = pk.x + dx * d, z = pk.z + dz * d;
        const lake = CONFIG.geo.lakes.find(l => lakeCapsuleDist(l, x, z) < 0 && groundRaw(x, z) < l.level), surf = lake ? lake.level * exag : groundY(x, z);
        const ray = top - d * tanA - d * d / (2 * Rr);                    // height of the sun–summit line at distance d (as rendered)
        const forest = lake ? 0 : maskAt(x, z, 2), clr = 2 + 34 * forest;  // stand clear of the tree tops
        if (ray - surf <= clr) {
          if (groundRaw(x, z) > 0.5 && ray - surf > 1.2) {
            // prefer lake shores (Yamanaka, Motosu, Tanuki are the classic spots) and open ground at ~17 km
            const sc = Math.abs(d - 17000) + (evening === pm ? 0 : 2500) + (lake ? -3000 : forest * 2500 + maskAt(x, z, 0) * 3000);
            if (!best || sc < best.sc) best = { sc: sc, x: x, z: z, y: ray, t: t, d: d };
          }
          break;
        }
      }
    }
  }
  if (!best) { if (typeof UI !== 'undefined') UI.toast('No Diamond Fuji viewpoint found for this date'); return null; }
  const hh = Math.floor(best.t), mm = Math.round((best.t - hh) * 60);
  return { pos: V3(best.x, best.y, best.z), look: V3(pk.x, top - 260, pk.z), fov: 13, time: best.t, note: fmt2(hh) + ':' + fmt2(mm % 60) + ' JST, ' + (best.d / 1000).toFixed(1) + ' km away' };
}

/* ---- cinematic tour: glide between presets while time and seasons drift ---- */
const TOUR = ['kawaguchi', 'chureito', 'summit', 'shoji', 'hoei', 'tea', 'yoshida', 'satellite'];
function startTour() { Cam.tour = { i: -1, hold: 0 }; nextTourStop(); }
function stopTour() { Cam.tour = null; if (Cam.anim && !Cam.anim.user) Cam.anim = null; if (typeof UI !== 'undefined') UI.sync(); }
function nextTourStop() {
  const T = Cam.tour; if (!T) return; T.i = (T.i + 1) % TOUR.length;
  const v = PRESETS.find(q => q.id === TOUR[T.i]).get();
  flyTo(v.pos, v.look, v.fov, 16, false, () => { if (Cam.tour) Cam.tour.hold = 7; });
  if (T.i > 0 && T.i % 2 === 0 && typeof setMonth === 'function') setMonth((S.monthT + 3) % 12);
}
function updateTour(dt) {
  const T = Cam.tour; if (!T) return;
  if (!Cam.anim) { Cam.gAz += dt * 0.012; T.hold -= dt; if (T.hold <= 0) nextTourStop(); }
}
