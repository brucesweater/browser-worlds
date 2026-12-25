
// ================= trains =================
// Fuxing CR400 sets on the high-speed line (one stops at Dezhou East), a dark-green CR200J
// "green giant" on the conventional line calling at Dezhou Station.
const LIGHTS = { head: std({ color: 0xffffff, emissive: 0xfff4d8, emissiveIntensity: 0 }), tail: std({ color: 0x661010, emissive: 0xff2020, emissiveIntensity: 0 }) };
function makeTrain(cars, style) {
  const g = new THREE.Group();
  const L = 25.5, W = 3.3, H = 3.9;
  const body = std({ color: style === 'cr400' ? 0xf4f5f6 : 0x2f5d3a, roughness: 0.35, metalness: 0.3 });
  const band = std({ color: style === 'cr400' ? 0xc8242b : 0xe9b949, roughness: 0.4 });
  const win = std({ color: 0x1b2430, roughness: 0.15, metalness: 0.6, emissive: 0xffe2b0, emissiveIntensity: 0 });
  TRAIN_WINDOWS.push(win);
  for (let i = 0; i < cars; i++) {
    const z = (i - (cars - 1) / 2) * (L + 0.8);
    const b = new THREE.Mesh(new THREE.BoxGeometry(W, H, L), body); b.position.set(0, H / 2, z); g.add(b);
    const w = new THREE.Mesh(new THREE.BoxGeometry(W + 0.05, 0.9, L - 3), win); w.position.set(0, H * 0.62, z); g.add(w);
    const s = new THREE.Mesh(new THREE.BoxGeometry(W + 0.06, 0.28, L), band); s.position.set(0, H * 0.3, z); g.add(s);
    if (style === 'cr400' && i % 4 === 1) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.4, 1.2), M.darkSteel); p.position.set(0, H + 0.7, z); g.add(p); }
  }
  for (const end of [-1, 1]) {
    const nose = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), body);
    nose.scale.set(W / 2, style === 'cr400' ? 9 : 3.2, H * 0.5);
    nose.rotation.x = end * Math.PI / 2;
    nose.position.set(0, H * 0.46, end * (cars / 2) * (L + 0.8));
    g.add(nose);
    const lt = new THREE.Mesh(new THREE.BoxGeometry(W * 0.7, 0.35, 0.3), end > 0 ? LIGHTS.head : LIGHTS.tail);
    lt.position.set(0, H * 0.35, end * ((cars / 2) * (L + 0.8) + (style === 'cr400' ? 6.5 : 2.4)));
    g.add(lt);
  }
  g.traverse(o => { o.castShadow = true; });
  scene.add(g);
  return g;
}
const TRAIN_WINDOWS = [];
const TRAINS = [
  { g: makeTrain(8, 'cr400'), x: GEO.hsrX + 2.6, y: 14.4, dir: -1, s: 2500, v: 83, vmax: 83, stopAt: null, len: 16000 },
  { g: makeTrain(8, 'cr400'), x: GEO.hsrX - 2.6, y: 14.4, dir: 1, s: -5200, v: 70, vmax: 83, stopAt: -100, dwell: 0, len: 16000 },
  { g: makeTrain(10, 'cr200j'), x: GEO.railX + 5.5, y: 0.9, dir: 1, s: -1400, v: 44, vmax: 44, stopAt: 190, dwell: 0, len: 7600 },
];
function updateTrains(dt) {
  for (const t of TRAINS) {
    const half = t.len / 2;
    let v = t.vmax;
    if (t.stopAt !== null) {
      const d = (t.stopAt - t.s) * t.dir;
      if (t.dwell > 0) { t.dwell -= dt; v = 0; if (t.dwell <= 0) t.left = true; }
      else if (!t.left && d > 0) { v = Math.min(t.vmax, Math.sqrt(2 * 0.9 * d) + 0.5); if (d < 0.8) { t.dwell = 28; v = 0; } }
      else v = Math.min(t.vmax, t.v + 0.7 * dt);
    }
    t.v = v;
    t.s += t.dir * v * dt;
    if (t.s * t.dir > half) { t.s = -t.dir * half; t.left = false; }
    t.g.position.set(t.x, t.y, t.s);
    t.g.rotation.y = t.dir > 0 ? 0 : Math.PI;
  }
}

// ================= road traffic =================
const CARS = [];
{
  const cols = [0xf2f2f2, 0x1c1c1c, 0x9aa0a6, 0xc4c8cc, 0x8a1f1f, 0x2b3f6b, 0xe6e0d2, 0x3b5a44, 0xd9b44a];
  for (const r of ROADS) {
    const lanes = r.cls === 'main' ? 3 : 2, lw = (r.w / 2 - 4) / lanes;
    const n = Math.round(r.len / (r.cls === 'main' ? 70 : 150));
    for (let i = 0; i < n; i++) {
      const dir = rnd() < 0.5 ? 1 : -1, lane = (rnd() * lanes) | 0;
      const bus = r.cls === 'main' && rnd() < 0.07;
      CARS.push({ r, s: rnd() * r.len, dir, off: (lane + 0.5) * lw + 1.5, v: bus ? rr(9, 11) : rr(11, 16), bus, truck: false, col: bus ? 0x3f8f5a : pickOf(cols), hw: false });
    }
  }
  // G3 expressway traffic on the viaduct, heavy with trucks
  const g3 = { ax: 'z', c: GEO.g3X, a0: -8000, a1: 8000, len: 16000, hAt: () => 10.6 };
  for (let i = 0; i < 140; i++) {
    const dir = rnd() < 0.5 ? 1 : -1, truck = rnd() < 0.4;
    CARS.push({ r: g3, s: rnd() * 16000, dir, off: 3.5 + ((rnd() * 3) | 0) * 3.8, v: truck ? rr(20, 24) : rr(26, 33), bus: false, truck, col: truck ? pickOf([0x2f6fb0, 0xd9d9d9, 0xc0392b, 0x2f8f5a]) : pickOf(cols), hw: true });
  }
}
const carBody = new THREE.InstancedMesh(UB, std({ color: 0xffffff, roughness: 0.3, metalness: 0.55 }), CARS.length);
const carTop = new THREE.InstancedMesh(UB, std({ color: 0x20262e, roughness: 0.15, metalness: 0.6 }), CARS.length);
const carHead = new THREE.InstancedMesh(UB, LIGHTS.head, CARS.length);
const carTail = new THREE.InstancedMesh(UB, LIGHTS.tail, CARS.length);
{
  const c = new THREE.Color();
  CARS.forEach((car, i) => carBody.setColorAt(i, c.setHex(car.col)));
  scene.add(carBody, carTop, carHead, carTail);
}
const _co = new THREE.Object3D();
function updateCars(dt) {
  for (let i = 0; i < CARS.length; i++) {
    const car = CARS[i], r = car.r;
    car.s += car.dir * car.v * dt;
    if (car.s > r.len) car.s -= r.len; else if (car.s < 0) car.s += r.len;
    // right-hand traffic: eastbound keeps south (+z), southbound keeps west (−x)
    let x, z, ry;
    if (r.ax === 'x') { x = r.a0 + car.s; z = r.c + car.dir * car.off; ry = car.dir > 0 ? 0 : Math.PI; }
    else { x = r.c - car.dir * car.off; z = r.a0 + car.s; ry = car.dir > 0 ? -Math.PI / 2 : Math.PI / 2; }
    const y = r.hAt(car.s);
    const L = car.bus ? 12 : car.truck ? 14 : 4.5, H = car.bus || car.truck ? 3.2 : 1.1, W = car.bus || car.truck ? 2.5 : 1.85;
    _co.position.set(x, y + H / 2 + 0.25, z); _co.rotation.set(0, ry, 0); _co.scale.set(L, H, W); _co.updateMatrix(); carBody.setMatrixAt(i, _co.matrix);
    if (car.bus || car.truck) { _co.position.set(x, y + H * 0.7 + 0.25, z); _co.scale.set(L + 0.05, H * 0.3, W + 0.05); }
    else { _co.position.set(x, y + H + 0.55, z); _co.scale.set(L * 0.52, 0.62, W * 0.9); }
    _co.updateMatrix(); carTop.setMatrixAt(i, _co.matrix);
    const fx = Math.cos(ry), fz = -Math.sin(ry);
    _co.position.set(x + fx * L / 2, y + 0.75, z + fz * L / 2); _co.scale.set(0.12, 0.25, W * 0.9); _co.updateMatrix(); carHead.setMatrixAt(i, _co.matrix);
    _co.position.set(x - fx * L / 2, y + 0.8, z - fz * L / 2); _co.updateMatrix(); carTail.setMatrixAt(i, _co.matrix);
  }
  carBody.instanceMatrix.needsUpdate = carTop.instanceMatrix.needsUpdate = carHead.instanceMatrix.needsUpdate = carTail.instanceMatrix.needsUpdate = true;
}

// ================= canal boats =================
const BOATS = [];
{
  const hull = std({ color: 0x5a3f2c, roughness: 0.8 });
  for (let i = 0; i < 4; i++) {
    const g = new THREE.Group();
    const h = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.2, 14), hull); h.position.y = 0.6; g.add(h);
    const bow = new THREE.Mesh(new THREE.ConeGeometry(1.7, 3, 4), hull); bow.rotation.set(Math.PI / 2, Math.PI / 4, 0); bow.scale.set(1, 1, 0.5); bow.position.set(0, 0.6, 8.4); g.add(bow);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(3, 1.8, 7), M.plaster); cab.position.set(0, 2.1, -1); g.add(cab);
    const rf = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.3, 8), M.lantern); rf.position.set(0, 3.1, -1); g.add(rf);
    g.traverse(o => { o.castShadow = true; });
    scene.add(g);
    BOATS.push({ g, u: 0.35 + i * 0.07, dir: i % 2 ? 1 : -1, side: i % 2 ? 12 : -12 });
  }
}
const canalCurve = new THREE.CatmullRomCurve3(GEO.canal.map(p => new THREE.Vector3(p[0], 0, p[1])), false, 'centripetal');
const canalLen = canalCurve.getLength();
function updateBoats(dt) {
  for (const b of BOATS) {
    b.u += b.dir * 2.6 * dt / canalLen;
    if (b.u > 0.62) { b.u = 0.62; b.dir = -1; b.side = -12; }
    if (b.u < 0.3) { b.u = 0.3; b.dir = 1; b.side = 12; }
    const p = canalCurve.getPointAt(b.u), t = canalCurve.getTangentAt(b.u);
    b.g.position.set(p.x - t.z * b.side, 0.75, p.z + t.x * b.side);
    b.g.rotation.y = Math.atan2(t.x * b.dir, t.z * b.dir);
  }
}

// ================= egrets over the wetland =================
const BIRDS = [];
const birdGeo = (() => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.5, -1.8, 0.3, -0.2, 0, 0, -0.4, 0, 0, 0.5, 0, 0, -0.4, 1.8, 0.3, -0.2], 3));
  g.computeVertexNormals();
  return g;
})();
const birdMesh = new THREE.InstancedMesh(birdGeo, std({ color: 0xf6f6f2, roughness: 0.8, side: THREE.DoubleSide }), 46);
scene.add(birdMesh);
for (let i = 0; i < 46; i++) BIRDS.push({ cx: rr(2250, 2650), cz: rr(-500, 1400), r: rr(40, 160), h: rr(14, 50), w: rr(0.12, 0.3) * (rnd() < 0.5 ? 1 : -1), a: rnd() * 6.28, f: rr(5, 8) });
function updateBirds(dt, t) {
  BIRDS.forEach((b, i) => {
    b.a += b.w * dt;
    const x = b.cx + Math.cos(b.a) * b.r, z = b.cz + Math.sin(b.a) * b.r;
    _co.position.set(x, b.h + Math.sin(t * 0.7 + i) * 3, z);
    _co.rotation.set(0, -b.a + (b.w > 0 ? Math.PI : 0), 0);
    const flap = 0.6 + 0.5 * Math.sin(t * b.f + i);
    _co.scale.set(1.3, flap * 2, 1.3); _co.updateMatrix();
    birdMesh.setMatrixAt(i, _co.matrix);
  });
  birdMesh.instanceMatrix.needsUpdate = true;
}

// ================= Ferris wheel =================
function updateWheel(dt, t) {
  WHEEL.rotation.z -= dt * 0.035;
  const { R, n, cabins } = WHEEL.userData;
  for (let i = 0; i < n; i++) {
    const a = WHEEL.rotation.z + i / n * Math.PI * 2;
    _co.position.set(WHEEL.position.x + Math.cos(a) * R, WHEEL.position.y + Math.sin(a) * R - 2.4, WHEEL.position.z + 5.2 * (i % 2 ? 1 : -1) * 0);
    _co.rotation.set(0, 0, 0); _co.scale.set(1, 1, 1); _co.updateMatrix();
    cabins.setMatrixAt(i, _co.matrix);
  }
  cabins.instanceMatrix.needsUpdate = true;
  // the rim cycles through colours after dark
  M.neon.emissive.setHSL((t * 0.03) % 1, 0.7, 0.55);
}
