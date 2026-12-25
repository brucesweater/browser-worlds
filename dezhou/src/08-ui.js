
// ================= hit volumes =================
const hitMat = new THREE.MeshBasicMaterial({ visible: false });
const hitGroup = new THREE.Group(); scene.add(hitGroup);
for (const L of Object.values(LM)) {
  const hgt = Math.max(6, L.top);
  const m = new THREE.Mesh(new THREE.BoxGeometry(L.w, hgt, L.d), hitMat);
  m.position.set(L.x, hgt / 2, L.z); m.userData.id = L.id;
  hitGroup.add(m);
}
INFO.solaravenue.stats.push([HEATERS.length.toLocaleString('en-US'), 'rooftop heaters in this model']);

// ================= labels =================
const labels = [];
for (const [id, L] of Object.entries(LM)) {
  const info = INFO[id]; if (!info) continue;
  const el = document.createElement('div');
  el.className = 'lbl' + (MAJOR.has(id) ? '' : ' minor');
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'pill';
  const n = TOUR.indexOf(id);
  b.innerHTML = `${n >= 0 ? `<i>${n + 1}</i>` : '<i>·</i>'}<b>${info.zh}</b><span>${info.en}</span>`;
  b.addEventListener('click', e => { e.stopPropagation(); tourIdx = TOUR.indexOf(id) >= 0 && tourIdx >= 0 ? TOUR.indexOf(id) : -1; setTourBtn(); select(id, true); });
  el.appendChild(b);
  const o = new CSS2DObject(el);
  o.position.set(L.x, Math.min(L.top, 200) + 4, L.z);
  o.center.set(0.5, 1);
  scene.add(o);
  const est = MAJOR.has(id) ? 44 + info.zh.length * 15 + info.en.length * 6.3 : 36 + info.zh.length * 13.5;
  labels.push({ o, id, el, tier: TOP_TIER.has(id) ? 0 : MAJOR.has(id) ? 1 : 2, w: 0, est });
}
// street, railway and expressway names
const lineLabels = [];
function lineLabel(zh, en, x, y, z) {
  const el = document.createElement('div'); el.className = 'road';
  el.innerHTML = `<b>${zh}</b>${en}`;
  const o = new CSS2DObject(el); o.position.set(x, y, z); scene.add(o);
  lineLabels.push(o);
}
for (const r of ROADS) if (r.name) for (const f of [0.3, 0.72]) { const [x, z] = roadPt(r, r.len * f); lineLabel(r.name[0], r.name[1], x, 3, z); }
for (const [zh, en, x, y, z] of LINE_LABELS) lineLabel(zh, en.toUpperCase(), x, y, z);
lineLabel('河北', 'HEBEI', -3400, 3, 300);
lineLabel('山东', 'SHANDONG', -2250, 3, 2300);
const _lv = new THREE.Vector3();
function updateLabels() {
  const W = innerWidth, H = innerHeight, rects = [], cand = [];
  for (const l of labels) {
    const d = camera.position.distanceTo(l.o.position);
    let vis = l.tier === 0 ? d < 18000 : l.tier === 1 ? d < 5200 : d < 1800;
    if (l.id === selected && !card.hidden) vis = false;
    if (vis) {
      _lv.copy(l.o.position).project(camera);
      if (_lv.z > 1 || Math.abs(_lv.x) > 1.05 || Math.abs(_lv.y) > 1.05) vis = false;
      else { l.sx = (_lv.x + 1) / 2 * W; l.sy = (1 - _lv.y) / 2 * H; }
    }
    l.o.visible = vis;
    if (vis) cand.push([l, d]);
  }
  cand.sort((a, b) => a[0].tier - b[0].tier || a[1] - b[1]);
  for (const [l] of cand) {
    if (!l.w) l.w = l.el.firstChild.offsetWidth || 0;
    const w = l.w || l.est, r = [l.sx - w / 2 - 3, l.sy - 42, l.sx + w / 2 + 3, l.sy];
    if (rects.some(q => r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1])) l.o.visible = false; else rects.push(r);
  }
  for (const o of lineLabels) o.visible = camera.position.distanceTo(o.position) < 3600;
}

// ================= selection outline =================
const outline = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)), new THREE.LineBasicMaterial({ color: 0xf1a33c, transparent: true, opacity: 0.9 }));
outline.visible = false; scene.add(outline);

// ================= camera flights =================
let fly = null;
const ease = k => k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
function flyTo(pos, tgt, dur = 2.4) {
  const p1 = new THREE.Vector3(...pos), t1 = new THREE.Vector3(...tgt);
  const dist = camera.position.distanceTo(p1);
  fly = { p0: camera.position.clone(), t0: controls.target.clone(), p1, t1, s: performance.now(), dur: Math.min(4.2, dur + dist / 3500) * 1000, hop: Math.min(900, dist * 0.22) };
}
controls.addEventListener('start', () => { fly = null; });
const HOME = VIEWS.overview;
function viewFor(id) {
  if (VIEWS[id]) return VIEWS[id];
  const L = LM[id], R = Math.max(L.w, L.d, L.top) * 1.3 + 40;
  return [[L.x - R * 0.5, R * 0.6, L.z + R * 0.95], [L.x, L.top * 0.35, L.z]];
}

// ================= info card =================
const card = document.getElementById('card');
let selected = null, tourIdx = -1;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function renderCard(id) {
  const I = INFO[id];
  let h = '<button id="card-close" type="button" aria-label="Close panel">✕</button>';
  if (tourIdx >= 0) h += `<div class="route" aria-hidden="true">${TOUR.map((_, i) => `<i class="${i <= tourIdx ? 'on' : ''}"></i>`).join('')}</div>`;
  h += `<p class="eyebrow">${esc(I.zone)}</p><h2>${esc(I.zh)}</h2><h3>${esc(I.en)}</h3>`;
  if (I.stats && I.stats.length) h += `<div class="stats">${I.stats.map(([v, l]) => `<div><b>${esc(v)}</b><span>${esc(l)}</span></div>`).join('')}</div>`;
  h += `<ul>${I.facts.map(f => `<li>${esc(f)}</li>`).join('')}</ul>`;
  if (I.src) h += `<p class="src">Sources: ${SOURCES.map(([t, u]) => `<a href="${u}" target="_blank" rel="noopener">${esc(t)}</a>`).join(' · ')}</p>`;
  if (tourIdx >= 0) {
    const last = tourIdx === TOUR.length - 1;
    h += `<div class="tournav"><button type="button" data-nav="prev" ${tourIdx === 0 ? 'disabled' : ''}>← West</button><span class="count">${tourIdx + 1} / ${TOUR.length} · 运河 → 高铁</span><button type="button" class="primary" data-nav="next">${last ? 'Finish' : 'East →'}</button></div>`;
  } else if (id === 'overview') {
    h += `<div class="tournav"><button type="button" class="primary" data-nav="start">Travel from the canal to the high-speed line →</button></div>`;
  }
  card.innerHTML = h;
  card.hidden = false;
  card.classList.remove('pop'); void card.offsetWidth; card.classList.add('pop');
  card.scrollTop = 0;
}
card.addEventListener('click', e => {
  if (e.target.closest('#card-close')) { closeCard(); return; }
  const b = e.target.closest('[data-nav]'); if (!b) return;
  const n = b.dataset.nav;
  if (n === 'start') gotoStop(0);
  else if (n === 'prev') gotoStop(tourIdx - 1);
  else if (n === 'next') { if (tourIdx === TOUR.length - 1) endTour(true); else gotoStop(tourIdx + 1); }
});
function select(id, doFly) {
  selected = id;
  renderCard(id);
  const L = LM[id];
  if (L && id !== 'overview') {
    const hgt = Math.max(6, L.top);
    outline.position.set(L.x, hgt / 2, L.z); outline.scale.set(L.w + 4, hgt + 4, L.d + 4); outline.visible = true;
    if (doFly) { const [p, t] = viewFor(id); flyTo(p, t); }
  } else outline.visible = false;
  try { history.replaceState(null, '', '#' + id); } catch (e) { }
}
function closeCard() { card.hidden = true; outline.visible = false; selected = null; if (tourIdx >= 0) { tourIdx = -1; setTourBtn(); } }
const tourBtn = document.getElementById('btn-tour');
function setTourBtn() { tourBtn.setAttribute('aria-pressed', tourIdx >= 0 ? 'true' : 'false'); }
function gotoStop(i) { tourIdx = Math.max(0, Math.min(TOUR.length - 1, i)); setTourBtn(); select(TOUR[tourIdx], true); }
function endTour(home) { tourIdx = -1; setTourBtn(); if (home) { select('overview', false); flyTo(...HOME); } }
tourBtn.addEventListener('click', () => { if (tourIdx >= 0) { endTour(false); closeCard(); } else gotoStop(0); });
document.getElementById('btn-overview').addEventListener('click', () => { tourIdx = -1; setTourBtn(); select('overview', false); flyTo(...HOME); });
document.getElementById('btn-labels').addEventListener('click', e => {
  const on = e.currentTarget.getAttribute('aria-pressed') !== 'true';
  e.currentTarget.setAttribute('aria-pressed', on ? 'true' : 'false');
  document.body.classList.toggle('no-labels', !on);
});
let solarTarget = 0, solarK = 0;
document.getElementById('btn-solar').addEventListener('click', e => {
  solarTarget = solarTarget ? 0 : 1;
  e.currentTarget.setAttribute('aria-pressed', solarTarget ? 'true' : 'false');
});
const countiesEl = document.getElementById('counties'), countiesBtn = document.getElementById('btn-counties');
let countiesBuilt = false;
function setCounties(on) {
  if (on && !countiesBuilt) { renderCounties(); countiesBuilt = true; }
  countiesEl.hidden = !on;
  countiesBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
}
countiesBtn.addEventListener('click', () => setCounties(countiesEl.hidden));
countiesEl.addEventListener('click', e => { if (e.target.closest('#counties-close')) setCounties(false); });
addEventListener('keydown', e => {
  if (e.target.closest && e.target.closest('input,textarea')) return;
  if (e.key === 'Escape') { if (!countiesEl.hidden) setCounties(false); else closeCard(); }
  if (tourIdx >= 0 && e.key === 'ArrowRight') gotoStop(tourIdx + 1);
  if (tourIdx >= 0 && e.key === 'ArrowLeft') gotoStop(tourIdx - 1);
});

// ================= picking & hover =================
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), tip = document.getElementById('tip');
function pick(cx, cy) {
  const r = renderer.domElement.getBoundingClientRect();
  ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hits = ray.intersectObjects(hitGroup.children, false);
  if (!hits.length) return null;
  let best = LM[hits[0].object.userData.id];
  for (const h of hits.slice(1)) {
    const L = LM[h.object.userData.id];
    const inside = Math.abs(L.x - best.x) + L.w / 2 <= best.w / 2 + 1 && Math.abs(L.z - best.z) + L.d / 2 <= best.d / 2 + 1;
    if (inside && L.w * L.d < best.w * best.d) best = L;
  }
  return best.id;
}
let down = null, hoverQ = null;
renderer.domElement.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
renderer.domElement.addEventListener('pointerup', e => {
  if (!down) return;
  const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
  if (moved < 6 && performance.now() - down.t < 500) {
    const id = pick(e.clientX, e.clientY);
    if (id && INFO[id]) { tourIdx = tourIdx >= 0 && TOUR.includes(id) ? TOUR.indexOf(id) : -1; setTourBtn(); select(id, true); }
  }
  down = null;
});
renderer.domElement.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') hoverQ = [e.clientX, e.clientY]; });
renderer.domElement.addEventListener('pointerleave', () => { tip.hidden = true; hoverQ = null; });
function doHover() {
  if (!hoverQ || down) { if (down) tip.hidden = true; return; }
  const [x, y] = hoverQ; hoverQ = null;
  const id = pick(x, y);
  if (id && INFO[id]) {
    tip.innerHTML = `<b>${esc(INFO[id].zh)}</b><small>${esc(INFO[id].en)}</small>`;
    tip.style.left = (x + 14) + 'px'; tip.style.top = (y + 14) + 'px'; tip.hidden = false;
    renderer.domElement.style.cursor = 'pointer';
  } else { tip.hidden = true; renderer.domElement.style.cursor = ''; }
}

// ================= time of day =================
const C = h => new THREE.Color(h);
const TIMES = {
  dawn: { el: 9, az: 100, sun: C(0xffbf8a), si: 1.9, top: C(0x5b7cb6), hor: C(0xf2c6a2), gnd: C(0x8d8a8c), fog: C(0xe3cab4), hs: C(0xc2c9df), hg: C(0x6a5a44), hi: 0.62, win: 0.35, lamp: 0.8, lantern: 0.6, glow: 0.35, stars: 0, exp: 1.0, bloom: 0.3, moon: 0 },
  noon: { el: 55, az: 165, sun: C(0xfff2de), si: 2.7, top: C(0x3d77c4), hor: C(0xcfe0ee), gnd: C(0x9aa3a8), fog: C(0xcadbe8), hs: C(0xdfe8f5), hg: C(0x5c5540), hi: 0.9, win: 0, lamp: 0, lantern: 0.08, glow: 0, stars: 0, exp: 1.0, bloom: 0.18, moon: 0 },
  dusk: { el: 5, az: 258, sun: C(0xff8a48), si: 1.9, top: C(0x2f3f7c), hor: C(0xf0925a), gnd: C(0x6c5a58), fog: C(0xcf9579), hs: C(0x9a8cb4), hg: C(0x4a3530), hi: 0.55, win: 0.5, lamp: 2.2, lantern: 1.6, glow: 1.2, stars: 0.12, exp: 1.0, bloom: 0.38, moon: 0 },
  night: { el: 38, az: 140, sun: C(0x9fb4ee), si: 0.35, top: C(0x050b1f), hor: C(0x1c2950), gnd: C(0x0b101c), fog: C(0x141d33), hs: C(0x3a4a78), hg: C(0x161420), hi: 0.5, win: 1, lamp: 3.6, lantern: 3, glow: 2.4, stars: 1, exp: 1.2, bloom: 0.72, moon: 1 },
};
let timeCur = { ...TIMES.noon }, timeFrom = null, timeTo = null, timeS = 0;
function mixTime(a, b, k) {
  const o = {};
  for (const key in a) o[key] = a[key] instanceof THREE.Color ? a[key].clone().lerp(b[key], k) : a[key] + (b[key] - a[key]) * k;
  return o;
}
const sunDir = new THREE.Vector3();
function applyTime(t) {
  const el = THREE.MathUtils.degToRad(t.el), az = THREE.MathUtils.degToRad(t.az);
  sunDir.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).normalize();
  sun.color.copy(t.sun); sun.intensity = t.si;
  hemi.color.copy(t.hs); hemi.groundColor.copy(t.hg); hemi.intensity = t.hi;
  skyUniforms.top.value.copy(t.top); skyUniforms.horizon.value.copy(t.hor); skyUniforms.ground.value.copy(t.gnd);
  skyUniforms.sunDir.value.copy(sunDir); skyUniforms.sunColor.value.copy(t.sun).multiplyScalar(t.moon > 0.5 ? 0.85 : 1);
  skyUniforms.sunSize.value = t.moon > 0.5 ? 0.99968 : 0.99955; skyUniforms.moon.value = t.moon;
  skyUniforms.stars.value = t.stars;
  scene.fog.color.copy(t.fog);
  FAC.night.value = t.win; FAC.skyA.value.copy(t.hor); FAC.skyB.value.copy(t.top);
  M.lampGlow.emissiveIntensity = t.lamp;
  M.lantern.emissiveIntensity = t.lantern;
  M.sail.emissiveIntensity = t.glow * 0.8;
  M.neon.emissiveIntensity = 0.15 + t.glow * 1.2;
  LIGHTS.head.emissiveIntensity = t.lamp * 0.9; LIGHTS.tail.emissiveIntensity = 0.3 + t.lamp * 0.7;
  for (const m of TRAIN_WINDOWS) m.emissiveIntensity = t.win * 0.9;
  for (const m of SIGNS) m.emissiveIntensity = m.userData.base + t.glow * 0.9;
  WHEEL.userData.cabinMat.emissiveIntensity = t.glow * 0.5;
  M.solar.emissiveIntensity = M.tubes.emissiveIntensity = solarK * 1.5;
  renderer.toneMappingExposure = t.exp;
  bloom.strength = t.bloom + solarK * 0.25;
}
const timeBtns = [...document.querySelectorAll('[data-time]')];
function setTime(name) {
  timeFrom = { ...timeCur }; timeTo = TIMES[name]; timeS = performance.now();
  timeBtns.forEach(b => b.setAttribute('aria-pressed', b.dataset.time === name ? 'true' : 'false'));
}
timeBtns.forEach(b => b.addEventListener('click', () => setTime(b.dataset.time)));

// ================= resize & loop =================
function onResize() {
  if (!innerWidth || !innerHeight) return;
  camera.aspect = innerWidth / innerHeight;
  camera.fov = innerWidth < innerHeight ? 58 : 40;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight); labelRenderer.setSize(innerWidth, innerHeight);
}
addEventListener('resize', onResize);
const compassRot = document.getElementById('compass-rot');
let lastHs = 0, last = performance.now(), frame = 0, viewOff = 0, viewOffY = 0, cardH = 0;
const sc = sun.shadow.camera;
function tick(now) {
  requestAnimationFrame(tick);
  const dt = Math.min(0.05, (now - last) / 1000); last = now; frame++;
  const T = now / 1000;
  if (fly) {
    const k = Math.min(1, (now - fly.s) / fly.dur), e = ease(k);
    camera.position.lerpVectors(fly.p0, fly.p1, e); camera.position.y += Math.sin(Math.PI * e) * fly.hop;
    controls.target.lerpVectors(fly.t0, fly.t1, e);
    if (k >= 1) fly = null;
  }
  controls.update();
  if (timeTo) {
    const k = Math.min(1, (now - timeS) / 1600);
    timeCur = mixTime(timeFrom, timeTo, ease(k));
    if (k >= 1) { timeCur = { ...timeTo }; timeTo = null; }
  }
  solarK += (solarTarget - solarK) * Math.min(1, dt * 3);
  applyTime(timeCur);
  WATER_T.value = T;
  updateTrains(dt); updateCars(dt); updateBoats(dt); updateBirds(dt, T); updateWheel(dt, T);
  // depth range follows the zoom so thin layers (roads, water, fields) never flicker
  const d = camera.position.distanceTo(controls.target);
  const near = clamp(d * 0.012, 1, 90);
  if (Math.abs(near - camera.near) / camera.near > 0.1) { camera.near = near; camera.updateProjectionMatrix(); }
  const hs = clamp(d * 0.75, 260, 3400);
  if (!lastHs || Math.abs(hs - lastHs) / lastHs > 0.08) {
    sc.left = -hs; sc.right = hs; sc.top = hs; sc.bottom = -hs; sc.updateProjectionMatrix(); lastHs = hs;
    sun.shadow.normalBias = 0.4 + hs / 700;
  }
  sun.target.position.copy(controls.target);
  sun.position.copy(controls.target).addScaledVector(sunDir, 5000);
  if (frame % 6 === 0) { updateLabels(); doHover(); compassRot.setAttribute('transform', `rotate(${THREE.MathUtils.radToDeg(controls.getAzimuthalAngle()).toFixed(1)})`); }
  // keep the subject clear of the info card by shifting the projection centre
  if (frame % 6 === 0) cardH = card.hidden ? 0 : card.offsetHeight;
  const narrow = innerWidth <= 760;
  const voX = (!card.hidden && !narrow) ? (Math.min(380, innerWidth - 32) + 16) / 2 : 0;
  const voY = (!card.hidden && narrow) ? Math.min(cardH + 60, innerHeight * 0.55) * 0.42 : 0;
  viewOff += (voX - viewOff) * Math.min(1, dt * 5);
  viewOffY += (voY - viewOffY) * Math.min(1, dt * 5);
  if (voX === 0 && voY === 0 && Math.abs(viewOff) + Math.abs(viewOffY) < 0.5) { viewOff = viewOffY = 0; if (camera.view && camera.view.enabled) camera.clearViewOffset(); }
  else camera.setViewOffset(innerWidth, innerHeight, viewOff, viewOffY, innerWidth, innerHeight);
  composer.render();
  labelRenderer.render(scene, camera);
}
camera.position.set(...HOME[0]); controls.target.set(...HOME[1]);
applyTime(timeCur);
onResize();
const hashId = (location.hash || '').slice(1);
if (hashId && INFO[hashId] && LM[hashId]) select(hashId, true); else select('overview', false);
requestAnimationFrame(tick);
window.__cityReady = true;
window.__dz = { scene, camera, controls, flyTo, select, setTime, LM, stats: () => ({ heaters: HEATERS.length, trees: Object.values(TREES).reduce((a, l) => a + l.length, 0), cars: CARS.length, calls: renderer.info.render.calls, tris: renderer.info.render.triangles }) };
setTimeout(() => document.getElementById('boot').classList.add('done'), 200);
