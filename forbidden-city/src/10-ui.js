
// ================= labels =================
VIEWS.donghuamen = [[470, 40, 340], [376, 14, 300]];
VIEWS.xihuamen = [[-470, 40, 340], [-376, 14, 300]];
const TOP_TIER = new Set(['tiananmen', 'wumen', 'taihedian', 'qianqinggong', 'shenwumen', 'jingshan', 'beihai', 'jiaolou', 'taimiao', 'shejitan', 'monument', 'ningshougong']);
const labels = [];
for (const [id, L] of Object.entries(LM)) {
  const info = INFO[id]; if (!info) continue;
  const el = document.createElement('div');
  el.className = 'lbl' + (MAJOR.has(id) ? '' : ' minor');
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'pill';
  b.innerHTML = `<b>${info.zh}</b><span>${info.en}</span>`;
  b.addEventListener('click', e => { e.stopPropagation(); tourIdx = TOUR.indexOf(id) >= 0 && tourIdx >= 0 ? TOUR.indexOf(id) : -1; setTourBtn(); select(id, true); });
  el.appendChild(b);
  const o = new CSS2DObject(el);
  o.position.set(L.x, L.top + 3, L.z);
  o.center.set(0.5, 1);
  scene.add(o);
  labels.push({ o, id, el, tier: TOP_TIER.has(id) ? 0 : MAJOR.has(id) ? 1 : 2, w: 0 });
}
// show nearer / higher-ranked labels first and drop any that would overlap one already placed
const _lv = new THREE.Vector3();
function updateLabels() {
  const W = innerWidth, H = innerHeight, rects = [], cand = [];
  for (const l of labels) {
    const d = camera.position.distanceTo(l.o.position);
    let vis = l.tier === 0 ? d < 4200 : l.tier === 1 ? d < 820 : d < 430;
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
    if (!l.w) l.w = l.el.firstChild.offsetWidth;
    const w = l.w || 130, r = [l.sx - w / 2 - 3, l.sy - 40, l.sx + w / 2 + 3, l.sy];
    if (rects.some(q => r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1])) l.o.visible = false; else rects.push(r);
  }
}

// ================= selection outline =================
const outline = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)), new THREE.LineBasicMaterial({ color: 0xe3aa3c, transparent: true, opacity: 0.9 }));
outline.visible = false; scene.add(outline);

// ================= camera flights =================
let fly = null;
const ease = k => k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
function flyTo(pos, tgt, dur = 2.4) {
  const p1 = new THREE.Vector3(...pos), t1 = new THREE.Vector3(...tgt);
  const dist = camera.position.distanceTo(p1);
  fly = { p0: camera.position.clone(), t0: controls.target.clone(), p1, t1, s: performance.now(), dur: Math.min(3.6, dur + dist / 1800) * 1000, hop: Math.min(260, dist * 0.18) };
}
controls.addEventListener('start', () => { fly = null; });
const HOME = [[-640, 700, 1300], [30, 0, 190]];
function viewFor(id) {
  if (VIEWS[id]) return VIEWS[id];
  const L = LM[id], y = L.y || 0, R = Math.max(L.w, L.d, L.top) * 1.2 + 26;
  return [[L.x - R * 0.5, y + R * 0.55, L.z + R * 0.95], [L.x, y + (L.top - y) * 0.4, L.z]];
}

// ================= info card =================
const card = document.getElementById('card');
let selected = null, tourIdx = -1;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function renderCard(id) {
  const I = INFO[id];
  let h = '<button id="card-close" type="button" aria-label="Close panel">✕</button>';
  if (tourIdx >= 0) h += `<div class="axisbar" aria-hidden="true">${TOUR.map((_, i) => `<i class="${i <= tourIdx ? 'on' : ''}"></i>`).join('')}</div>`;
  h += `<p class="eyebrow">${esc(I.zone)}</p><h2>${esc(I.zh)}</h2><h3>${esc(I.en)}</h3>`;
  if (I.stats) h += `<div class="stats">${I.stats.map(([v, l]) => `<div><b>${esc(v)}</b><span>${esc(l)}</span></div>`).join('')}</div>`;
  if (I.roof) {
    const [t, dbl] = I.roof, [zh, en] = ROOF_TEXT[t];
    h += `<div class="roofrank">${roofIcon(t, dbl)}<div><em>${dbl ? '重檐' : '单檐'}${zh}</em> · ${dbl ? 'double-eaved ' : ''}${en}<br>${roofRank(t, dbl)}</div></div>`;
  }
  h += `<ul>${I.facts.map(f => `<li>${esc(f)}</li>`).join('')}</ul>`;
  if (tourIdx >= 0) {
    const last = tourIdx === TOUR.length - 1;
    h += `<div class="tournav"><button type="button" data-nav="prev" ${tourIdx === 0 ? 'disabled' : ''}>← South</button><span class="count">${tourIdx + 1} / ${TOUR.length} · 中轴线</span><button type="button" class="primary" data-nav="next">${last ? 'Finish' : 'North →'}</button></div>`;
  } else if (id === 'overview') {
    h += `<div class="tournav"><button type="button" class="primary" data-nav="start">Walk the axis from Tiananmen →</button></div>`;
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
  if (n === 'start') startTour();
  else if (n === 'prev') gotoStop(tourIdx - 1);
  else if (n === 'next') { if (tourIdx === TOUR.length - 1) endTour(true); else gotoStop(tourIdx + 1); }
});
function select(id, doFly) {
  selected = id;
  renderCard(id);
  const L = LM[id];
  if (L) {
    const y0 = 0, hgt = Math.max(3, L.top - y0);
    outline.position.set(L.x, y0 + hgt / 2, L.z); outline.scale.set(L.w + 2, hgt + 2, L.d + 2); outline.visible = true;
    if (doFly) { const [p, t] = viewFor(id); flyTo(p, t); }
  } else outline.visible = false;
  try { history.replaceState(null, '', '#' + id); } catch (e) { }
}
function closeCard() { card.hidden = true; outline.visible = false; selected = null; if (tourIdx >= 0) { tourIdx = -1; setTourBtn(); } }
const tourBtn = document.getElementById('btn-tour');
function setTourBtn() { tourBtn.setAttribute('aria-pressed', tourIdx >= 0 ? 'true' : 'false'); }
function gotoStop(i) { tourIdx = Math.max(0, Math.min(TOUR.length - 1, i)); setTourBtn(); select(TOUR[tourIdx], true); }
function startTour() { gotoStop(0); }
function endTour(home) { tourIdx = -1; setTourBtn(); if (home) { select('overview', false); flyTo(...HOME); } }
tourBtn.addEventListener('click', () => { if (tourIdx >= 0) endTour(false), closeCard(); else startTour(); });
document.getElementById('btn-overview').addEventListener('click', () => { tourIdx = -1; setTourBtn(); select('overview', false); flyTo(...HOME); });
document.getElementById('btn-labels').addEventListener('click', e => {
  const on = e.currentTarget.getAttribute('aria-pressed') !== 'true';
  e.currentTarget.setAttribute('aria-pressed', on ? 'true' : 'false');
  document.body.classList.toggle('no-labels', !on);
});
addEventListener('keydown', e => {
  if (e.target.closest && e.target.closest('input,textarea')) return;
  if (e.key === 'Escape') closeCard();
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
renderer.domElement.addEventListener('pointermove', e => {
  if (e.pointerType !== 'mouse') return;
  hoverQ = [e.clientX, e.clientY];
});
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
  dawn: { el: 11, az: 105, sun: C(0xffc08a), si: 1.9, top: C(0x5b7cb6), hor: C(0xf4c7a0), gnd: C(0x8d8a8c), fog: C(0xe6cbb0), hs: C(0xc0c8e0), hg: C(0x6a5040), hi: 0.62, lamp: 0.5, door: 0.18, stars: 0, exp: 1.0, bloom: 0.35 },
  noon: { el: 58, az: 170, sun: C(0xfff2de), si: 2.7, top: C(0x3d77c4), hor: C(0xcfe0ee), gnd: C(0x9aa3a8), fog: C(0xcfdeea), hs: C(0xdfe8f5), hg: C(0x5c4a3a), hi: 0.9, lamp: 0, door: 0, stars: 0, exp: 1.0, bloom: 0.22 },
  dusk: { el: 6, az: 252, sun: C(0xff8e4a), si: 1.9, top: C(0x33427e), hor: C(0xf1955a), gnd: C(0x6c5a58), fog: C(0xd49476), hs: C(0x9c8cb4), hg: C(0x4a3530), hi: 0.55, lamp: 1.8, door: 0.7, stars: 0.15, exp: 1.02, bloom: 0.6 },
  night: { el: 40, az: 140, sun: C(0x9fb4ee), si: 0.8, top: C(0x060d24), hor: C(0x22305a), gnd: C(0x0d1220), fog: C(0x18223a), hs: C(0x4a5c90), hg: C(0x1c1822), hi: 1.0, lamp: 3.4, door: 1.3, stars: 1, exp: 1.3, bloom: 0.9 },
};
let timeCur = { ...TIMES.noon }, timeFrom = null, timeTo = null, timeS = 0;
function mixTime(a, b, k) {
  const o = {};
  for (const key in a) o[key] = a[key] instanceof THREE.Color ? a[key].clone().lerp(b[key], k) : a[key] + (b[key] - a[key]) * k;
  return o;
}
const sunDir = new THREE.Vector3();
function applyTime(t, snow) {
  const el = THREE.MathUtils.degToRad(t.el), az = THREE.MathUtils.degToRad(t.az);
  sunDir.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).normalize();
  sun.color.copy(t.sun); sun.intensity = t.si * (1 - 0.4 * snow);
  hemi.color.copy(t.hs); hemi.groundColor.copy(t.hg); hemi.intensity = t.hi * (1 + 0.25 * snow);
  const grey = C(0xdfe3ea).multiplyScalar(0.25 + 0.75 * Math.min(1, t.hi));
  skyUniforms.top.value.copy(t.top).lerp(grey, 0.45 * snow);
  skyUniforms.horizon.value.copy(t.hor).lerp(grey, 0.5 * snow);
  skyUniforms.ground.value.copy(t.gnd);
  skyUniforms.sunDir.value.copy(sunDir); skyUniforms.sunColor.value.copy(t.sun).multiplyScalar(t.el > 30 && t.si < 1 ? 0.8 : 1 - 0.7 * snow);
  skyUniforms.sunSize.value = t.si < 1 ? 0.99965 : 0.99955;
  skyUniforms.stars.value = t.stars * (1 - snow);
  scene.fog.color.copy(t.fog).lerp(grey, 0.5 * snow);
  scene.fog.near = 1800 - 1100 * snow; scene.fog.far = 8000 - 4800 * snow;
  M.lamp.emissiveIntensity = t.lamp; M.door.emissiveIntensity = t.door;
  renderer.toneMappingExposure = t.exp;
  bloom.strength = t.bloom;
}
const timeBtns = [...document.querySelectorAll('[data-time]')];
function setTime(name) {
  timeFrom = { ...timeCur }; timeTo = TIMES[name]; timeS = performance.now();
  timeBtns.forEach(b => b.setAttribute('aria-pressed', b.dataset.time === name ? 'true' : 'false'));
}
timeBtns.forEach(b => b.addEventListener('click', () => setTime(b.dataset.time)));

// ================= snow =================
let snowTarget = 0;
document.getElementById('btn-snow').addEventListener('click', e => {
  snowTarget = snowTarget ? 0 : 1;
  e.currentTarget.setAttribute('aria-pressed', snowTarget ? 'true' : 'false');
});
function updateSnow(dt, t) {
  SNOW.value += (snowTarget - SNOW.value) * Math.min(1, dt * 0.7);
  if (Math.abs(snowTarget - SNOW.value) < 0.002) SNOW.value = snowTarget;
  snowPts.visible = SNOW.value > 0.01;
  snowPts.material.opacity = SNOW.value * 0.9;
  if (!snowPts.visible) return;
  snowPts.position.set(Math.round(controls.target.x / 50) * 50, 0, Math.round(controls.target.z / 50) * 50);
  const p = snowPts.geometry.attributes.position, spd = snowPts.userData.spd;
  for (let i = 0; i < spd.length; i++) {
    let y = p.array[i * 3 + 1] - spd[i] * dt;
    if (y < 0) y += 420;
    p.array[i * 3 + 1] = y;
    p.array[i * 3] += Math.sin(t * 0.6 + i) * 1.2 * dt;
  }
  p.needsUpdate = true;
}

// ================= resize & loop =================
function onResize() {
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
  updateSnow(dt, now / 1000);
  applyTime(timeCur, SNOW.value);
  const d = camera.position.distanceTo(controls.target);
  const hs = clamp(d * 0.85, 140, 1150);
  if (!lastHs || Math.abs(hs - lastHs) / lastHs > 0.08) {
    sc.left = -hs; sc.right = hs; sc.top = hs; sc.bottom = -hs; sc.updateProjectionMatrix(); lastHs = hs;
    sun.shadow.normalBias = 0.3 + hs / 900;
  }
  sun.target.position.copy(controls.target);
  sun.position.copy(controls.target).addScaledVector(sunDir, 2000);
  if (frame % 6 === 0) { updateLabels(); doHover(); compassRot.setAttribute('transform', `rotate(${THREE.MathUtils.radToDeg(controls.getAzimuthalAngle()).toFixed(1)})`); }
  // keep the subject clear of the info card on wide screens by shifting the projection centre
  if (frame % 6 === 0) cardH = card.hidden ? 0 : card.offsetHeight;
  const narrow = innerWidth <= 760;
  const voX = (!card.hidden && !narrow) ? (Math.min(372, innerWidth - 32) + 16) / 2 : 0;
  const voY = (!card.hidden && narrow) ? Math.min(cardH + 60, innerHeight * 0.55) * 0.42 : 0;
  viewOff += (voX - viewOff) * Math.min(1, dt * 5);
  viewOffY += (voY - viewOffY) * Math.min(1, dt * 5);
  if (voX === 0 && voY === 0 && Math.abs(viewOff) + Math.abs(viewOffY) < 0.5) { viewOff = viewOffY = 0; if (camera.view && camera.view.enabled) camera.clearViewOffset(); }
  else camera.setViewOffset(innerWidth, innerHeight, viewOff, viewOffY, innerWidth, innerHeight);
  composer.render();
  labelRenderer.render(scene, camera);
}
applyTime(timeCur, 0);
onResize();
const hashId = (location.hash || '').slice(1);
if (hashId && INFO[hashId] && LM[hashId]) select(hashId, true); else select('overview', false);
requestAnimationFrame(tick);
window.__palaceReady = true;
setTimeout(() => document.getElementById('boot').classList.add('done'), 150);
</script>
