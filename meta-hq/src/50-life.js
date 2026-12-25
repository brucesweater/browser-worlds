/* ============================================================
   Life: trees, traffic, people, street lights, power lines,
   the Dumbarton Bridge and the Belle Haven houses
   ============================================================ */
function glowTexture(inner, outer) {
  const [c, x] = cnv(64, 64), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, inner); g.addColorStop(0.25, inner); g.addColorStop(1, outer);
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  return canvasTex(c);
}
function weighted(list) { let s = 0; for (const [, w] of list) s += w; let r = rand() * s; for (const [v, w] of list) { r -= w; if (r <= 0) return v; } return list[0][0]; }

function scatterLandscape() {
  const nearLot = (x, z, m) => LOTRECTS.some((r) => inPoly(x, z, r) || distPoly(x, z, r, true) < m);
  let n = 0, guard = 0;
  while (n < (HI ? 300 : 170) && guard++ < 6000) {
    const p = randomInPoly(LOBE, 8); if (!p) continue;
    const [x, z] = p;
    if (inEllipse(x, z, RING.ra + 10, RING.rb + 10) || nearLot(x, z, 4) || HACKER.dist(x, z) < 14 || Math.hypot(x - SIGN.x, z - SIGN.z) < 30) continue;
    if (ANNEX.some((a) => inPoly(x, z, rectPts(a.x, a.z, a.w + 10, a.d + 10, a.ang)))) continue;
    if (z > atX(EXPY, x).z - 32) continue;
    TREES.push([x, 0, z, rr(7, 13), rand() < 0.25 ? 1 : 0]); n++;
  }
  for (let i = 0; i < 72; i++) {
    const p = ringPt((i / 72) * TAU, RING.ra + 11, RING.rb + 11);
    if (nearLot(p[0], p[1], 1.5) || HACKER.dist(p[0], p[1]) < 12) continue;
    TREES.push([p[0], 0, p[1], rr(8, 12), 0]);
  }
  const WR = westRegion(28, 228), foot = [P20, P21, P22, P23, PGW].map((p) => insetPoly(p, -7));
  n = 0; guard = 0;
  while (n < (HI ? 300 : 170) && guard++ < 9000) {
    const p = randomInPoly(WR, 4); if (!p) continue;
    const [x, z] = p;
    if (foot.some((f) => inPoly(x, z, f)) || nearLot(x, z, 3) || FBWAY.dist(x, z) < 8 || CHILCO.dist(x, z) < 10) continue;
    if (Math.abs(x - TUNNEL_X) < 16 && atX(EXPY, x).z + 90 > z) continue;
    TREES.push([x, 0, z, rr(7, 13), rand() < 0.3 ? 1 : 0]); n++;
  }
  for (let x = -690; x < 720; x += 12.5) {
    if (Math.abs(x - TUNNEL_X) < 16 || Math.abs(x + 60) < 14) continue;
    const q = atX(EXPY, x, 31 + rr(-3, 3)); TREES.push([q.x, 0, q.z, rr(12, 21), 1]);
  }
  for (let s = 20; s < WILLOW.len; s += 24) for (const o of [-15, 15]) { const q = WILLOW.at(s, o); if (q.z > XW.z + 30) TREES.push([q.x, 0, q.z, rr(8, 12), 0]); }
  for (let s = 34; s < HACKER.len - 8; s += 18) { const q = HACKER.at(s, 0); TREES.push([q.x, 0, q.z, rr(6, 9), 2]); }
  for (let s = 10; s < FBWAY.len; s += 26) { const q = FBWAY.at(s, 9); TREES.push([q.x, 0, q.z, rr(7, 11), 0]); }
  for (let i = 0; i < 26; i++) { const p = randomInPoly(EAST_IND, 6); if (p && !MISC_BOXES.some((b) => Math.hypot(b[0] - p[0], b[1] - p[1]) < 45)) TREES.push([p[0], 0, p[1], rr(7, 12), 0]); }
}

function buildTrees() {
  const broad = new T.IcosahedronGeometry(1, 1), bp = broad.attributes.position;
  for (let i = 0; i < bp.count; i++) {
    const x = bp.getX(i), y = bp.getY(i), z = bp.getZ(i), k = 0.8 + 0.4 * noise2(x * 1.7 + z * 0.7 + 3.1, y * 1.9 - z * 1.3, 5);
    bp.setXYZ(i, x * k, y * k * 0.86, z * k);
  }
  broad.computeVertexNormals();
  const cone = merge([new T.ConeGeometry(1, 0.62, 8).translate(0, 0.31, 0), new T.ConeGeometry(0.7, 0.56, 8).translate(0, 0.66, 0)]);
  cone.deleteAttribute('color');
  const trunk = new T.CylinderGeometry(0.35, 0.5, 1, 6); trunk.translate(0, 0.5, 0);
  const leaf = new T.MeshStandardMaterial({ roughness: 0.92, flatShading: true });
  const bark = new T.MeshStandardMaterial({ color: C('#5b4a3a'), roughness: 1 });
  const nB = TREES.filter((t) => t[4] !== 1).length, nC = TREES.length - nB;
  const cb = new T.InstancedMesh(broad, leaf, nB), cc = new T.InstancedMesh(cone, leaf, nC), tr = new T.InstancedMesh(trunk, bark, TREES.length);
  const BROAD = ['#4b6832', '#5a7335', '#68793a', '#53703f', '#77803f', '#486035', '#5f6e33'], CONI = ['#2c4830', '#35523a', '#294132', '#3e5939'];
  const d = new T.Object3D();
  let ib = 0, ic = 0;
  TREES.forEach((t, i) => {
    const [x, y, z, H, type] = t;
    if (type === 1) {
      d.position.set(x, y + H * 0.08, z); d.rotation.set(0, rand() * TAU, 0); d.scale.set(H * 0.2, H * 0.92, H * 0.2); d.updateMatrix();
      cc.setMatrixAt(ic, d.matrix); cc.setColorAt(ic++, C(pick(CONI)));
      d.position.set(x, y, z); d.scale.set(0.1 + H * 0.014, H * 0.22, 0.1 + H * 0.014); d.updateMatrix(); tr.setMatrixAt(i, d.matrix);
    } else {
      const small = type === 2, th = H * (small ? 0.26 : 0.34), cr = H * (small ? 0.42 : 0.36);
      d.position.set(x, y + th + cr * 0.72, z); d.rotation.set(0, rand() * TAU, 0); d.scale.set(cr * rr(0.9, 1.15), cr * rr(0.8, 1.0), cr * rr(0.9, 1.15)); d.updateMatrix();
      cb.setMatrixAt(ib, d.matrix); cb.setColorAt(ib++, C(rand() < 0.04 ? '#9a8a3e' : pick(BROAD)));
      d.position.set(x, y, z); d.rotation.set(0, 0, 0); d.scale.set(0.12 + H * 0.016, th + cr * 0.3, 0.12 + H * 0.016); d.updateMatrix(); tr.setMatrixAt(i, d.matrix);
    }
  });
  for (const m of [cb, cc, tr]) { m.castShadow = true; m.receiveShadow = true; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; scene.add(m); }
}

/* ---------------- cars ---------------- */
const CAR_COLS = [['#f2f2f0', 22], ['#c9ccd0', 16], ['#8c9096', 14], ['#2a2d31', 18], ['#1f3550', 7], ['#8c1f1f', 6], ['#5b6a74', 6], ['#e3d9c3', 3], ['#2f4a3a', 3], ['#b8b39f', 2], ['#c25a20', 1], ['#1d63c9', 2]];
function carGeo() {
  return merge([boxG(4.5, 0.62, 1.86, 0, 0.62, 0, 0, '#ffffff'), boxG(2.5, 0.6, 1.66, -0.25, 1.23, 0, 0, '#262b31'), boxG(4.3, 0.34, 1.9, 0, 0.17, 0, 0, '#151515')]);
}
const TRAFFIC = { cars: [], mesh: null, heads: null, tails: null };
function buildCars() {
  const geo = carGeo(), mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.35 });
  const parked = PARKED.filter((p) => !NOPARK.some((np) => inPoly(p[0], p[1], np)));
  const pm = new T.InstancedMesh(geo, mat, parked.length), d = new T.Object3D();
  parked.forEach((p, i) => { d.position.set(p[0], p[3] || 0, p[1]); d.rotation.set(0, -p[2], 0); d.updateMatrix(); pm.setMatrixAt(i, d.matrix); pm.setColorAt(i, C(weighted(CAR_COLS))); });
  pm.castShadow = HI; pm.receiveShadow = true;
  scene.add(pm);

  const lanes = [], sA = EXPY.sAtX(-1900), sB = EXPY.sAtX(6200);
  const add = (path, offs, dir, v, gap, s0, s1) => { for (const o of offs) lanes.push({ path, off: o * dir, dir, v: v * rr(0.9, 1.1), gap, s0: s0 == null ? 0 : s0, s1: s1 == null ? path.len : s1 }); };
  const dens = HI ? 1 : 1.8;
  add(EXPY, [3.85, 7.55, 11.25], 1, 28, [40 * dens, 130 * dens], sA, sB);
  add(EXPY, [3.85, 7.55, 11.25], -1, 28, [40 * dens, 130 * dens], sA, sB);
  for (const dir of [1, -1]) {
    add(WILLOW, [3.3, 6.9], dir, 15, [45, 140]);
    add(UNIV, [3.05, 6.65], dir, 14, [50, 150]);
    add(HACKER, [3.8], dir, 9, [70, 170]);
    add(FBWAY, [1.8], dir, 10, [80, 200]);
    add(CHILCO, [1.8], dir, 11, [80, 200]);
    add(LOOP_PATH, [3.1], dir, 7.5, [90, 200]);
  }
  for (const L of lanes) {
    for (let s = L.s0 + rr(0, L.gap[1]); s < L.s1; s += rr(L.gap[0], L.gap[1])) TRAFFIC.cars.push({ L, s, col: C(weighted(CAR_COLS)) });
  }
  const N = TRAFFIC.cars.length;
  const mm = new T.InstancedMesh(geo, mat, N);
  mm.instanceMatrix.setUsage(T.DynamicDrawUsage);
  TRAFFIC.cars.forEach((c, i) => mm.setColorAt(i, c.col));
  mm.castShadow = HI; mm.receiveShadow = true; mm.frustumCulled = false;
  scene.add(mm);
  TRAFFIC.mesh = mm;
  const glow = glowTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0)');
  const mkPts = (hex, size) => {
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(N * 3), 3));
    const p = new T.Points(g, new T.PointsMaterial({ size, map: glow, color: C(hex), transparent: true, depthWrite: false, blending: T.AdditiveBlending, sizeAttenuation: true }));
    p.frustumCulled = false; p.visible = false; scene.add(p); return p;
  };
  TRAFFIC.heads = mkPts('#fff1d0', 3.2);
  TRAFFIC.tails = mkPts('#ff2a1a', 2.4);
  TICKERS.push(stepTraffic);
}
const LOOP_PATH = new Path(ellipsePts(RING.ra, RING.rb, 180), true);
function stepTraffic(dt) {
  const d = new T.Object3D(), cars = TRAFFIC.cars, mm = TRAFFIC.mesh, lit = S.lights > 0.02;
  const hp = TRAFFIC.heads.geometry.attributes.position, tp = TRAFFIC.tails.geometry.attributes.position;
  for (let i = 0; i < cars.length; i++) {
    const c = cars[i], L = c.L, span = L.s1 - L.s0;
    c.s += L.dir * L.v * dt;
    if (c.s > L.s1) c.s -= span; else if (c.s < L.s0) c.s += span;
    const q = L.path.at(c.s, L.off), h = q.ang + (L.dir < 0 ? Math.PI : 0), fx = Math.cos(h), fz = Math.sin(h);
    d.position.set(q.x, q.y, q.z); d.rotation.set(0, -h, 0); d.updateMatrix();
    mm.setMatrixAt(i, d.matrix);
    if (lit) { hp.setXYZ(i, q.x + fx * 2.4, q.y + 0.7, q.z + fz * 2.4); tp.setXYZ(i, q.x - fx * 2.3, q.y + 0.8, q.z - fz * 2.3); }
  }
  mm.instanceMatrix.needsUpdate = true;
  TRAFFIC.heads.visible = TRAFFIC.tails.visible = lit;
  if (lit) {
    hp.needsUpdate = tp.needsUpdate = true;
    TRAFFIC.heads.material.opacity = TRAFFIC.tails.material.opacity = clamp(S.lights * 1.2, 0, 1);
  }
}

/* ---------------- street lights ---------------- */
function buildLamps() {
  for (let x = -1080; x < 1490; x += 55) for (const o of [-19.6, 19.6]) { const q = atX(EXPY, x, o); LAMPS.push([q.x, q.z, 11]); }
  for (let s = 20; s < WILLOW.len; s += 45) for (const o of [-13.5, 13.5]) { const q = WILLOW.at(s, o); LAMPS.push([q.x, q.z, 9]); }
  for (let s = 20; s < HACKER.len; s += 38) for (const o of [-8.5, 8.5]) { const q = HACKER.at(s, o); LAMPS.push([q.x, q.z, 8]); }
  for (let s = 0; s < FBWAY.len; s += 45) { const q = FBWAY.at(s, -6.5); LAMPS.push([q.x, q.z, 8]); }
  for (let s = 0; s < LOOP_PATH.len; s += 34) { const q = LOOP_PATH.at(s, -8.5); LAMPS.push([q.x, q.z, 7]); }
  for (let s = 0; s < UNIV.len; s += 50) for (const o of [-11, 11]) { const q = UNIV.at(s, o); LAMPS.push([q.x, q.z, 9]); }
  for (let k = 0; k < BHG.rows; k++) for (let u = BHG.u0; u < BHG.u1; u += 64) { const p = BH.w(u, BHG.v0 + k * BHG.dv + 6); if (inPoly(p[0], p[1], LAND) && p[1] < 1090) LAMPS.push([p[0], p[1], 7]); }
  const s0 = EXPY.sAtX(2330), s1 = EXPY.sAtX(5280);
  for (let s = s0; s < s1; s += 60) for (const o of [-13.8, 13.8]) { const q = EXPY.at(s, o); LAMPS.push([q.x, q.z, 9, q.y]); }

  const N = LAMPS.length, d = new T.Object3D();
  const pole = new T.CylinderGeometry(0.11, 0.16, 1, 6); pole.translate(0, 0.5, 0);
  const poles = new T.InstancedMesh(pole, new T.MeshStandardMaterial({ color: C('#6e7378'), roughness: 0.6, metalness: 0.5 }), N);
  const headMat = new T.MeshStandardMaterial({ color: C('#3a3d40'), emissive: C('#ffd9a0'), emissiveIntensity: 0 });
  NIGHT.push([headMat, 2.2]);
  const heads = new T.InstancedMesh(new T.BoxGeometry(1.1, 0.22, 0.45), headMat, N);
  const glowPos = new Float32Array(N * 3);
  const pool = new T.InstancedMesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: glowTexture('rgba(255,214,150,0.9)', 'rgba(255,214,150,0)'), transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), N);
  LAMPS.forEach(([x, z, h, by], i) => {
    by = by || 0;
    d.position.set(x, by, z); d.rotation.set(0, 0, 0); d.scale.set(1, h, 1); d.updateMatrix(); poles.setMatrixAt(i, d.matrix);
    d.position.set(x, by + h, z); d.rotation.set(0, rand() * TAU, 0); d.scale.set(1, 1, 1); d.updateMatrix(); heads.setMatrixAt(i, d.matrix);
    glowPos.set([x, by + h - 0.2, z], i * 3);
    d.position.set(x, by + 0.15, z); d.rotation.set(0, 0, 0); d.scale.set(h * 3.2, 1, h * 3.2); d.updateMatrix(); pool.setMatrixAt(i, d.matrix);
  });
  poles.castShadow = HI;
  scene.add(poles, heads, pool);
  const gg = new T.BufferGeometry(); gg.setAttribute('position', new T.BufferAttribute(glowPos, 3));
  const glows = new T.Points(gg, new T.PointsMaterial({ size: 6, map: glowTexture('rgba(255,226,180,1)', 'rgba(255,200,140,0)'), transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0 }));
  glows.frustumCulled = false;
  scene.add(glows);
  ON_TIME.push((s) => { const k = smooth(0.05, 0.6, s.lights); pool.visible = glows.visible = k > 0.01; pool.material.opacity = 0.5 * k; glows.material.opacity = 0.9 * k; });
}

/* ---------------- people ---------------- */
const PEOPLE = { agents: [], body: null, head: null };
function buildPeople() {
  const SHIRT = ['#1d63c9', '#2b2b2b', '#e9e6df', '#8c1f1f', '#3a6b47', '#d8a73a', '#5b6a74', '#c25a20', '#6a4c93', '#f2f2f0', '#24406a'];
  const SKIN = ['#f1c9a5', '#d9a47a', '#b07a52', '#8a5a3c', '#5e3d2a', '#e8b893'];
  const A = PEOPLE.agents;
  const areaPoint = (w) => { for (let k = 0; k < 40; k++) { const x = rr(w.box.minX, w.box.maxX), z = rr(w.box.minZ, w.box.maxZ); if (w.test(x, z)) return [x, z]; } return [(w.box.minX + w.box.maxX) / 2, (w.box.minZ + w.box.maxZ) / 2]; };
  for (const w of WALKERS) {
    if (w.kind === 'spot') { A.push({ kind: 'spot', x: w.x, z: w.z, y: w.y, h: w.face, v: 0 }); continue; }
    if (w.kind === 'loop') { const path = new Path(w.pts, true); for (let i = 0; i < w.n; i++) A.push({ kind: 'loop', path, s: rr(0, path.len), dir: rand() < 0.5 ? 1 : -1, off: rr(-1.1, 1.1), y: w.y, v: rr(1.0, 1.6) }); continue; }
    for (let i = 0; i < w.n; i++) {
      const p = areaPoint(w), t = areaPoint(w), still = rand() < 0.35;
      A.push({ kind: 'area', w, x: p[0], z: p[1], tx: t[0], tz: t[1], y: w.y, v: still ? 0 : rr(0.9, 1.5), h: rr(0, TAU), wait: still ? 1e9 : 0, pick: areaPoint });
    }
  }
  const N = A.length;
  const body = merge([new T.CylinderGeometry(0.25, 0.18, 0.8, 7).translate(0, 1.07, 0), new T.CylinderGeometry(0.17, 0.12, 0.68, 6).translate(0, 0.34, 0)]);
  body.deleteAttribute('color');
  const head = new T.SphereGeometry(0.13, 8, 6).translate(0, 1.63, 0);
  PEOPLE.body = new T.InstancedMesh(body, new T.MeshStandardMaterial({ roughness: 0.85 }), N);
  PEOPLE.head = new T.InstancedMesh(head, new T.MeshStandardMaterial({ roughness: 0.7 }), N);
  for (let i = 0; i < N; i++) { PEOPLE.body.setColorAt(i, C(pick(SHIRT))); PEOPLE.head.setColorAt(i, C(pick(SKIN))); }
  for (const m of [PEOPLE.body, PEOPLE.head]) { m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.castShadow = HI; m.frustumCulled = false; scene.add(m); }
  TICKERS.push(stepPeople);
  stepPeople(0, 0);
}
function stepPeople(dt, t) {
  const d = new T.Object3D(), A = PEOPLE.agents;
  for (let i = 0; i < A.length; i++) {
    const a = A[i];
    let x, z, y = a.y, h = a.h || 0;
    if (a.kind === 'loop') {
      a.s += a.dir * a.v * dt;
      const q = a.path.at(a.s, a.off); x = q.x; z = q.z; h = q.ang + (a.dir < 0 ? Math.PI : 0);
      y += Math.abs(Math.sin(t * 6 * a.v + i)) * 0.04;
    } else if (a.kind === 'area') {
      if (a.wait > 0) { a.wait -= dt; }
      else {
        const dx = a.tx - a.x, dz = a.tz - a.z, l = Math.hypot(dx, dz);
        if (l < 0.6) { const p = a.pick(a.w); a.tx = p[0]; a.tz = p[1]; a.wait = rand() < 0.3 ? rr(2, 12) : 0; }
        else { a.x += (dx / l) * a.v * dt; a.z += (dz / l) * a.v * dt; a.h = Math.atan2(dz, dx); y += Math.abs(Math.sin(t * 6 * a.v + i)) * 0.04; }
      }
      x = a.x; z = a.z; h = a.h;
    } else { x = a.x; z = a.z; }
    d.position.set(x, y, z); d.rotation.set(0, -h, 0); d.updateMatrix();
    PEOPLE.body.setMatrixAt(i, d.matrix); PEOPLE.head.setMatrixAt(i, d.matrix);
  }
  PEOPLE.body.instanceMatrix.needsUpdate = PEOPLE.head.instanceMatrix.needsUpdate = true;
}

/* ---------------- power lines across the marsh ---------------- */
function pylonGeo() {
  const parts = [], H = 44, col = '#7f858c', hw = (y) => lerp(4.4, 0.9, y / H), lv = [0, 10, 19, 27, 33, 38.5, 44];
  const corner = (y, sx, sz) => [sx * hw(y), y, sz * hw(y)];
  const C4 = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (let i = 0; i < lv.length - 1; i++) {
    const y0 = lv[i], y1 = lv[i + 1];
    for (let k = 0; k < 4; k++) {
      const [ax, az] = C4[k], [bx, bz] = C4[(k + 1) % 4];
      parts.push(beam(corner(y0, ax, az), corner(y1, ax, az), 0.32, col));
      parts.push(beam(corner(y1, ax, az), corner(y1, bx, bz), 0.16, col));
      parts.push(beam(corner(y0, ax, az), corner(y1, bx, bz), 0.1, col), beam(corner(y0, bx, bz), corner(y1, ax, az), 0.1, col));
    }
  }
  for (const [y, L] of [[27, 18], [33, 15], [38.5, 12]]) {
    parts.push(beam([-L / 2, y, 0], [L / 2, y, 0], 0.35, col));
    parts.push(beam([-L / 2, y + 0.1, 0], [-hw(y), y + 2.2, 0], 0.14, col), beam([L / 2, y + 0.1, 0], [hw(y), y + 2.2, 0], 0.14, col));
    for (const s of [-1, 1]) parts.push(beam([s * L / 2, y, 0], [s * L / 2, y - 2.4, 0], 0.16, '#c9cdd2'));
  }
  return merge(parts);
}
function buildPylons() {
  const pts = PYLON_LINE, n = pts.length, d = new T.Object3D(), normals = [];
  const im = new T.InstancedMesh(pylonGeo(), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.5 }), n);
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(i - 1, 0)], b = pts[Math.min(i + 1, n - 1)], tx = b[0] - a[0], tz = b[1] - a[1], l = Math.hypot(tx, tz);
    const nx = -tz / l, nz = tx / l; normals.push([nx, nz]);
    d.position.set(pts[i][0], 0, pts[i][1]); d.rotation.set(0, -Math.atan2(nz, nx), 0); d.updateMatrix(); im.setMatrixAt(i, d.matrix);
  }
  im.castShadow = true;
  scene.add(im);
  const att = [[-9, 24.6], [9, 24.6], [-7.5, 30.6], [7.5, 30.6], [-6, 36.1], [6, 36.1]], seg = [];
  for (let i = 0; i < n - 1; i++) for (const [o, y] of att) {
    const A2 = [pts[i][0] + normals[i][0] * o, y, pts[i][1] + normals[i][1] * o], B2 = [pts[i + 1][0] + normals[i + 1][0] * o, y, pts[i + 1][1] + normals[i + 1][1] * o];
    const span = Math.hypot(B2[0] - A2[0], B2[2] - A2[2]), sag = span * 0.035;
    let prev = A2;
    for (let k = 1; k <= 24; k++) {
      const t = k / 24, p = [lerp(A2[0], B2[0], t), lerp(A2[1], B2[1], t) - sag * 4 * t * (1 - t), lerp(A2[2], B2[2], t)];
      seg.push(...prev, ...p); prev = p;
    }
  }
  const lg = new T.BufferGeometry(); lg.setAttribute('position', new T.Float32BufferAttribute(seg, 3));
  scene.add(new T.LineSegments(lg, new T.LineBasicMaterial({ color: C('#2d3136'), transparent: true, opacity: 0.75 })));
}

/* ---------------- Dumbarton Bridge ---------------- */
function buildDumbarton() {
  const s0 = EXPY.sAtX(2330), s1 = EXPY.sAtX(5280), parts = [];
  for (let s = s0; s < s1; s += 12) {
    const a = EXPY.at(s), b = EXPY.at(Math.min(s + 12, s1)), dx = b.x - a.x, dz = b.z - a.z, dy = b.y - a.y, hl = Math.hypot(dx, dz), L = Math.hypot(hl, dy);
    const seg = merge([boxG(L + 0.1, 1.9, 27, 0, -0.95, 0, 0, '#c4c1ba'), boxG(L + 0.1, 0.9, 0.4, 0, 0.45, 13.3, 0, '#d6d3cc'), boxG(L + 0.1, 0.9, 0.4, 0, 0.45, -13.3, 0, '#d6d3cc'), boxG(L + 0.1, 0.85, 0.5, 0, 0.42, 0, 0, '#d6d3cc')]);
    seg.rotateZ(Math.atan2(dy, hl)); seg.rotateY(-Math.atan2(dz, dx)); seg.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    parts.push(seg);
  }
  for (let s = s0 + 30; s < s1 - 10; s += 48) {
    const q = EXPY.at(s); if (q.y < 2.5) continue;
    const h = q.y - 1.9 + 1.7, yaw = -q.ang;
    for (const lat of [-7, 7]) { const p = EXPY.at(s, lat); parts.push(boxG(2.2, h, 2.4, 0, 0, 0, 0, '#b3b0a8').rotateY(yaw).translate(p.x, -1.7 + h / 2, p.z)); }
    parts.push(boxG(2.6, 1.6, 20, 0, 0, 0, 0, '#b3b0a8').rotateY(yaw).translate(q.x, q.y - 2.6, q.z));
  }
  const m = new T.Mesh(merge(parts), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }));
  m.castShadow = true; m.receiveShadow = true;
  scene.add(m);
}

/* ---------------- houses and other buildings ---------------- */
function prismGeo() {
  const A = [-0.5, 0, -0.5], B = [0.5, 0, -0.5], Cc = [0.5, 1, 0], D = [-0.5, 1, 0], E = [-0.5, 0, 0.5], F = [0.5, 0, 0.5];
  const tris = [A, Cc, B, A, D, Cc, E, F, Cc, E, Cc, D, A, E, D, B, Cc, F];
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(tris.flat(), 3)); g.computeVertexNormals();
  return g;
}
function buildHouses() {
  const N = HOUSES.length, d = new T.Object3D();
  const box = new T.BoxGeometry(1, 1, 1); box.translate(0, 0.5, 0);
  const walls = new T.InstancedMesh(box, new T.MeshStandardMaterial({ roughness: 0.9 }), N);
  const roofs = new T.InstancedMesh(prismGeo(), new T.MeshStandardMaterial({ roughness: 0.85, side: T.DoubleSide }), N);
  HOUSES.forEach(([x, z, ang, w, dd, h, rh, wc, rc], i) => {
    const across = rand() < 0.3;
    d.position.set(x, 0, z); d.rotation.set(0, -ang, 0); d.scale.set(w, h, dd); d.updateMatrix(); walls.setMatrixAt(i, d.matrix); walls.setColorAt(i, C(wc));
    d.position.set(x, h, z); d.rotation.set(0, -ang + (across ? Math.PI / 2 : 0), 0); d.scale.set(across ? dd + 0.8 : w + 0.8, rh, across ? w + 0.8 : dd + 0.8); d.updateMatrix(); roofs.setMatrixAt(i, d.matrix); roofs.setColorAt(i, C(rc));
  });
  walls.castShadow = roofs.castShadow = HI; walls.receiveShadow = roofs.receiveShadow = true;
  scene.add(walls, roofs);

  const em = canvasTex(classicEmissiveCanvas(), { repeat: true }); facadeRepeat(em, CF.mw * CF.nx, CF.fh * CF.ny);
  const mats = {};
  for (const [x, z, w, dd, h, ang, wc] of MISC_BOXES) {
    if (!mats[wc]) { const t = canvasTex(classicFacadeCanvas(wc), { repeat: true }); facadeRepeat(t, CF.mw * CF.nx, CF.fh * CF.ny); mats[wc] = new T.MeshStandardMaterial({ map: t, emissiveMap: em, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.85 }); NIGHT.push([mats[wc], 1.0]); }
    const m = new T.Mesh(extrude(rectPts(x, z, w, dd, ang), 0, h), [ROOF_MAT, mats[wc]]);
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
  }
}

function buildLife() {
  scatterLandscape();
  buildTrees();
  buildCars();
  buildLamps();
  buildPeople();
  buildPylons();
  buildDumbarton();
  buildHouses();
}
