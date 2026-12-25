
// ================= Jingshan 景山: artificial hill of moat spoil, five peaks, five pavilions =================
const peaks = [[0, 45], [-78, 33], [78, 33], [-152, 23], [152, 23]];
const JZ = -800;
function jingH(x, z) {
  let h = 0;
  for (const [px, ph] of peaks) h = Math.max(h, ph * Math.exp(-((x - px) ** 2) / (2 * 46 ** 2) - ((z - JZ) ** 2) / (2 * 62 ** 2)));
  const base = 10 * Math.exp(-((x / 190) ** 4) - (((z - JZ) / 120) ** 4));
  return Math.max(h, base);
}
{
  patch(M.grass, 0, -840, 470, 470, 0.04, 10);
  wall(-235, -605, -12, -605, 6, 1.2); wall(12, -605, 235, -605, 6, 1.2);
  wall(-235, -1075, 235, -1075, 6, 1.2); wall(-235, -605, -235, -1075, 6, 1.2); wall(235, -605, 235, -1075, 6, 1.2);
  hall({ x: 0, z: -608, w: 22, d: 9, bays: 5, dBays: 2, h: 4.6, base: 1, roof: 'xieshan', beasts: 5, doorsBack: true, backSteps: true });
  const g = new THREE.PlaneGeometry(440, 300, 110, 75); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i) + JZ; p.setY(i, jingH(x, z)); uv.setXY(i, x / 10, z / 10); }
  g.computeVertexNormals();
  pushGeo(M.grass, g, 0, 0.05, JZ);
  // Wanchun Pavilion 万春亭: triple-eaved, square, on the central peak (the old city's highest point on the axis)
  const top = jingH(0, JZ);
  withFrame(0, JZ, 0, () => {
    box(M.marble, 0, top - 2, 0, 24, 2.6, 24); balRect(0, 0, 11.6, 11.6, top + 0.6, 4, 4, false);
    const tiers = [[16, 5.2], [12, 3], [8.4, 2.6]];
    let y = top + 0.6;
    for (let i = 0; i < 3; i++) {
      const [s, hh] = tiers[i];
      if (i === 0) for (let a = -1; a <= 1; a += 0.5) for (const sz of [-1, 1]) { cyl(M.red, a * s / 2, y, sz * s / 2, 0.32, hh); cyl(M.red, sz * s / 2, y, a * s / 2, 0.32, hh); }
      box(i === 0 ? M.wall : M.red, 0, y, 0, s - 3, hh, s - 3);
      box(M.door, 0, y, (s - 3) / 2 + 0.02, s - 5, hh * 0.8, 0.1);
      box(M.bracket, 0, y + hh, 0, s + 0.4, 0.7, s + 0.4);
      y += hh + 0.7;
      if (i < 2) { const nx = tiers[i + 1][0] / 2 - 1.2; roof({ x: 0, y, z: 0, ex: s / 2 + 2, ez: s / 2 + 2, H: 2, type: 'skirt', xTop: nx, zTop: nx, tile: 'yellow', beasts: 3 }); y += 1.4; }
      else roof({ x: 0, y, z: 0, ex: s / 2 + 2.2, ez: s / 2 + 2.2, H: 6.6, type: 'cuanjian', tile: 'yellow', beasts: 3 });
    }
  });
  mark('jingshan', 0, JZ, 60, 60, top + 20, { y: top });
  // four round / double-eaved pavilions on the side peaks (green and blue-green tiles on the outer pair)
  for (const [px] of peaks.slice(1)) {
    const y = jingH(px, JZ), outer = Math.abs(px) > 100, R = outer ? 5 : 6;
    box(M.marble, px, y - 2, JZ, R * 2 + 5, 2.6, R * 2 + 5);
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; cyl(M.red, px + Math.cos(a) * R, y + 0.6, JZ + Math.sin(a) * R, 0.28, 4.6); }
    box(M.bracket, px, y + 5.2, JZ, R * 2 + 0.6, 0.6, R * 2 + 0.6);
    roundRoof(px, y + 5.8, JZ, R + 2.2, 2.2, outer ? 'green' : 'yellow');
    cyl(M.wall, px, y + 7, JZ, R * 0.7, 2.4);
    roundRoof(px, y + 9.4, JZ, R * 0.95, 3.4, outer ? 'green' : 'yellow');
  }
  // pines over the hill
  let s = 11; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < 900; k++) {
    const x = -215 + rnd() * 430, z = JZ - 140 + rnd() * 330;
    if (peaks.some(([px]) => Math.hypot(x - px, z - JZ) < 16)) continue;
    if (Math.abs(x) < 12 && z > -700) continue;
    TREES.pine.push([x, z, 9 + rnd() * 6, 3 + rnd() * 1.5, null, jingH(x, z)]);
  }
}

// ================= Beihai 北海 (White Dagoba) and the Zhongnanhai lakes =================
{
  const beihai = [[-470, -560], [-560, -520], [-700, -560], [-860, -640], [-980, -760], [-1040, -950], [-1020, -1180], [-940, -1360], [-800, -1440], [-660, -1400], [-590, -1250], [-560, -1060], [-520, -880], [-470, -700]];
  shapePatch(M.water, beihai, 0.12, 10);
  const zhong = [[-560, -470], [-700, -460], [-760, -300], [-790, -60], [-760, 180], [-720, 380], [-760, 560], [-830, 720], [-740, 860], [-600, 840], [-560, 620], [-600, 420], [-590, 180], [-560, -120]];
  shapePatch(M.water, zhong, 0.12, 10);
  box(M.marble, -650, 0, -505, 12, 1.3, 90); // Jin'ao Yudong Bridge between the lakes
  // Jade Flower Island 琼华岛 with the White Dagoba 白塔 (35.9 m)
  const IX = -760, IZ = -900;
  const g = new THREE.CircleGeometry(95, 40); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const r = Math.hypot(p.getX(i), p.getZ(i)); p.setY(i, Math.max(0, 32 * Math.cos(Math.min(1, r / 95) * Math.PI / 2) ** 1.4)); }
  g.computeVertexNormals();
  pushGeo(M.grass, g, IX, 0.15, IZ);
  const y = 31;
  box(M.dagoba, IX, y - 2, IZ, 17, 5.5, 17);
  box(M.dagoba, IX, y + 3.5, IZ, 13.5, 2.4, 13.5);
  inst(M.dagoba, US, IX, y + 12, IZ, 16, 17, 16);
  box(M.dagoba, IX, y + 19, IZ, 6.4, 2.2, 6.4);
  inst(M.dagoba, UCONE, IX, y + 26.5, IZ, 5.2, 12, 5.2);
  inst(M.gold, UC, IX, y + 32.9, IZ, 5.4, 0.6, 5.4);
  inst(M.gold, US, IX, y + 34.6, IZ, 2.2, 2.8, 2.2);
  box(M.red, IX, y + 5.9, IZ + 7.3, 3, 4.6, 1.8);
  mark('beihai', IX, IZ, 100, 100, y + 36);
  let s = 23; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < 260; k++) {
    const a = rnd() * Math.PI * 2, r = 22 + rnd() * 68, x = IX + Math.cos(a) * r, z = IZ + Math.sin(a) * r;
    const hh = Math.max(0, 32 * Math.cos(Math.min(1, r / 95) * Math.PI / 2) ** 1.4);
    TREES.pine.push([x, z, 8 + rnd() * 5, 3, null, hh]);
  }
  for (let k = 0; k < 80; k++) { const t = k / 80, a = t * Math.PI * 2; TREES.willow.push([-760 + Math.cos(a) * 290 * (1 + 0.1 * Math.sin(a * 3)), -1000 + Math.sin(a) * 470, 10, 4]); }
}

// ================= Imperial Ancestral Temple 太庙 (east) =================
{
  wall(70, 590, 70, 1040, 8, 1.8); wall(420, 590, 420, 1040, 8, 1.8); wall(70, 590, 420, 590, 8, 1.8); wall(70, 1040, 420, 1040, 8, 1.8);
  wall(160, 620, 340, 620, 6.5, 1.4); wall(160, 890, 340, 890, 6.5, 1.4); wall(160, 620, 160, 890, 6.5, 1.4); wall(340, 620, 340, 890, 6.5, 1.4);
  patch(M.paving, 250, 755, 178, 268, 0.05);
  hall({ x: 250, z: 890, w: 42, d: 12, bays: 5, dBays: 2, h: 5.6, base: 1.4, roof: 'xieshan', beasts: 5, doorsBack: true, backSteps: true });
  box(M.marble, 250, 0, 812, 90, 3.6, 46); balRect(250, 812, 44.6, 22.6, 3.6, 12, 0, true);
  steps(250, 0, 835, 12, 3.6, true);
  const r = hall({ x: 250, z: 810, y: 3.6, w: 68, d: 30, bays: 11, dBays: 4, h: 8, base: 0.6, pm: 2.5, major: true, roof: 'wudian', dbl: true, beasts: 9, plaque: true, upH: 3 });
  mark('taimiao', 250, 810, 92, 48, r.top);
  hall({ x: 250, z: 735, w: 62, d: 20, bays: 9, dBays: 3, h: 6.4, base: 1.8, roof: 'wudian', beasts: 7 });
  wall(160, 700, 340, 700, 6, 1.2);
  hall({ x: 250, z: 660, w: 62, d: 20, bays: 9, dBays: 3, h: 6.4, base: 1.8, roof: 'wudian', beasts: 7 });
  for (const s of [-1, 1]) rowHall(250 + s * 72, 860, 250 + s * 72, 760, 9, 'yellow', 4.4, -s);
  // the famous ancient cypress grove
  for (let x = 84; x <= 408; x += 11) for (let z = 604; z <= 1028; z += 11) {
    if (x > 150 && x < 350 && z > 610 && z < 900) continue;
    TREES.cypress.push([x + ((x * 7 + z) % 5) - 2, z + ((x + z * 3) % 5) - 2, 11 + ((x + z) % 7), 2.6]);
  }
}
// ================= Altar of Land and Grain 社稷坛 (west) =================
{
  wall(-70, 590, -70, 1040, 8, 1.8); wall(-420, 590, -420, 1040, 8, 1.8); wall(-70, 590, -420, 590, 8, 1.8); wall(-70, 1040, -420, 1040, 8, 1.8);
  const AX = -250, AZ = 800;
  // low enclosure whose coping colours follow the five directions
  TILE.red = [M.soilR, M.soilR]; TILE.white = [M.soilW, M.soilW];
  const cols = { n: 'black', s: 'red', e: 'green', w: 'white' };
  wall(AX - 30, AZ - 30, AX + 30, AZ - 30, 1.6, 0.6, cols.n); wall(AX - 30, AZ + 30, AX + 30, AZ + 30, 1.6, 0.6, cols.s);
  wall(AX + 30, AZ - 30, AX + 30, AZ + 30, 1.6, 0.6, cols.e); wall(AX - 30, AZ - 30, AX - 30, AZ + 30, 1.6, 0.6, cols.w);
  patch(M.plaza, AX, AZ, 58, 58, 0.05);
  box(M.marble, AX, 0, AZ, 17.8, 0.5, 17.8); box(M.marble, AX, 0.5, AZ, 16.8, 0.5, 16.8);
  balRect(AX, AZ, 8.4, 8.4, 1.0, 3, 3, false);
  const y = 1.05, a = 7.4, c = 2.4;
  // five-coloured soil 五色土: yellow centre, green east, red south, white west, black north
  shapePatch(M.soilY, [[AX - c, AZ - c], [AX + c, AZ - c], [AX + c, AZ + c], [AX - c, AZ + c]], y + 0.02);
  shapePatch(M.soilG, [[AX + c, AZ - c], [AX + a, AZ - a], [AX + a, AZ + a], [AX + c, AZ + c]], y);
  shapePatch(M.soilR, [[AX - c, AZ + c], [AX + c, AZ + c], [AX + a, AZ + a], [AX - a, AZ + a]], y);
  shapePatch(M.soilW, [[AX - a, AZ - a], [AX - c, AZ - c], [AX - c, AZ + c], [AX - a, AZ + a]], y);
  shapePatch(M.soilK, [[AX - a, AZ - a], [AX + a, AZ - a], [AX + c, AZ - c], [AX - c, AZ - c]], y);
  mark('shejitan', AX, AZ, 40, 40, 8);
  hall({ x: AX, z: 730, w: 40, d: 18, bays: 5, dBays: 3, h: 6.4, base: 1.4, roof: 'xieshan', beasts: 7, doorsBack: true });
  hall({ x: AX, z: 675, w: 40, d: 16, bays: 5, dBays: 3, h: 6, base: 1.2, roof: 'xieshan', beasts: 5 });
  for (let x = -408; x <= -84; x += 12) for (let z = 604; z <= 1028; z += 12) {
    if (Math.abs(x - AX) < 50 && z > 650 && z < 850) continue;
    const i = (x + 408) / 12, j = (z - 604) / 12;
    if ((i * 3 + j) % 5 === 0) continue;
    TREES[(i + j * 2) % 3 ? 'cypress' : 'broad'].push([x + ((i * 7 + j) % 5) - 2, z + ((i + j * 3) % 5) - 2, 10 + ((i + j) % 6), 3]);
  }
}
