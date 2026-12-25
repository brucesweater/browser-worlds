
// ================= east & west wings of the palace =================
const sixPalaceNames = { e: ['景仁宫', '承乾宫', '钟粹宫', '延禧宫', '永和宫', '景阳宫'], w: ['永寿宫', '翊坤宫', '储秀宫', '太极殿', '长春宫', '咸福宫'] };
for (const s of [-1, 1]) {
  // Six Eastern / Six Western Palaces 东六宫 · 西六宫: consorts' residences in two columns of three
  for (const cx of [92, 145]) for (const cz of [-187, -239, -291]) court({ x: s * cx, z: cz, w: 44, d: 48, beasts: 5, trees: true });
  // Five Eastern / Five Western Lodges 乾东五所 · 乾西五所 (princes' quarters, green tiles)
  for (let k = 0; k < 5; k++) court({ x: s * (90 + k * 24), z: -352, w: 22, d: 56, tile: 'green', mainW: 13, mainD: 7, sides: false, beasts: 3 });
  // storehouse rows just inside the palace wall
  for (const [z1, z2] of [[452, 330], [270, 150], [140, 20], [10, -110], [-120, -240], [-250, -370], [-380, -462]]) rowHall(s * 352, z1, s * 352, z2, 8, 'yellow', 3.8, s < 0 ? 1 : -1);
}
mark('eastsix', 118, -239, 100, 150, 16);
mark('westsix', -118, -239, 100, 150, 16);

// Hall of Mental Cultivation 养心殿 (west) and Hall of Ancestral Worship 奉先殿 (east)
court({ x: -100, z: -130, w: 74, d: 60, mainW: 36, mainD: 14, beasts: 7, trees: true });
mark('yangxindian', -100, -130, 74, 60, 18);
court({ x: 100, z: -130, w: 74, d: 60, mainW: 40, mainD: 15, beasts: 7, mainRoof: 'wudian' });
mark('fengxiandian', 100, -130, 74, 60, 18);

// Hall of Literary Glory 文华殿 + Wenyuan Library 文渊阁 (black tiles), Hall of Martial Valour 武英殿
court({ x: 225, z: 195, w: 120, d: 140, mainW: 44, mainD: 18, beasts: 7, trees: true });
mark('wenhuadian', 225, 195, 120, 140, 20);
court({ x: -225, z: 195, w: 120, d: 140, mainW: 44, mainD: 18, beasts: 7, trees: true });
mark('wuyingdian', -225, 195, 120, 140, 20);
{
  wallRect(225, 107, 64, 34, 8, 5, 1, 'green');
  patch(M.water, 225, 118, 30, 5, 0.12); balRect(225, 118, 15, 2.5, 0.05, 3, 3, false);
  hall({ x: 225, z: 100, w: 34, d: 13, bays: 6, dBays: 3, h: 9, base: 1, roof: 'yingshan', tile: 'black', porch: true });
  mark('wenyuange', 225, 100, 36, 16, 17);
}
// South Three Lodges 南三所 (green tiles) and the Archery Pavilion 箭亭
for (const x of [165, 215, 265]) court({ x, z: 45, w: 44, d: 56, tile: 'green', beasts: 3 });
{
  const r = hall({ x: 190, z: -35, w: 36, d: 16, bays: 5, dBays: 3, h: 6, base: 1.2, roof: 'xieshan', beasts: 7, porch: true, plaque: true });
  mark('jianting', 190, -35, 40, 20, r.top);
  patch(M.plaza, 190, -35, 70, 40, 0.05);
}
// south-east Grand Secretariat yard and its western twin
court({ x: 250, z: 410, w: 140, d: 80, mainRoof: 'yingshan', mainW: 60, mainD: 12, beasts: 0 });
court({ x: -250, z: 410, w: 140, d: 80, mainRoof: 'yingshan', mainW: 60, mainD: 12, beasts: 0 });
// western compounds: Office of Household Affairs yard, Palace of Compassion and Tranquility, dowager palaces
court({ x: -215, z: 45, w: 120, d: 90, tile: 'green', beasts: 3 });
court({ x: -225, z: -65, w: 110, d: 106, mainW: 48, mainD: 18, beasts: 7, trees: true });
mark('cininggong', -225, -65, 110, 106, 18);
court({ x: -245, z: -178, w: 80, d: 92, beasts: 5, trees: true });
court({ x: -245, z: -285, w: 80, d: 106, beasts: 5, trees: true });
court({ x: -250, z: -410, w: 96, d: 120, beasts: 5, trees: true });
for (const [x, z] of [[-225, 1], [-270, -20], [-180, -30]]) TREES.cypress.push([x, z, 9, 2.4]);

// ================= Palace of Tranquil Longevity 宁寿宫 (Qianlong's retirement palace) =================
const dragonTex = canvasTex(512, 64, (g, w, h) => {
  const grd = g.createLinearGradient(0, 0, 0, h);
  grd.addColorStop(0, '#2f6f8f'); grd.addColorStop(0.6, '#2c7f78'); grd.addColorStop(1, '#1f5a66');
  g.fillStyle = grd; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(210,240,235,.55)'; g.lineWidth = 1.2;
  for (let y = 44; y < h; y += 5) { g.beginPath(); for (let x = 0; x <= w; x += 4) g.lineTo(x, y + Math.sin(x * 0.12 + y) * 2); g.stroke(); }
  const cols = ['#e7b83b', '#f0ead8', '#6b4aa0', '#3b73b8', '#e7b83b', '#3b73b8', '#6b4aa0', '#f0ead8', '#e7b83b'];
  cols.forEach((c, i) => {
    const cx = 28 + i * (w - 56) / 8;
    g.strokeStyle = c; g.lineWidth = 7; g.lineCap = 'round';
    g.beginPath(); for (let t = 0; t <= 1; t += 0.04) g.lineTo(cx - 20 + t * 40, 30 + Math.sin(t * 7 + i) * 12); g.stroke();
    g.fillStyle = c; g.beginPath(); g.arc(cx + (i % 2 ? -20 : 20), 26, 6, 0, 7); g.fill();
    g.fillStyle = '#f4e3b0'; g.beginPath(); g.arc(cx, 12, 3.2, 0, 7); g.fill();
  });
  g.fillStyle = '#d9a441'; g.fillRect(0, 0, w, 3); g.fillRect(0, h - 3, w, 3);
});
M.dragon = std({ color: 0xffffff, map: dragonTex, roughness: 0.35, metalness: 0.05 });
{
  // Nine-Dragon Wall 九龙壁: 29.4 m long, 3.5 m high, 270 glazed tiles
  box(M.marble, 280, 0, -38, 31, 1.2, 2.2);
  box(M.dragon, 280, 1.2, -38, 29.4, 3.5, 1.4);
  roof({ x: 280, y: 4.7, z: -38, ex: 15.4, ez: 1.6, H: 1.3, type: 'wudian', tile: 'yellow', lift: 0.25, flare: 0.2, nu: 14, nt: 4 });
  mark('jiulongbi', 280, -38, 32, 4, 7);

  wall(225, -55, 272, -55, 7, 1.4); wall(288, -55, 335, -55, 7, 1.4);
  wall(225, -440, 335, -440, 7, 1.4); wall(225, -55, 225, -440, 7, 1.4); wall(335, -55, 335, -440, 7, 1.4);
  patch(M.paving, 280, -247, 108, 382, 0.05);
  smallGate(280, -55, 0, 12);
  hall({ x: 280, z: -92, w: 30, d: 12, bays: 5, dBays: 2, h: 5.2, base: 1.4, roof: 'xieshan', beasts: 5, doorsBack: true, backSteps: true, plaque: true });
  wall(226, -92, 263, -92, 6.5, 1.3); wall(297, -92, 334, -92, 6.5, 1.3);
  box(M.marble, 280, 0, -108, 7, 1.6, 12);
  const r = hall({ x: 280, z: -135, w: 44, d: 21, bays: 9, dBays: 4, h: 7, base: 2, pm: 3, major: true, bal: true, roof: 'wudian', dbl: true, beasts: 9, plaque: true, upH: 2.8, rise: 0.58 });
  mark('ningshougong', 280, -150, 110, 110, r.top);
  hall({ x: 280, z: -180, w: 40, d: 16, bays: 7, dBays: 3, h: 6, base: 1.4, roof: 'xieshan', beasts: 7, backSteps: true });
  wall(226, -200, 272, -200, 6.5, 1.3); wall(288, -200, 334, -200, 6.5, 1.3);
  smallGate(280, -200, 0, 10);
  for (const [z, w, d] of [[-238, 30, 14], [-288, 32, 16], [-334, 28, 13]]) hall({ x: 280, z, w, d, bays: 7, dBays: 3, h: 5.4, base: 1.2, roof: 'xieshan', beasts: 5 });
  hall({ x: 280, z: -418, w: 40, d: 12, bays: 9, dBays: 2, h: 5, base: 1, roof: 'xieshan', dbl: true, upH: 3.4, beasts: 3 });
  // Qianlong Garden 乾隆花园 along the west side
  crossPavilion(246, -262);
  hall({ x: 246, z: -330, w: 16, d: 12, bays: 3, dBays: 3, h: 4.4, base: 1, roof: 'xieshan', beasts: 3 });
  hall({ x: 247, z: -392, w: 17, d: 17, bays: 5, dBays: 5, h: 5.4, base: 1.4, roof: 'cuanjian', dbl: true, upH: 4.6, rise: 0.8, beasts: 5, major: true });
  for (let z = -215; z > -430; z -= 9) for (const x of [234, 258]) if ((Math.abs(z + 262) > 14) && (Math.abs(z + 330) > 11) && (Math.abs(z + 392) > 14)) TREES.cypress.push([x, z, 8, 1.9]);
  // Pavilion of Cheerful Melodies 畅音阁: three-storey opera stage facing north, with the viewing hall opposite
  withFrame(316, -252, Math.PI, () => {
    box(M.stone, 0, 0, 0, 20, 1.2, 20);
    for (let i = 0; i < 3; i++) {
      const y = 1.2 + i * 6.2, s = 17 - i * 2.4;
      box(M.red, 0, y, 0, s - 1.4, 5.2, s - 1.4);
      box(M.door, 0, y + 0.8, (s - 1.4) / 2 + 0.02, s - 3, 3.6, 0.1);
      box(M.bracket, 0, y + 5.2, 0, s - 0.6, 0.6, s - 0.6);
      if (i < 2) roof({ x: 0, y: y + 5.8, z: 0, ex: s / 2 + 1.4, ez: s / 2 + 1.4, H: 1.4, type: 'skirt', xTop: (s - 3.4) / 2, zTop: (s - 3.4) / 2, tile: 'yellow', beasts: 3 });
      else roof({ x: 0, y: y + 5.8, z: 0, ex: s / 2 + 1.6, ez: s / 2 + 1.2, H: 4.6, type: 'xieshan', tile: 'yellow', beasts: 5 });
    }
  });
  mark('changyinge', 316, -252, 20, 20, 25);
  hall({ x: 316, z: -290, w: 24, d: 10, bays: 5, dBays: 2, h: 4.6, base: 0.8, roof: 'yingshan', dbl: true, upH: 3.4 });
  box(M.marble, 322, 0, -428, 2, 0.6, 2); // Well of Consort Zhen 珍妃井
}
