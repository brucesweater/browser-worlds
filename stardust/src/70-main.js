// ───────────────────────── app ─────────────────────────
const $ = (s) => document.querySelector(s);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const isMobile = matchMedia('(pointer:coarse)').matches && Math.min(innerWidth, innerHeight) < 820;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const SIM_SIZE = isMobile ? 256 : 512;
const CAM_DIST = 10, FOV = 50;

const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false });
renderer.setClearColor(0x05060e, 1);
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
$('#stage').appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(FOV, innerWidth / innerHeight, 0.1, 300);
camera.position.set(0, 0, CAM_DIST);

const sim = new ParticleSim(renderer, SIM_SIZE);
const points = makeParticlePoints(sim); scene.add(points);
const sparks = new Sparks(isMobile ? 1200 : 2600); scene.add(sparks.points);
const stars = makeStarfield(isMobile ? 1200 : 2200); scene.add(stars);
const backdrop = makeBackdrop(); scene.add(backdrop);

// hand visuals: bones, joints, force glows
const glowTex = makeGlowTexture();
const handGroup = new THREE.Group(); scene.add(handGroup);
const boneGeo = new THREE.BufferGeometry(); boneGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(2 * HAND_CONNECTIONS.length * 2 * 3), 3)); boneGeo.setDrawRange(0, 0);
const boneMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false });
const bones = new THREE.LineSegments(boneGeo, boneMat); bones.frustumCulled = false; handGroup.add(bones);
const jointGeo = new THREE.BufferGeometry(); jointGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(42 * 3), 3)); jointGeo.setDrawRange(0, 0);
const jointMat = new THREE.PointsMaterial({ size: 0.16, map: glowTex, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, color: 0xffffff, sizeAttenuation: true });
const joints = new THREE.Points(jointGeo, jointMat); joints.frustumCulled = false; handGroup.add(joints);
const glows = [0, 1].map(() => { const m = new THREE.SpriteMaterial({ map: glowTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, color: 0xffffff }); const s = new THREE.Sprite(m); s.scale.set(3, 3, 1); handGroup.add(s); return s; });

// post
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const afterimage = new AfterimagePass(reducedMotion ? 0.5 : 0.8); composer.addPass(afterimage);
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.95, 0.6, 0.22); composer.addPass(bloom);
composer.addPass(new OutputPass());

function resize(){
  const w = Math.max(innerWidth, 320), h = Math.max(innerHeight, 240); // hidden/zero-size viewports still get a real framebuffer
  renderer.setSize(w, h); composer.setSize(w, h); bloom.setSize(w / 2, h / 2);
  camera.aspect = w / h; camera.updateProjectionMatrix(); backdrop.material.uniforms.uAspect.value = w / h;
  const pr = renderer.getPixelRatio();
  points.material.uniforms.uPR.value = pr; sparks.mat.uniforms.uPR.value = pr; stars.material.uniforms.uPR.value = pr;
}
addEventListener('resize', resize); resize();

// ── state ──
const state = {
  mode: 'intro', shape: -1, palette: 0, yaw: 0, pitch: 0, yawUser: 0, pitchUser: 0, rotVel: { x: 0, y: 0 }, scale: 1, targetScale: 1,
  time: 0, fps: 60, novaT: 0, grabbing: false, lastNow: performance.now(), shapeTurb: 1, shapeSpring: 1, handsSeen: 0, lowFpsT: 0,
  colA: new THREE.Color(PALETTES[0].a), colB: new THREE.Color(PALETTES[0].b), colC: new THREE.Color(PALETTES[0].c),
  tgtA: new THREE.Color(PALETTES[0].a), tgtB: new THREE.Color(PALETTES[0].b), tgtC: new THREE.Color(PALETTES[0].c),
};
const BASE = { spring: 6.0, turb: 1.0, noiseFreq: 0.6, damp: 0.92 };
const m4a = new THREE.Matrix4(), m4b = new THREE.Matrix4();
const legend = {}; for (const el of document.querySelectorAll('#legend .chip')) legend[el.dataset.g] = el;
let legendOn = new Set();

// world mapping for hand coordinates (normalized video → view plane at depth z)
function toWorld(nx, ny, z, out){
  const dist = CAM_DIST - z; const halfH = Math.tan(FOV * Math.PI / 360) * dist; const halfW = halfH * camera.aspect;
  out.set((0.5 - nx) * 2 * halfW * hands.GAIN, (0.5 - ny) * 2 * halfH * hands.GAIN, z); return out;
}

// ── shapes & palettes ──
const shapeCache = new Map();
function getShape(i){ if (!shapeCache.has(i)) shapeCache.set(i, Promise.resolve(SHAPES[i].make(sim.count))); return shapeCache.get(i); }
let shapeToken = 0;
async function setShape(i, { quiet = false } = {}){
  i = ((i % SHAPES.length) + SHAPES.length) % SHAPES.length; const tok = ++shapeToken;
  const arr = await getShape(i); if (tok !== shapeToken) return;
  if (state.shape < 0) sim.seed(arr); else sim.morphTo(arr);
  state.shape = i; state.shapeTurb = SHAPES[i].turb; state.shapeSpring = SHAPES[i].spring;
  if (!quiet) toast(SHAPES[i].name, SHAPES[i].sub);
  setTimeout(() => getShape((i + 1) % SHAPES.length), 400); // precompute the next one
}
function nextShape(){ setShape(state.shape + 1); fireChip('victory'); }
function setPalette(i, { quiet = false } = {}){
  i = ((i % PALETTES.length) + PALETTES.length) % PALETTES.length; state.palette = i; const p = PALETTES[i];
  state.tgtA.set(p.a); state.tgtB.set(p.b); state.tgtC.set(p.c);
  if (!quiet) toast(p.name, 'palette');
}
function nextPalette(){ setPalette(state.palette + 1); fireChip('thumbs'); }
function triggerNova(){ sim.velMat.uniforms.uImpulse.value = 11; state.novaT = 1.0; fireChip('nova'); toast('Supernova', 'everything, everywhere'); }

// ── toast / legend ──
let toastTimer = 0;
function toast(big, sub = ''){ $('#toastBig').textContent = big; $('#toastSub').textContent = sub; const t = $('#toast'); t.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 1500); }
function fireChip(g){ const el = legend[g]; if (!el) return; el.classList.remove('fire'); void el.offsetWidth; el.classList.add('fire'); }
function setStatus(text, cls = ''){ $('#statusText').textContent = text; const s = $('#status'); s.className = 'status ' + cls; }

// ── hands ──
const video = $('#cam');
const tracker = new HandTracker(video);
const combo = { zoomOn: false, zoomStartDist: 1, zoomStartScale: 1, novaArmed: false, novaLast: -1e9 };
const hands = new HandManager({ toWorld, onGesture(slot, g, now){ /* one-shots fire in applyHands with repeat */ } });
const camCtx = $('#camOverlay').getContext('2d');
const COOL = new THREE.Color('#6ea8ff'), WARM = new THREE.Color('#ffb454'), WHITE = new THREE.Color('#ffffff');
const tmpV = new THREE.Vector3();

function applyHands(dt, now){
  const u = sim.velMat.uniforms; legendOn = new Set(); state.grabbing = false;
  for (let i = 0; i < 2; i++){ u.uHandParams.value[i].set(0, 0, 0, 0); glows[i].material.opacity *= 0.85; }
  const active = hands.active;
  const both = active.length === 2;
  const bothOpen = both && active.every((s) => s.gesture === 'open');
  const bothFist = both && active.every((s) => s.gesture === 'fist');
  if (bothOpen){
    const dist = active[0].center.distanceTo(active[1].center);
    if (!combo.zoomOn){ combo.zoomOn = true; combo.zoomStartDist = Math.max(dist, 0.5); combo.zoomStartScale = state.targetScale; }
    state.targetScale = clamp(combo.zoomStartScale * dist / combo.zoomStartDist, 0.45, 2.4); legendOn.add('zoom');
  } else combo.zoomOn = false;
  if (bothFist){ if (!combo.novaArmed && now - combo.novaLast > 3500){ combo.novaArmed = true; combo.novaLast = now; triggerNova(); } legendOn.add('nova'); }
  else combo.novaArmed = false;
  for (const s of active){
    const i = s.i, g = s.gesture, P = u.uHandParams.value[i], HP = u.uHandPos.value[i], HV = u.uHandVel.value[i], glow = glows[i];
    HV.copy(s.vel);
    const speed = s.vel.length();
    if (g === 'open'){ HP.copy(s.center); P.set(1, 1.55, bothOpen ? 9 : 30, 1); legendOn.add('open'); glow.position.copy(s.center); glow.material.color.copy(COOL); glow.material.opacity = 0.22; glow.scale.setScalar(3.4 + speed * 0.04); }
    else if (g === 'fist'){ HP.copy(s.center); P.set(2, 1.4, 16, 1); legendOn.add('fist'); glow.position.copy(s.center); glow.material.color.copy(WARM); glow.material.opacity = 0.26; glow.scale.setScalar(2.4); }
    else if (g === 'point'){ HP.copy(s.world[8]); P.set(3, 0.7, 60, 1); legendOn.add('point'); glow.position.copy(s.world[8]); glow.material.color.copy(state.colC); glow.material.opacity = 0.5; glow.scale.setScalar(1.3); sparks.emit(HP.x, HP.y, HP.z, s.vel.x, s.vel.y, s.vel.z, 4, 1.0); }
    else if (g === 'pinch'){
      tmpV.copy(s.world[4]).add(s.world[8]).multiplyScalar(0.5); HP.copy(tmpV); P.set(3, 0.5, 42, 1); legendOn.add('pinch'); state.grabbing = true;
      glow.position.copy(tmpV); glow.material.color.copy(WHITE); glow.material.opacity = 0.6; glow.scale.setScalar(1.1);
      if (s.pinchPrev && dt > 0){ const dx = tmpV.x - s.pinchPrev.x, dy = tmpV.y - s.pinchPrev.y;
        state.rotVel.y = lerp(state.rotVel.y, (dx / dt) * 0.32, 0.35); state.rotVel.x = lerp(state.rotVel.x, (-dy / dt) * 0.32, 0.35); }
      s.pinchPrev = s.pinchPrev ? s.pinchPrev.copy(tmpV) : tmpV.clone();
    }
    if (g !== 'pinch') s.pinchPrev = null;
    if (g === 'victory' || g === 'thumbs'){
      legendOn.add(g);
      const held = now - s.gestureSince;
      if (s.lastFire === 0 && held > 120){ s.lastFire = now; g === 'victory' ? nextShape() : nextPalette(); }
      else if (s.lastFire > 0 && now - s.lastFire > 1500){ s.lastFire = now; g === 'victory' ? nextShape() : nextPalette(); }
    }
    // fingertip sparks scale with speed
    if (speed > 4 && g !== 'point'){ const n = Math.min(3, Math.floor(speed / 6)); for (const t of FINGERTIPS){ const w = s.world[t]; sparks.emit(w.x, w.y, w.z, s.vel.x, s.vel.y, s.vel.z, n, 0.8); } }
  }
  // skeleton buffers
  const bp = boneGeo.attributes.position.array, jp = jointGeo.attributes.position.array; let bi = 0, ji = 0;
  if (state.mode === 'camera'){
    for (const s of active){
      for (const [a, b] of HAND_CONNECTIONS){ const A = s.world[a], B = s.world[b]; bp[bi++] = A.x; bp[bi++] = A.y; bp[bi++] = A.z; bp[bi++] = B.x; bp[bi++] = B.y; bp[bi++] = B.z; }
      for (let k = 0; k < 21; k++){ const W = s.world[k]; jp[ji++] = W.x; jp[ji++] = W.y; jp[ji++] = W.z; }
    }
  }
  boneGeo.setDrawRange(0, bi / 3); boneGeo.attributes.position.needsUpdate = true;
  jointGeo.setDrawRange(0, ji / 3); jointGeo.attributes.position.needsUpdate = true;
  boneMat.color.copy(state.colC).multiplyScalar(0.9); jointMat.color.copy(state.colC);
}

function drawCamOverlay(){
  const cv = camCtx.canvas, W = cv.width, H = cv.height; camCtx.clearRect(0, 0, W, H);
  for (const s of hands.active){
    const col = s.gesture === 'open' ? '#6ea8ff' : s.gesture === 'fist' ? '#ffb454' : s.gesture === 'none' ? 'rgba(236,234,246,.5)' : '#ffffff';
    camCtx.strokeStyle = col; camCtx.lineWidth = 2; camCtx.lineCap = 'round'; camCtx.beginPath();
    for (const [a, b] of HAND_CONNECTIONS){ camCtx.moveTo(s.lm[a].x * W, s.lm[a].y * H); camCtx.lineTo(s.lm[b].x * W, s.lm[b].y * H); }
    camCtx.stroke(); camCtx.fillStyle = col;
    for (let k = 0; k < 21; k++){ camCtx.beginPath(); camCtx.arc(s.lm[k].x * W, s.lm[k].y * H, FINGERTIPS.includes(k) ? 3.5 : 2.2, 0, 6.2832); camCtx.fill(); }
  }
  const n = hands.active.length;
  $('#camTag').textContent = n ? `${n} hand${n > 1 ? 's' : ''} · ${hands.active.map((s) => s.gesture).join(' + ')}` : 'show your hands';
}

// ── mouse / touch fallback ──
const pointer = { x: 0.5, y: 0.5, down: false, right: false, lastMove: 0, has: false, touch: false, prev: null, lastTap: 0 };
function pointerToSlot(dt, now){
  const s = hands.slots[0];
  if (state.mode !== 'mouse'){ return; }
  if (!pointer.has){ s.reset(); return; }
  if (!s.active){ s.reset(); s.active = true; s.lm = null; s.prevCenter.set(0, 0, 0); }
  toWorld(pointer.x, pointer.y, 0, s.center); s.nx = pointer.x; s.ny = pointer.y;
  if (s.prevCenter.lengthSq() > 0 && dt > 0){ tmpV.copy(s.center).sub(s.prevCenter).divideScalar(dt); s.vel.lerp(tmpV, 0.4); const L = s.vel.length(); if (L > 28) s.vel.multiplyScalar(28 / L); }
  s.prevCenter.copy(s.center);
  for (let k = 0; k < 21; k++) s.world[k].copy(s.center);
  const idle = now - pointer.lastMove > 1200 && !pointer.down;
  const g = pointer.down ? (pointer.right ? 'pinch' : 'fist') : idle ? 'none' : 'open';
  if (g !== s.gesture){ s.gesture = g; s.gestureSince = now; s.lastFire = 0; }
  hands.slots[1].reset();
}
const stage = $('#stage');
addEventListener('pointermove', (e) => { pointer.x = e.clientX / innerWidth; pointer.y = e.clientY / innerHeight; pointer.lastMove = performance.now(); pointer.has = true; });
stage.addEventListener('pointerdown', (e) => { pointer.down = true; pointer.right = e.button === 2 || e.shiftKey; pointer.has = true; pointer.lastMove = performance.now();
  if (e.pointerType === 'touch'){ const t = performance.now(); if (t - pointer.lastTap < 320) nextShape(); pointer.lastTap = t; } });
addEventListener('pointerup', () => { pointer.down = false; pointer.right = false; });
addEventListener('pointercancel', () => { pointer.down = false; });
stage.addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('pointerleave', () => { pointer.has = false; });
document.addEventListener('mouseleave', () => { pointer.has = false; });

// ── UI wiring ──
$('#btnShape').addEventListener('click', () => nextShape());
$('#btnColor').addEventListener('click', () => nextPalette());
$('#btnNova').addEventListener('click', () => triggerNova());
$('#btnFull').addEventListener('click', () => { if (document.fullscreenElement) document.exitFullscreen?.(); else document.documentElement.requestFullscreen?.().catch(() => {}); });
$('#btnHide').addEventListener('click', () => document.body.classList.toggle('ui-hidden'));
$('#camBox').addEventListener('click', () => $('#camBox').classList.toggle('min'));
$('#btnCam').addEventListener('click', () => { if (state.mode === 'camera') stopCamera(); else startCamera(); });
addEventListener('keydown', (e) => {
  if (e.target && /INPUT|TEXTAREA|BUTTON/.test(e.target.tagName) && e.key !== 'Escape') { if (e.key !== ' ') return; }
  switch (e.key){
    case ' ': e.preventDefault(); nextShape(); break;
    case 'c': case 'C': nextPalette(); break;
    case 'b': case 'B': triggerNova(); break;
    case 'f': case 'F': $('#btnFull').click(); break;
    case 'h': case 'H': document.body.classList.toggle('ui-hidden'); break;
    case 'Escape': document.body.classList.remove('ui-hidden'); break;
    case 'ArrowRight': nextShape(); break;
    case 'ArrowLeft': setShape(state.shape - 1); break;
  }
});

const intro = $('#intro'), note = $('#introNote'), startCamBtn = $('#startCam');
function leaveIntro(){ intro.classList.add('gone'); }
async function startCamera(){
  startCamBtn.disabled = true; startCamBtn.textContent = 'Starting camera…'; note.classList.remove('err');
  setStatus('loading hand model', '');
  const ok = await tracker.load();
  if (!ok){
    note.textContent = 'The hand-tracking model could not load here (network or a locked-down frame). Switching to mouse control; open the local version for camera control.';
    note.classList.add('err'); startCamBtn.textContent = 'Start with camera'; startCamBtn.disabled = false; setTimeout(startMouse, 1800); return;
  }
  try {
    await tracker.startCamera();
    state.mode = 'camera'; $('#camBox').hidden = false; $('#btnCam').textContent = 'Camera off';
    for (const s of hands.slots) s.reset();
    setStatus('camera on · show your hands', 'live'); leaveIntro();
  } catch (e) {
    const msg = (e && e.name === 'NotAllowedError') ? 'Camera permission was denied.' : (e && e.name === 'NotFoundError') ? 'No camera was found.' : 'The camera could not start here.';
    note.textContent = msg + ' Switching to mouse control. Hand control needs the local version opened in Chrome, Safari or Edge.'; note.classList.add('err');
    startCamBtn.textContent = 'Start with camera'; startCamBtn.disabled = false; setTimeout(startMouse, 1800);
  }
}
function stopCamera(){ tracker.stopCamera(); $('#camBox').hidden = true; $('#btnCam').textContent = 'Camera'; for (const s of hands.slots) s.reset(); startMouse(); }
function startMouse(){ state.mode = 'mouse'; for (const s of hands.slots) s.reset(); setStatus('mouse mode · move, hold, right-drag', ''); leaveIntro(); }
startCamBtn.addEventListener('click', startCamera);
$('#startMouse').addEventListener('click', startMouse);
if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) tracker.load(); // warm the model while the intro is up
else { startCamBtn.disabled = true; note.textContent = 'This browser has no camera API. Mouse control only.'; }

// ── frame ──
let statusTick = 0;
function frame(now, forcedDt){
  let dt = forcedDt != null ? forcedDt : (now - state.lastNow) / 1000; state.lastNow = now;
  dt = clamp(dt, 1 / 240, 1 / 24); state.time += dt;
  state.fps = lerp(state.fps, 1 / dt, 0.05);

  // hands (gesture timers run on the simulation clock in ms)
  const clock = state.time * 1000;
  if (state.mode === 'camera'){ const dets = tracker.detect(now); hands.update(dets, tracker.aspect, dt, clock); if (dets && dets.length) state.handsSeen = clock; }
  else pointerToSlot(dt, clock);
  applyHands(dt, clock);

  // rotation / scale
  // the cloud sways gently and always drifts back to face the camera; a grab adds an offset with inertia
  if (!state.grabbing){ const k = Math.pow(0.12, dt); state.rotVel.x *= k; state.rotVel.y *= k; const back = Math.pow(0.78, dt); state.yawUser *= back; state.pitchUser *= back; }
  state.yawUser += state.rotVel.y * dt; state.pitchUser = clamp(state.pitchUser + state.rotVel.x * dt, -1.3, 1.3);
  const sway = reducedMotion ? 0.08 : 0.3;
  state.yaw = Math.sin(state.time * 0.21) * sway + state.yawUser; state.pitch = Math.sin(state.time * 0.17 + 1.3) * sway * 0.35 + state.pitchUser;
  state.scale = lerp(state.scale, state.targetScale, 1 - Math.pow(0.02, dt));
  m4a.makeRotationY(state.yaw).multiply(m4b.makeRotationX(state.pitch));
  const u = sim.velMat.uniforms; u.uRot.value.setFromMatrix4(m4a); u.uScale.value = state.scale;

  // morph + nova envelopes
  sim.morph = Math.min(1, sim.morph + dt / 1.6);
  let spring = BASE.spring * state.shapeSpring, turb = BASE.turb * state.shapeTurb;
  if (state.novaT > 0){ const n = state.novaT; state.novaT -= dt; spring *= 0.12 + 0.88 * Math.max(0, 1 - n / 1.0) ** 3; turb *= 1 + n * 2.0; }
  if (sim.morph < 1) spring *= 1.25;
  u.uSpring.value = spring; u.uTurb.value = turb; u.uNoiseFreq.value = BASE.noiseFreq; u.uDampBase.value = BASE.damp;
  bloom.strength = 0.95 + Math.max(0, state.novaT) * 0.4;

  // colors
  const ck = 1 - Math.pow(0.03, dt);
  state.colA.lerp(state.tgtA, ck); state.colB.lerp(state.tgtB, ck); state.colC.lerp(state.tgtC, ck);
  const pu = points.material.uniforms; pu.uColA.value.copy(state.colA); pu.uColB.value.copy(state.colB); pu.uColC.value.copy(state.colC); pu.uScale.value = state.scale; pu.uTime.value = state.time;
  sparks.mat.uniforms.uColor.value.copy(state.colC); stars.material.uniforms.uTime.value = state.time;

  // simulate + render
  if (state.shape >= 0){ sim.step(dt, state.time); pu.uPos.value = sim.posTexture; points.visible = true; } else points.visible = false;
  sparks.update(dt);
  camera.position.x = Math.sin(state.time * 0.11) * 0.25; camera.position.y = Math.cos(state.time * 0.09) * 0.18; camera.lookAt(0, 0, 0);
  composer.render();

  // HUD
  for (const g in legend) legend[g].classList.toggle('on', legendOn.has(g));
  if (state.mode === 'camera' && (statusTick++ % 6 === 0)){ drawCamOverlay(); const n = hands.active.length;
    setStatus(n ? `tracking ${n} hand${n > 1 ? 's' : ''} · ${Math.round(state.fps)} fps` : `camera on · show your hands · ${Math.round(state.fps)} fps`, n ? 'live' : ''); }
  else if (state.mode === 'mouse' && (statusTick++ % 30 === 0)) setStatus(`mouse mode · move to push, hold to pull, right-drag to spin · ${Math.round(state.fps)} fps`, '');
  // adaptive quality: drop pixel ratio when struggling
  if (state.fps < 27){ state.lowFpsT += dt; if (state.lowFpsT > 2.5 && renderer.getPixelRatio() > 1){ renderer.setPixelRatio(1); resize(); state.lowFpsT = -10; } } else state.lowFpsT = Math.max(0, state.lowFpsT - dt);
}
let rafId = 0; let paused = false;
function loop(now){ rafId = requestAnimationFrame(loop); if (!paused) frame(now); }
setShape(0, { quiet: true }).then(() => { setPalette(0, { quiet: true }); getShape(1); });
rafId = requestAnimationFrame(loop);
renderer.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); setStatus('graphics context lost · reload the page', 'warn'); });

// debug / scripting surface
window.STARDUST = {
  state, sim, hands, tracker, SHAPES, PALETTES, setShape, setPalette, nextShape, nextPalette, nova: triggerNova, startMouse, startCamera, classify: classifyGesture,
  pause(v = true){ paused = v; }, step(dt = 1 / 60){ frame(performance.now(), dt); }, shot(q = 0.8){ return renderer.domElement.toDataURL('image/jpeg', q); },
  fakeHands(h){ tracker.fake = h; if (h) { state.mode = 'camera'; leaveIntro(); } },
};
