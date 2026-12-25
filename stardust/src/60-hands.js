// ───────────────────────── hand tracking (MediaPipe) ─────────────────────────
const MP_VER = '0.10.14';
const MP_URL = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MP_VER}/vision_bundle.mjs`;
const MP_WASM = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MP_VER}/wasm`;
const MP_MODEL = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
const HAND_CONNECTIONS = [[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[0,17]];
const FINGERTIPS = [4, 8, 12, 16, 20];

class HandTracker {
  constructor(video){
    this.video = video; this.status = 'idle'; this.landmarker = null; this.lastVideoTime = -1; this.error = null;
    this.loadPromise = null; this.stream = null; this.delegate = 'GPU'; this.fake = null; this.lastMs = 0;
  }
  load(){
    if (this.loadPromise) return this.loadPromise;
    this.status = 'loading';
    this.loadPromise = (async () => {
      try {
        const mp = await import(MP_URL);
        const fileset = await mp.FilesetResolver.forVisionTasks(MP_WASM);
        const make = (delegate) => mp.HandLandmarker.createFromOptions(fileset, {
          baseOptions: { modelAssetPath: MP_MODEL, delegate }, runningMode: 'VIDEO', numHands: 2,
          minHandDetectionConfidence: 0.55, minHandPresenceConfidence: 0.55, minTrackingConfidence: 0.5 });
        try { this.landmarker = await make('GPU'); }
        catch (e) { this.delegate = 'CPU'; this.landmarker = await make('CPU'); }
        this.status = 'ready'; return true;
      } catch (e) { this.error = e; this.status = 'failed'; console.warn('[stardust] hand model failed to load', e); return false; }
    })();
    return this.loadPromise;
  }
  async startCamera(){
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('This browser does not expose a camera API');
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
    this.stream = stream; this.video.srcObject = stream;
    try { await this.video.play(); } catch (e) { /* autoplay attr handles it */ }
    if (this.video.readyState < 2) await new Promise((r) => { this.video.onloadeddata = () => r(); setTimeout(r, 2500); });
    return true;
  }
  stopCamera(){ if (this.stream){ for (const t of this.stream.getTracks()) t.stop(); this.stream = null; } this.video.srcObject = null; this.lastVideoTime = -1; }
  get cameraOn(){ return !!this.stream; }
  get aspect(){ return (this.video.videoWidth && this.video.videoHeight) ? this.video.videoWidth / this.video.videoHeight : 4 / 3; }
  // → array of landmark arrays; undefined = no new video frame yet; null = not running
  detect(nowMs){
    if (this.fake) return this.fake;
    if (!this.landmarker || !this.stream || this.video.readyState < 2) return null;
    if (this.video.currentTime === this.lastVideoTime) return undefined;
    this.lastVideoTime = this.video.currentTime;
    const ts = Math.max(nowMs, this.lastMs + 1); this.lastMs = ts;
    try { const res = this.landmarker.detectForVideo(this.video, ts); return res.landmarks || []; }
    catch (e) { return []; }
  }
}

// ── gesture classifier ──
// lm: 21 normalized {x,y,z}; aspect makes the units isotropic. prev = previous stable gesture (hysteresis for pinch).
function classifyGesture(lm, aspect = 1, prev = 'none'){
  const P = lm.map((p) => ({ x: p.x * aspect, y: p.y, z: (p.z || 0) * aspect }));
  const d = (i, j) => Math.hypot(P[i].x - P[j].x, P[i].y - P[j].y, P[i].z - P[j].z);
  const palm = d(0, 9) + 1e-6;
  const ext = (tip, pip) => d(tip, 0) > d(pip, 0) * 1.18;
  const f = [ext(8, 6), ext(12, 10), ext(16, 14), ext(20, 18)];
  const n = (f[0] ? 1 : 0) + (f[1] ? 1 : 0) + (f[2] ? 1 : 0) + (f[3] ? 1 : 0);
  const thumbOut = d(4, 17) > d(3, 17) * 1.08 && d(4, 5) > 0.5 * palm;
  const pinchD = d(4, 8) / palm;
  const pinchOn = prev === 'pinch' ? pinchD < 0.46 : pinchD < 0.3;
  if (pinchOn && d(8, 0) > 1.0 * palm && !(f[1] && f[2] && f[3] && d(8, 0) > 1.6 * palm)) return 'pinch';
  if (n === 0){
    if (thumbOut && (P[0].y - P[4].y) > 0.8 * palm) return 'thumbs';
    return 'fist';
  }
  if (f[0] && f[1] && !f[2] && !f[3]) return 'victory';
  if (f[0] && !f[1] && !f[2] && !f[3]) return 'point';
  if (n >= 3) return 'open';
  return 'none';
}

// ── per-slot smoothed hand state ──
class HandSlot {
  constructor(i){
    this.i = i; this.active = false; this.missing = 0; this.lm = null; this.gesture = 'none'; this.cand = 'none'; this.candCount = 0;
    this.center = new THREE.Vector3(); this.prevCenter = new THREE.Vector3(); this.vel = new THREE.Vector3();
    this.world = Array.from({ length: 21 }, () => new THREE.Vector3()); this.depth = 0; this.palm = 0.2;
    this.gestureSince = 0; this.lastFire = 0; this.pinchPrev = null; this.nx = 0.5; this.ny = 0.5;
  }
  reset(){ this.active = false; this.missing = 0; this.lm = null; this.gesture = 'none'; this.cand = 'none'; this.candCount = 0; this.vel.set(0, 0, 0); this.pinchPrev = null; }
}

function palmCenter2D(lm){ let x = 0, y = 0; for (const k of [0, 5, 9, 13, 17]){ x += lm[k].x; y += lm[k].y; } return [x / 5, y / 5]; }

class HandManager {
  constructor(opts){
    this.slots = [new HandSlot(0), new HandSlot(1)]; this.toWorld = opts.toWorld; this.onGesture = opts.onGesture || (() => {});
    this.GAIN = 1.3; this.frames = 0;
  }
  update(dets, aspect, dt, now){
    const slots = this.slots;
    if (dets === undefined){ // no new video frame: keep state, decay velocity a little
      for (const s of slots) if (s.active) s.vel.multiplyScalar(0.9);
      return;
    }
    if (dets === null){ for (const s of slots) s.reset(); return; }
    this.frames++;
    // greedy match detections to active slots by palm distance
    const centers = dets.map(palmCenter2D);
    const used = new Set(); const assigned = new Array(slots.length).fill(-1);
    for (const s of slots){ if (!s.active) continue; let best = -1, bd = 0.25;
      for (let j = 0; j < dets.length; j++){ if (used.has(j)) continue; const dd = Math.hypot(centers[j][0] - s.nx, centers[j][1] - s.ny); if (dd < bd){ bd = dd; best = j; } }
      if (best >= 0){ assigned[s.i] = best; used.add(best); } }
    for (let j = 0; j < dets.length; j++){ if (used.has(j)) continue; const s = slots.find((q) => !q.active && assigned[q.i] < 0) || slots.find((q) => assigned[q.i] < 0); if (!s) break; assigned[s.i] = j; used.add(j); if (!s.active){ s.reset(); } }
    for (const s of slots){
      const j = assigned[s.i];
      if (j < 0){ if (s.active){ s.missing++; if (s.missing > 8) s.reset(); else s.vel.multiplyScalar(0.8); } continue; }
      const lm = dets[j]; s.missing = 0;
      if (!s.active || !s.lm){ s.active = true; s.lm = lm.map((p) => ({ x: p.x, y: p.y, z: p.z || 0 })); s.prevCenter.set(0, 0, 0); s.vel.set(0, 0, 0); s.gestureSince = now; }
      else { const k = 0.55; for (let i = 0; i < 21; i++){ const q = s.lm[i], p = lm[i]; q.x += (p.x - q.x) * k; q.y += (p.y - q.y) * k; q.z += ((p.z || 0) - q.z) * k; } }
      // gesture with debounce
      const g = classifyGesture(s.lm, aspect, s.gesture);
      if (g === s.cand) s.candCount++; else { s.cand = g; s.candCount = 1; }
      if (s.candCount >= 3 && s.gesture !== s.cand){ s.gesture = s.cand; s.gestureSince = now; s.lastFire = 0; this.onGesture(s, s.gesture, now); }
      // depth from apparent palm size (isotropic units)
      const pl = Math.hypot((s.lm[0].x - s.lm[9].x) * aspect, s.lm[0].y - s.lm[9].y);
      s.palm += (pl - s.palm) * 0.2;
      const z = Math.max(-3.2, Math.min(3.2, (s.palm - 0.19) * 20));
      s.depth += (z - s.depth) * 0.25;
      const [cx, cy] = palmCenter2D(s.lm); s.nx = cx; s.ny = cy;
      const first = s.prevCenter.lengthSq() === 0;
      this.toWorld(cx, cy, s.depth, s.center);
      if (!first && dt > 0){ const vx = (s.center.x - s.prevCenter.x) / dt, vy = (s.center.y - s.prevCenter.y) / dt, vz = (s.center.z - s.prevCenter.z) / dt;
        s.vel.x += (vx - s.vel.x) * 0.45; s.vel.y += (vy - s.vel.y) * 0.45; s.vel.z += (vz - s.vel.z) * 0.45; const L = s.vel.length(); if (L > 28) s.vel.multiplyScalar(28 / L); }
      s.prevCenter.copy(s.center);
      for (let i = 0; i < 21; i++){ const p = s.lm[i]; this.toWorld(p.x, p.y, s.depth - p.z * aspect * 7.0, s.world[i]); }
    }
  }
  get active(){ return this.slots.filter((s) => s.active); }
}
