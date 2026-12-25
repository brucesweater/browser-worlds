
// ================= Outer Court 外朝 =================
// Inner Golden Water River 内金水河: jade-belt curve with five marble bridges
{
  const zc = x => 405 + 25 * (1 - Math.min(1, (x / 100) ** 2));
  const P = [], UV = [], N = 48, half = 5;
  for (let j = 0; j <= 1; j++) for (let i = 0; i <= N; i++) { const x = -106 + (212 * i) / N; P.push([x, 0.14, zc(x) + (j ? half : -half)]); UV.push([0, 0]); }
  pushGeo(M.water, gridGeo(P, N, 1, UV, true));
  for (let i = 0; i < N; i++) {
    const xa = -106 + (212 * i) / N, xb = xa + 212 / N;
    for (const s of [-1, 1]) {
      const skip = Math.abs((xa + xb) / 2) < 28 ;
      if (!skip) balLine(xa, zc(xa) + s * half, xb, zc(xb) + s * half, 0.1, false);
    }
  }
  for (const [bx, bw] of [[0, 6.5], [-11, 4.6], [11, 4.6], [-21, 4], [21, 4]]) {
    const z = zc(bx);
    beam(M.marble, V3(bx, 0.2, z + 8), V3(bx, 1.4, z), bw, 0.7); beam(M.marble, V3(bx, 1.4, z), V3(bx, 0.2, z - 8), bw, 0.7);
    for (const s of [-1, 1]) { beam(M.marble, V3(bx + s * bw / 2, 0.9, z + 7.5), V3(bx + s * bw / 2, 2.3, z), 0.22, 1); beam(M.marble, V3(bx + s * bw / 2, 2.3, z), V3(bx + s * bw / 2, 0.9, z - 7.5), 0.22, 1); }
  }
  mark('jinshui', 0, 425, 60, 30, 3);
}
// Gate of Supreme Harmony 太和门 with its bronze lions, side gates and corridors
{
  const r = hall({ x: 0, z: 350, w: 48, d: 22, bays: 9, dBays: 4, h: 7, base: 3.4, pm: 4, major: true, bal: true, balN: true, backSteps: true, roof: 'xieshan', dbl: true, beasts: 9, plaque: true, porch: true, doorsBack: true });
  mark('taihemen', 0, 350, 56, 30, r.top);
  lion(-19, 378, 0, 1.15); lion(19, 378, 0, 1.15);
  for (const s of [-1, 1]) {
    hall({ x: s * 58, z: 350, w: 18, d: 9, bays: 5, dBays: 2, h: 4.6, base: 1.2, roof: 'xieshan', beasts: 5, backSteps: true, doorsBack: true });
    wall(s * 29, 350, s * 48, 350, 7, 1.6); wall(s * 68, 350, s * 108, 350, 7, 1.6);
    // Xiehemen 协和门 / Xihemen 熙和门 in the side corridors
    hall({ x: s * 108, z: 405, ry: -s * Math.PI / 2, w: 22, d: 10, bays: 5, dBays: 2, h: 4.8, base: 1.2, roof: 'xieshan', beasts: 5, backSteps: true, doorsBack: true });
    rowHall(s * 108, 452, s * 108, 418, 8, 'yellow', 4, -s);
    rowHall(s * 108, 392, s * 108, 356, 8, 'yellow', 4, -s);
  }
}
// Hall of Supreme Harmony courtyard: corridors, Tiren and Hongyi pavilions, bronze cauldrons
for (const s of [-1, 1]) {
  rowHall(s * 108, 342, s * 108, 252, 9, 'yellow', 4.4, -s);
  hall({ x: s * 106, z: 230, ry: -s * Math.PI / 2, w: 38, d: 15, bays: 9, dBays: 3, h: 6, base: 3, pm: 2.5, roof: 'wudian', dbl: true, beasts: 7, plaque: true, major: true });
  rowHall(s * 108, 208, s * 108, 122, 9, 'yellow', 4.4, -s);
  hall({ x: s * 108, z: 112, ry: -s * Math.PI / 2, w: 16, d: 9, bays: 5, dBays: 2, h: 4.6, base: 1.4, roof: 'xieshan', beasts: 5, backSteps: true, doorsBack: true });
  rowHall(s * 108, 102, s * 108, -52, 9, 'yellow', 4.4, -s);
  for (const z of [300, 190, 60, 0]) cauldron(s * 88, z, 1.1);
}
mark('tirenge', 106, 230, 22, 40, 26);
mark('hongyige', -106, 230, 22, 40, 26);
// Three-tier marble terrace 三台 (8.13 m) shaped like the character 土
{
  const TH = 2.71;
  for (let i = 0; i < 3; i++) {
    const inn = 3.6 * i, y = i * TH;
    const fx = 65 - inn, fs = 180 - inn, bx = 48 - inn, bn = -55 + inn;
    box(M.marble, 0, y, (88 + fs) / 2, fx * 2, TH, fs - 88);
    box(M.marble, 0, y, (bn + 90) / 2, bx * 2, TH, 90 - bn);
    box(M.marble, 0, y + TH - 0.3, (88 + fs) / 2, fx * 2 + 0.5, 0.3, fs - 88 + 0.5);
    box(M.marble, 0, y + TH - 0.3, (bn + 90) / 2, bx * 2 + 0.5, 0.3, 90 - bn + 0.5);
    const yt = y + TH, e = 0.4;
    const FX = fx - e, FS = fs - e, BX = bx - e, BN = bn + e;
    for (const [a, b] of [[-FX, -30.5], [-21.5, -11], [11, 21.5], [30.5, FX]]) balLine(a, FS, b, FS, yt, true, 0, 1);
    for (const s of [-1, 1]) {
      balLine(s * FX, FS, s * FX, 88, yt, true, s, 0);
      balLine(s * FX, 88, s * BX, 88, yt, true, 0, 1);
      balLine(s * BX, 88, s * BX, BN, yt, true, s, 0);
      balLine(s * BX, BN, s * 7.5, BN, yt, true, 0, -1);
    }
    steps(0, y, fs, 18, TH, true); steps(-26, y, fs, 8, TH); steps(26, y, fs, 8, TH);
    steps(0, y, bn, 13, TH, true, M.marble, -1);
  }
  mark('santai', 0, 62, 130, 235, 9);
  // Hall of Supreme Harmony 太和殿
  const r = hall({ x: 0, z: 135, y: 8.13, w: 64, d: 37, bays: 11, dBays: 5, h: 9, base: 0.8, pm: 3, upH: 3.2, rise: 0.56, major: true, roof: 'wudian', dbl: true, beasts: 10, plaque: true, porch: false });
  mark('taihedian', 0, 135, 70, 43, r.top, { y: 8.13 });
  // sundial 日晷 (east) and grain measure 嘉量 (west), bronze turtle and crane
  box(M.marble, 24, 8.13, 165, 2.6, 1.4, 2.6); inst(M.marble, UC, 24, 10.3, 165, 2.2, 0.3, 2.2, 0, 0.7, 0); cyl(M.bronze, 24, 9.5, 165, 0.05, 2.2, true);
  box(M.marble, -24, 8.13, 165, 2.6, 1.4, 2.6); box(M.marble, -24, 9.53, 165, 1.4, 1.2, 1.4); prism(M.ridge, -24, 10.73, 165, 1.8, 0.8, 1.8);
  for (const s of [-1, 1]) { box(M.marble, s * 14, 8.13, 160, 2, 0.8, 2.4); box(M.bronze, s * 14, 8.93, 160, 1.2, 1.2, 1.8); }
  for (const s of [-1, 1]) for (const z of [150, 120]) { box(M.marble, s * 38, 8.13, z, 1.6, 0.7, 1.6); cyl(M.bronze, s * 38, 8.83, z, 0.6, 1.4, true); }
  // Hall of Central Harmony 中和殿
  const r2 = hall({ x: 0, z: 70, y: 8.13, w: 24, d: 24, bays: 5, dBays: 5, h: 6.6, base: 0.6, pm: 2, major: true, roof: 'cuanjian', rise: 0.62, beasts: 7, porch: true, plaque: true, backSteps: true });
  mark('zhonghedian', 0, 70, 28, 28, r2.top, { y: 8.13 });
  // Hall of Preserving Harmony 保和殿
  const r3 = hall({ x: 0, z: 5, y: 8.13, w: 50, d: 25, bays: 9, dBays: 5, h: 7.6, base: 0.8, pm: 2.5, upH: 3, major: true, roof: 'xieshan', dbl: true, beasts: 9, plaque: true, backSteps: true });
  mark('baohedian', 0, 5, 55, 30, r3.top, { y: 8.13 });
  mark('ramp', 0, -58, 8, 14, 3);
}
patch(M.marble, 0, 265, 8, 170, 0.07);      // imperial way across the courtyard

// ================= Inner Court 内廷 =================
{
  // Gate of Heavenly Purity 乾清门 with splayed glazed screen walls
  const r = hall({ x: 0, z: -95, w: 34, d: 14, bays: 5, dBays: 3, h: 6, base: 1.5, pm: 2, major: true, bal: true, balN: true, backSteps: true, roof: 'xieshan', beasts: 7, plaque: true, porch: true, doorsBack: true });
  mark('qianqingmen', 0, -95, 38, 18, r.top);
  for (const s of [-1, 1]) {
    wall(s * 20, -95, s * 58, -95, 7.5, 1.6);
    wall(s * 20, -87, s * 31, -78, 7, 1.4);
    box(M.tileGreen, s * 25.5, 2.2, -82.3, 7, 3, 0.2, s * Math.PI / 4.2);
    wall(s * 108, -52, s * 108, -69, 7, 1.6); wall(s * 108, -82, s * 108, -95, 7, 1.6);
    hall({ x: s * 108, z: -75.5, ry: -s * Math.PI / 2, w: 13, d: 7, bays: 3, dBays: 2, h: 4.4, base: 0.8, roof: 'xieshan', beasts: 5, backSteps: true, doorsBack: true });
    wall(s * 58, -95, s * 108, -95, 7, 1.6);
  }
  patch(M.marble, 0, -78, 8, 34, 0.07);
  // raised walkway and the shared terrace of the three rear palaces
  box(M.marble, 0, 0, -109, 8, 1.9, 16); balLine(-4, -101, -4, -117, 1.9); balLine(4, -101, 4, -117, 1.9);
  box(M.marble, 0, 0, -178, 64, 2.2, 120);
  box(M.marble, 0, 1.9, -178, 64.6, 0.3, 120.6);
  balRect(0, -178, 31.6, 59.6, 2.2, 9, 12, true);
  steps(-22, 0, -118, 7, 2.2); steps(22, 0, -118, 7, 2.2); steps(0, 0, -238, 10, 2.2, true, M.marble, -1);
  const a = hall({ x: 0, z: -142, y: 2.2, w: 48, d: 22, bays: 9, dBays: 5, h: 7.6, base: 0.6, pm: 2.2, major: true, roof: 'wudian', dbl: true, beasts: 9, plaque: true, porch: true, upH: 3, rise: 0.58, backSteps: true });
  mark('qianqinggong', 0, -142, 52, 26, a.top, { y: 2.2 });
  const b = hall({ x: 0, z: -180, y: 2.2, w: 16, d: 16, bays: 3, dBays: 3, h: 5.2, base: 0.5, pm: 1.4, major: true, roof: 'cuanjian', rise: 0.6, beasts: 7, backSteps: true });
  mark('jiaotaidian', 0, -180, 18, 18, b.top, { y: 2.2 });
  const c = hall({ x: 0, z: -214, y: 2.2, w: 44, d: 18, bays: 9, dBays: 4, h: 6.6, base: 0.6, pm: 2, major: true, roof: 'wudian', dbl: true, beasts: 7, upH: 2.6, rise: 0.58, backSteps: true });
  mark('kunninggong', 0, -214, 48, 22, c.top, { y: 2.2 });
  for (const s of [-1, 1]) {
    rowHall(s * 58, -100, s * 58, -134, 8, 'yellow', 4, -s);
    hall({ x: s * 58, z: -142, ry: -s * Math.PI / 2, w: 12, d: 7, bays: 3, dBays: 2, h: 4.2, base: 0.8, roof: 'xieshan', beasts: 3, doorsBack: true });
    rowHall(s * 58, -150, s * 58, -256, 8, 'yellow', 4, -s);
    wall(s * 11, -262, s * 58, -262, 6.5, 1.4);
    for (const z of [-125, -200, -240]) cauldron(s * 49, z, 0.9);
  }
  hall({ x: 0, z: -262, w: 20, d: 8, bays: 3, dBays: 2, h: 4.8, base: 0.9, roof: 'xieshan', beasts: 5, backSteps: true, doorsBack: true });
  for (let z = -120; z >= -250; z -= 26) { lantern(-40, z); lantern(40, z); }
}

// ================= Imperial Garden 御花园 =================
function crossPavilion(x, z, tile = 'yellow') {
  hall({ x, z, w: 10, d: 10, bays: 3, dBays: 3, h: 4.4, base: 1.2, pm: 1, roof: 'round', dbl: true, rise: 0.75, beasts: 3, major: true, upH: 2, tile });
  for (const ry of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) withFrame(x, z, ry, () => {
    for (const sx of [-1, 1]) cyl(M.red, sx * 2.6, 1.2, 7.6, 0.18, 3.8, true);
    box(M.bracket, 0, 5, 7.6, 5.6, 0.5, 0.4);
    roof({ x: 0, y: 5.4, z: 6.2, ex: 3.6, ez: 2.4, H: 1.8, type: 'xieshan', tile, beasts: 0 });
  });
}
{
  patch(M.grass, 0, -328, 132, 128, 0.05, 6);
  for (const s of [-1, 1]) wall(s * 68, -262, s * 68, -395, 6.5, 1.4);
  wall(-68, -395, -8, -395, 6.5, 1.4); wall(8, -395, 68, -395, 6.5, 1.4);
  hall({ x: 0, z: -395, w: 14, d: 7, bays: 3, dBays: 2, h: 4.4, base: 0.8, roof: 'xieshan', beasts: 3, doorsBack: true, backSteps: true });
  // Hall of Imperial Peace 钦安殿 in its own walled yard
  wallRect(0, -357, 46, 44, 6, 4, 1, 'yellow');
  hall({ x: 0, z: -335, w: 7, d: 4, bays: 3, dBays: 2, h: 3.2, base: 0.4, roof: 'xieshan', beasts: 0 });
  const q = hall({ x: 0, z: -360, w: 28, d: 15, bays: 5, dBays: 3, h: 6, base: 1.6, pm: 2.5, major: true, bal: true, roof: 'wudian', dbl: true, rise: 0.36, beasts: 7 });
  mark('yuhuayuan', 0, -330, 132, 128, 10);
  mark('qinandian', 0, -360, 33, 20, q.top);
  crossPavilion(40, -296); crossPavilion(-40, -296);
  mark('wanchunting', 40, -296, 20, 20, 16);
  // Hill of Accumulated Elegance 堆秀山 with the Imperial View Pavilion on top
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < 46; k++) {
    const a = rnd() * Math.PI * 2, rr = rnd() * 11, h = 13 * (1 - rr / 13) * (0.6 + rnd() * 0.4);
    box(M.stone, 46 + Math.cos(a) * rr, 0, -377 + Math.sin(a) * rr * 0.7, 3 + rnd() * 4, h, 3 + rnd() * 4, rnd() * 3);
  }
  hall({ x: 46, z: -377, y: 12.5, w: 6, d: 6, bays: 1, dBays: 1, h: 3, base: 0.4, pm: 0.6, roof: 'cuanjian', rise: 0.9, noSteps: true });
  mark('duixiushan', 46, -377, 26, 20, 19);
  hall({ x: -46, z: -378, w: 18, d: 10, bays: 5, dBays: 2, h: 4.2, base: 1, roof: 'xieshan', dbl: true, beasts: 3, upH: 3 });
  for (let x = -62; x <= 62; x += 7) for (let z = -270; z >= -392; z -= 7) {
    const inside = (Math.abs(x) < 26 && z < -333) || (Math.abs(Math.abs(x) - 40) < 10 && Math.abs(z + 296) < 11) || (Math.abs(Math.abs(x) - 46) < 14 && z < -364) || Math.abs(x) < 7;
    if (!inside && ((x * 7 + z * 3) % 3 !== 0)) TREES.cypress.push([x + (Math.abs(z) % 5) - 2, z, 8 + (Math.abs(x + z) % 5), 2]);
  }
}
// Gate of Divine Prowess 神武门 (north gate, faces north)
{
  const r = cityGate({ x: 0, z: -480, ry: Math.PI, pw: 78, pd: 30, ph: 10.4, w: 41, d: 14, bays: 7, dBays: 3, h: 6.2, roof: 'wudian', beasts: 7,
    arches: [[0, 6, 8.4], [-14, 5, 7], [14, 5, 7]] });
  mark('shenwumen', 0, -480, 78, 30, r.top);
  patch(M.plaza, 0, -440, 40, 70, 0.05);
}
// East & West Flowery Gates 东华门 / 西华门
for (const s of [-1, 1]) {
  cityGate({ x: s * 376, z: 300, ry: s * Math.PI / 2, pw: 40, pd: 24, ph: 10.4, w: 30, d: 12, bays: 5, dBays: 3, h: 5.6, roof: 'wudian', beasts: 7,
    arches: [[0, 5.6, 8], [-11, 4, 6], [11, 4, 6]] });
  patch(M.plaza, s * 244, 300, 264, 26, 0.05);
}
mark('donghuamen', 376, 300, 24, 40, 28);
mark('xihuamen', -376, 300, 24, 40, 28);
