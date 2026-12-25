
// ================= shared landmark helpers =================
const stoneFig = (x, z, kind, ry) => withFrame(x, z, ry, () => {
  box(M.stone, 0, 0, 0, 1.6, 0.5, 2.6);
  if (kind === 'human') { cyl(M.stone, 0, 0.5, 0, 0.55, 2.4, true); inst(M.stone, US, 0, 3.2, 0, 0.8, 0.9, 0.8); }
  else if (kind === 'pillar') { cyl(M.stone, 0, 0.5, 0, 0.45, 5.5, true); inst(M.stone, UCONE, 0, 6.4, 0, 0.9, 0.9, 0.9); }
  else {
    const h = kind === 'horse' ? 1.6 : kind === 'sheep' ? 0.9 : 1.2;
    box(M.stone, 0, 0.5, 0, 1.1, h, 2.2);
    box(M.stone, 0, 0.5 + h * 0.6, -1.1, 0.9, h * 0.8, 0.9);
  }
});
// traditional hall: stone base, walls, a front colonnade, glazed or grey-tile roof
function hall(x, z, w, d, colH, o = {}) {
  const ry = o.ry || 0, base = o.base ?? 1.2;
  withFrame(x, z, ry, () => {
    box(o.baseMat || M.stone, 0, 0, 0, w + 4, base, d + 4);
    box(o.wall || M.brick, 0, base, -0.6, w - 1.6, colH, d - 2.8);
    const n = Math.max(2, Math.round(w / 4.5));
    for (let i = 0; i <= n; i++) cyl(o.col || M.lacquer, -w / 2 + 0.6 + i * (w - 1.2) / n, base, d / 2 - 0.8, 0.32, colH, true);
    box(M.wood, 0, base + colH - 0.8, d / 2 - 0.8, w, 0.8, 0.5);
  });
  roof({ x, z, y: base + colH, ex: w / 2 + 1.8, ez: d / 2 + 1.8, H: o.H || Math.max(2.5, d * 0.36), type: o.type || 'yingshan', tile: o.tile || 'gray', ry, chiwen: o.chiwen ?? false, beasts: o.beasts || 0 });
  return base + colH + (o.H || Math.max(2.5, d * 0.36));
}
// Han-dynasty que (阙) gate tower
function que(x, z, h) {
  box(M.stone, x, 0, z, 7, 1, 5);
  box(M.plaster, x, 1, z, 5.4, h, 3.6);
  roof({ x, z, y: 1 + h, ex: 3.6, ez: 2.6, H: 1.4, type: 'wudian', tile: 'dark', chiwen: false, lift: 0.1 });
  box(M.plaster, x, 2.6 + h, z, 3.4, 2.6, 2.4);
  roof({ x, z, y: 5.2 + h, ex: 2.8, ez: 2.1, H: 1.2, type: 'wudian', tile: 'dark', chiwen: false, lift: 0.1 });
}
// rooftop solar water heater (evacuated tubes + tank), local frame
function heater(x, y, z, ry = 0) {
  withFrame(x, z, ry, () => {
    inst(M.tubes, UB, 0, 0.9, 0.2, 2.2, 0.08, 1.9, 0, -0.62);
    inst(M.tank, UC6, 0, 1.55, -0.5, 0.45, 2.3, 0.45, 0, 0, Math.PI / 2);
    box(M.darkSteel, 0, 0, 0.2, 2.1, 0.5, 0.12);
  }, y);
}
function signBoard(text, x, y, z, w, h, ry, opts = {}) {
  const mat = std({ color: 0xffffff, map: signTex(text, opts), emissive: 0xffffff, emissiveMap: signTex(text, { ...opts, bg: '#000', fg: opts.glow || '#ffd49a' }), emissiveIntensity: 0, roughness: 0.6 });
  mat.userData.base = opts.base || 0;
  SIGNS.push(mat);
  const g = new THREE.PlaneGeometry(w, h);
  const mesh = new THREE.Mesh(g, mat);
  mesh.position.set(x, y, z); mesh.rotation.y = ry;
  scene.add(mesh);
  return mesh;
}
const SIGNS = [];
// orient a box inside a tilted plane: basis (u along, n normal, v across)
const _mb = new THREE.Matrix4(), _qb = new THREE.Quaternion();
function planeBox(mat, p, u, n, sx, sy, sz) {
  const v = new THREE.Vector3().crossVectors(u, n).normalize();
  _mb.makeBasis(u, n, v); _qb.setFromRotationMatrix(_mb);
  instQ(mat, UB, p, _qb, sx, sy, sz);
}

// ================= 1 · Grand Canal wharf, Canal Ancient Street, Jiuda Tianqu archway =================
{
  const X = -2440, Z0 = -540, Z1 = 20;
  patch(M.paving, X, (Z0 + Z1) / 2, 34, Z1 - Z0, 0.3, 4);
  // two rows of Ming–Qing shop-houses: blue-grey brick, grey tiles, red lanterns under the eaves
  for (const side of [-1, 1]) {
    let z = Z0 + 30;
    while (z < Z1 - 12) {
      const w = rr(12, 20), d = rr(12, 16), two = rnd() < 0.6, h = two ? 7 : 4.2;
      const cx = X + side * (17 + d / 2);
      withFrame(cx, z + w / 2, side > 0 ? -Math.PI / 2 : Math.PI / 2, () => {
        box(M.brick, 0, 0.3, 0, w - 0.6, h, d - 0.6);
        box(M.wood, 0, 0.3, d / 2 - 0.25, w - 2, 3, 0.2);
        if (two) box(M.wood, 0, 3.6, d / 2 + 0.6, w - 1, 0.25, 1.4);
        for (let i = -1; i <= 1; i += 2) inst(M.lantern, US, i * w * 0.28, 2.9, d / 2 + 0.9, 0.7, 0.9, 0.7);
      });
      roof({ x: cx, z: z + w / 2, y: 0.3 + h, ex: w / 2 + 0.6, ez: d / 2 + 1.2, H: d * 0.3, type: 'yingshan', tile: 'gray', ry: side > 0 ? -Math.PI / 2 : Math.PI / 2, chiwen: false });
      z += w + rr(1, 4);
    }
  }
  // archway 九达天衢: four columns, three passages, triple eaves in yellow and green glaze; about 10 m wide, 8 m high
  const AZ = Z0 + 6;
  withFrame(X, AZ, 0, () => {
    for (const x of [-5, -1.7, 1.7, 5]) { box(M.stone, x, 0.3, 0, 1.2, 0.8, 1.6); cyl(M.lacquer, x, 1.1, 0, 0.32, 4.6, true); }
    box(M.lacquer, 0, 4.6, 0, 11, 0.6, 0.5);
    box(M.lacquer, -3.35, 4.3, 0, 3.4, 0.35, 0.4); box(M.lacquer, 3.35, 4.3, 0, 3.4, 0.35, 0.4);
  });
  const plaque = signBoard('九达天衢', X, 5.35, AZ + 0.33, 2.8, 0.7, 0, { bg: '#1e3a5a', fg: '#e8c064', size: 90, w: 512, h: 128 });
  plaque; // blue plaque with gold characters
  const plaque2 = signBoard('神京门户', X, 5.35, AZ - 0.33, 2.8, 0.7, Math.PI, { bg: '#1e3a5a', fg: '#e8c064', size: 90, w: 512, h: 128 });
  plaque2;
  roof({ x: X - 3.35, z: AZ, y: 5.2, ex: 2.1, ez: 1.3, H: 0.9, type: 'wudian', tile: 'green', chiwen: true, lift: 0.3 });
  roof({ x: X + 3.35, z: AZ, y: 5.2, ex: 2.1, ez: 1.3, H: 0.9, type: 'wudian', tile: 'green', chiwen: true, lift: 0.3 });
  box(M.lacquer, X, 5.2, AZ, 3.4, 0.9, 0.5);
  roof({ x: X, z: AZ, y: 6.1, ex: 2.3, ez: 1.4, H: 1.2, type: 'wudian', tile: 'yellow', chiwen: true, lift: 0.35 });
  reg('jiuda', X, AZ, 12, 4, 8.2);
  VIEWS.jiuda = [[X - 24, 11, AZ - 34], [X, 4, AZ]];
  reg('street', X, (Z0 + Z1) / 2, 70, Z1 - Z0, 10);
  VIEWS.street = [[X + 150, 90, (Z0 + Z1) / 2 + 190], [X - 20, 0, (Z0 + Z1) / 2 - 30]];
  excl(X - 60, Z0 - 10, X + 60, Z1 + 10);
  // wharf: stone landing cut into the dike, stairs and moored wooden boats
  const q = SC.reduce((b, s) => Math.abs(s.z + 250) < Math.abs(b.z + 250) ? s : b, SC[0]);
  withFrame(q.x, q.z, Math.atan2(-q.tz, q.tx), () => {
    box(M.stone, 0, 0, 36, 60, 5.4, 26);                 // stone quay face replacing the dike slope
    for (let i = 0; i < 6; i++) box(M.stone, 0, 0, 22 - i * 1.6, 18, 5.4 - i * 0.9, 1.6);
    box(M.stone, 0, 0, 28, 64, 1.2, 14);
    for (const x of [-18, 0, 18]) { box(M.wood, x, 0.6, 14, 3.8, 1, 13); box(M.wood, x, 1.6, 14, 3.4, 1.6, 4); roof({ x, z: 14, y: 3.2, ex: 2, ez: 2.4, H: 0.9, type: 'yingshan', tile: 'dark', chiwen: false }); }
    // pavilion on the dike crest
    for (const [x, z] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) cyl(M.lacquer, x, 5.2, 60 + z, 0.25, 3.6, true);
    roof({ x: 0, z: 60, y: 8.8, ex: 4.4, ez: 4.4, H: 2.6, type: 'cuanjian', tile: 'gray', finial: true });
  });
  reg('wharf', q.x, q.z, 110, 110, 12);
  reg('canal', -2650, 1200, 220, 900, 8);
  VIEWS.canal = [[-2250, 260, 1900], [-2620, 0, 700]];
}

// ================= 2 · Dezhou Station and its platforms =================
{
  const X = -2092, Z = 190;
  withFrame(X, Z, 0, () => {
    box(F.white, 0, 0.3, 0, 36, 16, 190);
    box(F.office, 2, 0.3, 0, 30, 24, 70);
    box(M.white, 20, 16, 0, 6, 1.2, 190);
    box(M.white, 22, 8, 0, 10, 0.6, 120);                  // entrance canopy
    for (let z = -55; z <= 55; z += 11) cyl(M.white, 26, 0.3, z, 0.4, 7.8, true);
    for (let x = -10; x <= 10; x += 10) heater(x, 24.3, 20, Math.PI);
  });
  signBoard('德州站', X + 18.6, 20.5, Z, 18, 4.2, Math.PI / 2, { bg: '#1c2b36', fg: '#f4f1e8', size: 96, w: 512, h: 128, base: 0.4 });
  // island platforms with canopies (and the braised-chicken sellers the platforms were famous for)
  for (const px of [-2130, -2166]) {
    box(M.concrete, px, 0.3, Z, 8, 1.2, 420);
    for (let z = -150; z <= 150; z += 12) cyl(M.darkSteel, px, 1.5, Z + z, 0.18, 4.4, true);
    box(M.steel, px, 5.9, Z, 9, 0.35, 312);
    for (const z of [-60, -10, 40, 90]) { box(M.lacquer, px + 1.5, 1.5, Z + z, 1.6, 1.8, 2.4); box(M.gold, px + 1.5, 3.3, Z + z, 1.8, 0.25, 2.6); }
  }
  patch(M.paving, -2005, Z, 70, 260, 0.3, 6);
  reg('station', X, Z, 80, 190, 24.5);
  VIEWS.station = [[-1820, 150, 470], [-2110, 5, 190]];
  excl(-2190, Z - 220, -1965, Z + 220);
  LINE_LABELS.push(['京沪铁路', 'Beijing–Shanghai Railway', GEO.railX, 6, -1700]);
}

// ================= 3 · Ming garrison city outline (德州卫城, walls gone) =================
{
  const pts = [[-1900, -980], [-1330, -980], [-1330, -160], [-1130, -160], [-1130, 260], [-1900, 260]];
  const dense = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    for (let k = 0; k < 8; k++) dense.push([lerp(a[0], b[0], k / 8), lerp(a[1], b[1], k / 8)]);
  }
  dense.push(dense[0]);
  const S = sampleLine(dense, 10);
  ribbon(M.earth, S, [[-7, 0.28], [7, 0.28]], 10);
  OLDCITY.push(...pts);
  reg('oldcity', -1520, -360, 780, 1240, 18);
  VIEWS.oldcity = [[-900, 1100, 900], [-1520, 0, -360]];
}

// ================= 4 · Xinhu scenic area: lake, islands, Central Square, Century Plaza =================
{
  // island with a round pavilion, zig-zag bridge from the south shore
  const ix = -760, iz = -460;
  shapePatch(M.grass, ellipsePts(ix, iz, 62, 42, 32, 0.15, 3), 0.95, 12);
  shapePatch(M.stone, ellipsePts(ix, iz, 64, 44, 32, 0.15, 3), 0.9, 12);
  for (let a = 0; a < 8; a++) cyl(M.lacquer, ix + Math.cos(a * Math.PI / 4) * 4.2, 1, iz + Math.sin(a * Math.PI / 4) * 4.2, 0.28, 3.8, true);
  roundRoof(ix, 4.8, iz, 6.2, 3.8, 'gray');
  for (let i = 0; i < 18; i++) tree(i % 3 ? 'willow' : 'pine', ix + rr(-50, 50), iz + rr(-30, 30), rr(7, 10), rr(3, 4), 0.9);
  let bx = ix + 10, bz = iz + 42;
  for (let k = 0; k < 7; k++) {
    const dx = (k % 2 ? -1 : 1) * 16, nz = bz + 26;
    beam(M.stone, V3(bx, 1.6, bz), V3(bx + dx, 1.6, nz), 3.2, 0.5);
    for (const s of [-1, 1]) beam(M.plaster, V3(bx + s * 1.6, 2.3, bz), V3(bx + dx + s * 1.6, 2.3, nz), 0.2, 0.8);
    bx += dx; bz = nz;
  }
  // second islet with a hexagonal pavilion
  shapePatch(M.grass, ellipsePts(-560, -330, 30, 22, 24, 0.1, 1), 0.95, 12);
  for (let a = 0; a < 6; a++) cyl(M.lacquer, -560 + Math.cos(a * Math.PI / 3) * 3, 1, -330 + Math.sin(a * Math.PI / 3) * 3, 0.24, 3.2, true);
  roundRoof(-560, 4.2, -330, 4.4, 3, 'gray');
  // shoreline trees
  for (let i = 0; i < LAKES.xinhu.length * 5; i++) {
    const [x, z] = LAKES.xinhu[i % LAKES.xinhu.length], d = Math.hypot(x + 720, z + 420), k = 1 + (i < LAKES.xinhu.length ? rr(8, 14) : rr(16, 58)) / d;
    tree(i < LAKES.xinhu.length ? 'willow' : pickOf(['round', 'round', 'pine', 'willow']), -720 + (x + 720) * k + rr(-4, 4), -420 + (z + 420) * k + rr(-4, 4), rr(8, 12), rr(3.5, 5));
  }
  // lakeside promenade
  ribbon(M.paving, sampleLine([...LAKES.xinhu.map(([x, z]) => { const d = Math.hypot(x + 720, z + 420), k = 1 + 13 / d; return [-720 + (x + 720) * k, -420 + (z + 420) * k]; }), LAKES.xinhu[0].map((v, j) => j ? -420 + (v + 420) * (1 + 13 / Math.hypot(LAKES.xinhu[0][0] + 720, LAKES.xinhu[0][1] + 420)) : -720 + (v + 720) * (1 + 13 / Math.hypot(LAKES.xinhu[0][0] + 720, LAKES.xinhu[0][1] + 420)))], 10), [[-3.5, 0.3], [3.5, 0.3]], 6);
  reg('xinhu', -720, -420, 600, 430, 12);
  VIEWS.xinhu = [[-420, 380, 120], [-720, 0, -430]];
  excl(-1060, -680, -400, -150);

  // Central Square: 400 m north–south by 120 m east–west
  const cx = -210, cz = -420;
  patch(M.paving, cx, cz, 120, 400, 0.3, 6);
  for (const s of [-1, 1]) for (let z = -190; z <= 190; z += 12) tree('round', cx + s * 54, cz + z, 9, 3.4);
  for (let z = -140; z <= 140; z += 70) { shapePatch(M.water, ellipsePts(cx, cz + z, 14, 14, 24), 0.45, 8); cyl(M.stone, cx, 0.3, cz + z, 15, 0.5); }
  for (let z = -160; z <= 160; z += 20) for (const s of [-1, 1]) patch(M.grass, cx + s * 30, cz + z, 18, 14, 0.35, 8);
  box(M.white, cx, 0.3, cz - 185, 40, 1.6, 22);                          // stage at the north end
  reg('square', cx, cz, 120, 400, 6);
  VIEWS.square = [[cx + 260, 240, cz + 330], [cx, 0, cz]];
  excl(cx - 64, cz - 205, cx + 64, cz + 205);

  // Century Plaza on Dongfanghong West Road with the 21 m sculpture 世纪风
  const px = -760, pz = -965;
  patch(M.paving, px, pz, 170, 150, 0.3, 6);
  shapePatch(M.stone, ellipsePts(px, pz, 36, 36, 48), 0.4, 4);
  for (let i = 0; i < 3; i++) {
    const a0 = i * Math.PI * 2 / 3;
    let prev = null;
    for (let k = 0; k <= 14; k++) {
      const t = k / 14, a = a0 + t * 2.6, r = 5.5 * (1 - t) + 0.6;
      const p = V3(px + Math.cos(a) * r, 0.8 + t * 20.2, pz + Math.sin(a) * r);
      if (prev) beam(M.steel, prev, p, 1.6 * (1 - t * 0.6), 0.6);
      prev = p;
    }
  }
  for (const s of [-1, 1]) for (let x = -70; x <= 70; x += 14) tree('round', px + x, pz + s * 66, 9, 3.4);
  reg('century', px, pz, 60, 60, 21);
  VIEWS.century = [[px + 90, 60, pz + 120], [px, 10, pz]];
  excl(px - 90, pz - 80, px + 90, pz + 80);
}

// ================= 5 · Sunshine New World: twin 25-storey towers, 93.2 m =================
{
  const x = -420, z = 290;
  box(F.shop, x, 0.3, z, 110, 20, 78);
  for (const dx of [-30, 30]) {
    box(F.office, x + dx, 20.3, z, 30, 66, 30);
    box(M.glass, x + dx, 86.3, z, 26, 6.9, 26);
    box(M.white, x + dx, 93.2, z, 18, 1.2, 18);
  }
  reg('sunshine', x, z, 110, 78, 94.4);
  VIEWS.sunshine = [[x + 170, 120, z + 230], [x, 40, z]];
  excl(x - 70, z - 50, x + 70, z + 50);
}

// ================= 6 · Dongzi Garden and Dong Zhongshu's Reading Terrace =================
{
  const tx = -640, tz = 1330;
  // two-tier rammed-earth terrace faced in stone, a Han-style hall on top
  box(M.stone, tx, 0, tz, 64, 5, 60);
  box(M.stone, tx, 5, tz - 2, 44, 4, 40);
  for (let i = 0; i < 10; i++) box(M.stoneDark, tx, 0, tz + 30 + i * 1.2, 12, 9 - i * 0.9, 1.2);
  hall(tx, tz - 4, 26, 15, 6, { base: 9, H: 5, type: 'wudian', tile: 'dark', wall: M.plaster, col: M.lacquer });
  for (let i = 0; i < 16; i++) tree('pine', tx + rr(-30, 30), tz + (rnd() < 0.5 ? -1 : 1) * rr(22, 29), rr(6, 8), rr(2.5, 3), 5);
  // lake-side willows and garden paths
  for (let i = 0; i < LAKES.dongzi.length; i++) {
    const [x, z] = LAKES.dongzi[i], k = 1 + rr(14, 60) / Math.hypot(x + 640, z - 1560);
    tree(rnd() < 0.55 ? 'willow' : 'round', -640 + (x + 640) * k, 1560 + (z - 1560) * k, rr(8, 12), rr(3.5, 5));
  }
  shapePatch(M.grass, [[-1000, 1210], [-280, 1210], [-280, 1840], [-1000, 1840]], 0.18, 16);
  // Han-style gate towers (que) at the garden entrance on the culture street
  que(tx - 16, 1225, 9); que(tx + 16, 1225, 9);
  // Dongzi Culture Street: two rows of Han-style shop halls
  for (const side of [-1, 1]) for (let x = -960; x <= -340; x += 34) {
    if (Math.abs(x - tx) < 40) continue;
    hall(x, 1150 + side * 26, 26, 14, 5.5, { base: 0.8, H: 3.4, type: 'wudian', tile: 'dark', wall: M.plaster, ry: side > 0 ? Math.PI : 0 });
    STREETLANTERNS.push([x + 13, 1150 + side * 14]);
  }
  patch(M.paving, -650, 1150, 660, 24, 0.3, 4);
  reg('dongzi', tx, tz, 64, 60, 22);
  VIEWS.dongzi = [[tx + 110, 70, tz + 150], [tx, 8, tz]];
  reg('dongzijie', -650, 1150, 660, 80, 12);
  VIEWS.dongzijie = [[-420, 120, 1340], [-650, 0, 1150]];
  excl(-1010, 1100, -270, 1850);
}

// ================= 7 · Xingkai International Plaza (super-tall complex) =================
{
  const x = 150, z = 720;
  box(F.shop, x, 0.3, z, 150, 26, 110);
  box(F.office, x - 30, 26.3, z - 10, 42, 150, 42);
  box(M.glass, x - 30, 176.3, z - 10, 34, 8, 34);
  box(M.darkSteel, x - 30, 184.3, z - 10, 3, 6, 3);
  box(F.office, x + 44, 26.3, z + 20, 34, 104, 34);
  box(F.resi, x + 40, 26.3, z - 38, 44, 60, 18);
  reg('xingkai', x - 30, z - 10, 60, 60, 190);
  VIEWS.xingkai = [[x + 360, 260, z + 420], [x, 70, z]];
  excl(x - 90, z - 70, x + 90, z + 70);
}

// ================= 8 · Dezhou Museum: a square hall with the character 德 =================
{
  const x = 620, z = -1100;
  box(M.stoneDark, x, 0, z, 118, 1.2, 118);
  box(M.stone, x, 1.2, z, 104, 22.8, 104);
  for (let i = -24; i <= 24; i++) if (Math.abs(i) > 4) { box(M.concrete, x + i * 2.1, 5, z + 52.6, 0.7, 19, 1.4); box(M.concrete, x + i * 2.1, 5, z - 52.6, 0.7, 19, 1.4); box(M.concrete, x + 52.6, 5, z + i * 2.1, 1.4, 19, 0.7); box(M.concrete, x - 52.6, 5, z + i * 2.1, 1.4, 19, 0.7); }
  box(M.glass, x, 1.2, z + 52.5, 18, 12, 1.2);
  box(M.stoneDark, x, 24, z, 108, 1.6, 108);
  cyl(M.glass, x, 25.6, z, 20, 4);                       // round skylight: round heaven over square earth
  cyl(M.stone, x, 29.6, z, 21, 0.8);
  signBoard('德', x, 16, z + 53.4, 16, 16, 0, { bg: '#b9b4a8', fg: '#6c675f', size: 460, w: 512, h: 512, dy: 20 });
  signBoard('德州市博物馆', x, 3.6, z + 60.2, 26, 3.2, 0, { bg: '#77736c', fg: '#f4f1e8', size: 88, w: 1024, h: 128 });
  box(M.stoneDark, x, 1.2, z + 60, 30, 1, 2);
  patch(M.paving, x, z + 150, 110, 180, 0.3, 6);
  reg('museum', x, z, 118, 118, 30.4);
  VIEWS.museum = [[x + 170, 90, z + 250], [x, 12, z]];
  excl(x - 70, z - 70, x + 70, z + 250);
}

// ================= 9 · Dezhou Grand Theater: ellipse, stage tower, forty sails up to 39.1 m =================
{
  const x = 1200, z = -1100, RX = 86, RZ = 56;
  const ell = ellipsePts(x, z, RX, RZ, 64);
  extrude(F.office, ell, 0.3, 23.4);
  extrude(M.white, ellipsePts(x, z, RX + 4, RZ + 4, 64), 23.7, 1.4);
  box(M.whiteMatte, x, 23.7, z - 8, 34, 10, 30);                  // stage (fly) tower
  // 40 perforated sails around the rim, tallest on the south front
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2 + 0.04;
    const px = x + Math.cos(a) * (RX + 9), pz = z + Math.sin(a) * (RZ + 9);
    const face = Math.sin(a);                                      // +1 = south
    const h = 16 + 23.1 * Math.pow(0.5 + 0.5 * face, 1.6) * (0.85 + 0.15 * Math.cos(i * 1.7));
    const tang = Math.atan2(Math.cos(a) * RZ, -Math.sin(a) * RX);
    withFrame(px, pz, -tang, () => {
      inst(M.sail, UB, 0, h / 2, 0, 11, h, 0.7, 0, 0, 0);
    });
  }
  patch(M.paving, x, z + 150, 240, 120, 0.3, 6);
  shapePatch(M.water, ellipsePts(x, z + 130, 70, 22, 32), 0.45, 8);
  reg('theater', x, z, 196, 136, 39.1);
  VIEWS.theater = [[x - 150, 90, z + 260], [x, 15, z]];
  excl(x - 110, z - 80, x + 120, z + 220);
}

// ================= 10 · Dezhou Sports Centre =================
{
  const x = 1110, z = -1690;
  // gymnasium: oval hall with a shell roof
  extrude(F.white, ellipsePts(x, z, 68, 50, 48), 0.3, 16);
  const dome = new THREE.SphereGeometry(1, 40, 14, 0, Math.PI * 2, 0, Math.PI / 2);
  dome.scale(70, 14, 52);
  pushGeo(M.steel, dome, x, 16.2, z);
  // national fitness centre
  box(F.white, x - 20, 0.3, z + 120, 150, 18, 60);
  // outdoor track and pitch
  const tx = 1350, tz = -1700;
  const outer = [], inner = [];
  for (let i = 0; i <= 40; i++) {
    const a = i / 40 * Math.PI;
    outer.push([tx + Math.cos(a) * 46, tz + 42 + Math.sin(a) * 46]);
  }
  for (let i = 0; i <= 40; i++) { const a = Math.PI + i / 40 * Math.PI; outer.push([tx + Math.cos(a) * 46, tz - 42 + Math.sin(a) * 46]); }
  shapePatch(M.track, outer, 0.3, 8);
  for (let i = 0; i <= 40; i++) { const a = i / 40 * Math.PI; inner.push([tx + Math.cos(a) * 36, tz + 42 + Math.sin(a) * 36]); }
  for (let i = 0; i <= 40; i++) { const a = Math.PI + i / 40 * Math.PI; inner.push([tx + Math.cos(a) * 36, tz - 42 + Math.sin(a) * 36]); }
  shapePatch(M.pitch, inner, 0.36, 8);
  for (const s of [-1, 1]) box(M.concrete, tx + s * 56, 0.3, tz, 10, 6, 110);
  reg('sports', x + 80, z + 30, 330, 280, 30);
  VIEWS.sports = [[x - 160, 190, z + 330], [x + 90, 0, z + 20]];
  excl(x - 110, z - 80, tx + 70, z + 170);
}

// ================= 11 · Changhe Park =================
{
  // lanterns along both lakeside paths (the park's Spring Festival light show)
  SCL.forEach((q, i) => { if (i % 1 === 0) for (const s of [-1, 1]) STREETLANTERNS.push([q.x + q.nx * s * 99, q.z + q.nz * s * 99]); });
  // arched footbridge
  const q = SCL[Math.round(SCL.length * 0.45)];
  for (let k = 0; k < 12; k++) {
    const t0 = k / 12, t1 = (k + 1) / 12;
    const P = t => V3(q.x + q.nx * (t - 0.5) * 200, 0.8 + Math.sin(t * Math.PI) * 9, q.z + q.nz * (t - 0.5) * 200);
    beam(M.white, P(t0), P(t1), 7, 0.9);
    for (const s of [-1, 1]) { const a = P(t0), b = P(t1); a.x += q.tx * s * 3.3; b.x += q.tx * s * 3.3; a.z += q.tz * s * 3.3; b.z += q.tz * s * 3.3; a.y += 1; b.y += 1; beam(M.steel, a, b, 0.2, 1); }
  }
  // lakeside pavilions
  for (const f of [0.2, 0.62, 0.85]) {
    const p = SCL[Math.round(SCL.length * f)], px = p.x + p.nx * 120, pz = p.z + p.nz * 120;
    for (const [dx, dz] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) cyl(M.lacquer, px + dx, 0.2, pz + dz, 0.25, 3.4, true);
    roof({ x: px, z: pz, y: 3.6, ex: 4.4, ez: 4.4, H: 2.4, type: 'cuanjian', tile: 'gray', finial: true });
  }
  reg('changhe', 1400, 310, 1800, 420, 12);
  VIEWS.changhe = [[1500, 700, 1600], [1400, 0, 300]];
  excl(330, 60, 2450, 560);
}

// ================= 12 · Outlet village and the 120 m Ferris wheel =================
const WHEEL = new THREE.Group();
{
  const x = 1880, z = -420;
  // outlet street: low gabled shops in pastel render
  const pastel = [0xe8d7c0, 0xd9c4c0, 0xc9d6d0, 0xe4dcc4, 0xcfd2dc];
  for (let i = 0; i < 16; i++) {
    const side = i % 2 ? 1 : -1, k = (i / 2) | 0;
    const bx = 1700 + k * 26, bz = -300 + side * 22;
    const m = std({ color: pickOf(pastel), roughness: 0.9 });
    box(m, bx, 0.3, bz, 22, 8, 14);
    prism(M.tileDark, bx, 8.3, bz, 22.6, 4, 15);
  }
  patch(M.paving, 1790, -300, 240, 30, 0.3, 4);
  // A-frame legs and hub; the wheel itself turns in 06-life
  const hubY = 64, R = 54;
  for (const s of [-1, 1]) {
    beam(M.steel, V3(x - 28, 0, z + s * 9), V3(x, hubY, z + s * 2.5), 1.8, 1.8);
    beam(M.steel, V3(x + 28, 0, z + s * 9), V3(x, hubY, z + s * 2.5), 1.8, 1.8);
  }
  box(M.concrete, x, 0, z, 70, 6, 26);
  box(M.glass, x, 0, z + 8, 30, 5, 8);
  const rimMat = M.neon;
  for (const s of [-1, 1]) {
    const t = new THREE.Mesh(new THREE.TorusGeometry(R, 0.7, 6, 96), rimMat); t.position.z = s * 2.5; WHEEL.add(t);
    const t2 = new THREE.Mesh(new THREE.TorusGeometry(R - 4, 0.35, 5, 96), M.steel); t2.position.z = s * 2.5; WHEEL.add(t2);
  }
  const spokeG = new THREE.BoxGeometry(R, 0.3, 0.3); spokeG.translate(R / 2, 0, 0);
  for (let i = 0; i < 30; i++) for (const s of [-1, 1]) { const sp = new THREE.Mesh(spokeG, M.steel); sp.rotation.z = i / 30 * Math.PI * 2; sp.position.z = s * 2.5; WHEEL.add(sp); }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 7, 16), M.steel); hub.rotation.x = Math.PI / 2; WHEEL.add(hub);
  WHEEL.position.set(x, hubY, z);
  WHEEL.userData = { R, n: 60 };
  WHEEL.traverse(o => { o.castShadow = true; });
  scene.add(WHEEL);
  const cabinMat = std({ color: 0xffffff, roughness: 0.4, emissive: 0xffffff, emissiveIntensity: 0 });
  const cabins = new THREE.InstancedMesh(new THREE.CapsuleGeometry(1.6, 1.6, 4, 8), cabinMat, 60);
  const cc = new THREE.Color();
  for (let i = 0; i < 60; i++) cabins.setColorAt(i, cc.setHSL(i / 60, 0.55, 0.62));
  cabins.castShadow = true;
  scene.add(cabins);
  WHEEL.userData.cabins = cabins; WHEEL.userData.cabinMat = cabinMat;
  reg('wheel', x, z, 120, 30, 120);
  VIEWS.wheel = [[x - 220, 110, z + 260], [x, 60, z]];
  reg('outlets', 1790, -300, 240, 70, 12);
  excl(1640, -470, 1960, -250);
}

// ================= 13 · Jianhe Wetland Park =================
{
  // reed beds (instanced below), timber boardwalks zig-zagging between the ponds, a viewing pavilion
  for (const k of ['wet1', 'wet2', 'wet3', 'wet4']) {
    const pts = LAKES[k];
    let cx = 0, cz = 0; for (const [x, z] of pts) { cx += x; cz += z; } cx /= pts.length; cz /= pts.length;
    for (let i = 0; i < pts.length; i += 1) {
      const [x, z] = pts[i];
      for (let j = 0; j < 3; j++) {
        const k2 = 1 + rr(-0.12, 0.25);
        REEDS.push([cx + (x - cx) * k2, cz + (z - cz) * k2, rr(5, 11), rr(1.8, 3)]);
      }
    }
  }
  let px = 2280, pz = -560;
  while (pz < 1460) {
    const nx = clamp(px + rr(-70, 70), 2230, 2690), nz = pz + rr(40, 80);
    beam(M.wood, V3(px, 1.4, pz), V3(nx, 1.4, nz), 3, 0.4);
    px = nx; pz = nz;
  }
  for (const [x, z] of [[2500, -120], [2350, 420], [2560, 900]]) {
    for (const [dx, dz] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) cyl(M.wood, x + dx, 0.2, z + dz, 0.25, 4, true);
    roof({ x, z, y: 4.2, ex: 4.6, ez: 4.6, H: 2.4, type: 'cuanjian', tile: 'dark', finial: true });
  }
  // wooden bird-watching tower
  box(M.wood, 2620, 0, 520, 8, 16, 8); box(M.wood, 2620, 16, 520, 11, 0.6, 11);
  roof({ x: 2620, z: 520, y: 19, ex: 6.4, ez: 6.4, H: 3, type: 'cuanjian', tile: 'dark' });
  for (let i = 0; i < 420; i++) {
    const x = rr(WETLAND.x0, WETLAND.x1), z = rr(WETLAND.z0, WETLAND.z1);
    if (obstacle(x, z) > 0 && distToSamples(SJ, x, z) < 40) continue;
    tree(rnd() < 0.5 ? 'willow' : 'round', x, z, rr(7, 12), rr(3, 4.5));
  }
  shapePatch(M.grass, [[WETLAND.x0, WETLAND.z0], [WETLAND.x1, WETLAND.z0], [WETLAND.x1, WETLAND.z1], [WETLAND.x0, WETLAND.z1]], 0.19, 16);
  reg('jianhe', 2460, 460, 520, 2100, 16);
  VIEWS.jianhe = [[2050, 600, 1600], [2460, 0, 400]];
  excl(WETLAND.x0 - 20, WETLAND.z0 - 20, WETLAND.x1 + 20, WETLAND.z1 + 20);
}

// ================= 14 · Sun-Moon Mansion (日月坛·微排大厦), China Solar Valley =================
{
  const cx = 3100, cz = -390, R = 150, Hn = 48, Hs = 14;
  const yAt = z => Hn - (Hn - Hs) * (z - cz) / R;      // roof plane falls toward the south, facing the sun
  const N = 48;
  const arc = [];
  for (let i = 0; i <= N; i++) { const a = (i / N) * Math.PI; arc.push([cx + Math.cos(a) * R, cz + Math.sin(a) * R]); }
  // curved south facade (glass bands, lit at night)
  {
    const P = [], idx = [];
    arc.forEach(([x, z]) => { P.push(x, 0.3, z, x, yAt(z), z); });
    for (let i = 0; i < N; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(idx); g.computeVertexNormals();
    if (g.attributes.normal.getZ(N) < 0) { for (let k = 0; k < idx.length; k += 3) { const t = idx[k + 1]; idx[k + 1] = idx[k + 2]; idx[k + 2] = t; } g.setIndex(idx); g.computeVertexNormals(); }
    pushGeo(F.white, g);
  }
  // roof: one tilted fan, white ribs converging on the north edge like the hour lines of a sundial
  {
    const P = [], idx = [];
    P.push(cx, Hn + 0.2, cz);
    arc.forEach(([x, z]) => P.push(x, yAt(z) + 0.2, z));
    for (let i = 1; i <= N; i++) idx.push(0, i + 1, i);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(idx); g.computeVertexNormals();
    if (g.attributes.normal.getY(0) < 0) { for (let k = 0; k < idx.length; k += 3) { const t = idx[k + 1]; idx[k + 1] = idx[k + 2]; idx[k + 2] = t; } g.setIndex(idx); g.computeVertexNormals(); }
    pushGeo(M.whiteMatte, g);
  }
  box(F.white, cx, 0.3, cz - 7, 2 * R, Hn, 14);
  const nrm = V3(0, 1, (Hn - Hs) / R).normalize();
  for (let i = 0; i <= 24; i++) {
    const a = (i / 24) * Math.PI, ex = cx + Math.cos(a) * R, ez = cz + Math.sin(a) * R;
    beam(M.white, V3(cx, Hn + 0.9, cz), V3(ex, yAt(ez) + 0.9, ez), 1.4, 1.6);
    if (i < 24) {
      const am = ((i + 0.5) / 24) * Math.PI, dir = V3(Math.cos(am), 0, Math.sin(am));
      for (let r = 22; r < R - 6; r += 7.5) {
        const px = cx + dir.x * r, pz = cz + dir.z * r;
        const u = V3(dir.x, -(Hn - Hs) / R * dir.z, dir.z).normalize();
        const wdt = 2 * r * Math.sin(Math.PI / 48) - 1.6;
        planeBox(M.solar, V3(px, yAt(pz) + 0.55, pz), u, nrm, 6.2, 0.25, Math.max(1, wdt));
      }
    }
  }
  // gnomon: a white fin whose sloping edge rises north at Dezhou's latitude, 37.4°
  {
    const L = 56, zb = cz + L, yb = yAt(zb) + 0.5, top = yb + L * Math.tan(37.4 * Math.PI / 180);
    const s = new THREE.Shape([new THREE.Vector2(0, Hn), new THREE.Vector2(L, yb), new THREE.Vector2(0, top)]);
    const g = new THREE.ExtrudeGeometry(s, { depth: 3, bevelEnabled: false });
    g.rotateY(-Math.PI / 2); g.translate(1.5, 0, 0);
    pushGeo(M.white, g, cx, 0, cz);
    reg('sunmoon', cx, cz + 60, 2 * R + 100, R + 140, top);
  }
  // crescent wings east and west: the 月 to the fan's 日
  for (const side of [-1, 1]) {
    const pts = [];
    const a0 = side > 0 ? -0.55 : Math.PI - 0.7, a1 = side > 0 ? 0.7 : Math.PI + 0.55;
    for (let i = 0; i <= 20; i++) { const a = a0 + (a1 - a0) * i / 20; pts.push([cx + Math.cos(a) * (R + 58), cz + Math.sin(a) * (R + 58) * 0.9]); }
    for (let i = 20; i >= 0; i--) { const a = a0 + (a1 - a0) * i / 20; pts.push([cx + Math.cos(a) * (R + 28), cz + Math.sin(a) * (R + 28) * 0.9]); }
    extrude(F.white, pts, 0.3, 26);
    extrude(M.whiteMatte, pts, 26.3, 1.2);
    for (let i = 2; i < 19; i += 3) { const a = a0 + (a1 - a0) * i / 20; for (let k = -1; k <= 1; k++) planeBox(M.solar, V3(cx + Math.cos(a) * (R + 43 + k * 9), 27.9, cz + Math.sin(a) * (R + 43 + k * 9) * 0.9), V3(Math.cos(a), 0, Math.sin(a)), V3(0, 1, 0), 6, 0.2, 10); }
  }
  // north block: the Micro-E hotel
  box(F.white, cx, 0.3, cz - 60, 190, 38, 40);
  for (let x = -84; x <= 84; x += 8) planeBox(M.solar, V3(cx + x, 38.6, cz - 60), V3(1, 0, 0), V3(0, 1, 0), 5, 0.2, 30);
  // forecourt, mirror pool and flagpoles
  patch(M.paving, cx, cz + R + 110, 520, 200, 0.3, 6);
  for (let x = -120; x <= 120; x += 30) { cyl(M.steel, cx + x, 0.3, cz + R + 185, 0.15, 18, true); box(M.lantern, cx + x + 1.2, 15, cz + R + 185, 2.4, 1.6, 0.05); }
  VIEWS.sunmoon = [[cx - 260, 230, cz + 470], [cx, 30, cz]];
  excl(cx - R - 80, cz - 100, cx + R + 80, cz + R + 220);
}

// ================= 15 · Solar Valley: the solar-lit boulevard and the solar museum =================
{
  const z = 100, x0 = 2780, x1 = 3700;
  const g = new THREE.PlaneGeometry(x1 - x0, 36); g.rotateX(-Math.PI / 2);
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * (x1 - x0) / 24);
  pushGeo(M.roadMain, g, (x0 + x1) / 2, 0.36, z);
  for (let x = x0 + 10; x < x1; x += 22) for (const s of [-1, 1]) {
    const lz = z + s * 21;
    cyl(M.steel, x, 0.3, lz, 0.18, 11, true);
    planeBox(M.solar, V3(x, 11.8, lz), V3(1, 0, 0), V3(0, 1, s * 0.6).normalize(), 2.4, 0.12, 1.8);
    box(M.lampGlow, x, 10.2, lz - s * 1.4, 0.7, 0.3, 2.2);
    box(M.steel, x, 10.4, lz - s * 0.7, 0.2, 0.2, 1.6);
    tree('round', x + 11, z + s * 30, 8, 3);
  }
  // solar energy museum: a low hall under a single sloping photovoltaic roof
  const mx = 3180, mz = 330;
  box(F.office, mx, 0.3, mz, 150, 16, 70);
  const nrm = V3(0, 1, 0.35).normalize();
  for (let x = -70; x <= 70; x += 7) for (let zz = -32; zz <= 32; zz += 7) planeBox(M.solar, V3(mx + x, 18.5 - zz * 0.35, mz + zz), V3(1, 0, 0), nrm, 6.6, 0.25, 6.6);
  for (const [dx, dz] of [[-72, -32], [72, -32]]) box(M.steel, mx + dx, 16.3, mz + dz, 1, 13, 1);
  reg('solaravenue', (x0 + x1) / 2, z, x1 - x0, 60, 14);
  VIEWS.solaravenue = [[3050, 60, 260], [3350, 6, 100]];
  reg('solarmuseum', mx, mz, 150, 70, 30);
  excl(x0, z - 40, x1, z + 40);
  excl(mx - 85, mz - 45, mx + 85, mz + 45);
}

// ================= 16 · Dezhou East Station (Beijing–Shanghai HSR, opened 2011) =================
{
  const x = GEO.hsrX, z = -100;
  // station deck: five island platforms over thirteen tracks (simplified to the deck width here)
  box(M.concrete, x, 11.8, z, 96, 2.2, 520);
  const g = new THREE.PlaneGeometry(520, 94); g.rotateX(-Math.PI / 2); g.rotateY(Math.PI / 2);
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 520 / 12, uv.getY(i) * 7);
  pushGeo(M.rail, g, x, 14.05, z);
  for (let z0 = z - 240; z0 <= z + 240; z0 += 30) for (const dx of [-38, 38]) box(M.concrete, x + dx, 0, z0, 8, 11.8, 5);
  for (const dx of [-36, -18, 0, 18, 36]) {
    box(M.concrete, x + dx, 14, z, 7, 1.2, 440);
    for (let zz = -200; zz <= 200; zz += 16) cyl(M.white, x + dx, 15.2, z + zz, 0.28, 7, true);
    box(M.white, x + dx, 22.2, z, 10.5, 0.5, 420);
  }
  // lineside station building west of the tracks: 29.7 m high
  const bx = x - 118;
  box(F.office, bx, 0.3, z, 80, 22, 210);
  box(M.glass, bx - 41, 0.3, z, 2, 22, 170);
  for (let k = -9; k <= 9; k++) box(M.white, bx - 43, 0.3, z + k * 9.5, 1.2, 25, 1.6);
  // gently curved roof sweeping out over the forecourt
  const roofG = new THREE.CylinderGeometry(260, 260, 240, 48, 1, true, Math.PI - 0.26, 0.52);
  roofG.rotateX(Math.PI / 2); roofG.translate(0, 29.7 - 260, 0);
  pushGeo(M.whiteDS, roofG, bx - 6, 0, z);
  box(M.white, bx + 50, 14, z, 30, 10, 210);             // link to the platforms
  signBoard('德州东站', bx - 45.2, 16.5, z, 52, 8, -Math.PI / 2, { bg: '#f1f1ec', fg: '#c0261c', glow: '#ff4a36', size: 112, w: 1024, h: 160, base: 0.6 });
  // forecourt, parking and bus bays
  patch(M.paving, bx - 110, z, 130, 300, 0.3, 6);
  for (let r = 0; r < 6; r++) for (let c = 0; c < 18; c++) PARKED.push([bx - 150 + r * 8, z - 110 + c * 5.2 + (r > 2 ? 130 : 0), rnd()]);
  box(M.white, bx - 65, 4.5, z + 110, 16, 0.4, 60);
  for (let i = 0; i < 5; i++) cyl(M.steel, bx - 65, 0.3, z + 85 + i * 12, 0.2, 4.2, true);
  reg('eaststation', bx + 40, z, 260, 520, 29.7);
  VIEWS.eaststation = [[x - 480, 180, z + 460], [x - 60, 12, z]];
  excl(bx - 200, z - 480, x + 60, z + 420);
  LINE_LABELS.push(['京沪高铁', 'Beijing–Shanghai HSR', GEO.hsrX, 24, 1500]);
  LINE_LABELS.push(['京台高速', 'G3 Expressway', GEO.g3X, 16, -1600]);
}

// ================= 17 · Tomb of the King of Sulu (苏禄王墓), Beiying village =================
{
  const x = -1750, z = -2600;           // tomb mound at the north; spirit way runs south
  const wallMat = std({ color: 0xa65a42, roughness: 0.95 });
  const W = 96, Z0 = z - 60, Z1 = z + 250;
  patch(M.grass, x, (Z0 + Z1) / 2, W - 4, Z1 - Z0 - 4, 0.25, 12);
  for (const [a, b] of [[[x - W / 2, Z0], [x + W / 2, Z0]], [[x - W / 2, Z1], [x - 8, Z1]], [[x + 8, Z1], [x + W / 2, Z1]], [[x - W / 2, Z0], [x - W / 2, Z1]], [[x + W / 2, Z0], [x + W / 2, Z1]]]) {
    const A = V3(a[0], 1.6, a[1]), B = V3(b[0], 1.6, b[1]);
    beam(wallMat, V3(a[0], 0, a[1]), V3(b[0], 0, b[1]), 1.2, 3.4, 1.7);
    beam(M.tileGray, V3(a[0], 3.4, a[1]), V3(b[0], 3.4, b[1]), 1.9, 0.5, 0.25);
    A; B;
  }
  // stone terrace 30 × 37.7 m; round mound 16 m across, 4 m high, over a 0.8 m stone guard wall
  box(M.stone, x, 0.25, z, 30, 1.4, 37.7);
  cyl(M.stoneDark, x, 1.65, z, 8, 0.8);
  inst(M.mound, US, x, 2.45, z, 16, 6.4, 16);
  inst(M.mound, UCONE, x, 5.0, z, 3, 1.4, 3);
  // queen and princes, buried east of the king
  for (const [dx, dz, r] of [[40, -6, 5], [40, 14, 4], [54, 4, 4]]) { cyl(M.stoneDark, x + dx, 0.25, z + dz, r, 0.6); inst(M.mound, US, x + dx, 0.85, z + dz, 2 * r, 3.6, 2 * r); }
  // Hall of Imperial Favour (陵恩殿) with side halls
  hall(x, z + 55, 22, 12, 5.2, { base: 1.2, H: 4, type: 'xieshan', tile: 'gray', wall: M.lacquer });
  hall(x - 26, z + 70, 14, 9, 4, { base: 0.8, H: 3, ry: Math.PI / 2, tile: 'gray', wall: M.lacquer });
  hall(x + 26, z + 70, 14, 9, 4, { base: 0.8, H: 3, ry: -Math.PI / 2, tile: 'gray', wall: M.lacquer });
  // Imperial Stele Pavilion: the Yongle Emperor wrote the epitaph himself
  box(M.lacquer, x, 1, z + 100, 11, 7, 11);
  box(M.stone, x, 0.25, z + 100, 14, 0.8, 14);
  roof({ x, z: z + 100, y: 8, ex: 7.4, ez: 7.4, H: 4.2, type: 'xieshan', tile: 'yellow', beasts: 3, chiwen: true });
  // spirit way: a pair of hexagonal columns, then six pairs of stone figures
  const kinds = ['pillar', 'tiger', 'lion', 'horse', 'sheep', 'human', 'human'];
  kinds.forEach((k, i) => { for (const s of [-1, 1]) stoneFig(x + s * 8, z + 128 + i * 15, k, 0); });
  patch(M.stone, x, z + 170, 6, 150, 0.32, 3);
  // stone memorial arch at the gate
  for (const dx of [-6, -2, 2, 6]) box(M.stone, x + dx, 0.25, Z1 - 12, 1, 6.5, 1);
  box(M.stone, x, 6.2, Z1 - 12, 14, 1, 1.4);
  roof({ x, z: Z1 - 12, y: 7.2, ex: 7.8, ez: 1.6, H: 1.1, type: 'wudian', tile: 'gray', chiwen: false });
  // the mosque west of the spirit way, used by the king's descendants
  hall(x - 30, z + 150, 16, 12, 5, { base: 1, H: 3.6, type: 'xieshan', tile: 'green', ry: Math.PI / 2, wall: M.plaster });
  box(M.plaster, x - 30, 0, z + 190, 5, 11, 5);
  roof({ x: x - 30, z: z + 190, y: 11, ex: 3.4, ez: 3.4, H: 2.6, type: 'cuanjian', tile: 'green', finial: true });
  // cypresses
  for (let zz = Z0 + 10; zz < Z1 - 20; zz += 9) for (const s of [-1, 1]) { if (zz > z - 25 && zz < z + 25 && Math.abs(s) === 1 && rnd() < 0.3) continue; tree('cypress', x + s * rr(18, 42), zz, rr(8, 12), rr(1.6, 2.2)); }
  for (let i = 0; i < 40; i++) tree('cypress', x + rr(-44, 44), z + rr(-55, -25), rr(8, 12), rr(1.6, 2.2));
  reg('sulu', x, z + 30, 110, 190, 12);
  VIEWS.sulu = [[x + 150, 110, z + 330], [x, 2, z + 60]];
  excl(x - W / 2 - 20, Z0 - 20, x + W / 2 + 20, Z1 + 40);
}
