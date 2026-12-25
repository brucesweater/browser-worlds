/* ============================== 18. CENTRAL STATE, ENVIRONMENT & MAIN LOOP ==============================
   S is the single source of truth (date, time, weather, wind, eruption, toggles).  Every frame it is
   condensed into an Env (sun / moon / key light / fog / snow / cloud / grade values) that is written
   into the shared uniforms.  Update order per view:
     state smoothing → eruption & particles → camera → Env → sky LUT → terrain shadows → cascades →
     water reflection → scene → volumetrics → post.                                              */
const S = {
  time: CONFIG.time.start, month: CONFIG.time.startMonth, monthT: CONFIG.time.startMonth,
  playing: false, speedIdx: CONFIG.time.defaultSpeed,
  weather: 'clear', W: Object.assign({}, CONFIG.weather.clear), dust: 0, wetness: 0,
  windDir: CONFIG.wind.dirDeg, windStr: CONFIG.wind.strength, wind: { x: 1, z: 0, s: 0.25 }, cloudOff: { x: 0, z: 0 },
  exag: 1, exagT: 1, quality: CONFIG.defaultQuality, dyn: 1,
  toggles: { clouds: true, stars: true, climbers: true, fireworks: false, sound: false, flare: true },
  photo: { on: false, ev: 0, fov: CONFIG.camera.fov, dof: 0, focus: 3000 },
  uiHidden: false, fps: 60, t: 0, flash: 0
};
let Q = CONFIG.quality[S.quality];
const Envs = [];

function newEnv(id) {
  return { id: id, astro: { sun: {}, moon: {} }, sun: V3(0, 1, 0), moon: V3(0, -1, 0), key: V3(0, 1, 0), keyE: V3(0, 0, 0), extinct: V3(0, 0, 0), keyPower: 0,
    skyRT: makeRT(256, 128, { type: THREE.HalfFloatType, wrapS: THREE.RepeatWrapping, mips: true, min: THREE.LinearMipmapLinearFilter }),
    shN: null, shF: null, shDirN: V3(0, 0, 0), shDirF: V3(0, 0, 0), shExag: -1, shSize: 0,
    grade: { tint: [1, 1, 1], sat: 1, con: 1 }, godI: 0, godThresh: 2, flare: 0, sunCol: V3(), moonCol: V3(), v: {} };
}
const _kt = [0, 0, 0];
/** derive every lighting / atmosphere / season value for a given time & month */
function computeEnv(E, time, month, camAlt) {
  const L = CONFIG.light, W = S.W, Sn = CONFIG.season, v = E.v, on = S.toggles;
  Astro.compute(month, time, E.astro);
  E.sun.set(E.astro.sun.x, E.astro.sun.y, E.astro.sun.z).normalize(); E.moon.set(E.astro.moon.x, E.astro.moon.y, E.astro.moon.z).normalize();
  E.time = time; E.month = month;
  const sy = E.sun.y, my = E.moon.y, er = Eruption.env;
  const ash = er.ashFall;
  const hazeTau = monthTable(Sn.hazeTau, month) * W.haze;
  E.extinct.set(L.rayleighTau[0] + L.ozoneTau[0] + hazeTau + ash * 2.2, L.rayleighTau[1] + L.ozoneTau[1] + hazeTau * 1.04 + ash * 3.4, L.rayleighTau[2] + L.ozoneTau[2] + hazeTau * 1.1 + ash * 5.0);
  // key light: the sun while it can still reach high terrain / clouds, otherwise the moon
  const moonE = L.moonI * E.astro.moonFrac * smooth(-0.02, 0.10, my);
  if (sy > -0.10) { E.key.copy(E.sun); E.keyE.set(L.sunI * L.sunTint[0], L.sunI * L.sunTint[1], L.sunI * L.sunTint[2]); E.keyIsSun = true; }
  else if (my > -0.02) { const f = moonE * smooth(-0.10, -0.16, sy); E.key.copy(E.moon); E.keyE.set(f * L.moonTint[0], f * L.moonTint[1], f * L.moonTint[2]); E.keyIsSun = false; }
  else { E.keyE.set(0, 0, 0); E.keyIsSun = false; }
  keyTrans(E.key.y, camAlt, E.extinct, _kt); E.keyPower = (E.keyE.x * _kt[0] + E.keyE.y * _kt[1] + E.keyE.z * _kt[2]) / 3;
  v.night = smooth(-0.03, -0.20, sy);
  v.lights = sat(smooth(0.07, -0.10, sy) + W.gloom * 0.45 + ash * 0.6);
  v.star = on.stars ? v.night * monthTable(Sn.starClarity, month) * (1 - 0.45 * E.astro.moonFrac * smooth(-0.05, 0.2, my)) * (1 - ash) * (1 - 0.6 * W.haze / 3) : 0;
  // haze, valley fog, dawn lake mist
  const hours = time, morning = hours < 12 ? 1 : 0.25;
  const dawn = smooth(-0.22, -0.02, sy) * smooth(0.42, 0.10, sy) * morning;
  const mist = monthTable(Sn.mist, month) * dawn * (1 - S.wind.s * 0.8) * (1 - W.rain);
  v.haze = hazeTau / CONFIG.fog.hazeH + ash * 2.5e-4;
  v.fogDens = CONFIG.fog.density * W.fog + CONFIG.fog.mistDensity * mist;
  v.fogTop = lerp(W.fogTop, 55 + 45 * mist, mist > W.fog ? 0.7 : 0);
  v.mist = mist;
  // snow & season
  v.snowLine = monthTable(CONFIG.snow.line, month) - S.dust * CONFIG.snow.stormDrop;
  v.streak = monthTable(CONFIG.snow.streak, month);
  v.frost = monthTable(Sn.frost, month) * smooth(0.30, 0.06, sy) * (1 - W.gloom) * 0.8;
  v.dust = S.dust;
  // clouds
  const aft = Math.exp(-Math.pow((hours - 14.5) / 2.6, 2));
  let cov = W.cov + monthTable(Sn.cumulus, month) * aft * (1 - W.cov) * (W.type < 0.5 ? 0.32 : 0.08);
  if (!on.clouds) cov = 0;
  v.cov = cov; v.cirrus = on.clouds ? W.cirrus : 0; v.cap = on.clouds ? W.cap : 0; v.lent = on.clouds ? W.lent : 0;
  v.gloom = (on.clouds ? W.gloom : 0) * (1 - smooth(W.base, W.top, camAlt));
  // colour grade by sun altitude
  const G = CONFIG.post.grade, deg = Math.asin(clamp(sy, -1, 1)) / DEG;
  const wDay = smooth(6, 16, deg), wGold = smooth(-2, 4, deg) * (1 - wDay), wNight = smooth(-5, -12, deg), wDusk = sat(1 - wDay - wGold - wNight);
  for (let i = 0; i < 3; i++) E.grade.tint[i] = G.day.tint[i] * wDay + G.gold.tint[i] * wGold + G.dusk.tint[i] * wDusk + G.night.tint[i] * wNight;
  E.grade.sat = G.day.sat * wDay + G.gold.sat * wGold + G.dusk.sat * wDusk + G.night.sat * wNight;
  E.grade.con = G.day.con * wDay + G.gold.con * wGold + G.dusk.con * wDusk + G.night.con * wNight;
  // sun & moon disks (same extinction as the direct light)
  keyTrans(sy, camAlt, E.extinct, _kt); E.sunCol.set(L.sunI * L.sunTint[0] * _kt[0], L.sunI * L.sunTint[1] * _kt[1], L.sunI * L.sunTint[2] * _kt[2]);
  keyTrans(my, camAlt, E.extinct, _kt); E.moonCol.set(_kt[0] * 0.95, _kt[1] * 1.0, _kt[2] * 1.05);
  const sunPow = (E.sunCol.x + E.sunCol.y + E.sunCol.z) / 3;
  E.godI = clamp(0.20 + 0.5 * smooth(0.5, 0.05, sy), 0, 0.7) * sat(sunPow * 2); E.godThresh = 1.2 + sunPow * 0.25; E.flare = sat(sunPow * 0.6);
  E.camAlt = camAlt; E.ash = ash; E.groundAlt = groundRaw(Cam.cam.position.x, Cam.cam.position.z);
}
/** write an Env into the shared uniforms (everything that renders reads these) */
function applyEnv(E) {
  const v = E.v, W = S.W;
  U.uSunDir.value.copy(E.sun); U.uMoonDir.value.copy(E.moon); U.uKeyDir.value.copy(E.key); U.uKeyE.value.copy(E.keyE); U.uExtinct.value.copy(E.extinct);
  U.uNight.value = v.night; U.uLights.value = v.lights; U.uAmb.value = CONFIG.light.ambScale;
  U.uFog.value.set(v.haze, CONFIG.fog.hazeH, v.fogDens, v.fogTop); U.uFogB.value.set(E.groundAlt || 0, sat(W.fog * 1.2)); U.uFog2.value.set(CONFIG.fog.falloff, CONFIG.fog.rayleigh, E.ash, 0);
  U.uSnow.value.set(v.snowLine, v.streak, v.dust, v.frost);
  U.uSeason.value.set(E.month, S.wetness, Eruption.env.ashCover, 0);
  U.uCloud.value.set(v.cov, W.base, W.top, W.dens); U.uCloud2.value.set(W.type, 0.9, S.cloudOff.x, S.cloudOff.z);
  U.uWind.value.set(S.wind.x, S.wind.z, S.wind.s, Eruption.env.quake);
  U.tSky.value = E.skyRT.texture; if (E.shN) { U.tShN.value = E.shN.texture; U.tShF.value = E.shF.texture; }
  // seasonal colour + leaf amount of every species row for this date (mid-month table, interpolated round the year)
  const LUT = CONFIG.seasonLUT, mf = ((E.month - 0.5) % 12 + 12) % 12, m0 = Math.floor(mf), m1 = (m0 + 1) % 12, mt = mf - m0;
  for (let r = 0; r < 12; r++) { const a = LUT[r][m0], b = LUT[r][m1]; U.uSp.value[r].set(lerp(a[0], b[0], mt), lerp(a[1], b[1], mt), lerp(a[2], b[2], mt), lerp(a[3], b[3], mt)); }
  U.uLavaOn.value = Eruption.everStarted ? 1 : 0;
  let pl = 0; for (let i = 0; i < 6; i++) { const c = U.uPLCol.value[i]; pl += c.x + c.y + c.z; } U.uPLOn.value = pl > 1e-4 ? 1 : 0;
  // sky dome & stars
  const d = Sky.domeMat.uniforms; d.uSunCol.value.copy(E.sunCol); d.uMoonCol.value.copy(E.moonCol); d.uStar.value = v.star; d.uCirrus.value = v.cirrus;
  const eq = E.astro.eq, g = Sky.gal, m = d.uGal.value.elements;
  // world→galactic = G · Eqᵀ   (eq columns are the world images of the equatorial basis)
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) m[c * 3 + r] = g[r].x * eq[c] + g[r].y * eq[3 + c] + g[r].z * eq[6 + c];
  Sky.starMat.uniforms.uEq.value.fromArray(eq); Sky.starMat.uniforms.uStar.value = v.star; Sky.starMat.uniforms.uPx.value = Math.max(1, R.pxScale || 1);
  Sky.stars.visible = v.star > 0.003;
}
function bakeSky(E) {
  const u = Sky.lutMat.uniforms, L = CONFIG.light, v = E.v;
  // the look-up only changes with the lights, the air and the camera's altitude: skip the bake when nothing moved
  const key = [E.sun.x, E.sun.y, E.sun.z, E.moon.x, E.moon.y, E.astro.moonFrac, v.haze, v.gloom, E.ash, Math.round(E.camAlt / 20), Q.lutSteps].map(x => x.toFixed(5)).join(',');
  if (key === E.skyKey) return; E.skyKey = key;
  u.uSunD.value.copy(E.sun); u.uMoonD.value.copy(E.moon);
  u.uSunE.value.set(L.sunI * Math.PI * L.sunTint[0], L.sunI * Math.PI * L.sunTint[1], L.sunI * Math.PI * L.sunTint[2]);
  const me = L.moonI * Math.PI * E.astro.moonFrac; u.uMoonE.value.set(me * L.moonTint[0], me * L.moonTint[1], me * L.moonTint[2]);
  u.uFloor.value.set(L.starlight[0], L.starlight[1], L.starlight[2]);
  u.uBetaM.value.set(v.haze, v.haze, v.haze); u.uCamAlt.value = E.camAlt; u.uAtm.value.set(0, v.gloom, E.ash, L.msBoost); u.uSteps.value = Q.lutSteps;
  fsPass(Sky.lutMat, E.skyRT);
}

/* ---- scene graph ---- */
function initScene() {
  const sc = new THREE.Scene(); sc.autoUpdate = true; World.scene = sc;
  ['gSky', 'gTerrain', 'gWater', 'gVeg', 'gDeco', 'gObj', 'gLights', 'gClouds', 'gFx'].forEach(n => { World[n] = new THREE.Group(); World[n].name = n; sc.add(World[n]); });
  const wd = new Uint8Array([255, 0, 0, 255]); World.white = new THREE.DataTexture(wd, 1, 1, THREE.RGBAFormat); World.white.needsUpdate = true;
  U.tShN.value = U.tShF.value = U.tCsm.value = World.white;
}
function setCamUniforms(cam, curvSign) {
  U.uCamPos.value.copy(cam.position); U.uCurv.value = curvSign / (2 * CONFIG.world.earthR);
}

/* ---- compare mode: split-screen (two times or two seasons) and a 2×2 four-season grid ---- */
const Compare = {
  mode: 0, split: 0.5, drag: false, timeB: 23.0, monthB: 0.65, quadMonths: [CONFIG.time.seasonMonths.spring, CONFIG.time.seasonMonths.summer, CONFIG.time.seasonMonths.autumn, CONFIG.time.seasonMonths.winter],
  pointerDown(e) { if (this.mode !== 1 && this.mode !== 2) return false; const r = R.canvas.getBoundingClientRect(); if (Math.abs((e.clientX - r.left) / r.width - this.split) < 0.02) { this.drag = true; return true; } return false; },
  pointerMove(e) { if (!this.drag) return false; const r = R.canvas.getBoundingClientRect(); this.split = clamp((e.clientX - r.left) / r.width, 0.05, 0.95); if (typeof UI !== 'undefined') UI.syncCompare(); return true; },
  pointerUp() { this.drag = false; }
};
function buildViews(cw, ch) {
  const m = Compare.mode, views = [];
  if (m === 1 || m === 2) {
    const sx = Math.round(cw * Compare.split);
    views.push({ id: 0, time: S.time, month: S.month, viewport: [0, 0, cw, ch], scissor: [0, 0, sx, ch], sceneScissor: [0, 0, Math.min(cw, sx + 48), ch] });
    views.push({ id: 1, time: m === 1 ? Compare.timeB : S.time, month: m === 2 ? Compare.monthB : S.month, viewport: [0, 0, cw, ch], scissor: [sx, 0, cw - sx, ch], sceneScissor: [Math.max(0, sx - 48), 0, cw - Math.max(0, sx - 48), ch] });
  } else if (m === 3) {
    const hw = Math.floor(cw / 2), hh = Math.floor(ch / 2), pos = [[0, hh], [hw, hh], [0, 0], [hw, 0]];
    for (let i = 0; i < 4; i++) views.push({ id: i, time: S.time, month: Compare.quadMonths[i], viewport: [pos[i][0], pos[i][1], hw, hh], scissor: [pos[i][0], pos[i][1], hw, hh], quad: true });
  } else views.push({ id: 0, time: S.time, month: S.month, viewport: [0, 0, cw, ch], scissor: null });
  return views;
}

/* ---- per-frame state smoothing ---- */
function updateState(dt) {
  const T = CONFIG.time;
  if (S.playing) { S.time += T.speeds[S.speedIdx].h * dt; if (S.time >= 24) { S.time -= 24; S.monthT = (S.monthT + 1 / 30.4) % 12; S.month = S.monthT; } }
  if (Cam.tour) { S.time = (S.time + dt * 0.11) % 24; }
  // seasons blend over ~2.5 s along the shortest way round the year
  let dm = ((S.monthT - S.month) % 12 + 18) % 12 - 6; S.month = ((S.month + dm * (1 - Math.exp(-dt * 3 / T.blend))) % 12 + 12) % 12;
  if (Math.abs(dm) < 0.002) S.month = S.monthT;
  // weather parameters cross-fade
  const tgt = CONFIG.weather[S.weather], k = 1 - Math.exp(-dt * 3 / T.blend);
  for (const key in tgt) if (typeof tgt[key] === 'number') S.W[key] += (tgt[key] - S.W[key]) * k;
  S.dust = damp(S.dust, tgt.snow, 0.5, dt); S.wetness = damp(S.wetness, tgt.wet, tgt.wet > S.wetness ? 0.6 : 0.12, dt);
  // wind: direction it blows toward + strength (weather adds gustiness)
  const wd = (S.windDir + 180) * DEG, ws = sat(S.windStr + S.W.wind);
  S.wind.x = damp(S.wind.x, Math.sin(wd), 2, dt); S.wind.z = damp(S.wind.z, -Math.cos(wd), 2, dt);
  const wl = Math.hypot(S.wind.x, S.wind.z) || 1; S.wind.x /= wl; S.wind.z /= wl; S.wind.s = damp(S.wind.s, ws, 2, dt);
  const cs = (6 + 42 * S.wind.s) * (1 + (S.playing ? Math.min(T.speeds[S.speedIdx].h * 40, 30) : 0));
  S.cloudOff.x -= S.wind.x * cs * dt; S.cloudOff.z -= S.wind.z * cs * dt;       // noise scrolls against the wind → clouds drift with it
  const ex0 = S.exag; S.exag = damp(S.exag, S.exagT, 5, dt); if (Math.abs(S.exag - S.exagT) < 0.002) S.exag = S.exagT; U.uExag.value = S.exag;
  if (ex0 !== S.exag && Cam.mode === 'orbit') { const k = S.exag / ex0; Cam.target.y *= k; Cam.gTarget.y *= k; }   // keep looking at the same feature while the relief stretches
  S.flash = Math.max(0, S.flash - dt * 6);
}

/* ---- render one view through the whole pipeline ---- */
const _sunv = new THREE.Vector3();
function renderView(view, dt, cw, ch) {
  const cam = Cam.cam, rdr = R.renderer;
  let E = Envs[view.id]; if (!E) E = Envs[view.id] = newEnv(view.id);
  const camAlt = Math.max(cam.position.y / U.uExag.value, 0);
  computeEnv(E, view.time, view.month, camAlt); applyEnv(E);
  Eruption.applyUniforms();
  bakeSky(E);
  bakeTerrainShadow(E, Q, !E.shN);
  setCamUniforms(cam, 1);
  Terrain.hAGL = Math.max(cam.position.y - groundY(cam.position.x, cam.position.z), 2);
  updateVegCache();
  renderCSM(cam, E, Q);
  renderReflection(cam, E, Q, view);
  setCamUniforms(cam, 1); U.uClipY.value = -1e9;
  selectTerrain(cam, Q, 0, 1);
  frameUpdateForView(cam, E);
  const rt = Post.scene;
  rt.scissorTest = false; rdr.setRenderTarget(rt); rdr.setClearColor(0x000000, 1); rdr.clear(true, true, false);
  if (view.sceneScissor) { const s = view.sceneScissor, kx = Post.w / cw, ky = Post.h / ch; rt.scissor.set(s[0] * kx, s[1] * ky, s[2] * kx, s[3] * ky); rt.scissorTest = true; rdr.setRenderTarget(rt); }
  rdr.render(World.scene, cam);
  rt.scissorTest = false;
  // sun position on screen (god rays, lens flare)
  _sunv.copy(E.sun).multiplyScalar(1e5).add(cam.position).project(cam);
  const fwd = cam.getWorldDirection(new THREE.Vector3()).dot(E.sun);
  view.sunUV = { x: _sunv.x * 0.5 + 0.5, y: _sunv.y * 0.5 + 0.5, z: (fwd > 0.15 && E.sun.y > -0.03 && Math.abs(_sunv.x) < 1.5 && Math.abs(_sunv.y) < 1.5) ? 1 : 0 };
  view.env = E; view.dt = dt;
  runPost(view, cam, Q, { dof: S.photo.on ? S.photo.dof : 0, focus: S.photo.focus, exposure: Math.pow(2, S.photo.ev), flare: S.toggles.flare, flash: S.flash * 0.08, snapExposure: S.snapExposure });
}
/** things that depend on the current view's environment (light points, particles …) */
function frameUpdateForView(cam, E) {
  updateObjectsForView(cam, E); updateParticlesForView(cam, E); updateCloudsForView(cam, E);
}

let _cw = 0, _ch = 0, _fpsAcc = 0, _fpsN = 0, _fpsT = 0, _resT = 0;
function resize() {
  const c = R.canvas, cssW = c.clientWidth || innerWidth, cssH = c.clientHeight || innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, Q.dpr) * Q.scale * S.dyn;
  const w = Math.max(64, Math.floor(cssW * dpr)), h = Math.max(64, Math.floor(cssH * dpr));
  if (w !== _cw || h !== _ch) { _cw = w; _ch = h; R.renderer.setPixelRatio(1); R.renderer.setSize(w, h, false); }
  R.pxScale = dpr;
  Cam.cam.aspect = cssW / Math.max(cssH, 1);
  const quad = Compare.mode === 3;
  resizePost(quad ? w / 2 : w, quad ? h / 2 : h, Q);
}
function frame(dt) {
  S.t += dt; U.uTime.value = S.t;
  resize();
  updateState(dt);
  Eruption.update(dt);
  if (S.photo.on) Cam.gFov = S.photo.fov;
  updateTour(dt); updateCamera(dt);
  updateWorldFx(dt);
  Snd.update(dt);
  const views = buildViews(_cw, _ch);
  for (let i = 0; i < views.length; i++) renderView(views[i], dt, _cw, _ch);
  S.snapExposure = false;
  if (typeof UI !== 'undefined') UI.frame(dt, Envs[0]);
}
/** per-frame simulation that is independent of the view */
function updateWorldFx(dt) { updateObjects(dt); updateParticles(dt); updateClouds(dt); }

function loop(now) {
  requestAnimationFrame(loop);
  if (document.hidden || !R.ok || S.halt) { S.last = now; return; }               // pause while the tab is hidden
  const dt = Math.min((now - (S.last || now)) / 1000, 0.1); S.last = now;
  if (dt <= 0) return;
  frame(dt);
  // fps counter + automatic resolution scaling
  _fpsAcc += dt; _fpsN++; _fpsT += dt;
  if (_fpsT > 0.5) { S.fps = _fpsN / _fpsAcc; _fpsAcc = 0; _fpsN = 0; _fpsT = 0;
    _resT += 0.5; const A = CONFIG.autoRes;
    if (_resT > 1.4) { _resT = 0; if (S.fps < A.target - 7 && S.dyn > A.min) S.dyn = Math.max(A.min, S.dyn * A.down); else if (S.fps > A.target + 3 && S.dyn < 1) S.dyn = Math.min(1, S.dyn * A.up); } }
}

/* ---- setters used by the UI, shortcuts and presets ---- */
function setTime(h) { S.time = ((h % 24) + 24) % 24; }
function setMonth(m) { S.monthT = ((m % 12) + 12) % 12; }
function setWeather(id) { if (CONFIG.weather[id]) S.weather = id; }
function setQuality(id) {
  if (!CONFIG.quality[id]) return; S.quality = id; Q = CONFIG.quality[id]; S.dyn = 1; _cw = 0;
  buildTerrain(Q); buildShadows(Q); buildWater(Q); buildVegetation(Q); buildObjects(Q); buildClouds(Q); buildParticles(Q);
  Sky.lutMat.uniforms.uSteps.value = Q.lutSteps; Envs.forEach(e => { if (e) { e.shDirN.set(0, 0, 0); e.shDirF.set(0, 0, 0); } });
  Post.w = 0; resize();
}

function boot() {
  const canvas = document.getElementById('view'), load = document.getElementById('loading'), msg = document.getElementById('loadmsg');
  const say = t => { if (msg) msg.textContent = t; };
  if (!initCore(canvas)) { say('This simulation needs WebGL 2 with float render targets — please try a recent desktop browser.'); return; }
  const steps = [
    ['Raising the mountain · 山を創る', () => { initScene(); bakeWorld(); }],
    ['Laying out sky and terrain · 空と大地', () => { buildPost(); buildSky(Q); buildTerrain(Q); buildShadows(Q); initCamera(canvas); }],
    ['Filling lakes, planting forests · 湖と森', () => { buildWater(Q); buildVegetation(Q); buildObjects(Q); }],
    ['Gathering clouds · 雲', () => { buildClouds(Q); buildParticles(Q); Eruption.init(); Snd.init(); }],
    ['First light · 御来光', () => {
      if (typeof UI !== 'undefined') UI.init();
      resize(); const v = PRESETS[0].get(); Cam.cam.position.copy(v.pos); orbitFrom(v.pos, v.look, true); Cam.fov = Cam.gFov = v.fov;
      S.snapExposure = true; for (let i = 0; i < 3; i++) frame(1 / 60);
      S.snapExposure = true; S.ready = true;
      if (load) load.classList.add('done');
      requestAnimationFrame(loop);
    }]
  ];
  let i = 0;
  (function next() { if (i >= steps.length) return; say(steps[i][0]); setTimeout(() => { try { steps[i][1](); } catch (err) { console.error(err); say('Start-up failed: ' + err.message); return; } i++; next(); }, 30); })();
}

/* test / scripting handle */
window.FUJI = { S, U, CONFIG, Cam, World, Compare, Envs, Post, R,
  step(n, dt) { n = n || 1; for (let i = 0; i < n; i++) frame(dt || 1 / 60); return S.fps; },
  setTime, setMonth, setWeather, setQuality, goPreset,
  snap(id) { const v = PRESETS.find(p => p.id === id).get(); if (!v) return false; if (v.time !== undefined) setTime(v.time); Cam.anim = null; Cam.mode = 'orbit'; Cam.cam.position.copy(v.pos); orbitFrom(v.pos, v.look, true); Cam.fov = Cam.gFov = v.fov; S.snapExposure = true; return true; },
  season(m) { S.month = S.monthT = m; }, get eruption() { return Eruption; },
  /** GPU timing (EXT_disjoint_timer_query): queue n frames, read the averages later with benchRead() */
  _bq: [],
  bench(label, n) { const gl = R.gl, ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'); if (!ext) return 'no timer'; n = n || 12; this.step(3, 1 / 60);
    const q = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, q); this.step(n, 1 / 60); gl.endQuery(ext.TIME_ELAPSED_EXT); this._bq.push({ label, q, n }); return 'queued'; },
  benchRead() { const gl = R.gl, r = this._bq.map(b => b.label + ': ' + (gl.getQueryParameter(b.q, gl.QUERY_RESULT_AVAILABLE) ? (gl.getQueryParameter(b.q, gl.QUERY_RESULT) / 1e6 / b.n).toFixed(2) + ' ms' : 'n/a')); this._bq = []; return r; },
  look(px, py, pz, tx, ty, tz, fov) { Cam.anim = null; Cam.mode = 'orbit'; const p = V3(px, py, pz), l = V3(tx, ty, tz); Cam.cam.position.copy(p); orbitFrom(p, l, true); Cam.fov = Cam.gFov = fov || 46; S.snapExposure = true; },
  /** test helper: jump to a preset / time / month / weather instantly and render a few frames */
  shot(preset, time, month, weather, n) { if (weather) { S.weather = weather; Object.assign(S.W, CONFIG.weather[weather]); S.dust = CONFIG.weather[weather].snow; S.wetness = CONFIG.weather[weather].wet; }
    if (month !== undefined && month !== null) S.month = S.monthT = month; if (time !== undefined && time !== null) S.time = time;
    if (preset) this.snap(preset); S.snapExposure = true; Envs.forEach(e => { if (e) { e.shDirN.set(0, 0, 0); e.shDirF.set(0, 0, 0); } });
    for (let i = 0; i < (n || 6); i++) { if (i < 3) S.snapExposure = true; frame(1 / 30); } return Math.round(Cam.cam.position.y); }
};
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
