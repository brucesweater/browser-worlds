
// ================= geography (schematic, compressed E–W) =================
// Rivers run roughly SSW → NNE across the North China Plain. The Grand Canal (South Canal section)
// forms the Shandong–Hebei border on the west; the Chahe and Jianhe are flood-relief channels further east.
const GEO = {
  canal: [[-2480, 3900], [-2600, 3000], [-2470, 2400], [-2640, 1800], [-2500, 1300], [-2690, 800], [-2540, 300], [-2720, -250], [-2570, -750], [-2740, -1300], [-2590, -1850], [-2760, -2400], [-2620, -3000], [-2740, -3900]],
  chahe: [[560, 3900], [470, 2800], [420, 2000], [360, 1200], [330, 500], [300, -200], [330, -900], [270, -1700], [320, -2500], [250, -3300], [300, -3900]],
  jianhe: [[2640, 3900], [2560, 2800], [2520, 2000], [2470, 1200], [2430, 400], [2460, -400], [2400, -1200], [2450, -2000], [2390, -2800], [2440, -3900]],
  shawang: [[-1480, 1760], [-1150, 1690], [-900, 1600], [-620, 1640], [-330, 1560], [-40, 1500], [200, 1440], [355, 1420]],
  changhe: [[340, 300], [640, 330], [950, 280], [1250, 340], [1560, 285], [1880, 335], [2180, 300], [2440, 310]],
  railX: -2150,          // Beijing–Shanghai conventional railway (京沪铁路)
  hsrX: 4300,            // Beijing–Shanghai high-speed railway (京沪高铁)
  g3X: 3800,             // G3 Beijing–Taipei Expressway (京台高速)
  shide: [[-4600, 980], [-3600, 900], [-3000, 780], [-2560, 640], [-2300, 470], [-2180, 330], [-2150, 150]],
};
const SC = sampleLine(GEO.canal, 18), SCH = sampleLine(GEO.chahe, 18), SJ = sampleLine(GEO.jianhe, 18);
const SSW = sampleLine(GEO.shawang, 12), SCL = sampleLine(GEO.changhe, 16), SSD = sampleLine(GEO.shide, 16);

const LAKES = {
  xinhu: ellipsePts(-720, -420, 300, 215, 64, 0.1, 2),
  dongzi: ellipsePts(-640, 1560, 250, 150, 48, 0.12, 5),
  mirror: [[2950, -170], [3250, -170], [3250, -100], [2950, -100]],
  wet1: ellipsePts(2330, -300, 90, 170, 32, 0.25, 1),
  wet2: ellipsePts(2600, 200, 110, 150, 32, 0.25, 3),
  wet3: ellipsePts(2320, 700, 100, 190, 32, 0.25, 7),
  wet4: ellipsePts(2590, 1150, 90, 160, 32, 0.25, 9),
};
const WETLAND = { x0: 2200, x1: 2720, z0: -620, z1: 1520 }; // Jianhe Wetland Park reach

// obstacle height at a point: anything a road must bridge over
function obstacle(x, z) {
  let h = 0;
  if (x < -2300 && x > -3000 && distToSamples(SC, x, z) < 92) h = Math.max(h, 5.5);
  if (x > 100 && x < 700 && distToSamples(SCH, x, z) < 62) h = Math.max(h, 1.6);
  if (x > 2200 && x < 2800 && distToSamples(SJ, x, z) < 50) h = Math.max(h, 1.6);
  if (z > 1300 && z < 1850 && x < 400 && distToSamples(SSW, x, z) < 22) h = Math.max(h, 1.2);
  if (x > 300 && x < 2500 && z > 150 && z < 480 && distToSamples(SCL, x, z) < 100) h = Math.max(h, 1.2);
  for (const k of ['xinhu', 'dongzi', 'wet1', 'wet2', 'wet3', 'wet4']) if (pointInPoly(LAKES[k], x, z)) h = Math.max(h, 1.2);
  if (Math.abs(x - GEO.railX) < 22 && z < 3900) h = Math.max(h, 7);
  if (x < -2100 && x > -4700 && z > 100 && z < 1100 && distToSamples(SSD, x, z) < 14) h = Math.max(h, 7);
  return h;
}

// ================= ground, urban land, farmland =================
patch(M.ground, 600, 0, 200000, 200000, 0, 60);
// the city reaches right up to the canal's east dike
function canalXAt(z) {
  for (let i = 1; i < SC.length; i++) {
    const a = SC[i - 1], b = SC[i];
    if ((z - a.z) * (z - b.z) <= 0) return a.x + (b.x - a.x) * (z - a.z) / ((b.z - a.z) || 1);
  }
  return -2600;
}
const URBAN = [
  [[canalXAt(-2150), -2150], ...SC.filter(q => q.z > -2150 && q.z < 2050).map(q => [q.x, q.z]).reverse(), [canalXAt(2050), 2050], [3700, 2050], [3700, -2150]],
  [[3900, -760], [4950, -760], [4950, 640], [3900, 640]],
];
for (const u of URBAN) shapePatch(M.urban, u, 0.12, 40);
const inUrban = (x, z, m = 0) => (x > canalXAt(z) + 40 - m && x < 3700 + m && z > -2150 - m && z < 2050 + m) || (x > 3900 - m && x < 4950 + m && z > -760 - m && z < 640 + m);

// farmland patchwork: late-September north Shandong — maize ripening, cotton open, plots ploughed for winter wheat
const VILLAGES = [[-1750, -2560, 300, 'beiying']];   // Beiying village keeps the Sulu tomb
{
  const crops = [
    [0x9c9a4c, 0.30], [0xb5a45e, 0.22], [0x7e6c50, 0.14], [0xd3d0c2, 0.08], [0x6f8c46, 0.12], [0xa38f5f, 0.14],
  ];
  const pickCrop = () => { let r = rnd(), a = 0; for (const [c, p] of crops) { a += p; if (r < a) return c; } return crops[0][0]; };
  const plots = [];
  for (let sx = -7000; sx < 8000; sx += 1000) for (let sz = -7000; sz < 7000; sz += 1000) {
    const vert = rnd() < 0.5;
    if (rnd() < 0.08 && !inUrban(sx + 500, sz + 500, 700) && Math.abs(sx + 500 - GEO.canal[0][0]) > 400) VILLAGES.push([sx + 500 + rr(-150, 150), sz + 500 + rr(-150, 150), rr(150, 260)]);
    const n = 5 + ((rnd() * 4) | 0);
    for (let k = 0; k < n; k++) {
      const a0 = (k / n) * 1000 + 6, a1 = ((k + 1) / n) * 1000 - 6;
      // split each strip once more along its length
      const cut = rr(300, 700);
      for (const [b0, b1] of [[8, cut - 5], [cut + 5, 992]]) {
        const cx = vert ? sx + (a0 + a1) / 2 : sx + (b0 + b1) / 2, cz = vert ? sz + (b0 + b1) / 2 : sz + (a0 + a1) / 2;
        const w = vert ? a1 - a0 : b1 - b0, d = vert ? b1 - b0 : a1 - a0;
        if (inUrban(cx, cz, 60) || obstacle(cx, cz) > 0) continue;
        if (Math.abs(cx - GEO.hsrX) < w / 2 + 20 || Math.abs(cx - GEO.g3X) < w / 2 + 30) continue;
        plots.push([cx, cz, w, d, vert, pickCrop()]);
      }
    }
    // windbreak poplars along the section roads
    if (!inUrban(sx, sz + 500, 100)) for (let t = 0; t < 1000; t += 22) {
      if (rnd() < 0.8) tree('poplar', sx + 3, sz + t, rr(16, 22), rr(2.2, 3));
    }
    if (!inUrban(sx + 500, sz, 100)) for (let t = 0; t < 1000; t += 22) {
      if (rnd() < 0.55) tree('poplar', sx + t, sz + 3, rr(16, 22), rr(2.2, 3));
    }
  }
  // villages occupy their plots
  const free = plots.filter(p => !VILLAGES.some(v => Math.hypot(p[0] - v[0], p[1] - v[1]) < v[2] + 40));
  const mesh = new THREE.InstancedMesh(UB, M.field, free.length);
  const o = new THREE.Object3D(), c = new THREE.Color();
  free.forEach(([x, z, w, d, vert, col], i) => {
    o.position.set(x, 0.1, z); o.rotation.set(0, vert ? 0 : Math.PI / 2, 0); o.scale.set(vert ? w : d, 0.2, vert ? d : w); o.updateMatrix();
    mesh.setMatrixAt(i, o.matrix); mesh.setColorAt(i, c.setHex(col).multiplyScalar(0.9 + rnd() * 0.2));
  });
  mesh.receiveShadow = true;
  scene.add(mesh);
}

// ================= rivers =================
// Grand Canal: raised grass dikes, a working towpath on the crest, willows on both sides
ribbon(M.dike, SC, [[-95, 0.16], [-62, 5.2], [-48, 5.2], [-30, 0.2], [30, 0.2], [48, 5.2], [62, 5.2], [95, 0.16]], 30);
ribbon(M.lane, SC, [[-58, 5.3], [-52, 5.3]], 30);
ribbon(M.lane, SC, [[52, 5.3], [58, 5.3]], 30);
ribbon(M.waterCanal, SC, [[-34, 0.9], [34, 0.9]], 30);
SC.forEach((q, i) => {
  if (i % 1) return;
  for (const s of [-1, 1]) {
    if (rnd() < 0.75) tree('willow', q.x + q.nx * s * rr(64, 72), q.z + q.nz * s * rr(64, 72), rr(10, 14), rr(4, 5.5), 2.5);
    if (rnd() < 0.35) tree('poplar', q.x + q.nx * s * rr(78, 90), q.z + q.nz * s * rr(78, 90), rr(18, 24), rr(2.4, 3));
  }
});
// Chahe: urban river with stepped park banks
ribbon(M.grass, SCH, [[-120, 0.2], [-60, 0.3], [-46, 1.8], [-40, 0.25], [40, 0.25], [46, 1.8], [60, 0.3], [120, 0.2]], 30);
ribbon(M.paving, SCH, [[-58, 0.33], [-52, 0.33]], 20);
ribbon(M.paving, SCH, [[52, 0.33], [58, 0.33]], 20);
ribbon(M.water, SCH, [[-44, 0.7], [44, 0.7]], 30);
SCH.forEach(q => { for (const s of [-1, 1]) if (rnd() < 0.8) tree(rnd() < 0.5 ? 'willow' : 'round', q.x + q.nx * s * rr(66, 110), q.z + q.nz * s * rr(66, 110), rr(9, 13), rr(3.5, 5)); });
// Jianhe: narrower; widens into the wetland park
ribbon(M.grass, SJ, [[-90, 0.2], [-40, 0.3], [-33, 1.5], [-29, 0.25], [29, 0.25], [33, 1.5], [40, 0.3], [90, 0.2]], 30);
ribbon(M.water, SJ, [[-32, 0.7], [32, 0.7]], 30);
SJ.forEach(q => { if (q.z > WETLAND.z0 && q.z < WETLAND.z1) return; for (const s of [-1, 1]) if (rnd() < 0.7) tree('poplar', q.x + q.nx * s * rr(48, 80), q.z + q.nz * s * rr(48, 80), rr(16, 22), rr(2.3, 3)); });
// Shawang river through Dongzi Garden
ribbon(M.grass, SSW, [[-40, 0.22], [-14, 0.3], [14, 0.3], [40, 0.22]], 20);
ribbon(M.water, SSW, [[-14, 0.7], [14, 0.7]], 20);
SSW.forEach(q => { for (const s of [-1, 1]) if (rnd() < 0.7) tree('willow', q.x + q.nx * s * rr(18, 30), q.z + q.nz * s * rr(18, 30), rr(8, 11), rr(3.5, 4.5)); });
// Changhe Park: the east–west green axis joining Chahe to Jianhe
ribbon(M.grass, SCL, [[-230, 0.21], [230, 0.21]], 30);
ribbon(M.paving, SCL, [[-96, 0.3], [-90, 0.3]], 20);
ribbon(M.paving, SCL, [[90, 0.3], [96, 0.3]], 20);
ribbon(M.water, SCL, [[-86, 0.7], [86, 0.7]], 30);
SCL.forEach((q, i) => {
  for (const s of [-1, 1]) {
    if (rnd() < 0.85) tree(pickOf(['round', 'round', 'willow', 'pine']), q.x + q.nx * s * rr(104, 220), q.z + q.nz * s * rr(104, 220), rr(8, 13), rr(3.5, 5));
  }
});

// lakes with stone edges
function lake(pts, y = 0.72, edge = 5, mat = M.water) {
  shapePatch(M.grass, pts.map(([x, z], i) => { const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length, cz = pts.reduce((a, p) => a + p[1], 0) / pts.length; const k = 1 + 60 / Math.hypot(x - cx, z - cz); return [cx + (x - cx) * k, cz + (z - cz) * k]; }), 0.2, 16);
  shapePatch(mat, pts, y, 30);
  const S = sampleLine([...pts, pts[0]], 8);
  ribbon(M.stone, S, [[-edge, y + 0.25], [0, y + 0.25]], 8);
}
lake(LAKES.xinhu);
lake(LAKES.dongzi);
for (const k of ['wet1', 'wet2', 'wet3', 'wet4']) lake(LAKES[k], 0.72, 2, M.water);
shapePatch(M.water, LAKES.mirror, 0.72, 30);

// ================= roads =================
// Road names are placed only where the source material pins them down: Dongfanghong Road runs east–west
// through the whole city (Century Plaza on its west section, the Museum on its east section).
const ROADS = [
  // along x (east–west): z, x0, x1, width, class, name
  { ax: 'x', c: -2050, a0: -2440, a1: 3700, w: 28, cls: 'sec' },
  { ax: 'x', c: -1350, a0: -2440, a1: 3700, w: 28, cls: 'sec' },
  { ax: 'x', c: -850, a0: -4200, a1: 4950, w: 50, cls: 'main', name: ['东方红路', 'DONGFANGHONG RD'] },
  { ax: 'x', c: -100, a0: -2080, a1: 3940, w: 44, cls: 'main', name: ['天衢路', 'TIANQU RD'] },
  { ax: 'x', c: 480, a0: -2080, a1: 3700, w: 30, cls: 'sec' },
  { ax: 'x', c: 1000, a0: -4200, a1: 4950, w: 44, cls: 'main', name: ['东风路', 'DONGFENG RD'] },
  { ax: 'x', c: 1950, a0: -2440, a1: 3700, w: 28, cls: 'sec' },
  // along z (north–south): x, z0, z1
  { ax: 'z', c: -1950, a0: -2150, a1: 2050, w: 26, cls: 'sec' },
  { ax: 'z', c: -1500, a0: -2150, a1: 2050, w: 36, cls: 'main' },
  { ax: 'z', c: -1060, a0: -2150, a1: 2050, w: 26, cls: 'sec' },
  { ax: 'z', c: -300, a0: -2150, a1: 2050, w: 40, cls: 'main', name: ['湖滨路', 'HUBIN RD'] },
  { ax: 'z', c: 60, a0: -2150, a1: 2050, w: 26, cls: 'sec' },
  { ax: 'z', c: 900, a0: -2150, a1: 2050, w: 44, cls: 'main' },
  { ax: 'z', c: 1500, a0: -2150, a1: 2050, w: 28, cls: 'sec' },
  { ax: 'z', c: 2100, a0: -2150, a1: 2050, w: 40, cls: 'main' },
  { ax: 'z', c: 2900, a0: -2150, a1: 2050, w: 28, cls: 'sec' },
  { ax: 'z', c: 3400, a0: -2150, a1: 2050, w: 28, cls: 'sec' },
  { ax: 'z', c: 4700, a0: -760, a1: 640, w: 28, cls: 'sec' },
];
// helpers: road-local ↔ world
const roadPt = (r, s) => r.ax === 'x' ? [r.a0 + s, r.c] : [r.c, r.a0 + s];
for (const r of ROADS) {
  r.len = r.a1 - r.a0;
  // find stretches that must be bridged
  const spans = []; let cur = null;
  for (let s = 0; s <= r.len; s += 4) {
    const [x, z] = roadPt(r, s), h = obstacle(x, z);
    if (h > 0) { if (!cur) cur = { s0: s, s1: s, h }; cur.s1 = s; cur.h = Math.max(cur.h, h); }
    else if (cur && s - cur.s1 > 24) { spans.push(cur); cur = null; }
  }
  if (cur) spans.push(cur);
  r.bridges = spans.map(sp => {
    const top = sp.h >= 7 ? 8.5 : sp.h + 2.6, ramp = sp.h >= 7 ? 90 : 28 + sp.h * 6;
    return { s0: sp.s0 - 8, s1: sp.s1 + 8, y: top, ramp };
  });
  // road height profile for traffic
  r.hAt = s => {
    let y = 0.36;
    for (const b of r.bridges) {
      if (s >= b.s0 && s <= b.s1) return b.y + 0.05;
      if (s > b.s0 - b.ramp && s < b.s0) y = Math.max(y, lerp(0.36, b.y + 0.05, (s - (b.s0 - b.ramp)) / b.ramp));
      if (s > b.s1 && s < b.s1 + b.ramp) y = Math.max(y, lerp(b.y + 0.05, 0.36, (s - b.s1) / b.ramp));
    }
    return y;
  };
  // carriageway (texture: lanes run along u, v spans the width once)
  const mat = r.cls === 'main' ? M.roadMain : M.roadSec;
  const g = new THREE.PlaneGeometry(r.len, r.w); g.rotateX(-Math.PI / 2);
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * r.len / (r.cls === 'main' ? 24 : 20));
  const mid = r.a0 + r.len / 2;
  if (r.ax === 'x') pushGeo(mat, g, mid, 0.36, r.c); else pushGeo(mat, g, r.c, 0.36, mid, Math.PI / 2);
  // bridges and ramps
  for (const b of r.bridges) {
    const [x0, z0] = roadPt(r, b.s0), [x1, z1] = roadPt(r, b.s1);
    const len = b.s1 - b.s0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, ry = r.ax === 'x' ? 0 : Math.PI / 2;
    withFrame(cx, cz, ry, () => {
      box(M.concrete, 0, b.y - 1.4, 0, len, 1.4, r.w + 3);
      const dg = new THREE.PlaneGeometry(len, r.w); dg.rotateX(-Math.PI / 2);
      const duv = dg.attributes.uv; for (let i = 0; i < duv.count; i++) duv.setX(i, duv.getX(i) * len / 22);
      pushGeo(mat, dg, 0, b.y + 0.02, 0);
      for (const s of [-1, 1]) box(M.stone, 0, b.y, s * (r.w / 2 + 1), len, 1.1, 0.6);
      for (let t = -len / 2 + 14; t < len / 2 - 6; t += 26) for (const s of [-1, 1]) cyl(M.concrete, t, 0, s * r.w * 0.28, 1.4, b.y - 1.2, true);
      // lamp posts on the bridge
      for (let t = -len / 2 + 10; t < len / 2; t += 30) for (const s of [-1, 1]) { box(M.darkSteel, t, b.y, s * (r.w / 2 + 1), 0.3, 7, 0.3); box(M.lampGlow, t, b.y + 7, s * (r.w / 2 - 0.2), 0.8, 0.35, 2); }
    });
    // ramps: solid earth-and-concrete wedges up to the deck
    for (const [sa, sb] of [[b.s0 - b.ramp, b.s0], [b.s1 + b.ramp, b.s1]]) {
      const [ax, az] = roadPt(r, sa), [bx, bz] = roadPt(r, sb);
      const A = V3(ax, 0.36, az), B = V3(bx, b.y + 0.02, bz);
      beam(mat === M.roadMain ? M.asphalt : M.asphalt, A, B, r.w, 0.8, -0.4);
      beam(M.concrete, V3(ax, -1, az), V3(bx, b.y - 1.2, bz), r.w + 2, 2.4, -0.2);
    }
  }
  // street trees (double rows on main roads), skipping bridges and junctions
  const step = r.cls === 'main' ? 14 : 18;
  for (let s = 10; s < r.len; s += step) {
    if (r.bridges.some(b => s > b.s0 - b.ramp - 6 && s < b.s1 + b.ramp + 6)) continue;
    const [x, z] = roadPt(r, s);
    if (!inUrban(x, z)) { if (rnd() < 0.5) continue; }
    for (const side of [-1, 1]) {
      const off = r.w / 2 + 4;
      const tx = r.ax === 'x' ? x : x + side * off, tz = r.ax === 'x' ? z + side * off : z;
      if (obstacle(tx, tz) > 0) continue;
      tree(r.cls === 'main' ? 'round' : (rnd() < 0.7 ? 'round' : 'poplar'), tx + rr(-1, 1), tz + rr(-1, 1), rr(8, 12), rr(3, 4.2));
      if (r.cls === 'main') {
        const off2 = r.w / 2 + 10;
        const ux = r.ax === 'x' ? x : x + side * off2, uz = r.ax === 'x' ? z + side * off2 : z;
        if (obstacle(ux, uz) === 0 && rnd() < 0.7) tree('round', ux, uz, rr(7, 10), rr(2.8, 3.6));
      }
    }
    // street lamps
    if ((s / step | 0) % 3 === 0) for (const side of [-1, 1]) {
      const off = r.w / 2 - 1;
      const lx = r.ax === 'x' ? x : x + side * off, lz = r.ax === 'x' ? z + side * off : z;
      if (obstacle(lx, lz) > 0) continue;
      STREETLAMPS.push([lx, lz, r.ax === 'x' ? 0 : Math.PI / 2, side]);
    }
  }
}
// junction pads hide overlapping lane markings
for (const a of ROADS) if (a.ax === 'x') for (const b of ROADS) if (b.ax === 'z') {
  if (b.c < a.a0 || b.c > a.a1 || a.c < b.a0 || a.c > b.a1) continue;
  if (obstacle(b.c, a.c) > 0) continue;
  patch(M.asphalt, b.c, a.c, b.w, a.w, 0.38, 20);
  for (const [dx, dz, w, d] of [[-b.w / 2 - 3, 0, 4, a.w], [b.w / 2 + 3, 0, 4, a.w], [0, -a.w / 2 - 3, b.w, 4], [0, a.w / 2 + 3, b.w, 4]]) {
    for (let k = 0; k < 6; k++) {
      const hor = w < d;
      patch(M.stone, b.c + dx + (hor ? 0 : -w / 2 + (k + 0.5) * w / 6), a.c + dz + (hor ? -d / 2 + (k + 0.5) * d / 6 : 0), hor ? 4 : w / 12, hor ? d / 12 : 4, 0.4, 4);
    }
  }
}

// ================= railways & expressway =================
// Beijing–Shanghai conventional line on the ground; Shide line curving in from Shijiazhuang
{
  const x = GEO.railX;
  const g = new THREE.PlaneGeometry(7400, 22); g.rotateX(-Math.PI / 2); g.rotateY(Math.PI / 2);
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 7400 / 12);
  pushGeo(M.rail, g, x, 0.45, 0);
  // station throat: extra tracks around Dezhou Station
  const g2 = new THREE.PlaneGeometry(700, 44); g2.rotateX(-Math.PI / 2); g2.rotateY(Math.PI / 2);
  const uv2 = g2.attributes.uv; for (let i = 0; i < uv2.count; i++) uv2.setXY(i, uv2.getX(i) * 700 / 12, uv2.getY(i) * 2);
  pushGeo(M.rail, g2, x - 12, 0.47, 190);
  ribbon(M.rail, SSD, [[-5.5, 0.46], [5.5, 0.46]], 12);
  // canal bridge for the Shide line: steel truss spans
  const at = SSD.filter(q => distToSamples(SC, q.x, q.z) < 95);
  if (at.length > 1) {
    const a = at[0], b = at[at.length - 1];
    const A = V3(a.x, 6.5, a.z), B = V3(b.x, 6.5, b.z);
    beam(M.darkSteel, A, B, 9, 1.6);
    const len = A.distanceTo(B), dir = new THREE.Vector3().subVectors(B, A).normalize(), nrm = V3(-dir.z, 0, dir.x);
    for (let t = 0; t <= len; t += 12) {
      const p = A.clone().addScaledVector(dir, t);
      for (const s of [-1, 1]) {
        const q = p.clone().addScaledVector(nrm, s * 4.6);
        beam(M.darkSteel, q, q.clone().add(V3(0, 7, 0)), 0.5, 0.5);
        if (t + 12 <= len) beam(M.darkSteel, q.clone().add(V3(0, 7, 0)), q.clone().addScaledVector(dir, 12), 0.4, 0.4);
      }
    }
    for (const s of [-1, 1]) beam(M.darkSteel, A.clone().addScaledVector(nrm, s * 4.6).add(V3(0, 7, 0)), B.clone().addScaledVector(nrm, s * 4.6).add(V3(0, 7, 0)), 0.6, 0.6);
    // approach embankments
    for (const [p, q] of [[SSD[Math.max(0, SSD.indexOf(a) - 5)], a], [b, SSD[Math.min(SSD.length - 1, SSD.indexOf(b) + 5)]]]) {
      const P0 = V3(p.x, 0.5, p.z), Q0 = V3(q.x, 6.5, q.z);
      if (p === a) beam(M.earth, V3(p.x, 0, p.z), V3(q.x, 5.6, q.z), 14, 2, -1); else beam(M.earth, V3(p.x, 5.6, p.z), V3(q.x, 0, q.z), 14, 2, -1);
    }
  }
  // catenary masts along the main line
  for (let z = -3600; z < 3600; z += 60) { box(M.darkSteel, x - 13, 0, z, 0.5, 9, 0.5); box(M.darkSteel, x - 6, 8.6, z, 14, 0.3, 0.3); }
}
// elevated viaducts: HSR (14 m) and the G3 expressway (10 m)
function viaduct(x, y, w, mat, pierStep, z0 = -8000, z1 = 8000) {
  const len = z1 - z0, cz = (z0 + z1) / 2;
  box(M.concrete, x, y - 2.2, cz, w, 2.2, len);
  const g = new THREE.PlaneGeometry(len, w - 1); g.rotateX(-Math.PI / 2); g.rotateY(Math.PI / 2);
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * len / (mat === M.rail ? 12 : 24));
  pushGeo(mat, g, x, y + 0.03, cz);
  for (const s of [-1, 1]) box(M.concrete, x + s * (w / 2 - 0.3), y, cz, 0.6, 1.2, len);
  for (let z = z0 + pierStep / 2; z < z1; z += pierStep) {
    box(M.concrete, x, 0, z, w * 0.3, y - 2.2, 3.2);
    box(M.concrete, x, y - 3.4, z, w * 0.8, 1.2, 3.6);
  }
}
viaduct(GEO.hsrX, 14, 13, M.rail, 32);
for (let z = -7900; z < 7900; z += 50) { box(M.darkSteel, GEO.hsrX - 6.2, 14, z, 0.4, 8.5, 0.4); box(M.darkSteel, GEO.hsrX - 3.5, 22, z, 6, 0.25, 0.25); }
{
  const tex = roadTex(6);
  const gm = std({ color: 0xffffff, map: tex, roughness: 0.92 });
  viaduct(GEO.g3X, 10, 34, gm, 36);
}
