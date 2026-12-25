/* ============================================================
   Interface: places, flights, tour, roof walk, time, main loop
   ============================================================ */
function view(tx, ty, tz, azDeg, elDeg, dist) {
  const a = azDeg * D2R, e = elDeg * D2R;
  return { t: new T.Vector3(tx, ty, tz), p: new T.Vector3(tx + Math.sin(a) * Math.cos(e) * dist, ty + Math.sin(e) * dist, tz - Math.cos(a) * Math.cos(e) * dist) };
}
const bearing = (dx, dz) => Math.atan2(dx, -dz) / D2R;
const OVERVIEW = () => view(230, 0, -60, 200, 31, 1750);
const signFront = bearing(Math.sin(SIGN.ry), Math.cos(SIGN.ry));
const PLACES = [
  { id: 'sign', code: 'SIGN', name: 'The Meta sign', meta: 'Hacker Way at Bayfront Expressway · since Oct 2021',
    text: 'The blue infinity-loop sign went up on October 28, 2021, the day Facebook renamed itself Meta. It replaced the thumbs-up Like sign that had stood here since 2011, whose back still showed the logo of Sun Microsystems, the campus’s first owner.',
    anchor: () => [SIGN.x, 8, SIGN.z], v: () => view(SIGN.x, 3, SIGN.z, signFront + 18, 9, 34) },
  { id: 'classic', code: 'CLASSIC', name: 'Classic campus', meta: 'Built for Sun Microsystems · Facebook since Dec 2011',
    text: 'Facebook moved here in December 2011, into buildings put up for Sun Microsystems. The ring of offices faces inward onto a pedestrian Main Street lined with cafés, a game room, a print shop and a bike shop, with red footbridges between the buildings.',
    anchor: () => [ringPt(250 * D2R, RING.ao, RING.bo)[0], 26, ringPt(250 * D2R, RING.ao, RING.bo)[1]], v: () => view(CC.x, 0, CC.z, 160, 38, 660) },
  { id: 'hack', code: 'HACK', name: 'Hacker Square', meta: 'The courtyard at the center of the ring',
    text: 'The middle of the classic campus, with the word HACK set into the paving in letters big enough to read from the air. Umbrella tables, cabanas and a ring of trees surround it.',
    anchor: () => [CC.x, 4, CC.z], v: () => view(CC.x, 0, CC.z + 4, 186, 58, 170) },
  { id: 'tunnel', code: 'TUNNEL', name: 'Bayfront undercrossing', meta: 'Under Bayfront Expressway (SR 84)',
    text: 'A tunnel for walkers, bikes and the campus shuttle joins the classic campus to the west campus without crossing six lanes of traffic. The shuttle ride through it takes about 40 seconds.',
    anchor: () => { const q = atX(EXPY, TUNNEL_X, 0); return [q.x, 6, q.z]; }, v: () => { const q = atX(EXPY, TUNNEL_X, 0); return view(q.x, 0, q.z, 250, 28, 170); } },
  { id: 'mpk20', code: 'MPK 20', name: 'MPK 20', meta: 'Frank Gehry · opened 2015 · about 430,000\u00a0sq\u00a0ft',
    text: 'One enormous room on a single floor, raised over parking so the ground stays open. Its 9-acre roof is a park with about 400 trees and a walking loop of roughly half a mile. Choose Roof walk to follow it.',
    anchor: () => [F20.x, 24, F20.z], v: () => view(F20.x + 30, 12, F20.z, 222, 30, 470) },
  { id: 'mpk21', code: 'MPK 21', name: 'MPK 21', meta: 'Frank Gehry · opened 2018 · 524,000\u00a0sq\u00a0ft',
    text: 'The second Gehry building carries on MPK 20’s single floor of open office above parking. Its 3.6-acre roof garden holds about 200 trees, and a 2,000-seat event space rises through it in white metal.',
    anchor: () => [F21.x, 30, F21.z], v: () => view(F21.x, 10, F21.z, 152, 30, 380) },
  { id: 'bridge', code: 'BRIDGE', name: 'Bay Trail footbridge', meta: 'Built with MPK 21',
    text: 'A pedestrian bridge carries people over Bayfront Expressway from the west campus to the San Francisco Bay Trail, which runs along the edge of the marsh.',
    anchor: () => [FOOTBRIDGE_MID.x, 24, FOOTBRIDGE_MID.z], v: () => view(FOOTBRIDGE_MID.x, 6, FOOTBRIDGE_MID.z, 78, 16, 150) },
  { id: 'mpk22', code: 'MPK 22', name: 'MPK 22', meta: 'Gehry Partners · four stories · about 460,000\u00a0sq\u00a0ft',
    text: 'Taller than its neighbors, MPK 22 is arranged around an open atrium, with landscaped balconies stepping back on the upper floors.',
    anchor: () => [F22.x, 28, F22.z], v: () => view(F22.x, 8, F22.z, 168, 26, 300) },
  { id: 'marsh', code: 'MARSH', name: 'Ravenswood salt marsh', meta: 'Don Edwards San Francisco Bay National Wildlife Refuge',
    text: 'Tidal marsh and old salt evaporation ponds wrap the campus on three sides. Salt-loving microbes tint the ponds red, orange and green. The Bay Trail runs along the marsh edge.',
    anchor: () => [1250, 10, -420], v: () => view(700, 0, -560, 196, 20, 1250) },
  { id: 'willow', code: 'WILLOW', name: 'Willow Village site', meta: 'Approximate location · paused May 1, 2026',
    text: 'Meta planned a mixed-use neighborhood here, with housing, offices, shops and a hotel. The City of Menlo Park reports that Meta paused the project on May 1, 2026, and that the development agreement remains in effect.',
    anchor: () => [1070, 10, 720], v: () => view(1070, 0, 720, 205, 38, 620) },
  { id: 'dumbarton', code: 'SR 84', name: 'Dumbarton Bridge', meta: 'Bayfront Expressway continues across the bay',
    text: 'The southernmost bridge across San Francisco Bay carries State Route 84 from Menlo Park and East Palo Alto to Newark and Fremont. Its raised middle span leaves room for ships.',
    anchor: () => [3760, 40, atX(EXPY, 3760).z], v: () => { const q = atX(EXPY, 3760); return view(q.x, 14, q.z, 148, 7, 1500); } },
];
const TOUR = ['overview', 'sign', 'classic', 'hack', 'tunnel', 'mpk20', 'mpk21', 'bridge', 'mpk22', 'marsh', 'dumbarton'];
const $ = (id) => document.getElementById(id);
const placeById = (id) => PLACES.find((p) => p.id === id);
let MODE = 'orbit', fly = null, tour = null, walk = null, current = null, labelsOn = true, playDay = false;

function flyTo(v, dur, done) {
  fly = { p0: camera.position.clone(), t0: controls.target.clone(), p1: v.p.clone(), t1: v.t.clone(), dur: REDUCED ? 0.01 : dur, time: 0, done };
}
function stepFly(dt) {
  fly.time += dt;
  const k = clamp(fly.time / fly.dur, 0, 1), e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
  camera.position.lerpVectors(fly.p0, fly.p1, e);
  controls.target.lerpVectors(fly.t0, fly.t1, e);
  camera.position.y += Math.sin(Math.PI * e) * Math.min(fly.p0.distanceTo(fly.p1) * 0.2, 700);
  camera.lookAt(controls.target);
  if (k >= 1) { const d = fly.done; fly = null; if (d) d(); }
}

function select(id, go) {
  const p = placeById(id);
  current = p ? id : null;
  for (const q of PLACES) { q.btn.setAttribute('aria-current', q.id === current ? 'true' : 'false'); q.pin.classList.toggle('on', q.id === current); }
  if (!p) { $('card').hidden = true; return; }
  $('cardCode').textContent = p.code; $('cardName').textContent = p.name; $('cardMeta').textContent = p.meta; $('cardText').textContent = p.text;
  $('card').hidden = MODE === 'tour';
  try { history.replaceState(null, '', '#' + id); } catch (e) { /* sandboxed */ }
  if (go) { if (MODE === 'walk') stopWalk(true); if (MODE === 'tour') stopTour(); flyTo(p.v(), 2.6); }
  $('index').classList.remove('open'); $('indexToggle').setAttribute('aria-expanded', 'false');
}

function startTour() {
  if (MODE === 'walk') stopWalk(true);
  MODE = 'tour'; tour = { i: -1, hold: 0 };
  $('btnTour').setAttribute('aria-pressed', 'true'); $('card').hidden = true;
  nextShot();
}
function nextShot() {
  tour.i = (tour.i + 1) % TOUR.length;
  const id = TOUR[tour.i], p = placeById(id);
  if (p) { $('capCode').textContent = p.code; $('capName').textContent = p.name; $('capText').textContent = p.text; select(id, false); $('card').hidden = true; }
  else { $('capCode').textContent = 'MENLO PARK'; $('capName').textContent = 'Meta’s headquarters on the bay'; $('capText').textContent = 'The classic campus sits on the marsh side of Bayfront Expressway; the Gehry buildings MPK 20 and MPK 21 line the other side, linked by a tunnel and a footbridge.'; }
  $('caption').hidden = false;
  tour.hold = 0;
  flyTo(p ? p.v() : OVERVIEW(), 4.2, () => { if (tour) tour.hold = 7.5; });
}
function stopTour() {
  if (!tour) return;
  tour = null; MODE = 'orbit'; fly = null;
  $('btnTour').setAttribute('aria-pressed', 'false'); $('caption').hidden = true;
  if (current) $('card').hidden = false;
}

function startWalk() {
  if (!ROOFWALK.pts) return;
  stopTour();
  MODE = 'walk';
  const path = new Path(ROOFWALK.pts, true), q = path.at(0), q2 = path.at(8);
  const pos = new T.Vector3(q.x, ROOFWALK.y + 1.7, q.z), look = new T.Vector3(q2.x, ROOFWALK.y + 1.5, q2.z);
  $('btnWalk').setAttribute('aria-pressed', 'true'); $('walkbar').hidden = false; $('card').hidden = true;
  pinsEl.classList.add('off');
  flyTo({ p: pos, t: look }, 3.2, () => { if (MODE === 'walk') walk = { path, s: 0, yaw: 0, pitch: -0.05 }; });
}
function stopWalk(silent) {
  if (MODE !== 'walk') return;
  walk = null; MODE = 'orbit';
  camera.fov = 42; camera.updateProjectionMatrix();
  $('btnWalk').setAttribute('aria-pressed', 'false'); $('walkbar').hidden = true;
  pinsEl.classList.toggle('off', !labelsOn);
  if (!silent) flyTo(placeById('mpk20').v(), 2.6);
}
function stepWalk(dt, t) {
  walk.s += dt * 2.4;
  const q = walk.path.at(walk.s), q2 = walk.path.at(walk.s + 7);
  const h = Math.atan2(q2.z - q.z, q2.x - q.x) + walk.yaw, p = walk.pitch;
  camera.fov += (60 - camera.fov) * Math.min(1, dt * 2); camera.updateProjectionMatrix();
  camera.position.set(q.x, ROOFWALK.y + 1.7 + Math.sin(t * 7.5) * 0.025, q.z);
  controls.target.set(q.x + Math.cos(h) * Math.cos(p) * 10, camera.position.y + Math.sin(p) * 10, q.z + Math.sin(h) * Math.cos(p) * 10);
  camera.lookAt(controls.target);
}

/* ---------------- time ---------------- */
function fmtHour(h) { const m = Math.round(h * 60) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); }
function setHour(h, fromSlider) {
  applyTime(h);
  if (!fromSlider) $('hour').value = S.hour.toFixed(2);
  $('hourOut').textContent = fmtHour(S.hour);
  $('sunOut').textContent = 'PDT · sun ' + (S.el >= 0 ? '' : '−') + Math.abs(Math.round(S.el)) + '°';
}

/* ---------------- pins, compass, scale ---------------- */
let pinsEl;
const _v = new T.Vector3();
function updatePins() {
  if (pinsEl.classList.contains('off')) return;
  const W = innerWidth, H = innerHeight;
  for (const p of PLACES) {
    const a = p.anchor(); _v.set(a[0], a[1], a[2]);
    const dist = _v.distanceTo(camera.position);
    _v.project(camera);
    const vis = _v.z < 1 && _v.x > -1.05 && _v.x < 1.05 && _v.y > -1.05 && _v.y < 1.1 && dist < 7000;
    if (!vis) { p.pin.style.visibility = 'hidden'; continue; }
    p.pin.style.visibility = 'visible';
    p.pin.style.transform = `translate3d(${((_v.x * 0.5 + 0.5) * W).toFixed(1)}px,${((-_v.y * 0.5 + 0.5) * H).toFixed(1)}px,0) translate(-50%,-100%)`;
    p.pin.style.opacity = dist > 3500 && p.id !== 'dumbarton' ? '0.55' : '1';
  }
}
const NICE = [5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000];
function updateMapkit() {
  const dx = controls.target.x - camera.position.x, dz = controls.target.z - camera.position.z;
  $('needle').style.transform = `rotate(${(-bearing(dx, dz)).toFixed(1)}deg)`;
  const dist = camera.position.distanceTo(controls.target), mpp = (2 * dist * Math.tan((camera.fov * D2R) / 2)) / innerHeight;
  let L = NICE[0]; for (const n of NICE) if (n / mpp <= 130) L = n;
  $('scaleBar').style.width = (L / mpp).toFixed(0) + 'px';
  $('scaleTxt').textContent = L >= 1000 ? L / 1000 + ' km' : L + ' m';
}

/* ---------------- per-frame ---------------- */
let simTime = 0, lastNear = 0;
function updateShadow() {
  const tgt = controls.target, dist = camera.position.distanceTo(tgt);
  const half = MODE === 'walk' ? 160 : clamp(dist * 1.05, 90, 1500), sc = sun.shadow.camera;
  if (Math.abs(sc.right - half) > 0.5) { sc.left = -half; sc.right = half; sc.top = half; sc.bottom = -half; sc.updateProjectionMatrix(); }
  const texel = (2 * half) / sun.shadow.mapSize.x;
  const cx = Math.round(tgt.x / texel) * texel, cz = Math.round(tgt.z / texel) * texel;
  sun.target.position.set(cx, 0, cz);
  sun.position.set(cx, 0, cz).addScaledVector(S.lightDir, 2400);
  sun.target.updateMatrixWorld();
  sun.shadow.normalBias = texel * 0.9;
}
function tick(dt) {
  dt = Math.min(dt, 0.1);
  simTime += dt;
  if (playDay) setHour(S.hour + dt * 0.45);
  for (const f of TICKERS) f(dt, simTime);
  if (fly) stepFly(dt);
  else if (MODE === 'walk' && walk) stepWalk(dt, simTime);
  else if (MODE === 'tour' && tour) {
    if (tour.hold > 0) {
      tour.hold -= dt;
      const off = camera.position.clone().sub(controls.target);
      off.applyAxisAngle(new T.Vector3(0, 1, 0), dt * 0.04);
      camera.position.copy(controls.target).add(off);
      camera.lookAt(controls.target);
      if (tour.hold <= 0) nextShot();
    }
  } else {
    controls.update();
    controls.target.x = clamp(controls.target.x, -3000, 6500);
    controls.target.z = clamp(controls.target.z, -3500, 2500);
    controls.target.y = clamp(controls.target.y, 0, 300);
  }
  const dist = camera.position.distanceTo(controls.target);
  const near = MODE === 'walk' ? 0.25 : clamp(dist * 0.0035, 0.25, 12);
  if (Math.abs(near - lastNear) / near > 0.15) { camera.near = near; camera.updateProjectionMatrix(); lastNear = near; }
  skyMesh.position.copy(camera.position);
  updateShadow();
  maybeUpdateEnv();
  updatePins();
  updateMapkit();
}
function render() { renderer.render(scene, camera); }
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / Math.max(h, 1);
  camera.updateProjectionMatrix();
}

function buildUI() {
  pinsEl = $('pins');
  const list = $('placeList');
  for (const p of PLACES) {
    const li = document.createElement('li'), b = document.createElement('button');
    b.type = 'button'; b.setAttribute('aria-current', 'false');
    b.innerHTML = `<span class="code">${p.code}</span><span>${p.name}</span>`;
    b.addEventListener('click', () => select(p.id, true));
    li.appendChild(b); list.appendChild(li); p.btn = b;
    const pin = document.createElement('button');
    pin.type = 'button'; pin.className = 'pin'; pin.setAttribute('aria-label', p.name);
    pin.innerHTML = `<span class="tag">${p.code}</span><span class="stem"></span><span class="dot"></span>`;
    pin.addEventListener('click', () => select(p.id, true));
    pinsEl.appendChild(pin); p.pin = pin;
  }
  $('cardClose').addEventListener('click', () => select(null));
  $('btnTour').addEventListener('click', () => (MODE === 'tour' ? stopTour() : startTour()));
  $('btnWalk').addEventListener('click', () => (MODE === 'walk' ? stopWalk() : startWalk()));
  $('walkExit').addEventListener('click', () => stopWalk());
  $('btnLabels').addEventListener('click', () => { labelsOn = !labelsOn; $('btnLabels').setAttribute('aria-pressed', String(labelsOn)); pinsEl.classList.toggle('off', !labelsOn || MODE === 'walk'); });
  $('btnPlay').addEventListener('click', () => { playDay = !playDay; $('btnPlay').setAttribute('aria-pressed', String(playDay)); $('playIcon').setAttribute('d', playDay ? 'M2 1h3v10H2zM7 1h3v10H7z' : 'M2 1l9 5-9 5z'); $('btnPlay').setAttribute('aria-label', playDay ? 'Pause the day' : 'Play the day'); });
  $('hour').addEventListener('input', (e) => setHour(parseFloat(e.target.value), true));
  $('compass').addEventListener('click', () => {
    if (MODE !== 'orbit') return;
    const t = controls.target, d = camera.position.distanceTo(t), el = Math.asin(clamp((camera.position.y - t.y) / d, -1, 1)) / D2R;
    flyTo(view(t.x, t.y, t.z, 180, el, d), 1.2);
  });
  $('indexToggle').addEventListener('click', () => { const o = $('index').classList.toggle('open'); $('indexToggle').setAttribute('aria-expanded', String(o)); });
  const userTook = () => { if (MODE === 'tour') stopTour(); if (fly && MODE === 'orbit') fly = null; };
  canvas.addEventListener('pointerdown', userTook);
  canvas.addEventListener('wheel', userTook, { passive: true });
  // roof walk: drag to look around
  let drag = null;
  canvas.addEventListener('pointerdown', (e) => { if (MODE === 'walk') { drag = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); } });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag || !walk) return;
    walk.yaw -= (e.clientX - drag.x) * 0.005; walk.pitch = clamp(walk.pitch - (e.clientY - drag.y) * 0.004, -0.9, 0.6);
    drag = { x: e.clientX, y: e.clientY };
  });
  canvas.addEventListener('pointerup', () => { drag = null; });
  window.addEventListener('keydown', (e) => {
    if (e.target && e.target.tagName === 'INPUT' && e.target.type !== 'range') return;
    if (e.key === 'Escape') { if (MODE === 'walk') stopWalk(); else if (MODE === 'tour') stopTour(); else select(null); }
    else if (e.key === 't' || e.key === 'T') MODE === 'tour' ? stopTour() : startTour();
    else if (e.key === 'r' || e.key === 'R') MODE === 'walk' ? stopWalk() : startWalk();
    else if (e.key === 'l' || e.key === 'L') $('btnLabels').click();
    else if (e.key === '[') setHour(S.hour - 0.5);
    else if (e.key === ']') setHour(S.hour + 0.5);
  });
  controls.addEventListener('start', () => { if (MODE === 'tour') stopTour(); });
  window.addEventListener('resize', resize);
}

/* ---------------- boot ---------------- */
function progress(f, msg) { $('ldBar').style.width = (f * 100).toFixed(0) + '%'; $('ldStep').textContent = msg; }
async function fontsReady() {
  if (!document.fonts || !document.fonts.load) return;
  try { await Promise.race([Promise.all([document.fonts.load('900 100px Archivo'), document.fonts.load('700 40px Archivo'), document.fonts.load('600 30px "IBM Plex Mono"')]), new Promise((r) => setTimeout(r, 2500))]); } catch (e) { /* use fallbacks */ }
}
let last = 0;
function loop(now) {
  const dt = last ? (now - last) / 1000 : 0.016;
  last = now;
  tick(dt); render();
  requestAnimationFrame(loop);
}
async function main() {
  try {
    progress(0.04, 'Loading type'); await fontsReady();
    progress(0.1, 'Setting up the sky'); buildSky(); await idle();
    progress(0.18, 'Painting the site plan and the bay'); buildGround(); await idle();
    progress(0.48, 'Raising the classic campus'); buildClassic(); await idle();
    progress(0.62, 'Building MPK 20 through MPK 23'); buildWest(); await idle();
    progress(0.78, 'Planting trees and parking cars'); buildLife(); await idle();
    progress(0.92, 'Labeling places'); buildUI(); resize();
    setHour(16.5); updateEnv();
    const start = view(230, 0, -60, 150, 58, 4600), end = OVERVIEW();
    camera.position.copy(start.p); controls.target.copy(start.t); camera.lookAt(controls.target);
    tick(0.016); render();
    progress(1, 'Ready');
    $('loader').classList.add('done');
    setTimeout(() => { $('loader').hidden = true; }, 900);
    const hashId = (location.hash || '').slice(1);
    flyTo(end, 3.4, () => { if (placeById(hashId)) select(hashId, true); });
    requestAnimationFrame(loop);
  } catch (err) {
    console.error(err);
    $('ldStep').textContent = 'The model could not be built in this browser: ' + (err && err.message ? err.message : err);
  }
}
window.MHQ = {
  step(sec, dt) { dt = dt || 1 / 30; for (let t = 0; t < sec; t += dt) tick(dt); render(); return true; },
  setHour(h) { setHour(h); updateEnv(); render(); },
  go(id, instant) { if (id === 'overview') flyTo(OVERVIEW(), instant ? 0.01 : 2); else select(id, true); if (instant && fly) { fly.dur = 0.01; } },
  view(tx, ty, tz, az, el, d) { fly = null; const v = view(tx, ty, tz, az, el, d); camera.position.copy(v.p); controls.target.copy(v.t); camera.lookAt(v.t); render(); },
  startWalk, stopWalk, startTour, stopTour,
  state: () => ({ mode: MODE, hour: S.hour, el: S.el, cam: camera.position.toArray().map((v) => +v.toFixed(1)), target: controls.target.toArray().map((v) => +v.toFixed(1)), trees: TREES.length, parked: PARKED.length, cars: TRAFFIC.cars.length, people: PEOPLE.agents.length, lamps: LAMPS.length, houses: HOUSES.length, calls: renderer.info.render.calls, tris: renderer.info.render.triangles }),
  renderer, scene, camera,
};
main();
})();
