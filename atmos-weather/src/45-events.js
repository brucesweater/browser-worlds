// ---------- events in the 3D scene: lightning, tornado, meteors, birds, chimney smoke ----------
const jag = (a, b, disp, depth) => { // midpoint displacement between two points in space
  let pts = [a, b];
  for (let i = 0; i < depth; i++) { const n = [pts[0]];
    for (let j = 1; j < pts.length; j++) n.push(pts[j - 1].clone().add(pts[j]).multiplyScalar(.5).add(V3(rand(-disp, disp), rand(-disp, disp) * .35, rand(-disp, disp))), pts[j]);
    pts = n; disp *= .52; }
  return pts;
};
const ribbon = (pts, w, eye) => { // a camera-facing strip along the path, so a bolt has real width
  const pos = new Float32Array(pts.length * 6), idx = [];
  pts.forEach((p, i) => { const t = pts[Math.min(i + 1, pts.length - 1)].clone().sub(pts[Math.max(i - 1, 0)]), s = t.cross(p.clone().sub(eye)).normalize().multiplyScalar(w);
    pos.set([p.x + s.x, p.y + s.y, p.z + s.z, p.x - s.x, p.y - s.y, p.z - s.z], i * 6); if (i) idx.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx); return g;
};

Fx.strike = (pt, close) => {
  const cam = World.cam;
  if (!pt) { const a = World.az + Math.PI + rand(-.5, .5), d = close === undefined ? rand(230, 800) : lerp(800, 210, close); pt = V3(cam.position.x + Math.sin(a) * d, 0, cam.position.z + Math.cos(a) * d); }
  pt.y = Math.max(Terrain.h(pt.x, pt.z), 0);
  const dist = pt.distanceTo(cam.position), near = clamp(1 - (dist - 200) / 620), top = V3(pt.x + rand(-120, 120), 430, pt.z + rand(-120, 120));
  const main = jag(top, pt, 42, 6), paths = [[main, 1]];
  for (let i = 0, nb = 2 + (Math.random() * 4 | 0); i < nb; i++) { const k = main[rand(.12, .75) * main.length | 0], len = rand(40, 120);
    paths.push([jag(k, k.clone().add(V3(rand(-1, 1) * len, -len * rand(.4, 1), rand(-1, 1) * len)), len * .17, 4), .42]); }
  const grp = new THREE.Group(), w0 = dist * .0026 * (.8 + near), mats = [];
  for (const [w, a, c] of [[9, .07, 0x7080ff], [3.2, .26, 0xb0bcff], [1, 1, 0xffffff]]) {
    const m = new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: a, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide }); m.userData.a = a; mats.push(m);
    for (const [p, s] of paths) grp.add(new THREE.Mesh(ribbon(p, w0 * w * s, cam.position), m));
  }
  World.scene.add(grp); Fx.bolts.push({ grp, mats, age: 0, life: rand(.42, .64), re: false });
  const mid = top.clone().lerp(pt, .5);
  A.flash = 1; Sky.u.uFlashDir.value.copy(mid).sub(cam.position).normalize(); World.boltLight.position.copy(mid); World.shake = Math.max(World.shake, near > .6 ? 2.2 : .5);
  Sound.thunder(near);
};

Fx.stepBolts = dt => {
  if (S.thunder > .04) { Fx.strikeT -= dt; if (Fx.strikeT < 0) { Fx.strike(); Fx.strikeT = lerp(11, 1.7, S.thunder) * rand(.35, 1.6); } }
  for (const b of Fx.bolts) {
    b.age += dt; const u = b.age / b.life, I = u < .1 ? 1 : u < .2 ? .25 : u < .34 ? .95 : Math.max(0, 1 - (u - .34) / .66); // return strokes flicker
    if (u > .2 && !b.re) { b.re = true; A.flash = Math.max(A.flash, .85); }
    for (const m of b.mats) m.opacity = m.userData.a * I;
    if (u >= 1) { World.scene.remove(b.grp); b.grp.children.forEach(c => c.geometry.dispose()); b.mats.forEach(m => m.dispose()); }
  }
  Fx.bolts = Fx.bolts.filter(b => b.age < b.life);
};

Fx.poke = (nx, ny) => { // a click throws lightning where it lands if the sky can hold it, otherwise a gust
  if (!(S.thunder > .04 || (S.cloud > .7 && S.dark > .6))) { A.kick = .5; return; }
  const cam = World.cam, d = V3(nx, ny, .5).unproject(cam).sub(cam.position).normalize(); let hit = null;
  for (let t = 30; t < 1500; t += 8) { const p = cam.position.clone().addScaledVector(d, t); if (p.y < Math.max(Terrain.h(p.x, p.z), 0)) { hit = p; break; } }
  if (!hit) { d.y = 0; d.normalize(); hit = cam.position.clone().addScaledVector(d, 620); }
  Fx.strike(hit);
};
Fx.step = dt => { Fx.stepPrecip(); Fx.stepBolts(dt); Fx.stepEvents(dt); };
