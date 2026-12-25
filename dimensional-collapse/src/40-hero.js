// ───────────────────────────────────────────────────────────────────────────
// 40 · The protagonist — back to us, long coat, clear vinyl umbrella.
//      Solid sumi silhouette on paper; a rim-lit shape against neon in 3D.
// ───────────────────────────────────────────────────────────────────────────
const heroRoot = new THREE.Group(); scene.add(heroRoot);          // where he stands (and the squash of a Fold Step)
const hero = new THREE.Group(); hero.rotation.order = 'YXZ'; heroRoot.add(hero);   // which way he faces
const heroParts = {};
function hpart(name, geo, o, parent = hero) {
  const m = new THREE.Mesh(geo, propMat({ rim: 1, ...o }));
  m.frustumCulled = false; parent.add(m); heroParts[name] = m; return m;
}
{
  const INK = [1, 0, 0.38, 0.05], cloth = [0.011, 0.011, 0.015];
  // legs + shoes (weight on the left leg)
  for (const s of [-1, 1]) {
    const leg = hpart('leg' + s, new THREE.CylinderGeometry(0.07, 0.056, 0.8, 12), { col: [0.008, 0.008, 0.011], par: INK, id: 0.21 });
    leg.position.set(s * 0.085, 0.47, s > 0 ? -0.03 : 0.02); leg.rotation.z = s * -0.035;
    const shoe = hpart('shoe' + s, new THREE.BoxGeometry(0.1, 0.075, 0.27), { col: [0.006, 0.006, 0.008], par: [1, 0, 0.25, 0.1], id: 0.23 });
    shoe.position.set(s * 0.09, 0.04, (s > 0 ? -0.03 : 0.02) - 0.04); shoe.rotation.y = s * -0.12;
  }
  // coat: lathe profile, flattened front-to-back; the hem flutters in the vertex shader
  const prof = [[0.0, 0.5], [0.275, 0.5], [0.268, 0.56], [0.235, 0.8], [0.192, 1.03], [0.2, 1.2], [0.212, 1.33], [0.2, 1.41], [0.13, 1.455], [0.062, 1.475], [0.0, 1.48]]
    .map(p => new THREE.Vector2(p[0], p[1]));
  const coat = hpart('coat', new THREE.LatheGeometry(prof, 28), { col: cloth, par: INK, id: 0.31, flut: [0.022, 1.02, 0.5, 0], side: THREE.DoubleSide });
  coat.scale.set(1, 1, 0.66);
  const belt = hpart('belt', new THREE.TorusGeometry(0.197, 0.014, 6, 28), { col: [0.02, 0.02, 0.024], par: [1, 0, 0.3, 0.3], id: 0.33 });
  belt.rotation.x = Math.PI / 2; belt.position.y = 1.03; belt.scale.set(1, 0.66, 1);
  // head, hair, neck, scarf
  hpart('neck', new THREE.CylinderGeometry(0.045, 0.05, 0.1, 10), { col: [0.3, 0.2, 0.15], par: [0.05, 0, 0.5, 0], id: 0.41 }).position.set(0, 1.5, 0);
  const head = new THREE.Group(); head.position.set(0, 1.615, -0.005); hero.add(head); heroParts.head = head;
  hpart('skull', new THREE.SphereGeometry(0.102, 20, 14), { col: [0.3, 0.2, 0.15], par: [0.05, 0, 0.5, 0], id: 0.43 }, head).scale.set(0.94, 1.08, 1);
  const hair = hpart('hair', new THREE.SphereGeometry(0.11, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.62), { col: [0.006, 0.006, 0.008], par: [1, 0, 0.3, 0.1], id: 0.45 }, head);
  hair.position.set(0, 0.012, 0.012); hair.rotation.x = 0.35; hair.scale.set(0.98, 1.08, 1.06);
  const fringe = hpart('fringe', new THREE.SphereGeometry(0.108, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.34), { col: [0.006, 0.006, 0.008], par: [1, 0, 0.3, 0.1], id: 0.45 }, head);
  fringe.position.set(0, 0.016, -0.008); fringe.rotation.x = -0.62; fringe.scale.set(0.99, 1.06, 1.02);   // seen when he turns to face us
  const scarf = hpart('scarf', new THREE.TorusGeometry(0.085, 0.042, 8, 20), { col: [0.42, 0.05, 0.04], par: [0.0, 0, 0.7, 0], id: 0.47 });
  scarf.rotation.x = Math.PI / 2 - 0.12; scarf.position.set(0, 1.475, 0.005); scarf.scale.set(1.1, 0.9, 1);
  const tail = hpart('tail', new THREE.BoxGeometry(0.09, 0.42, 0.025), { col: [0.42, 0.05, 0.04], par: [0.0, 0, 0.7, 0], id: 0.48, flut: [0.03, 0.2, -0.21, 2] });
  tail.position.set(-0.07, 1.26, 0.145); tail.rotation.set(0.06, 0, 0.08);
  // left arm hangs, hand in pocket; right arm is bent up to the umbrella grip
  const armL = hpart('armL', new THREE.CapsuleGeometry(0.052, 0.5, 4, 10), { col: cloth, par: INK, id: 0.51 });
  armL.position.set(-0.245, 1.1, -0.01); armL.rotation.z = -0.1;
  const armU = hpart('armU', new THREE.CapsuleGeometry(0.052, 0.24, 4, 10), { col: cloth, par: INK, id: 0.53 });
  armU.position.set(0.25, 1.26, -0.04); armU.rotation.set(0.35, 0, 0.12);
  const armF = hpart('armF', new THREE.CapsuleGeometry(0.046, 0.24, 4, 10), { col: cloth, par: INK, id: 0.55 });
  armF.position.set(0.215, 1.22, -0.15); armF.rotation.set(-0.95, 0, -0.35);
  hpart('hand', new THREE.SphereGeometry(0.042, 10, 8), { col: [0.3, 0.2, 0.15], par: [0.05, 0, 0.5, 0], id: 0.57 }).position.set(0.165, 1.31, -0.2);
  // satchel on a strap
  const bag = hpart('bag', new THREE.BoxGeometry(0.1, 0.27, 0.34), { col: [0.05, 0.035, 0.025], par: [0.45, 0, 0.5, 0.1], id: 0.61 });
  bag.position.set(-0.285, 0.9, 0.03); bag.rotation.z = 0.06;
  const strap = hpart('strap', new THREE.BoxGeometry(0.03, 0.74, 0.012), { col: [0.05, 0.035, 0.025], par: [0.0, 0, 0.5, 0.1], id: 0.63 });
  strap.position.set(-0.03, 1.2, 0.137); strap.rotation.z = -0.72;

  // umbrella: pivots at the grip
  const umb = new THREE.Group(); umb.position.set(0.165, 1.3, -0.2); hero.add(umb); heroParts.umb = umb;
  hpart('shaft', new THREE.CylinderGeometry(0.0075, 0.0075, 1.02, 8), { col: [0.5, 0.52, 0.55], par: [1, 0, 0.2, 1], id: 0.71, thin: [0.0075, 0.55] }, umb).position.y = 0.36;
  const grip = hpart('grip', new THREE.TorusGeometry(0.035, 0.012, 6, 12, Math.PI), { col: [0.015, 0.015, 0.018], par: [1, 0, 0.4, 0], id: 0.72 }, umb);
  grip.position.set(0.035, -0.15, 0); grip.rotation.z = Math.PI;
  hpart('tip', new THREE.ConeGeometry(0.012, 0.09, 8), { col: [0.5, 0.52, 0.55], par: [1, 0, 0.2, 1], id: 0.73 }, umb).position.y = 0.915;
  // canopy: 8 gores, scalloped between ribs
  const R = 0.64, Dp = 0.235, NA = 64, NR = 12, pos = [], uvs = [], idx = [];
  for (let j = 0; j <= NR; j++) for (let i = 0; i <= NA; i++) {
    const th = (i / NA) * Math.PI * 2, t = j / NR, s = Math.sin(4 * th) ** 2;
    const r = R * Math.sin(t * 1.32) / Math.sin(1.32) * (1 - 0.075 * t * t * s);
    pos.push(Math.cos(th) * r, -Dp * t * t * (1 - 0.22 * s * t), Math.sin(th) * r); uvs.push(i / NA, t);
  }
  for (let j = 0; j < NR; j++) for (let i = 0; i < NA; i++) { const a = j * (NA + 1) + i, b = a + 1, c = a + NA + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
  const cg = new THREE.BufferGeometry();
  cg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); cg.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  cg.setIndex(idx); cg.computeVertexNormals();
  const canopy = new THREE.Mesh(cg, canopyMat); canopy.position.y = 0.87; canopy.frustumCulled = false; canopy.renderOrder = 1; umb.add(canopy); heroParts.canopy = canopy;
  const ribG = new THREE.CylinderGeometry(0.004, 0.004, 1, 5);
  for (let k = 0; k < 8; k++) {                           // stretchers from the runner up to each rib
    const th = (k / 8) * Math.PI * 2, a = new THREE.Vector3(0, 0.56, 0), b = new THREE.Vector3(Math.cos(th) * 0.36, 0.87 - Dp * 0.33, Math.sin(th) * 0.36);
    const rb = hpart('rib' + k, ribG, { col: [0.5, 0.52, 0.55], par: [1, 0, 0.2, 1], id: 0.74, thin: [0.004, 0.42] }, umb);
    rb.position.copy(a).add(b).multiplyScalar(0.5); rb.scale.y = a.distanceTo(b);
    rb.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  }
  umb.rotation.set(0.1, 0, -0.07);
}
// Where he is and what his body is doing. Written by 65-moves, read here.
const HS = { x: 0, z: 0, vx: 0, vz: 0, ix: 0, iz: 0, yaw: 0, speed: 0, gait: 0, walk: 0, lev: 0, levY: 0, sq: 1,
  rx: new Spring(0, 22), rz: new Spring(0, 22), tw: new Spring(0, 18), up: new Spring(0, 12) };   // umbrella swing, body twist, lift
// Breath and sway at rest; a stride when he walks; dangling limbs when gravity lets go of him.
function heroUpdate(t, dt) {
  const P = heroParts, br = Math.sin(t * 1.35), br2 = Math.sin(t * 0.47 + 1.0), w = HS.gait, lv = HS.lev;
  HS.walk += dt * HS.speed * 3.1;                          // one full stride every 2 m
  const sw = Math.sin(HS.walk), cw = Math.cos(HS.walk);
  heroRoot.position.set(HS.x, HS.levY, HS.z); heroRoot.scale.set(HS.sq, 1 + (1 - HS.sq) * 0.22, 1);
  hero.position.y = 0.03 * w * (1 - lv) * Math.abs(cw);
  hero.rotation.set(-0.075 * w + 0.06 * lv * Math.sin(t * 0.7), HS.yaw + 0.015 * Math.sin(t * 0.3) + HS.tw.x, 0.03 * lv * Math.sin(t * 0.9));
  for (const s of [-1, 1]) {                               // legs swing from the hip (y = 0.87)
    const z0 = s > 0 ? -0.03 : 0.02, a = (1 - lv) * 0.6 * w * sw * s + lv * (0.16 * Math.sin(t * 0.9 + s) - 0.1), ca = Math.cos(a), sa = Math.sin(a);
    const leg = P['leg' + s], shoe = P['shoe' + s], lift = (1 - lv) * w * 0.07 * Math.max(0, cw * s);
    leg.rotation.x = a; leg.position.set(s * 0.085, 0.87 - 0.4 * ca, z0 - 0.4 * sa);
    shoe.rotation.x = a * 0.75 - 0.55 * lv; shoe.position.set(s * 0.09, Math.max(0.04, 0.87 - 0.83 * ca + 0.04 * sa) + lift, z0 - 0.83 * sa - 0.04 * ca);
  }
  const b = (1 - lv) * 0.5 * w * sw + lv * 0.12 * Math.sin(t * 0.8);        // the free arm swings with the opposite leg
  P.armL.rotation.set(b, 0, -0.1 + 0.006 * br - 0.25 * lv); P.armL.position.set(-0.245 - 0.05 * lv, 1.38 - 0.28 * Math.cos(b), -0.01 - 0.28 * Math.sin(b));
  P.coat.scale.set(1 + 0.012 * br, 1 + 0.004 * br, 0.66 + 0.014 * br);
  P.coat.material.uniforms.uFlut.value.x = 0.022 + 0.03 * w + 0.05 * lv;
  P.tail.material.uniforms.uFlut.value.x = 0.03 + 0.05 * w + 0.06 * lv;
  P.head.rotation.set(-0.1 + 0.02 * br2 + 0.12 * lv, (0.16 * Math.sin(t * 0.21) + 0.05) * (1 - w), 0.02 * Math.sin(t * 0.33));
  P.head.position.y = 1.615 + 0.004 * br;
  P.umb.rotation.set(0.1 + 0.022 * Math.sin(t * 0.9 + 0.4) + 0.008 * Math.sin(t * 3.1) + 0.04 * w * sw + HS.rx.x, 0.03 * Math.sin(t * 0.4), -0.07 + 0.026 * Math.sin(t * 0.7) + HS.rz.x);
  P.umb.position.y = 1.3 + 0.004 * br + HS.up.x;
}
// Afterimages for the Fold Step: five frozen copies of his silhouette, each with its own fading material.
const ghosts = [], _gi = new THREE.Matrix4();
for (let g = 0; g < 5; g++) {
  const m = ghostMat(), grp = new THREE.Group(); grp.visible = false; scene.add(grp);
  const items = ['leg-1', 'leg1', 'coat', 'skull', 'hair', 'armL', 'armU', 'armF', 'bag', 'shaft', 'canopy'].map(n => {
    const src = heroParts[n], k = new THREE.Mesh(src.geometry, m);
    k.matrixAutoUpdate = false; k.frustumCulled = false; k.renderOrder = 6; grp.add(k); return { src, k };
  });
  ghosts.push({ grp, m, items, a: 0 });
}
function ghostSpawn(i, x, y, z, hue, a) {                  // copy the pose he has right now to (x, y, z)
  const g = ghosts[i]; heroRoot.updateMatrixWorld(true); _gi.copy(heroRoot.matrixWorld).invert();
  for (const it of g.items) { it.k.matrix.multiplyMatrices(_gi, it.src.matrixWorld); it.k.matrixWorldNeedsUpdate = true; }
  g.grp.position.set(x, y, z); g.a = a; g.m.uniforms.uHue.value = hue; g.m.uniforms.uA.value = a; g.grp.visible = true;
}
function ghostsUpdate(dt) {
  for (const g of ghosts) if (g.grp.visible) { g.a -= dt * 2.1; g.m.uniforms.uA.value = Math.max(0, g.a); if (g.a <= 0) g.grp.visible = false; }
}
