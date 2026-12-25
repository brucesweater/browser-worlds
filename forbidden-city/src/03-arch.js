
// ================= architectural components =================
M.plaque = std({ color: 0x1b3764, roughness: 0.6 });
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const TREES = { cypress: [], broad: [], pine: [], willow: [] };
const LAMPS = [];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// 须弥座 platform: plinth, recessed waist, top slab
function platform(x, y, z, w, d, h, mat = M.marble) {
  if (h <= 0.05) return;
  box(mat, x, y, z, w + 0.5, h * 0.22, d + 0.5);
  box(mat, x, y + h * 0.22, z, w - 0.2, h * 0.56, d - 0.2);
  box(mat, x, y + h * 0.78, z, w + 0.3, h * 0.22, d + 0.3);
}
// marble balustrade with dragon-head spouts (螭首) below each post
function balLine(ax, az, bx, bz, y, spouts = false, outX = 0, outZ = 0, mat = M.marble) {
  const len = Math.hypot(bx - ax, bz - az); if (len < 0.8) return;
  const n = Math.max(1, Math.round(len / 1.7)), ry = -Math.atan2(bz - az, bx - ax);
  inst(mat, UB, (ax + bx) / 2, y + 0.55, (az + bz) / 2, len, 0.5, 0.16, ry);
  inst(mat, UB, (ax + bx) / 2, y + 0.9, (az + bz) / 2, len, 0.12, 0.2, ry);
  for (let k = 0; k <= n; k++) {
    const t = k / n, px = ax + (bx - ax) * t, pz = az + (bz - az) * t;
    inst(mat, UB, px, y + 0.65, pz, 0.24, 1.3, 0.24, ry);
    if (spouts) inst(mat, UB, px + outX * 0.45, y - 0.35, pz + outZ * 0.45, 0.24 + Math.abs(outX) * 0.6, 0.22, 0.24 + Math.abs(outZ) * 0.6);
  }
}
// rectangle of balustrade with openings on the south (front) and north side, width `gap`
function balRect(cx, cz, hw, hd, y, gapS = 0, gapN = 0, spouts = false, mat = M.marble) {
  const side = (z, gap, dir) => {
    if (gap > 0) { balLine(cx - hw, z, cx - gap / 2, z, y, spouts, 0, dir, mat); balLine(cx + gap / 2, z, cx + hw, z, y, spouts, 0, dir, mat); }
    else balLine(cx - hw, z, cx + hw, z, y, spouts, 0, dir, mat);
  };
  side(cz + hd, gapS, 1); side(cz - hd, gapN, -1);
  balLine(cx - hw, cz - hd, cx - hw, cz + hd, y, spouts, -1, 0, mat);
  balLine(cx + hw, cz - hd, cx + hw, cz + hd, y, spouts, 1, 0, mat);
}
// flight of steps descending toward local +z from edge z0; `ramp` adds the carved imperial way (御路)
function steps(x, y, z0, width, height, ramp = false, mat = M.marble, dir = 1) {
  if (height < 0.2) return;
  const n = clamp(Math.round(height / 0.32), 2, 40), sh = height / n, sd = 0.42;
  for (let k = 0; k < n; k++) box(mat, x, y, z0 + dir * (k * sd + sd / 2), width, height - k * sh, sd);
  box(mat, x - width / 2 - 0.25, y, z0 + dir * n * sd / 2, 0.5, height * 0.55, n * sd);
  box(mat, x + width / 2 + 0.25, y, z0 + dir * n * sd / 2, 0.5, height * 0.55, n * sd);
  if (ramp) {
    const a = V3(x, y + height + 0.1, z0), b = V3(x, y + 0.1, z0 + dir * n * sd);
    beam(M.marble, a, b, width * 0.34, 0.35, 0);
  }
  return n * sd;
}

// Timber hall: columns, lattice doors, painted architrave, bracket band, single or double eaves
function hall(o) {
  const w = o.w, d = o.d, y = o.y || 0;
  const bays = o.bays || Math.max(3, (Math.round(w / 5) | 1));
  const dBays = o.dBays || Math.max(2, Math.round(d / (w / bays)));
  const bw = w / bays, dw = d / dBays;
  const h = o.h || clamp(d * 0.3, 3.2, 12);
  const base = o.base ?? clamp(d * 0.06, 0.6, 2);
  const cr = clamp(bw * 0.075, 0.16, 0.6);
  const bh = clamp(bw * 0.2, 0.45, 1.8);
  const ov = o.ov || clamp(d * 0.11, 1.1, 4.2);
  const tile = o.tile || 'yellow';
  const roofType = o.roof || 'xieshan';
  let top = 0;
  withFrame(o.x, o.z, o.ry || 0, () => {
    const pm = o.pm ?? clamp(d * 0.1, 1.2, 5);
    if (!o.noPlatform) platform(0, y, 0, w + pm * 2, d + pm * 2, base, o.baseMat || (o.major ? M.marble : M.stone));
    if (o.bal) balRect(0, 0, w / 2 + pm - 0.3, d / 2 + pm - 0.3, y + base, bw * 1.2, o.balN ? bw * 1.2 : 0, true);
    if (!o.noSteps && base > 0.3) {
      steps(0, y, d / 2 + pm, Math.min(w * 0.4, bw * 1.1), base, o.major, o.baseMat || M.stone);
      if (o.major && bays >= 7) for (const sx of [-1, 1]) steps(sx * bw * 2, y, d / 2 + pm, bw * 0.8, base, false, o.baseMat || M.stone);
      if (o.backSteps) steps(0, y, -(d / 2 + pm), bw * 0.9, base, false, o.baseMat || M.stone, -1);
    }
    const y0 = y + base;
    // columns
    const porch = o.porch ? Math.min(dw, 2.8) : 0;
    for (let i = 0; i <= bays; i++) for (const sz of [1, -1]) cyl(M.red, -w / 2 + i * bw, y0, sz * d / 2, cr, h, !o.major);
    for (let j = 1; j < dBays; j++) for (const sx of [1, -1]) cyl(M.red, sx * w / 2, y0, -d / 2 + j * dw, cr, h, !o.major);
    // enclosure
    const fz = d / 2 - porch - 0.3;
    box(M.wall, 0, y0, -d / 2 + 0.35, w - 0.2, h * 0.9, 0.5);
    for (const sx of [1, -1]) box(M.wall, sx * (w / 2 - 0.35), y0, -porch / 2, 0.5, h * 0.9, d - porch - 0.2);
    const doorH = h * 0.8;
    for (let i = 0; i < bays; i++) {
      const cx = -w / 2 + (i + 0.5) * bw;
      box(M.door, cx, y0, fz, bw - cr * 2.2, doorH, 0.22);
      if (o.doorsBack) box(M.door, cx, y0, -d / 2 + 0.62, bw - cr * 2.2, doorH, 0.15);
    }
    box(M.red, 0, y0 + doorH, fz, w - 0.2, h * 0.9 - doorH, 0.3);
    if (porch) for (const sx of [1, -1]) box(M.wall, sx * (w / 2 - 0.35), y0, d / 2 - porch / 2, 0.5, h * 0.9, porch - 0.2);
    // painted architrave + bracket band, one texture repeat per bay
    const ah = h * 0.12;
    for (let i = 0; i < bays; i++) for (const sz of [1, -1]) {
      const cx = -w / 2 + (i + 0.5) * bw;
      box(M.paint, cx, y0 + h - ah, sz * (d / 2), bw, ah, 0.55);
      box(M.bracket, cx, y0 + h, sz * (d / 2 + 0.15), bw, bh, 0.7);
    }
    for (let j = 0; j < dBays; j++) for (const sx of [1, -1]) {
      const cz = -d / 2 + (j + 0.5) * dw;
      box(M.paint, sx * (w / 2), y0 + h - ah, cz, 0.55, ah, dw);
      box(M.bracket, sx * (w / 2 + 0.15), y0 + h, cz, 0.7, bh, dw);
    }
    box(M.rafter, 0, y0 + h, 0, w - 0.4, bh, d - 0.4);
    const yE = y0 + h + bh;
    const ex = w / 2 + ov, ez = d / 2 + ov;
    const rise = o.rise || (roofType === 'cuanjian' ? 0.9 : 0.64);
    if (o.dbl) {
      const inset = Math.min(bw * 1.0, d * 0.22);
      const ux = w / 2 - inset, uz = d / 2 - inset;
      const Hs = (ez - uz) * 0.42;
      roof({ x: 0, y: yE, z: 0, ex, ez, H: Hs, type: 'skirt', xTop: ux, zTop: uz, tile, beasts: o.beasts });
      const upH = o.upH || Math.max(2.2, h * 0.42);
      const yU = yE + Hs - 0.3;
      box(M.wall, 0, yU, 0, ux * 2, upH, uz * 2);
      box(M.door, 0, yU + upH * 0.2, uz + 0.02, ux * 2 - 1, upH * 0.5, 0.1);
      const ubh = bh * 0.9;
      const ub = Math.max(1, Math.round(ux * 2 / bw));
      for (let i = 0; i < ub; i++) for (const sz of [1, -1]) box(M.bracket, -ux + (i + 0.5) * (ux * 2 / ub), yU + upH, sz * (uz + 0.1), ux * 2 / ub, ubh, 0.6);
      for (const sx of [1, -1]) box(M.bracket, sx * (ux + 0.1), yU + upH, 0, 0.6, ubh, uz * 2);
      if (o.plaque) {
        box(M.gold, 0, yU + upH * 0.08, uz + ov * 0.25 + 0.15, bw * 0.9, upH * 0.95, 0.16);
        box(M.plaque, 0, yU + upH * 0.08 + 0.12, uz + ov * 0.25 + 0.25, bw * 0.9 - 0.3, upH * 0.95 - 0.24, 0.1);
      }
      const ex2 = ux + ov * 0.95, ez2 = uz + ov * 0.95;
      if (roofType === 'round') { roundRoof(0, yU + upH + ubh, 0, ex2, ez2 * rise, tile); top = yU + upH + ubh + ez2 * rise; }
      else top = roof({ x: 0, y: yU + upH + ubh, z: 0, ex: ex2, ez: ez2, H: ez2 * rise, type: roofType, tile, beasts: o.beasts, finial: o.finial }).top;
    } else {
      if (o.plaque) {
        box(M.gold, 0, y0 + h - ah - bh * 1.7, d / 2 + 0.45, bw * 0.8, bh * 1.6, 0.14);
        box(M.plaque, 0, y0 + h - ah - bh * 1.7 + 0.1, d / 2 + 0.55, bw * 0.8 - 0.25, bh * 1.6 - 0.2, 0.08);
      }
      const r = roof({ x: 0, y: yE, z: 0, ex, ez, H: (roofType === 'cuanjian' ? ex : ez) * rise, type: roofType, tile, beasts: o.beasts, finial: o.finial });
      top = r.top;
    }
  });
  return { top };
}

// arched opening (dark) on a platform face; local frame faces +z
function archFace(x, zFace, w, h, y = 0) {
  const r = w / 2;
  box(M.dark, x, y, zFace, w, h - r, 0.3);
  inst(M.dark, UC, x, y + h - r, zFace, w, 0.3, w, 0, Math.PI / 2, 0);
}
// Gate tower on a masonry platform (城台): Tiananmen, Duanmen, Meridian Gate, Gate of Divine Prowess...
function cityGate(o) {
  let top = 0;
  withFrame(o.x, o.z, o.ry || 0, () => {
    const pw = o.pw, pd = o.pd, ph = o.ph, mat = o.mat || M.wall;
    box(M.marble, 0, 0, 0, pw + 0.6, 1.4, pd + 0.6);
    box(mat, 0, 1.4, 0, pw, ph - 1.4 - 0.5, pd);
    box(M.stone, 0, ph - 0.5, 0, pw + 0.4, 0.5, pd + 0.4);
    for (const a of (o.arches || [])) for (const s of [1, -1]) archFace(a[0], s * (pd / 2 + 0.02), a[1], a[2]);
    // parapet with yellow-glazed coping
    const pz = pd / 2 - 0.4, px = pw / 2 - 0.4;
    for (const s of [1, -1]) { box(mat, 0, ph, s * pz, pw - 0.4, 1.3, 0.6); prism(M.ridge, 0, ph + 1.3, s * pz, pw - 0.2, 0.45, 1.2); }
    for (const s of [1, -1]) { box(mat, s * px, ph, 0, 0.6, 1.3, pd - 0.4); prism(M.ridge, s * px, ph + 1.3, 0, pd - 0.2, 0.45, 1.2, Math.PI / 2); }
    const r = hall({ x: 0, z: o.hz || 0, y: ph, w: o.w, d: o.d, bays: o.bays, dBays: o.dBays, h: o.h, base: 1.2, pm: 2, major: true, bal: true, balN: true, noSteps: true, roof: o.roof, dbl: o.dbl !== false, beasts: o.beasts, plaque: true, porch: true, doorsBack: true, tile: o.tile });
    top = r.top;
  });
  return { top };
}
// straight wall with glazed-tile coping
function wall(x1, z1, x2, z2, h = 6, t = 1.4, tile = 'yellow', mat = M.wall) {
  const len = Math.hypot(x2 - x1, z2 - z1); if (len < 0.5) return;
  const ry = -Math.atan2(z2 - z1, x2 - x1), cx = (x1 + x2) / 2, cz = (z1 + z2) / 2;
  inst(M.stone, UB, cx, 0.3, cz, len, 0.6, t + 0.25, ry);
  inst(mat, UB, cx, 0.6 + (h - 0.6) / 2, cz, len, h - 0.6, t, ry);
  inst(M.rafter, UB, cx, h + 0.1, cz, len + 0.2, 0.25, t + 0.5, ry);
  inst(TILE[tile][1], UP, cx, h + 0.22, cz, len + 0.6, t * 0.55 + 0.4, t + 1.2, ry);
}
// walls around a rectangle (local), leaving a gap on the south for a gate
function wallRect(cx, cz, w, d, gapS = 0, h = 6, t = 1.2, tile = 'yellow', gapN = 0) {
  const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2;
  if (gapS) { wall(x0, z1, cx - gapS / 2, z1, h, t, tile); wall(cx + gapS / 2, z1, x1, z1, h, t, tile); } else wall(x0, z1, x1, z1, h, t, tile);
  if (gapN) { wall(x0, z0, cx - gapN / 2, z0, h, t, tile); wall(cx + gapN / 2, z0, x1, z0, h, t, tile); } else wall(x0, z0, x1, z0, h, t, tile);
  wall(x0, z0, x0, z1, h, t, tile); wall(x1, z0, x1, z1, h, t, tile);
}
// small glazed gateway in a courtyard wall (琉璃门 / 垂花门 simplified)
function smallGate(x, z, ry, w = 8, tile = 'yellow') {
  hall({ x, z, ry, w, d: 5, bays: 3, dBays: 2, h: 3.6, base: 0.6, roof: 'xieshan', tile, pm: 1 });
}
// long side hall (廊庑 / 配殿) between two points, doors facing `face` (+1 = local +z of segment normal)
function rowHall(x1, z1, x2, z2, d = 8, tile = 'yellow', h = 4, face = 1, roof = 'yingshan') {
  const len = Math.hypot(x2 - x1, z2 - z1);
  const ang = Math.atan2(x2 - x1, z2 - z1);            // direction of the segment
  const ry = ang + (face > 0 ? -Math.PI / 2 : Math.PI / 2);
  hall({ x: (x1 + x2) / 2, z: (z1 + z2) / 2, ry, w: len, d, bays: Math.max(3, Math.round(len / 4.2)), dBays: 2, h, base: 0.6, roof, tile, noSteps: true, pm: 1 });
}
// palace-wall city wall: sloped red masonry, crenellated outer parapet, inner low wall
function cityWall(x1, z1, x2, z2, outX, outZ) {
  const len = Math.hypot(x2 - x1, z2 - z1), ry = -Math.atan2(z2 - z1, x2 - x1);
  const cx = (x1 + x2) / 2, cz = (z1 + z2) / 2, H = 10, W = 7.6;
  inst(M.stone, UB, cx, 0.6, cz, len, 1.2, W + 1.2, ry);
  inst(M.cityWall, UB, cx, 1.2 + (H - 1.2) / 2, cz, len, H - 1.2, W, ry);
  inst(M.stone, UB, cx, H + 0.1, cz, len, 0.2, W - 0.2, ry);
  const ox = outX * (W / 2 - 0.3), oz = outZ * (W / 2 - 0.3);
  inst(M.cityWall, UB, cx + ox, H + 0.6, cz + oz, len, 1.0, 0.6, ry);
  const n = Math.floor(len / 3.2);
  for (let k = 0; k < n; k++) {
    const t = (k + 0.5) / n;
    inst(M.cityWall, UB, x1 + (x2 - x1) * t + ox, H + 1.1 + 0.8, z1 + (z2 - z1) * t + oz, 1.9, 1.6, 0.6, ry);
  }
  inst(M.cityWall, UB, cx - ox, H + 0.5, cz - oz, len, 1.0, 0.5, ry);
}
// generic courtyard compound: gate, main hall, rear hall, side halls, wall
function court(o) {
  const w = o.w, d = o.d, tile = o.tile || 'yellow';
  withFrame(o.x, o.z, o.ry || 0, () => {
    wallRect(0, 0, w, d, 9, o.wallH || 6, 1.1, tile);
    smallGate(0, d / 2, 0, 8, tile);
    patch(M.paving, 0, 0, w - 2, d - 2, 0.06);
    const mw = o.mainW || w * 0.52, md = o.mainD || d * 0.22;
    hall({ x: 0, z: o.mainZ ?? -d * 0.06, w: mw, d: md, base: 1, roof: o.mainRoof || 'xieshan', tile, bal: false, beasts: o.beasts || 5, plaque: true });
    if (o.rear !== false) hall({ x: 0, z: -d * 0.36, w: mw * 0.95, d: md * 0.85, base: 0.7, roof: 'yingshan', tile, beasts: 0 });
    if (o.sides !== false) for (const s of [-1, 1]) hall({ x: s * w * 0.37, z: d * 0.17, ry: -s * Math.PI / 2, w: d * 0.28, d: w * 0.11, base: 0.6, roof: 'yingshan', tile, noSteps: true });
    if (o.trees) for (const s of [-1, 1]) TREES.cypress.push([s * w * 0.18, d * 0.2, 9, 2.2, FRAME.clone()]);
  });
}
// bronze cauldron (吉祥缸), stone/bronze lion, huabiao column, sundial, lantern
function cauldron(x, z, r = 0.8) { cyl(M.bronze, x, 0, z, r * 0.6, 0.3); cyl(M.bronze, x, 0.3, z, r, 1.1); }
function lion(x, z, ry, s = 1, mat = M.bronze) {
  withFrame(x, z, ry, () => {
    box(M.marble, 0, 0, 0, 2.4 * s, 1.4 * s, 3.2 * s);
    box(mat, 0, 1.4 * s, -0.3 * s, 1.5 * s, 1.1 * s, 2.2 * s);
    box(mat, 0, 2.3 * s, 0.35 * s, 1.4 * s, 1.5 * s, 1.2 * s);
    box(mat, 0, 3.6 * s, 0.45 * s, 1.2 * s, 1.1 * s, 1.1 * s);
    inst(mat, US, 0.7 * s, 1.9 * s, 0.6 * s, 0.8 * s, 0.8 * s, 0.8 * s);
  });
}
function huabiao(x, z, ry = 0) {
  withFrame(x, z, ry, () => {
    box(M.marble, 0, 0, 0, 3.4, 1.2, 3.4);
    box(M.marble, 0, 1.2, 0, 2.6, 0.4, 2.6);
    cyl(M.marble, 0, 1.6, 0, 0.5, 7.2, true);
    box(M.marble, 0, 6.2, 0, 3.2, 0.9, 0.3);
    cyl(M.marble, 0, 8.8, 0, 0.9, 0.3);
    box(M.marble, 0, 9.1, 0, 0.5, 0.5, 0.8);
    balLine(-2, 2, 2, 2, 0, false); balLine(-2, -2, 2, -2, 0, false); balLine(-2, -2, -2, 2, 0, false); balLine(2, -2, 2, 2, 0, false);
  });
}
function lantern(x, z, h = 3.2) {
  box(M.stone, x, 0, z, 0.5, 0.4, 0.5);
  cyl(M.red, x, 0.4, z, 0.08, h - 1.2, true);
  box(M.lamp, x, h - 0.9, z, 0.5, 0.7, 0.5);
  prism(M.ridge, x, h - 0.2, z, 0.8, 0.35, 0.8);
  LAMPS.push([x, h - 0.55, z]);
}
