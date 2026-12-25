// ───────────────────────────────────────────────────────────────────────────
// 70 · Interaction, camera solve, frame loop, HUD
//      Nothing here moves linearly: every quantity rides a critically damped
//      spring, and the scrub itself is a flywheel with magnetic detents.
// ───────────────────────────────────────────────────────────────────────────
const S = {
  p: new Spring(0, 4.4), hold: new Spring(0, 6.5), orbit: new Spring(0, 2.1), px: new Spring(0, 4.5), py: new Spring(0, 4.5),
  roll: new Spring(0, 2.6), kick: new Spring(0, 8), vel: new Spring(0, 9),
  cx: new Spring(0, 5.2), cz: new Spring(0, 5.2), wx: new Spring(0, 13), wz: new Spring(0, 13),   // camera focus and wave origin trail the walker
  cyaw: new Spring(0, 6), cpit: new Spring(5, 4), cfy: new Spring(2.3, 4), cH: new Spring(10, 3),  // view: yaw, pitch (deg), focus height, frame height H
  ceil: new Spring(0, 3.2),                                                                         // bird view's cutaway: 0 = whole buildings, 1 = ground floors only
};
const IN = { pt: 0, pv: 0, holding: false, holdT: 0, dir: 1, mx: 0, my: 0, touched: false };
// ── camera: three views, free look by dragging, and a lens that nothing may block ──
const VIEWS = [
  { han: '追', nm: 'Chase', pitch: 5, fy: 2.3, H: 10 },      // behind and a little above him; leans into his turns
  { han: '影', nm: 'Cinema', pitch: -7, fy: 1.55, H: 10 },   // the original low angle down the alley
  { han: '俯', nm: 'Bird', pitch: 56, fy: 1.0, H: 18 },      // high over the streets, buildings cut away to their ground floors
];
const CAM = { mode: 0, yaw: 0, pit: 0, manualT: 9, dragged: false };
function setView(m) {
  CAM.mode = ((m % 3) + 3) % 3; CAM.pit = 0; const v = VIEWS[CAM.mode];
  if (CAM.mode === 1) CAM.yaw = Math.round(CAM.yaw / (2 * Math.PI)) * 2 * Math.PI;
  callout({ han: v.han, en: 'View', nm: v.nm });
}
document.getElementById('view').addEventListener('pointerdown', e => { e.stopPropagation(); e.preventDefault(); wake(); setView(CAM.mode + 1); });
// Distance along a ray to a building's box: -1 = the ray starts inside it, Infinity = it misses.
function rayBox(ox, oy, oz, dx, dy, dz, f) {
  let t0 = -1e9, t1 = 1e9, a, b;
  if (Math.abs(dx) < 1e-6) { if (ox < f.x0 || ox > f.x1) return Infinity; } else { a = (f.x0 - ox) / dx; b = (f.x1 - ox) / dx; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); }
  const h = Math.min(f.h, U.uCeil.value);
  if (Math.abs(dy) < 1e-6) { if (oy < 0 || oy > h) return Infinity; } else { a = -oy / dy; b = (h - oy) / dy; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); }
  if (Math.abs(dz) < 1e-6) { if (oz < f.zb || oz > f.zf) return Infinity; } else { a = (f.zb - oz) / dz; b = (f.zf - oz) / dz; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); }
  return t0 > t1 || t1 < 0 ? Infinity : t0 < 0 ? -1 : t0;
}
// How far is the way clear from the subject back toward the lens (capped at 42 m)? The centre ray always counts.
// Parallel rays from either side of the frame also count once the lens is more than a street's width away (the flat
// drawing, the long end of the zoom): whatever they meet would sit huge in front of the picture. One that starts inside a wall is ignored.
const SIDE_RAYS = [-1, -0.5, 0.5, 1];
function clearance(F, dir, yaw, flat, halfW, dist) {
  const rx = Math.cos(yaw), rz = -Math.sin(yaw), w = Math.max(halfW * 0.5, 5), side = Math.max(flat, sstep(9, 16, dist));
  let c = 42, cs = 42;
  for (const f of facades) {
    if (Math.abs(f.x - F.x) > 60 + f.sx || Math.abs(f.z - F.z) > 60 + f.sz) continue;
    const t = rayBox(F.x, F.y, F.z, -dir.x, -dir.y, -dir.z, f); if (t >= 0 && t < c) c = t;
    if (side > 0.01) for (const k of SIDE_RAYS) {
      const t2 = rayBox(F.x + rx * w * k, F.y, F.z + rz * w * k, -dir.x, -dir.y, -dir.z, f); if (t2 >= 0 && t2 < cs) cs = t2;
    }
  }
  return lerp(c, Math.min(c, cs), side);
}
const FX = { shake: 0, shockT: -1, shockK: 1, flashT: -1, nextFlash: 6, P: 0, theta: OPT.fov0, dist: 318, thetaPrev: OPT.fov0, hb: 0 };

function wake() { if (!IN.touched) { IN.touched = true; document.getElementById('hint').style.opacity = 0; } AUDIO.wake(); syncSound(); }
const sndBtn = document.getElementById('snd');
function syncSound() { setTimeout(() => { const on = AUDIO.running; sndBtn.classList.toggle('on', on); sndBtn.setAttribute('aria-pressed', on); }, 60); }
sndBtn.addEventListener('click', e => { e.stopPropagation(); IN.touched = true; AUDIO.toggle(); syncSound(); });
sndBtn.addEventListener('pointerdown', e => e.stopPropagation());

canvas.addEventListener('wheel', e => {
  e.preventDefault();
  const dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1);
  IN.pv += clamp(dy, -260, 260) * 0.0007;                 // an impulse into the flywheel, never a position
  if (!IN.touched) { IN.touched = true; document.getElementById('hint').style.opacity = 0; }
  AUDIO.wake();
}, { passive: false });

const PT = { id: null, x: 0, y: 0, t: 0, drag: false, look: false, timer: 0, vy: 0, lastX: 0, lastY: 0, lastT: 0 };
function startHold() { if (IN.holding) return; IN.holding = true; IN.holdT = 0; IN.dir = IN.mx >= 0 ? -1 : 1; }
function endHold() {
  if (!IN.holding) return; IN.holding = false;
  if (IN.holdT > 0.18) { FX.shockT = 0; FX.shockK = 1; S.kick.v += 4.5; AUDIO.boom(); }      // reality snaps back
}
canvas.addEventListener('pointerdown', e => {
  wake(); try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* synthetic, or already released */ }
  PT.id = e.pointerId; PT.x = PT.lastX = e.clientX; PT.y = PT.lastY = e.clientY; PT.t = PT.lastT = performance.now();
  PT.drag = PT.look = false; PT.vy = 0; CAM.dragged = false;
  clearTimeout(PT.timer);                                  // holding still stops time; moving first turns the camera instead
  if (e.pointerType === 'touch' || e.button === 0) PT.timer = setTimeout(() => { if (!PT.drag && !PT.look && PT.id !== null) startHold(); }, e.pointerType === 'touch' ? 260 : 300);
});
canvas.addEventListener('pointermove', e => {
  IN.mx = (e.clientX / innerWidth) * 2 - 1; IN.my = (e.clientY / innerHeight) * 2 - 1;
  if (PT.id !== e.pointerId) return;
  const touch = e.pointerType === 'touch', ax = e.clientX - PT.x, ay = e.clientY - PT.y;
  if (!PT.drag && !PT.look && Math.hypot(ax, ay) > (touch ? 9 : 5)) {
    if (touch && !IN.holding && Math.abs(ay) > Math.abs(ax) * 1.2) PT.drag = true; else PT.look = true;   // a touch that starts vertically scrubs
    if (!IN.holding) clearTimeout(PT.timer);
  }
  if (PT.look) {                                           // free look: yaw without limit, pitch within reason
    CAM.yaw -= (e.clientX - PT.lastX) * 0.0052; CAM.pit = clamp(CAM.pit + (e.clientY - PT.lastY) * 0.17, -26, 38);
    CAM.manualT = 0; CAM.dragged = true;
  } else if (PT.drag) {                                    // touch drag scrubs: finger up = unfold
    const now = performance.now(), dy = PT.lastY - e.clientY, dtm = Math.max(1, now - PT.lastT) / 1000;
    IN.pt += (dy / innerHeight) * 1.15; PT.vy = lerp(PT.vy, (dy / innerHeight) * 1.15 / dtm, 0.5); IN.pv = 0; PT.lastT = now;
  }
  PT.lastX = e.clientX; PT.lastY = e.clientY;
});
function pointerEnd(e) {
  if (PT.id !== e.pointerId) return;
  clearTimeout(PT.timer); PT.id = null; wake();
  if (PT.drag) IN.pv = clamp(PT.vy, -2.5, 2.5);            // fling keeps its momentum
  PT.drag = PT.look = false;
  endHold(); if (e.pointerType === 'touch') { IN.mx *= 0.2; IN.my *= 0.2; }
}
canvas.addEventListener('pointerup', pointerEnd); canvas.addEventListener('pointercancel', pointerEnd);
canvas.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('blur', () => { PT.id = null; endHold(); KEYS.clear(); });
// WASD / arrows walk · Space folds · Q E R F are the moves · V changes view · [ ] or PageUp / PageDown scrub · M sound
const WALK_KEYS = ['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'];
const MOVE_KEYS = { ' ': 'step', shift: 'step', q: 'sever', j: 'sever', e: 'upfall', k: 'upfall', r: 'flat', l: 'flat', f: 'zero', enter: 'zero', 1: 'step', 2: 'sever', 3: 'upfall', 4: 'flat', 5: 'zero' };
// Letters and digits are read by physical position, so the keys work under any layout or input method.
const keyOf = e => { const c = e.code || ''; return c.startsWith('Key') ? c.slice(3).toLowerCase() : c.startsWith('Digit') ? c.slice(5) : c === 'Space' ? ' ' : (e.key || '').toLowerCase(); };
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const k = keyOf(e);
  if (WALK_KEYS.includes(k)) { KEYS.add(k); wake(); e.preventDefault(); return; }
  if (MOVE_KEYS[k]) { e.preventDefault(); if (!e.repeat) { wake(); cast(MOVE_KEYS[k]); } }
  else if (k === 'pagedown' || k === ']') { IN.pv += 0.4; wake(); e.preventDefault(); }
  else if (k === 'pageup' || k === '[') { IN.pv -= 0.4; wake(); e.preventDefault(); }
  else if (k === 'm') { AUDIO.toggle(); syncSound(); }
  else if (k === 'v' || k === 'c') { wake(); setView(CAM.mode + 1); }
});
addEventListener('keyup', e => KEYS.delete(keyOf(e)));

// 2D-to-3D anamorphic compensation. Blend the projective w row from perspective
// (w = zd) to the focal distance (w = d): flat = 1 is exactly orthographic and matches
// the perspective frustum at the focal plane, so the subject never changes size.
// The z row is re-derived so near → -1, far → +1 for the blended denominator.
function flattenProjection(flat, d) {
  const e = camera.projectionMatrix.elements, n = camera.near, f = camera.far, a = 1 - flat, b = flat * d;
  const alpha = (a * (f + n) + 2 * b) / (f - n), beta = -(a * n + b) - alpha * n;
  e[10] = -alpha; e[14] = beta; e[11] = -a; e[15] = b;
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
}
const hud = { fov: document.getElementById('hFov'), dist: document.getElementById('hDist'), ph: document.getElementById('hPhase'), nm: document.getElementById('hName'), tick: document.getElementById('hTick'), last: '' };
const _F = new THREE.Vector3(), _dir = new THREE.Vector3(), _h = new THREE.Vector3();
let wall = 0;

function tick(dt) {
  wall += dt;
  // ── scrub flywheel: friction, magnetic detents at 0 and 1, soft end-stops ──
  IN.pv *= Math.exp(-2.5 * dt);
  for (const d0 of [0, 1]) { const d = IN.pt - d0, a = Math.abs(d); if (a < 0.06 && !PT.drag) IN.pv -= d * 9 * (1 - a / 0.06) * dt; }   // subtle: a slow wheel can always leave
  if (IN.pt < 0) { IN.pv += -IN.pt * 190 * dt; IN.pv *= Math.exp(-14 * dt); }
  if (IN.pt > 1) { IN.pv += (1 - IN.pt) * 190 * dt; IN.pv *= Math.exp(-14 * dt); }
  IN.pt = clamp(IN.pt + IN.pv * dt, -0.04, 1.04);
  S.p.t = clamp(IN.pt, 0, 1);
  const P = FX.P = clamp(S.p.step(dt), 0, 1), sm = sstep(0, 1, P);

  // ── bullet-time rift ──
  if (IN.holding) IN.holdT += dt;
  S.hold.t = IN.holding ? 1 : 0;
  const hb = FX.hb = clamp(S.hold.step(dt), 0, 1);
  S.orbit.t = IN.holding ? IN.dir * Math.min(0.72, 0.5 * sstep(0, 3.2, IN.holdT) + 0.05 * IN.holdT) * lerp(0.1, 1, sm) : 0;
  S.roll.t = IN.holding ? -IN.dir * 0.07 * sm : 0;
  const par = lerp(0.35, 3.0, P) * DEG;                    // cursor parallax: a hint on paper, generous in 3D
  S.px.t = -IN.mx * par; S.py.t = IN.my * par * 0.6;
  S.orbit.step(dt); S.roll.step(dt); S.px.step(dt); S.py.step(dt); S.kick.step(dt);

  // ── view: yaw is free once the world has depth; on paper the drawing is always seen from the south ──
  const view = VIEWS[CAM.mode], free = sstep(0.2, 0.65, P);
  CAM.manualT += dt;
  // steer: forward-and-sideways input turns the chase camera; pure sideways input leaves it alone, so he can cross the frame
  if (CAM.mode !== 1 && CAM.manualT > 0.7 && !IN.holding && HS.speed > 0.5) CAM.yaw -= HS.ix * Math.max(0, -HS.iz) * 1.1 * dt;
  S.ceil.t = CAM.mode === 2 ? sstep(0.35, 0.8, P) : 0; U.uCeil.value = 4.2 * Math.pow(95, 1 - clamp(S.ceil.step(dt), 0, 1));
  if (CAM.mode === 1 && CAM.manualT > 2.5) CAM.yaw += (Math.round(CAM.yaw / (2 * Math.PI)) * 2 * Math.PI - CAM.yaw) * (1 - Math.exp(-1.6 * dt));   // cinema drifts back to its axis
  S.cyaw.t = CAM.yaw; S.cpit.t = view.pitch + CAM.pit; S.cfy.t = view.fy; S.cH.t = view.H;
  const yaw = S.cyaw.step(dt) * free + S.orbit.x * (CAM.dragged ? 0 : 1) + S.px.x;
  OPT.H = S.cH.step(dt);

  // ── the walker and his moves; time stops for the world, never for him ──
  movesTick(dt, yaw);
  const timeScale = (1 - 0.985 * hb) * MS.tscale;
  S.cx.t = S.wx.t = HS.x; S.cz.t = S.wz.t = HS.z;
  const fx = S.cx.step(dt), fz = S.cz.step(dt);
  HERO.set(S.wx.step(dt), 1.15 + HS.levY, S.wz.step(dt));

  // ── exact dolly zoom ──  d = H / (2·tan(θ/2)), θ: 1.8° → 68°
  const sol = solveDolly(P);
  // release punch: FOV kicks, subject stays locked. ZERO pulls the lens long the same way (a dolly-out vertigo).
  const tanHalf = sol.tanHalf * Math.exp(0.16 * clamp(S.kick.x, -1, 1.5) - 0.85 * MS.zoom.step(dt));
  const theta = FX.theta = 2 * Math.atan(tanHalf), dist = FX.dist = OPT.H / (2 * tanHalf);
  _F.set(fx, lerp(3.45 * OPT.H / 10, S.cfy.step(dt), sm) + HS.levY * 0.82, fz);
  let pitch = clamp(lerp(4.6, S.cpit.step(dt), sm), -16, 68) * DEG + S.py.x - hb * sm * 2.5 * DEG * (CAM.mode === 1 ? 1 : 0.3);
  pitch = Math.max(pitch, -Math.asin(clamp((_F.y - 0.3) / dist, 0, 1)));      // the lens never sinks below the wet road
  const cp = Math.cos(pitch);
  _dir.set(-Math.sin(yaw) * cp, -Math.sin(pitch), -Math.cos(yaw) * cp);
  camera.position.copy(_F).addScaledVector(_dir, -dist);
  camera.up.set(0, 1, 0); camera.lookAt(_F); camera.rotateZ(S.roll.x);
  if (FX.shake > 0.003) {                                  // a building coming down shakes the tripod
    FX.shake *= Math.exp(-3.2 * dt); const k = FX.shake * 0.2;
    camera.position.x += Math.sin(wall * 71) * k; camera.position.y += Math.abs(Math.sin(wall * 93 + 1)) * k * 0.7; camera.rotateZ(Math.sin(wall * 57) * FX.shake * 0.012);
  }
  // nothing may stand between lens and subject: the near plane starts where the way is clear
  const flat = 1 - sstep(0, 0.3, P), clr = clearance(_F, _dir, yaw, flat, OPT.H * camera.aspect * 0.5, dist);
  camera.fov = theta / DEG; camera.near = Math.max(0.12, dist - Math.max(1.2, clr - 0.25)); camera.far = dist + 1000;
  camera.updateProjectionMatrix(); flattenProjection(flat, dist); camera.updateMatrixWorld(true);
  U.uRainC.value.set(_F.x + _dir.x * 19, _F.z + _dir.z * 19);
  S.vel.t = Math.abs(theta - FX.thetaPrev) / Math.max(dt, 1e-4); FX.thetaPrev = theta;
  const vel = S.vel.step(dt);

  // ── uniforms ──
  U.uP.value = P; U.uFocus.value = dist; U.uBullet.value = hb; U.uFogStart.value = Math.max(0, dist - 7.42);
  U.uFlat.value = 1 - sstep(0, 0.3, P);                    // anamorphic compensation releases early
  let wr = 2 * (Math.exp(5.86 * P) - 1);                   // wavefront radius, metres from the protagonist
  if (MS.zmode === 1) wr = Math.min(wr, MS.cap); else if (MS.zmode >= 2) wr = MS.cap;      // ZERO owns the wave while it runs
  U.uWaveR.value = wr;
  U.uInk.value = 1 - sstep(0, 0.25, P);
  const wdt = dt * (0.12 + 0.88 * Math.min(timeScale, 1));  // world time: slows to a crawl in stasis
  U.uTime.value += wdt; destroyTick(wdt);
  U.uRainT.value += dt * timeScale * U.uRainV.value * Math.max(sstep(0.03, 0.3, P), HS.lev);   // frozen ink until the page opens — or gravity lets go
  RU.uGate.value = Math.max(sstep(0.004, 0.04, P) * (1 - sstep(0.965, 1, P)), MS.gate);
  RU.uBoil.value = Math.floor(wall * 4) * 0.37;
  if (FX.shockT >= 0) {
    FX.shockT += dt; RU.uShockR.value = 75 * (1 - Math.exp(-1.7 * FX.shockT));
    RU.uShockA.value = FX.shockK * Math.exp(-1.25 * FX.shockT) * (1 - sstep(2, 3.2, FX.shockT));
    if (FX.shockT > 3.2) { FX.shockT = -1; RU.uShockA.value = 0; }
  }
  // lightning, only once the sky exists
  FX.nextFlash -= dt * timeScale;
  if (FX.nextFlash < 0 && P > 0.55) { FX.nextFlash = 9 + Math.random() * 13; FX.flashT = 0; AUDIO.thunder(sstep(0.5, 0.9, P)); }
  let fl = 0;
  if (FX.flashT >= 0) {
    const t = FX.flashT += dt * (0.2 + 0.8 * timeScale);
    fl = Math.max(Math.exp(-t * 15), t > 0.11 ? 0.7 * Math.exp(-(t - 0.11) * 19) : 0, t > 0.27 ? 0.95 * Math.exp(-(t - 0.27) * 8) : 0);
    if (t > 1.6) FX.flashT = -1;
  }
  U.uFlash.value = fl * sstep(0.45, 0.75, P);
  U.uGlitch.value = clamp(fl * 0.85 + RU.uShockA.value * 0.5 + MS.glitch, 0, 1);
  updateLights(U.uTime.value, U.uGlitch.value, 1 + 2.4 * MS.over, _F.x, _F.z, camera.position, _dir.x, _dir.z);
  heroUpdate(wall, dt);
  FU.uCA.value = clamp(vel * 0.06 + Math.abs(S.kick.x) * 0.02 + hb * 0.004 + MS.ca * 0.03, 0, 0.07);
  FU.uExpo.value = lerp(0.95, 1.05, P) * (1 + 0.5 * MS.over);
  FU.uBloom.value = 0.36 * (1 + 1.3 * MS.over); FU.uInv.value = MS.inv;
  SM.k = clamp(0.8 * hb * sstep(0.12, 0.5, P) + Math.min(vel * 0.5, 0.45) * P + 0.5 * Math.min(MS.ca, 1), 0, 0.86);
  // where the protagonist sits on screen (centre of the dispersion lens)
  _h.copy(HERO).applyMatrix4(camera.matrixWorldInverse);
  const pe = camera.projectionMatrix.elements, w2 = pe[11] * _h.z + pe[15];
  FU.uHeroS.value.set(0.5 + 0.5 * pe[0] * _h.x / w2, 0.5 + 0.5 * pe[5] * _h.y / w2);
  AUDIO.update(P * MS.audP, vel, Math.max(hb, MS.zmode === 2 ? 1 : 0), dt);

  // ── HUD ──
  const deg = theta / DEG, txt = (deg < 10 ? '0' : '') + deg.toFixed(1) + '°';
  if (txt !== hud.last || true) {
    hud.last = txt; hud.fov.textContent = txt; hud.dist.textContent = dist.toFixed(1).padStart(5, '0') + ' m';
    hud.ph.textContent = P.toFixed(3); hud.nm.textContent = MS.zmode ? 'zero' : hb > 0.5 ? 'stasis' : HS.lev > 0.5 ? 'upfall' : P < 0.015 ? 'ink' : P > 0.985 ? 'neon' : 'collapse';
    hud.tick.style.left = (P * 100).toFixed(2) + '%';
    const k = sstep(0.2, 0.4, P), kq = Math.round(k * 20);
    if (kq !== hud.k) { hud.k = kq; const c = Math.round(lerp(22, 255, k)), root = document.documentElement.style;
      root.setProperty('--hud', `rgb(${c},${c},${Math.round(lerp(26, 255, k))})`);
      root.setProperty('--halo', `rgb(${Math.round(lerp(236, 0, k))},${Math.round(lerp(229, 0, k))},${Math.round(lerp(212, 4, k))})`); }
  }
}

// frame loop + quality governor (drops resolution if the GPU cannot hold ~45 fps)
let last = performance.now(), slow = 0, fast = 0;
const GOV = { gl: renderer.getContext(), ext: null, q: null, busy: false, sum: 0, n: 0, cool: 0 };
GOV.ext = GOV.gl.getExtension('EXT_disjoint_timer_query_webgl2');
function rescale(k) { const s = clamp(Q.scale * k, 0.55, 1); if (Math.abs(s - Q.scale) > 0.01) { Q.scale = s; resize(); } GOV.cool = 90; }
function frame(now) {
  requestAnimationFrame(frame);
  let dt = (now - last) / 1000; last = now;
  const stalled = dt > 0.25; if (stalled) dt = 1 / 60;
  const { gl, ext } = GOV; GOV.cool--;
  if (ext) {                                             // true GPU cost of the frame
    if (GOV.busy && gl.getQueryParameter(GOV.q, gl.QUERY_RESULT_AVAILABLE)) {
      if (!gl.getParameter(ext.GPU_DISJOINT_EXT) && !stalled) { GOV.sum += Math.min(gl.getQueryParameter(GOV.q, gl.QUERY_RESULT) / 1e6, 40); GOV.n++; }
      gl.deleteQuery(GOV.q); GOV.busy = false;
      if (GOV.n >= 30) { const ms = GOV.sum / GOV.n; GOV.sum = GOV.n = 0; if (GOV.cool < 0) { if (ms > 15) rescale(0.85); else if (ms < 6.5 && Q.scale < 1) rescale(1.1); } }
    }
  } else if (!stalled) {                                 // fallback: only react to clearly missed frames (< 27 fps)
    if (dt > 1 / 27) slow++; else fast++;
    if (slow + fast >= 150) { if (slow > 110 && GOV.cool < 0) rescale(0.85); slow = fast = 0; }
  }
  tick(Math.min(dt, 1 / 20));
  const measure = ext && !GOV.busy;
  if (measure) { GOV.q = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, GOV.q); }
  composer.render(dt);
  if (measure) { gl.endQuery(ext.TIME_ELAPSED_EXT); GOV.busy = true; }
}
tick(1 / 60);
// warm-up: draw the moves' meshes once (invisible: zero alpha, zero radius) so their shaders compile now, not on first cast
for (const g of ghosts) g.grp.visible = true; foldMesh.visible = true; composer.render(0);
for (const g of ghosts) g.grp.visible = false; foldMesh.visible = false;
requestAnimationFrame(frame);

// test hooks (also handy in the console): DC.set(0.6), DC.hold(true), DC.step(120), DC.cast('sever'), DC.walk(1, 0)
window.DC = {
  set(p) { IN.pt = p; IN.pv = 0; S.p.snap(clamp(p, 0, 1)); }, go(p) { IN.pt = p; IN.pv = 0; },
  hold(b) { b ? startHold() : endHold(); },
  step(n = 1, dt = 1 / 60) { for (let i = 0; i < n; i++) tick(dt); composer.render(dt); return { P: FX.P, fov: FX.theta / DEG, dist: FX.dist }; },
  shot(q = 0.82) { composer.render(0); return canvas.toDataURL('image/jpeg', q); },
  cast, walk(x = 0, z = 0) { PAD.x = x; PAD.y = z; }, walkable, setView, look(dyaw = 0, dpit = 0) { CAM.yaw += dyaw; CAM.pit += dpit; CAM.manualT = 0; },
  CAM, VIEWS, facades, CUTS, RUIN, severWorld, restoreAll, LIGHTS, clearance,
  IN, S, FX, U, RU, FU, Q, HS, MS, KEYS, camera, scene, renderer, resize, AUDIO,
};
