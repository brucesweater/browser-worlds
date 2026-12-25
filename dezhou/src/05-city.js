
// ================= procedural city =================
// Zones: old garrison-city core (low-rise), central Decheng (mid-rise slabs), the CBD by the Chahe,
// Tianqu New Area (high-rise estates), Solar Valley factories and housing, and the HSR new town.
function zoneAt(x, z) {
  if (OLDCITY.length && pointInPoly(OLDCITY, x, z)) return 'old';
  if (x > 3880 && x < 4960 && z > -780 && z < 660) return 'hsr';
  if (x < canalXAt(z) + 40 || x > 3700 || z < -2150 || z > 2050) return null;
  if (x > -120 && x < 250 && z > -850 && z < 480) return 'cbd';
  if (x > 2700) return z < -760 ? 'industry' : z > 480 ? 'solarres' : 'solarpark';
  if (x > 1500 && z < -1380) return 'industry';
  if (x > 700) return 'tianqu';
  return 'center';
}
function nearWater(x, z) {
  if (x < -2200 && distToSamples(SC, x, z) < 104) return true;
  if (x > 60 && x < 720 && distToSamples(SCH, x, z) < 128) return true;
  if (x > 2250 && x < 2750 && distToSamples(SJ, x, z) < 96) return true;
  if (z > 1300 && z < 1850 && x < 420 && distToSamples(SSW, x, z) < 44) return true;
  if (Math.abs(x - GEO.railX) < 34) return true;
  if (x < -2100 && x > -4700 && z > 100 && z < 1100 && distToSamples(SSD, x, z) < 24) return true;
  if (Math.abs(x - GEO.g3X) < 30 || Math.abs(x - GEO.hsrX) < 16) return true;
  return false;
}
const inExcl = (x, z) => EXCL.some(([a, b, c, d]) => x > a && x < c && z > b && z < d);
function rectFree(x, z, w, d) {
  const hw = w / 2, hd = d / 2;
  for (const [px, pz] of [[x, z], [x - hw, z - hd], [x + hw, z - hd], [x - hw, z + hd], [x + hw, z + hd]]) {
    if (inExcl(px, pz) || nearWater(px, pz) || obstacle(px, pz) > 0) return false;
  }
  return true;
}

const BATCH = { resi: [], office: [], low: [], shed: [], shop: [] };
const HEATERS = [], PV = [], ROOFBOX = [];
const addB = (kind, x, y0, z, w, h, d, ry, col) => BATCH[kind].push([x, y0, z, w, h, d, ry, col]);
const COL = {
  resi: [0xe7dccb, 0xd8d2c6, 0xe9e2d6, 0xcfc6b8, 0xdcd5cc, 0xe2cfbd, 0xc9d0d3, 0xd9c7b1, 0xeae6de],
  office: [0x9fb0bc, 0xb8c2c8, 0x8fa3ad, 0xc4c8c9, 0xa8b4b0],
  low: [0xb9aa98, 0xa89c8e, 0xc8bca8, 0x9d8f80, 0xd0c4b0, 0xbfb3a3],
  shed: [0xd4d7d8, 0xbfc9d0, 0xa9b7c2, 0xc9ccc6],
  shop: [0xdcd6cc, 0xc9c2b6, 0xb7c0c4],
};

function heaterRow(x, y, z, len, depth) {
  // evacuated-tube heaters in rows facing south, as on nearly every mid-rise roof in Dezhou
  const nx = Math.max(1, Math.floor((len - 4) / 3.2)), nz = Math.max(1, Math.floor((depth - 3) / 4.4));
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    if (rnd() < 0.4) continue;
    HEATERS.push([x - len / 2 + 2.8 + i * 3.2, y, z - depth / 2 + 2.6 + j * 4.4]);
  }
}
function residentialBlock(x0, z0, x1, z1, fMin, fMax, lenR, dep, heaterMax) {
  const floors0 = fMin + ((rnd() * (fMax - fMin + 1)) | 0);
  const h0 = floors0 * 2.9 + 1;
  const gap = clamp(h0 * 0.9, 18, 70);             // sunlight spacing between rows (日照间距)
  for (let z = z0 + dep / 2 + 4; z < z1 - dep / 2 - 2; z += dep + gap) {
    let x = x0 + 6;
    while (x < x1 - 20) {
      const len = Math.min(rr(lenR[0], lenR[1]), x1 - 6 - x);
      if (len < 18) break;
      const cx = x + len / 2, fl = Math.max(fMin, floors0 + ((rnd() * 3) | 0) - 1), h = fl * 2.9 + 1;
      if (rectFree(cx, z, len, dep)) {
        addB('resi', cx, 0.2, z, len, h, dep, 0, pickOf(COL.resi));
        if (fl <= heaterMax) heaterRow(cx, h + 0.2, z, len, dep);
        else { ROOFBOX.push([cx - len * 0.22, h + 0.2, z, 7, 3.4, 6]); ROOFBOX.push([cx + len * 0.22, h + 0.2, z, 7, 3.4, 6]); }
        tree('round', cx + rr(-len / 2, len / 2), z + dep / 2 + gap * 0.5, rr(7, 10), rr(3, 4));
        if (rnd() < 0.6) tree('round', cx + rr(-len / 2, len / 2), z + dep / 2 + gap * 0.35, rr(6, 9), rr(2.6, 3.6));
      }
      x += len + rr(10, 20);
    }
  }
}
function towerBlock(x0, z0, x1, z1) {
  const n = 1 + ((rnd() * 3) | 0);
  const podH = rr(8, 18);
  const pw = x1 - x0 - 12, pd = z1 - z0 - 12;
  if (rectFree((x0 + x1) / 2, (z0 + z1) / 2, pw * 0.8, pd * 0.8)) addB('shop', (x0 + x1) / 2, 0.2, (z0 + z1) / 2, pw * 0.85, podH, pd * 0.85, 0, pickOf(COL.shop));
  for (let i = 0; i < n; i++) {
    const w = rr(28, 44), d = rr(28, 40), h = rr(60, 150);
    const x = rr(x0 + w / 2 + 6, x1 - w / 2 - 6), z = rr(z0 + d / 2 + 6, z1 - d / 2 - 6);
    if (!rectFree(x, z, w, d)) continue;
    addB('office', x, podH, z, w, h, d, 0, pickOf(COL.office));
    addB('office', x, podH + h, z, w * 0.8, rr(4, 9), d * 0.8, 0, pickOf(COL.office));
    ROOFBOX.push([x, podH + h + 6, z, 3, rr(6, 14), 3]);
  }
}
function oldBlock(x0, z0, x1, z1) {
  // dense perimeter blocks of 3–7 storeys, heaters on almost every roof
  for (let x = x0 + 4; x < x1 - 10;) {
    const w = rr(14, 30), d = rr(12, 16), fl = 3 + ((rnd() * 5) | 0), h = fl * 3.1 + 0.6;
    for (const [z, rot] of [[z0 + d / 2 + 3, 0], [z1 - d / 2 - 3, 0]]) {
      if (rectFree(x + w / 2, z, w, d)) { addB('low', x + w / 2, 0.2, z, w, h, d, rot, pickOf(COL.low)); heaterRow(x + w / 2, h + 0.2, z, w, d); }
    }
    x += w + rr(2, 8);
  }
  for (let z = z0 + 26; z < z1 - 26;) {
    const w = rr(12, 16), d = rr(14, 28), fl = 3 + ((rnd() * 4) | 0), h = fl * 3.1 + 0.6;
    for (const x of [x0 + w / 2 + 3, x1 - w / 2 - 3]) if (rectFree(x, z + d / 2, w, d)) { addB('low', x, 0.2, z + d / 2, w, h, d, 0, pickOf(COL.low)); heaterRow(x, h + 0.2, z + d / 2, w, d); }
    z += d + rr(2, 8);
  }
  if (rnd() < 0.7 && x1 - x0 > 80 && z1 - z0 > 80) residentialBlock(x0 + 30, z0 + 30, x1 - 30, z1 - 30, 4, 6, [30, 50], 11, 7);
}
function shedBlock(x0, z0, x1, z1) {
  for (let z = z0 + 10; z < z1 - 30;) {
    const d = rr(40, 80);
    for (let x = x0 + 8; x < x1 - 30;) {
      const w = Math.min(rr(60, 160), x1 - 8 - x); if (w < 30) break;
      const h = rr(9, 16), cx = x + w / 2, cz = z + d / 2;
      if (rectFree(cx, cz, w, d)) {
        addB('shed', cx, 0.2, cz, w, h, d, 0, pickOf(COL.shed));
        if (rnd() < 0.55) for (let px = -w / 2 + 5; px < w / 2 - 4; px += 6) PV.push([cx + px, h + 0.2, cz, 5, d - 6]);
        if (rnd() < 0.12) ROOFBOX.push([cx + w * 0.35, h + 0.2, cz, 2.4, rr(20, 36), 2.4]);
      }
      x += w + rr(10, 24);
    }
    z += d + rr(16, 30);
  }
}
function schoolBlock(x0, z0, x1, z1) {
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  if (!rectFree(cx, cz, 140, 110)) return false;
  const pts = [], pin = [];
  for (let i = 0; i <= 24; i++) { const a = i / 24 * Math.PI; pts.push([cx + 20 + Math.cos(a) * 32, cz + 30 + Math.sin(a) * 32]); pin.push([cx + 20 + Math.cos(a) * 24, cz + 30 + Math.sin(a) * 24]); }
  for (let i = 0; i <= 24; i++) { const a = Math.PI + i / 24 * Math.PI; pts.push([cx + 20 + Math.cos(a) * 32, cz - 30 + Math.sin(a) * 32]); pin.push([cx + 20 + Math.cos(a) * 24, cz - 30 + Math.sin(a) * 24]); }
  shapePatch(M.track, pts, 0.3, 8); shapePatch(M.pitch, pin, 0.34, 8);
  addB('resi', cx - 50, 0.2, cz - 20, 20, 17, 70, 0, 0xe9e2d6);
  addB('resi', cx - 50, 0.2, cz + 35, 40, 13, 16, 0, 0xe2cfbd);
  heaterRow(cx - 50, 17.2, cz - 20, 20, 60);
  return true;
}

// Solar Valley lawns with low demonstration buildings wearing solar roofs
function solarDemoBlock(x0, z0, x1, z1) {
  if (rectFree((x0 + x1) / 2, (z0 + z1) / 2, 20, 20)) patch(M.grass, (x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, 0.2, 16);
  for (let x = x0 + 30; x < x1 - 30; x += rr(60, 90)) for (let z = z0 + 30; z < z1 - 30; z += rr(60, 90)) {
    const w = rr(22, 40), d = rr(16, 26), h = rr(8, 14);
    if (!rectFree(x, z, w + 10, d + 10)) { if (rnd() < 0.5) tree('round', x, z, rr(7, 10), rr(3, 4)); continue; }
    addB('resi', x, 0.2, z, w, h, d, 0, 0xeeeeea);
    for (let px = -w / 2 + 3; px < w / 2 - 2; px += 4.4) PV.push([x + px, h + 0.2, z, 3.8, d - 3]);
    for (let k = 0; k < 4; k++) tree('round', x + rr(-w, w), z + d / 2 + rr(8, 20), rr(7, 10), rr(3, 4));
  }
}

// block grid from the arterial roads
{
  const xs = [{ c: -2740, w: 0 }, ...ROADS.filter(r => r.ax === 'z' && r.a0 <= -2100).map(r => ({ c: r.c, w: r.w })), { c: 3700, w: 0 }].sort((a, b) => a.c - b.c);
  const zs = [{ c: -2150, w: 0 }, ...ROADS.filter(r => r.ax === 'x').map(r => ({ c: r.c, w: r.w })), { c: 2050, w: 0 }].sort((a, b) => a.c - b.c);
  const cells = [];
  for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < zs.length - 1; j++) cells.push([xs[i].c + xs[i].w / 2 + 6, zs[j].c + zs[j].w / 2 + 6, xs[i + 1].c - xs[i + 1].w / 2 - 6, zs[j + 1].c - zs[j + 1].w / 2 - 6]);
  // the HSR new town has its own small grid
  for (const [a, b] of [[3900, 4280], [4320, 4686], [4714, 4950]]) for (const [c, d] of [[-760, -120], [-80, 640]]) cells.push([a + 6, c + 6, b - 6, d - 6]);
  for (const [bx0, bz0, bx1, bz1] of cells) {
    if (bx1 - bx0 < 40 || bz1 - bz0 < 40) continue;
    const nx = Math.max(1, Math.round((bx1 - bx0) / 230)), nz = Math.max(1, Math.round((bz1 - bz0) / 210));
    const sw = (bx1 - bx0) / nx, sd = (bz1 - bz0) / nz;
    const zc = zoneAt((bx0 + bx1) / 2, (bz0 + bz1) / 2);
    if (!zc) continue;
    // local streets
    for (let i = 1; i < nx; i++) { const x = bx0 + i * sw; if (rectFree(x, (bz0 + bz1) / 2, 4, (bz1 - bz0) * 0.5)) patch(M.asphalt, x, (bz0 + bz1) / 2, 12, bz1 - bz0 + 12, 0.33, 12); }
    for (let j = 1; j < nz; j++) { const z = bz0 + j * sd; if (rectFree((bx0 + bx1) / 2, z, (bx1 - bx0) * 0.5, 4)) patch(M.asphalt, (bx0 + bx1) / 2, z, bx1 - bx0 + 12, 12, 0.33, 12); }
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const x0 = bx0 + i * sw + (i ? 6 : 0), x1 = bx0 + (i + 1) * sw - (i < nx - 1 ? 6 : 0);
      const z0 = bz0 + j * sd + (j ? 6 : 0), z1 = bz0 + (j + 1) * sd - (j < nz - 1 ? 6 : 0);
      const zone = zoneAt((x0 + x1) / 2, (z0 + z1) / 2);
      if (!zone) continue;
      if (inExcl((x0 + x1) / 2, (z0 + z1) / 2) && inExcl(x0 + 10, z0 + 10) && inExcl(x1 - 10, z1 - 10)) continue;
      const r = rnd();
      if ((zone === 'center' || zone === 'tianqu' || zone === 'solarres') && r < 0.07 && schoolBlock(x0, z0, x1, z1)) continue;
      if (zone === 'center' && r < 0.12) { patch(M.grass, (x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, 0.2, 16); for (let k = 0; k < 30; k++) tree('round', rr(x0, x1), rr(z0, z1), rr(7, 11), rr(3, 4.5)); continue; }
      switch (zone) {
        case 'old': oldBlock(x0, z0, x1, z1); break;
        case 'center':
          if (r < 0.3) residentialBlock(x0, z0, x1, z1, 5, 7, [40, 70], 12, 7);
          else if (r < 0.62) residentialBlock(x0, z0, x1, z1, 6, 11, [40, 64], 13, 11);
          else if (r < 0.82) residentialBlock(x0, z0, x1, z1, 16, 26, [30, 44], 15, 0);
          else { towerBlock(x0, z0, x1, z1); }
          break;
        case 'cbd': towerBlock(x0, z0, x1, z1); break;
        case 'tianqu':
          if (r < 0.72) residentialBlock(x0, z0, x1, z1, 18, 33, [32, 48], 15, 0);
          else if (r < 0.88) residentialBlock(x0, z0, x1, z1, 11, 17, [40, 60], 14, 0);
          else towerBlock(x0, z0, x1, z1);
          break;
        case 'solarres': residentialBlock(x0, z0, x1, z1, 6, 18, [36, 56], 13, 18); break;
        case 'industry': shedBlock(x0, z0, x1, z1); break;
        case 'solarpark': solarDemoBlock(x0, z0, x1, z1); break;
        case 'hsr': if (r < 0.45) towerBlock(x0, z0, x1, z1); else if (r < 0.8) residentialBlock(x0, z0, x1, z1, 18, 30, [34, 46], 15, 0); break;
      }
      // commercial frontage along arterials in the older districts
      if (zone === 'center' || zone === 'old') {
        for (let x = x0 + 8; x < x1 - 20; x += rr(26, 40)) {
          const w = rr(18, 30);
          if (z0 === bz0 && rectFree(x + w / 2, z0 + 8, w, 12)) addB('shop', x + w / 2, 0.2, z0 + 8, w, rr(5, 10), 12, 0, pickOf(COL.shop));
        }
      }
    }
  }
}

// ================= villages: courtyard farmhouses, every roof with a heater =================
const FARM = { body: [], roof: [], wall: [] };
for (const [vx, vz, R, name] of VILLAGES) {
  const lotW = 20, lotD = 24;
  for (let x = vx - R; x < vx + R; x += lotW) for (let z = vz - R; z < vz + R; z += lotD) {
    const dx = x - vx, dz = z - vz;
    if (Math.hypot(dx, dz * 1.2) > R * (0.8 + 0.2 * Math.sin(Math.atan2(dz, dx) * 3 + vx))) continue;
    if ((Math.round((x - vx) / lotW) % 6) === 0) continue;               // lanes
    if (rnd() < 0.1) { tree('round', x + 10, z + 12, rr(8, 12), rr(3.4, 4.6)); continue; }
    if (inExcl(x + 10, z + 12) || nearWater(x + 10, z + 12) || obstacle(x + 10, z + 12) > 0) continue;
    const hx = x + lotW / 2, hz = z + 5;
    FARM.body.push([hx, hz, 14, 6.5, 3.6]);
    FARM.roof.push([hx, hz, 14.8, 7.6, 1.8, rnd() < 0.55 ? 0x9a4b38 : 0x6d7075]);
    FARM.wall.push([hx, z + lotD - 1.5, lotW - 1, 0.35, 2.2]);
    FARM.wall.push([x + 0.8, z + lotD / 2 + 2, 0.35, lotD - 6, 2.2]);
    if (rnd() < 0.5) FARM.body.push([x + lotW - 4, z + 15, 5, 7, 2.8]);
    if (rnd() < 0.85) HEATERS.push([hx + rr(-4, 4), 5.6, hz]);
    if (rnd() < 0.3) tree(rnd() < 0.5 ? 'poplar' : 'round', x + rr(2, 18), z + rr(12, 22), rr(9, 16), rr(2.6, 4));
  }
  for (let k = 0; k < R / 6; k++) { const a = rnd() * 6.28; tree('poplar', vx + Math.cos(a) * (R + rr(10, 40)), vz + Math.sin(a) * (R + rr(10, 40)), rr(16, 22), rr(2.3, 3)); }
}

// ================= instancing =================
{
  const o = new THREE.Object3D(), c = new THREE.Color();
  for (const [kind, list] of Object.entries(BATCH)) {
    if (!list.length) continue;
    const mesh = new THREE.InstancedMesh(UB, F[kind], list.length);
    list.forEach(([x, y0, z, w, h, d, ry, col], i) => {
      o.position.set(x, y0 + h / 2, z); o.rotation.set(0, ry, 0); o.scale.set(w, h, d); o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix); mesh.setColorAt(i, c.setHex(col).multiplyScalar(0.94 + rnd() * 0.1));
    });
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
  }
  // rooftop machine rooms and chimneys
  const rb = new THREE.InstancedMesh(UB, M.concrete, ROOFBOX.length);
  ROOFBOX.forEach(([x, y, z, w, h, d], i) => { o.position.set(x, y + h / 2, z); o.rotation.set(0, 0, 0); o.scale.set(w, h, d); o.updateMatrix(); rb.setMatrixAt(i, o.matrix); });
  rb.castShadow = true; scene.add(rb);
  // solar water heaters: tilted tube panel + horizontal tank
  const n = HEATERS.length;
  const panels = new THREE.InstancedMesh(UB, M.tubes, n), tanks = new THREE.InstancedMesh(UC6, M.tank, n);
  HEATERS.forEach(([x, y, z], i) => {
    o.position.set(x, y + 0.75, z + 0.25); o.rotation.set(-0.62, 0, 0); o.scale.set(2.1, 0.08, 1.9); o.updateMatrix(); panels.setMatrixAt(i, o.matrix);
    o.position.set(x, y + 1.45, z - 0.45); o.rotation.set(0, 0, Math.PI / 2); o.scale.set(0.45, 2.2, 0.45); o.updateMatrix(); tanks.setMatrixAt(i, o.matrix);
  });
  panels.receiveShadow = tanks.receiveShadow = true;
  scene.add(panels, tanks);
  // photovoltaic strips on factory roofs, tilted south
  const pv = new THREE.InstancedMesh(UB, M.solar, PV.length);
  PV.forEach(([x, y, z, w, d], i) => { o.position.set(x, y + 0.8, z); o.rotation.set(-0.3, 0, 0); o.scale.set(w, 0.12, d); o.updateMatrix(); pv.setMatrixAt(i, o.matrix); });
  scene.add(pv);
  // farmhouses
  const tileW = std({ color: 0xffffff, map: tileTex, roughness: 0.8 });
  const fb = new THREE.InstancedMesh(UB, F.low, FARM.body.length);
  FARM.body.forEach(([x, z, w, d, h], i) => { o.position.set(x, 0.1 + h / 2, z); o.rotation.set(0, 0, 0); o.scale.set(w, h, d); o.updateMatrix(); fb.setMatrixAt(i, o.matrix); fb.setColorAt(i, c.setHex(rnd() < 0.5 ? 0xd8d0c2 : 0xb7aa98)); });
  const fr = new THREE.InstancedMesh(UP, tileW, FARM.roof.length);
  FARM.roof.forEach(([x, z, w, d, h, col], i) => { o.position.set(x, 3.7, z); o.rotation.set(0, 0, 0); o.scale.set(w, h, d); o.updateMatrix(); fr.setMatrixAt(i, o.matrix); fr.setColorAt(i, c.setHex(col)); });
  const fw = new THREE.InstancedMesh(UB, M.brick, FARM.wall.length);
  FARM.wall.forEach(([x, z, w, d, h], i) => { o.position.set(x, h / 2, z); o.rotation.set(0, 0, 0); o.scale.set(w, h, d); o.updateMatrix(); fw.setMatrixAt(i, o.matrix); });
  for (const m of [fb, fr, fw]) { m.castShadow = m.receiveShadow = true; scene.add(m); }
  // street lamps
  const L = STREETLAMPS.length;
  const poles = new THREE.InstancedMesh(UC6, M.darkSteel, L), heads = new THREE.InstancedMesh(UB, M.lampGlow, L);
  STREETLAMPS.forEach(([x, z, ry, side], i) => {
    o.position.set(x, 5, z); o.rotation.set(0, 0, 0); o.scale.set(0.3, 10, 0.3); o.updateMatrix(); poles.setMatrixAt(i, o.matrix);
    const dx = ry ? -side * 2 : 0, dz = ry ? 0 : -side * 2;
    o.position.set(x + dx, 10, z + dz); o.scale.set(ry ? 3 : 0.7, 0.3, ry ? 0.7 : 3); o.updateMatrix(); heads.setMatrixAt(i, o.matrix);
  });
  scene.add(poles, heads);
  // red lanterns on posts
  const ln = new THREE.InstancedMesh(US, M.lantern, STREETLANTERNS.length), lp = new THREE.InstancedMesh(UC6, M.bark, STREETLANTERNS.length);
  STREETLANTERNS.forEach(([x, z], i) => {
    o.position.set(x, 2.8, z); o.rotation.set(0, 0, 0); o.scale.set(0.9, 1.1, 0.9); o.updateMatrix(); ln.setMatrixAt(i, o.matrix);
    o.position.set(x, 1.2, z); o.scale.set(0.12, 2.4, 0.12); o.updateMatrix(); lp.setMatrixAt(i, o.matrix);
  });
  scene.add(ln, lp);
  // reeds
  const rd = new THREE.InstancedMesh(UCONE, M.reed, REEDS.length);
  REEDS.forEach(([x, z, r, h], i) => { o.position.set(x, 0.7 + h * 0.18, z); o.rotation.set(0, rnd() * 6, 0); o.scale.set(r * 2, h * 0.36, r * 2); o.updateMatrix(); rd.setMatrixAt(i, o.matrix); rd.setColorAt(i, c.setHSL(0.13 + rnd() * 0.06, 0.35, 0.45 + rnd() * 0.15)); });
  scene.add(rd);
  // parked cars at the East Station forecourt
  const pk = new THREE.InstancedMesh(UB, std({ color: 0xffffff, roughness: 0.35, metalness: 0.5 }), PARKED.length);
  const carCols = [0xf2f2f2, 0x1c1c1c, 0x9aa0a6, 0xb8bcc0, 0x7a1e1e, 0x2b3f6b, 0xe6e0d2];
  PARKED.forEach(([x, z, v], i) => { o.position.set(x, 1.1, z); o.rotation.set(0, Math.PI / 2, 0); o.scale.set(4.4, 1.5, 1.8); o.updateMatrix(); pk.setMatrixAt(i, o.matrix); pk.setColorAt(i, c.setHex(carCols[(v * carCols.length) | 0])); });
  scene.add(pk);
}

// ================= trees (instanced) =================
function isWater(x, z) {
  if (x < -2300 && x > -3000 && distToSamples(SC, x, z) < 40) return true;
  if (x > 100 && x < 720 && distToSamples(SCH, x, z) < 48) return true;
  if (x > 2200 && x < 2800 && distToSamples(SJ, x, z) < 36) return true;
  if (z > 1300 && z < 1850 && x < 420 && distToSamples(SSW, x, z) < 17) return true;
  if (x > 300 && x < 2500 && z > 150 && z < 480 && distToSamples(SCL, x, z) < 90) return true;
  for (const k of ['xinhu', 'dongzi', 'wet1', 'wet2', 'wet3', 'wet4']) if (pointInPoly(LAKES[k], x, z)) return true;
  return false;
}
function onRoad(x, z) {
  for (const r of ROADS) {
    if (r.ax === 'x') { if (Math.abs(z - r.c) < r.w / 2 + 1 && x > r.a0 && x < r.a1) return true; }
    else if (Math.abs(x - r.c) < r.w / 2 + 1 && z > r.a0 && z < r.a1) return true;
  }
  return Math.abs(x - GEO.railX) < 26 || Math.abs(x - GEO.hsrX) < 9 || Math.abs(x - GEO.g3X) < 19;
}
{
  const kinds = {
    round: { crown: UICO, color: 0x587a3c, trunkK: 0.36 },
    poplar: { crown: US, color: 0x5d7f3e, trunkK: 0.3 },
    willow: { crown: US, color: 0x86a355, trunkK: 0.32 },
    cypress: { crown: UCONE, color: 0x2e4a33, trunkK: 0.2 },
    pine: { crown: UCONE, color: 0x35543a, trunkK: 0.3 },
  };
  const o = new THREE.Object3D();
  for (const [kind, raw] of Object.entries(TREES)) {
    const list = raw.filter(([x, z]) => !isWater(x, z) && !onRoad(x, z));
    if (!list.length) continue;
    const k = kinds[kind];
    const crowns = new THREE.InstancedMesh(k.crown, std({ color: 0xffffff, roughness: 0.95 }), list.length);
    const trunks = new THREE.InstancedMesh(UC6, M.bark, list.length);
    list.forEach(([x, z, h0, r, y = 0], i) => {
      const H = h0 * (0.85 + rnd() * 0.3);
      o.rotation.set(0, rnd() * 6.28, 0);
      o.position.set(x, y + H * k.trunkK / 2, z); o.scale.set(r * 0.16, H * k.trunkK, r * 0.16); o.updateMatrix(); trunks.setMatrixAt(i, o.matrix);
      if (kind === 'poplar') { o.position.set(x, y + H * 0.62, z); o.scale.set(r * 1.5, H * 0.72, r * 1.5); }
      else if (kind === 'willow') { o.position.set(x, y + H * 0.52, z); o.scale.set(r * 2.1, H * 0.7, r * 2.1); }
      else if (kind === 'cypress') { o.position.set(x, y + H * 0.55, z); o.scale.set(r * 2, H * 0.85, r * 2); }
      else if (kind === 'pine') { o.position.set(x, y + H * 0.58, z); o.scale.set(r * 2.2, H * 0.8, r * 2.2); }
      else { o.position.set(x, y + H * 0.62, z); o.scale.set(r * 2, r * 1.75, r * 2); }
      o.updateMatrix(); crowns.setMatrixAt(i, o.matrix);
      crowns.setColorAt(i, new THREE.Color(k.color).offsetHSL((rnd() - 0.5) * 0.04, (rnd() - 0.5) * 0.1, (rnd() - 0.5) * 0.08));
    });
    crowns.castShadow = true; crowns.receiveShadow = true;
    scene.add(crowns, trunks);
  }
}

// ================= merge everything built so far =================
{
  const flat = new Set([M.water, M.waterCanal, M.paving, M.road, M.roadMain, M.roadSec, M.asphalt, M.grass, M.urban, M.ground, M.rail, M.dike, M.lane, M.earth, M.track, M.pitch]);
  for (const [mat, arr] of BUCKETS) {
    for (let i = 0; i < arr.length; i += 5000) {
      const g = mergeGeometries(arr.slice(i, i + 5000), false);
      if (!g) continue;
      const mesh = new THREE.Mesh(g, mat);
      mesh.castShadow = !flat.has(mat);
      mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      scene.add(mesh);
    }
  }
  BUCKETS.clear();
}
