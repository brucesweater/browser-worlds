
// ================= landmark registry (for clicks, labels, tour) =================
const LM = {};
function mark(id, x, z, w, d, top, extra = {}) { LM[id] = Object.assign({ id, x, z, w, d, top }, extra); }

// ================= ground, moat, roads =================
M.ground = std({ color: 0x8c8474, roughness: 1 });
{
  const g = new THREE.PlaneGeometry(14000, 14000); g.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, M.ground); m.position.y = -0.1; m.receiveShadow = true; scene.add(m);
}
patch(M.paving, 0, 0, 744, 952, 0.03);                         // inside the palace wall
// moat 筒子河: 52 m wide ring, broken at the Meridian Gate approach
const moat = [[422, 0, 52, 1104], [-422, 0, 52, 1104], [0, -526, 896, 52], [291.5, 526, 313, 52], [-291.5, 526, 313, 52]];
for (const [x, z, w, d] of moat) {
  patch(M.water, x, z, w, d, 0.12);
  for (const s of [-1, 1]) {
    if (w < d) balLine(x + s * w / 2, z - d / 2, x + s * w / 2, z + d / 2, 0, false, 0, 0, M.stone);
    else balLine(x - w / 2, z + s * d / 2, x + w / 2, z + s * d / 2, 0, false, 0, 0, M.stone);
  }
}
// willows along the outer moat banks
for (let z = -540; z <= 540; z += 16) for (const s of [-1, 1]) TREES.willow.push([s * 456, z, 10, 4]);
for (let x = -440; x <= 440; x += 16) TREES.willow.push([x, -560, 10, 4]);

// ================= palace wall 城墙 + corner towers 角楼 =================
cityWall(-376, 480, -63, 480, 0, 1); cityWall(63, 480, 376, 480, 0, 1);
cityWall(-376, -480, -39, -480, 0, -1); cityWall(39, -480, 376, -480, 0, -1);
cityWall(376, -480, 376, 280, 1, 0); cityWall(376, 320, 376, 480, 1, 0);
cityWall(-376, -480, -376, 280, -1, 0); cityWall(-376, 320, -376, 480, -1, 0);

function cornerTower(x, z) {
  const y = 10.4;
  box(M.stone, x, 10, z, 22, 0.6, 22);
  balRect(x, z, 10.5, 10.5, y, 0, 0, false);
  withFrame(x, z, 0, () => {
    box(M.wall, 0, y, 0, 11, 7, 11);
    for (let i = -1; i <= 1; i += 2) for (let j = -1; j <= 1; j += 2) cyl(M.red, i * 5.6, y, j * 5.6, 0.3, 7);
    // four projecting porches 抱厦
    for (const ry of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) withFrame(0, 0, ry, () => {
      box(M.door, 0, y, 7.6, 7, 4.6, 0.2);
      box(M.bracket, 0, y + 5, 7.8, 7.6, 0.8, 0.5);
      roof({ x: 0, y: y + 5.8, z: 6.6, ex: 5.2, ez: 3.2, H: 2.6, type: 'xieshan', tile: 'yellow', beasts: 3 });
    });
    box(M.bracket, 0, y + 7, 0, 11.6, 0.9, 11.6);
    // crossed hip-and-gable roofs meeting under a gilded finial: 九梁十八柱七十二条脊
    roof({ x: 0, y: y + 7.9, z: 0, ex: 8.2, ez: 6.6, H: 6.4, type: 'xieshan', tile: 'yellow', beasts: 5 });
    roof({ x: 0, y: y + 7.9, z: 0, ex: 8.2, ez: 6.6, H: 6.4, type: 'xieshan', tile: 'yellow', beasts: 5, ry: Math.PI / 2, chiwen: false });
    cyl(M.gold, 0, y + 14.1, 0, 0.5, 1.2); inst(M.gold, US, 0, y + 15.8, 0, 1.6, 2, 1.6);
  });
}
for (const [x, z] of [[-376, -480], [376, -480], [-376, 480], [376, 480]]) cornerTower(x, z);
mark('jiaolou', 376, -480, 26, 26, 27.5);

// ================= Tiananmen 天安门 =================
{
  const r = cityGate({ x: 0, z: 1060, pw: 118, pd: 40, ph: 13, w: 57, d: 25, bays: 9, dBays: 5, h: 7.4, roof: 'xieshan', beasts: 9,
    arches: [[0, 8.6, 10.6], [-15.5, 6.6, 9.2], [15.5, 6.6, 9.2], [-29, 5, 7.6], [29, 5, 7.6]] });
  mark('tiananmen', 0, 1060, 118, 40, r.top);
  // Imperial City wall 皇城墙 running east and west along Chang'an Avenue
  wall(-59, 1062, -720, 1062, 8.5, 2.4); wall(59, 1062, 720, 1062, 8.5, 2.4);
  // Outer Golden Water River 外金水河 with seven marble bridges
  patch(M.water, 0, 1100, 700, 12, 0.14);
  balLine(-350, 1094, 350, 1094, 0.1, false); balLine(-350, 1106, 350, 1106, 0.1, false);
  for (const [bx, bw] of [[0, 8.5], [-15.5, 6], [15.5, 6], [-29, 5], [29, 5], [-120, 5], [120, 5]]) {
    beam(M.marble, V3(bx, 0.2, 1088), V3(bx, 1.3, 1100), bw, 0.7); beam(M.marble, V3(bx, 1.3, 1100), V3(bx, 0.2, 1112), bw, 0.7);
    for (const s of [-1, 1]) { beam(M.marble, V3(bx + s * bw / 2, 1.0, 1089), V3(bx + s * bw / 2, 2.2, 1100), 0.25, 1.0); beam(M.marble, V3(bx + s * bw / 2, 2.2, 1100), V3(bx + s * bw / 2, 1.0, 1111), 0.25, 1.0); }
  }
  huabiao(-45, 1087); huabiao(45, 1087); huabiao(-40, 1018); huabiao(40, 1018);
  lion(-37, 1118, 0, 1, M.stone); lion(37, 1118, 0, 1, M.stone);
  patch(M.plaza, 0, 1070, 160, 70, 0.04);
}
// Chang'an Avenue 长安街 and a slice of Tiananmen Square
patch(M.road, 0, 1158, 5200, 72, 0.05);
for (let x = -2500; x < 2500; x += 12) for (const z of [1140, 1158, 1176]) box(M.marble, x, 0.06, z, 5, 0.02, 0.25);
for (let x = -2400; x <= 2400; x += 18) if (Math.abs(x) > 70) for (const z of [1126, 1190]) TREES.broad.push([x, z, 11, 4.5]);
patch(M.plaza, 0, 1600, 520, 800, 0.04);
{
  // national flagpole
  box(M.marble, 0, 0, 1225, 16, 0.9, 16); balRect(0, 1225, 7.5, 7.5, 0.9, 0, 0, false);
  cyl(M.stone, 0, 0.9, 1225, 0.35, 32.6, true);
  box(M.flag, 3.4, 27.4, 1225, 6.6, 4.4, 0.08);
  // Monument to the People's Heroes 人民英雄纪念碑
  box(M.marble, 0, 0, 1545, 62, 0.8, 52); box(M.marble, 0, 0.8, 1545, 34, 2.0, 30); balRect(0, 1545, 30, 25, 0.8, 0, 0, false);
  box(M.stone, 0, 2.8, 1545, 14, 4, 11); box(M.stone, 0, 6.8, 1545, 7.6, 27, 3.2);
  prism(M.stone, 0, 33.8, 1545, 8.4, 2.4, 4.2);
  mark('monument', 0, 1545, 34, 30, 38);
  // Great Hall of the People (west) and National Museum (east): massing only
  for (const s of [-1, 1]) withFrame(s * 345, 1560, s < 0 ? Math.PI / 2 : -Math.PI / 2, () => {
    box(M.modern, 0, 0, 0, 330, 32, 150); box(M.modernDark, 0, 32, 0, 336, 3, 156);
    box(M.modern, 0, 0, 80, 110, 34, 14);
    for (let i = -6; i <= 6; i++) cyl(M.modern, i * 8.5, 0, 88, 1.2, 30, true);
    box(M.modernDark, 0, 34, 80, 112, 3, 16);
  });
  mark('greathall', -345, 1560, 150, 330, 36); mark('museum', 345, 1560, 150, 330, 36);
}

// ================= Upright Gate 端门 and the approach =================
{
  const r = cityGate({ x: 0, z: 830, pw: 118, pd: 36, ph: 12, w: 57, d: 24, bays: 9, dBays: 5, h: 7.2, roof: 'xieshan', beasts: 9,
    arches: [[0, 8, 10], [-15.5, 6.2, 8.8], [15.5, 6.2, 8.8], [-29, 5, 7.4], [29, 5, 7.4]] });
  mark('duanmen', 0, 830, 118, 36, r.top);
  patch(M.plaza, 0, 945, 104, 190, 0.04);
  patch(M.plaza, 0, 700, 118, 230, 0.04);
  for (const s of [-1, 1]) {
    wall(s * 59, 1040, s * 59, 848, 7, 1.6);
    wall(s * 63, 812, s * 63, 590, 7, 1.6);
    rowHall(s * 48, 1030, s * 48, 945, 8, 'yellow', 4, -s);
    rowHall(s * 48, 935, s * 48, 858, 8, 'yellow', 4, -s);
    rowHall(s * 52, 800, s * 52, 700, 8, 'yellow', 4, -s);
    rowHall(s * 52, 690, s * 52, 600, 8, 'yellow', 4, -s);
  }
}
for (let z = 870; z <= 1030; z += 32) { lantern(-30, z); lantern(30, z); }
for (let z = 610; z <= 800; z += 38) { lantern(-34, z); lantern(34, z); }

// ================= Meridian Gate 午门 (Five Phoenix Towers) =================
{
  const r = cityGate({ x: 0, z: 475, pw: 126, pd: 40, ph: 12, w: 60, d: 25, bays: 9, dBays: 5, h: 7.6, roof: 'wudian', beasts: 9,
    arches: [[0, 6.4, 9], [-13, 5, 7.6], [13, 5, 7.6]] });
  mark('wumen', 0, 475, 126, 40, r.top);
  for (const s of [-1, 1]) {
    // wing platforms 雁翅楼 reaching south
    box(M.marble, s * 50.5, 0, 542.5, 25.6, 1.4, 95.6);
    box(M.wall, s * 50.5, 1.4, 542.5, 25, 10.1, 95);
    box(M.stone, s * 50.5, 11.5, 542.5, 25.4, 0.5, 95.4);
    hall({ x: s * 50.5, z: 545, y: 12, ry: -s * Math.PI / 2, w: 70, d: 9, bays: 13, dBays: 2, h: 5, base: 0.6, roof: 'yingshan', noSteps: true, pm: 1 });
    // square double-eaved corner pavilions 阙亭 at each end of the wing
    for (const z of [503, 584]) hall({ x: s * 50.5, z, y: 12, w: 13, d: 13, bays: 3, dBays: 3, h: 5.2, base: 0.8, roof: 'cuanjian', dbl: true, noSteps: true, pm: 1.5, beasts: 5, rise: 0.8, major: true });
  }
}
