// ───────────────────────────────────────────────────────────────────────────
// 31 · City layout — blocks, façade clutter, poles, cables, signals, signs
// ───────────────────────────────────────────────────────────────────────────
const FZ = -8.5;                                          // far building line on the avenue
const cornerL = bld(-21, -3.3, FZ, -27, 26, { fh: 3.4, bay: 3.0, win: 0.7, lit: 0.5, tint: [0.1, 0.095, 0.1] });
const cornerR = bld(3.3, 19, FZ, -25, 33, { fh: 3.5, bay: 3.3, win: 0.62, lit: 0.42, tint: [0.075, 0.085, 0.095] });
const avenue = [cornerL, cornerR];
{ let x = -21.9; for (let i = 0; i < 5; i++) { const w = rr(11, 18); avenue.push(bld(x - w, x, FZ - rr(0, 1.2), FZ - rr(16, 26), rr(16, 44))); x -= w + rr(0.7, 1.6); } }
{ let x = 19.9; for (let i = 0; i < 5; i++) { const w = rr(11, 18); avenue.push(bld(x, x + w, FZ - rr(0, 1.2), FZ - rr(16, 26), rr(16, 44))); x += w + rr(0.7, 1.6); } }
const alleyL = [], alleyR = [];
{ let z = -27.7; while (z > -104) { const d = rr(10, 18); alleyL.push(bld(-rr(14, 20), -3.3 - rr(0, 0.7), z, z - d, rr(14, 46))); z -= d + rr(0.5, 1.4); } }
{ let z = -25.7; while (z > -104) { const d = rr(10, 18); alleyR.push(bld(3.3 + rr(0, 0.7), rr(14, 20), z, z - d, rr(14, 46))); z -= d + rr(0.5, 1.4); } }
const tower = bld(-15, 15, -108, -132, 88, { fh: 3.6, bay: 2.6, win: 0.8, lit: 0.72, tint: [0.05, 0.055, 0.065] });
for (let i = 0; i < 30; i++) {                            // far skyline, lost in haze
  const xx = rr(-210, 210), zz = -rr(140, 310), w = rr(14, 34), h = rr(50, 175);
  bld(xx - w / 2, xx + w / 2, zz, zz - w, h, { lit: rr(0.3, 0.7), tint: [0.04, 0.045, 0.05] });
  box(xx, h + 1.2, zz - w / 2, 0.7, 0.7, 0.7, { c: [1, 0.03, 0.02], p: [1, -60, 0.5, 0] });       // blinking beacon
}

// ── Façade clutter on a +z-facing front: AC units, balconies / fire escapes, pipes, awnings
function balcony(x, y, z, w) {
  const P = { c: C.rust, p: [0.3, 0, 0.6, 0.7] }, R = { c: C.steel, p: [1, 0, 0.45, 0.8] };
  box(x, y, z + 0.6, w, 0.06, 1.15, P);
  for (const hh of [0.5, 0.98]) { box(x, y + hh, z + 1.16, w, 0.035, 0.035, R); box(x - w / 2, y + hh, z + 0.6, 0.035, 0.035, 1.15, R); box(x + w / 2, y + hh, z + 0.6, 0.035, 0.035, 1.15, R); }
  for (let k = 0; k <= 6; k++) box(x - w / 2 + (w * k) / 6, y + 0.5, z + 1.16, 0.03, 1.0, 0.03, R);
}
function clutterFront(f, dense) {
  const [fh, bay] = f.style, nb = Math.max(1, Math.round(f.sx / bay)), bw = f.sx / nb, floors = Math.min(Math.floor(f.h / fh) - 1, dense ? 7 : 4);
  for (let b = 0; b < nb; b++) {
    const cx = f.x0 + (b + 0.5) * bw;
    for (let fl = 1; fl <= floors; fl++) {
      const y = fl * fh;
      if (rnd() < (dense ? 0.42 : 0.2)) {                 // AC condenser on a bracket
        const ax = cx + bw * 0.3 * (rnd() < 0.5 ? -1 : 1), ay = y + 0.42;
        box(ax, ay, f.zf + 0.32, 0.82, 0.56, 0.48, { c: C.pale, p: [0.05, 0, 0.5, 0.3] });
        box(ax, ay - 0.31, f.zf + 0.3, 0.9, 0.04, 0.56, { c: C.steel, p: [1, 0, 0.5, 0.8] });
        cyl(ax, ay, f.zf + 0.565, 0.2, 0.02, { rx: Math.PI / 2, c: C.dark, p: [1, 0, 0.5, 0.5] });
      }
      if (dense && b % 2 === (fl % 2) && rnd() < 0.5) balcony(cx, y + 0.05, f.zf, bw * 0.84);
    }
    if (rnd() < 0.6) box(cx, fh * 0.86, f.zf + 0.62, bw * 0.9, 0.05, 1.3, { rx: 0.3, c: rnd() < 0.5 ? C.awnR : C.awnG, p: [0.5, 0, 0.7, 0] });   // awning
  }
  if (dense) {                                            // zig-zag ladder between balconies
    for (let fl = 1; fl < floors; fl++) box(f.x0 + bw * (fl % 2 ? 0.5 : 1.5), fl * fh + fh / 2, f.zf + 0.95, 0.05, fh * 1.25, 0.5, { rz: fl % 2 ? 0.62 : -0.62, c: C.rust, p: [1, 0, 0.6, 0.7] });
  }
  for (let k = 0; k < (dense ? 3 : 1); k++) { const px = rr(f.x0 + 0.4, f.x1 - 0.4), ph = Math.min(f.h, rr(9, 30)); cyl(px, ph / 2, f.zf + 0.09, 0.055, ph, { c: C.steel, p: [1, 0, 0.4, 0.8] }); }
  // roof: tank, parapet rail, mast
  if (f.h < 60) {
    cyl(rr(f.x0 + 2, f.x1 - 2), f.h + 1.6, f.zf - rr(2, 5), 1.1, 2.2, { c: C.tank, p: [0.25, 0, 0.5, 0.5] });
    cyl(rr(f.x0 + 1, f.x1 - 1), f.h + 3, f.zf - 1.5, 0.035, 6, { c: C.steel, p: [1, 0, 0.4, 0.8] });
  }
}
clutterFront(cornerL, true); clutterFront(cornerR, true);
for (const f of avenue.slice(2)) clutterFront(f, false);
// alley walls: condensers, ducts and service pipes stick out into the slot
function clutterAlley(f, side) {
  const wx = side < 0 ? f.x1 : f.x0, n = Math.round(f.sz / 2.2);
  for (let k = 0; k < n; k++) {
    const z = f.zf - rr(0.6, f.sz - 0.6), y = rr(3, Math.min(f.h - 1, 20));
    if (rnd() < 0.55) { box(wx - side * 0.3, y, z, 0.5, 0.56, 0.82, { c: C.pale, p: [0.05, 0, 0.5, 0.3] }); box(wx - side * 0.3, y - 0.31, z, 0.58, 0.04, 0.9, { c: C.steel, p: [1, 0, 0.5, 0.8] }); }
    else cyl(wx - side * 0.1, y / 2 + 2, z, 0.06, y + 4, { c: rnd() < 0.3 ? C.rust : C.steel, p: [1, 0, 0.4, 0.8] });
  }
  if (rnd() < 0.7) box(wx - side * 0.55, rr(5, 9), f.zf - f.sz / 2, 0.7, 0.5, f.sz * 0.8, { c: C.steel, p: [0.3, 0, 0.35, 0.9] });   // duct run
}
alleyL.forEach(f => clutterAlley(f, -1)); alleyR.forEach(f => clutterAlley(f, 1));
clutterAlley(cornerL, -1); clutterAlley(cornerR, 1);

// ── Utility poles + catenary cables
const poles = [];
function pole(x, z, h = 10.5, lamp = 0) {
  NOB = 1;
  cyl(x, h / 2, z, 0.14, h, { c: C.conc, p: [0.15, 0, 0.7, 0] });
  for (const dy of [0.5, 1.25]) { box(x, h - dy, z, 2.3, 0.09, 0.09, { c: C.steel, p: [1, 0, 0.5, 0.7] }); for (const dx of [-1.05, -0.5, 0.5, 1.05]) cyl(x + dx, h - dy + 0.13, z, 0.035, 0.16, { c: C.pale, p: [0.1, 0, 0.3, 0] }); }
  if (rnd() < 0.7) cyl(x + 0.42, h - 2.7, z, 0.3, 0.95, { c: C.tank, p: [0.3, 0, 0.4, 0.6] });     // transformer
  if (lamp) { box(x + lamp * 0.9, h - 3.2, z, 1.8, 0.07, 0.07, { c: C.steel, p: [1, 0, 0.5, 0.7] }); box(x + lamp * 1.7, h - 3.3, z, 0.6, 0.12, 0.26, { c: [0.7, 0.85, 1], p: [0, 30, 0.4, 0] }); }
  NOB = 0;
  const P = { x, z, h }; poles.push(P); return P;
}
function span(a, b) {
  for (const [dy, dx] of [[0.37, -1.05], [0.37, 0.5], [1.12, -0.5], [1.12, 1.05]]) wire([a.x + dx, a.h - dy, a.z], [b.x + dx, b.h - dy, b.z], rr(0.35, 0.9));
  wire([a.x, a.h - 3.6, a.z], [b.x, b.h - 3.8, b.z], rr(0.9, 1.7), 0.02);                        // fat telecom bundle
  if (rnd() < 0.6) wire([a.x, a.h - 4.3, a.z], [b.x, b.h - 4.4, b.z], rr(1.2, 2.2), 0.013);
}
const pNL = pole(-8.2, 7.3, 11), pNR = pole(8.6, 7.5, 10.4);          // near kerb — pure foreground
const pFL = pole(-4.25, -7.1, 10.6), pFR = pole(5.4, -6.7, 11.2, -1); // far kerb (right one carries the street lamp)
span(pNL, pFL); span(pNR, pFR); span(pNL, pNR); span(pFL, pFR); span(pNL, pFR);
{ let prev = pFL, side = 1; for (let z = -22; z > -100; z -= rr(17, 24)) { const p = pole(side * 2.85, z, rr(9.5, 11.5), rnd() < 0.5 ? -side : 0); span(prev, p); prev = p; side = -side; } }
for (let k = 0; k < 14; k++) {                            // slack lines strung straight across the alley
  const z = rr(-12, -95), y = rr(4.5, 13);
  wire([-3.3, y, z], [3.3, y + rr(-1.5, 1.5), z + rr(-3, 3)], rr(0.3, 1.1), 0.008);
}
// ── Signals at the crossing
NOB = 1;
cyl(4.7, 3.4, -6.45, 0.11, 6.8, { c: C.steel, p: [0.2, 0, 0.4, 0.8] });
box(2.9, 6.55, -6.45, 3.7, 0.1, 0.1, { c: C.steel, p: [1, 0, 0.4, 0.8] });
box(1.7, 6.2, -6.45, 1.35, 0.44, 0.3, { c: C.dark, p: [1, 0, 0.4, 0.5] });
for (const [dx, col, em] of [[-0.42, [0.05, 1, 0.5], 0.02], [0, [1, 0.7, 0.05], 0.02], [0.42, [1, 0.04, 0.03], 26]]) cyl(1.7 + dx, 6.2, -6.29, 0.13, 0.03, { rx: Math.PI / 2, c: col, p: [0.6, em, 0.3, 0] });
cyl(3.25, 1.6, -6.4, 0.06, 3.2, { c: C.steel, p: [1, 0, 0.4, 0.8] });                             // pedestrian head: red = wait
box(3.25, 2.75, -6.3, 0.36, 0.78, 0.22, { c: C.dark, p: [1, 0, 0.4, 0.5] });
box(3.25, 2.93, -6.18, 0.26, 0.28, 0.02, { c: [1, 0.03, 0.02], p: [0.9, 30, 0.4, 0] });
box(3.25, 2.57, -6.18, 0.26, 0.28, 0.02, { c: [0.02, 0.3, 0.12], p: [0.2, 0.05, 0.4, 0] });
// vending machines glowing against the wall
box(-5.9, 0.93, -8.12, 0.95, 1.86, 0.7, { c: [0.3, 0.32, 0.3], p: [0.1, 0, 0.35, 0.3] });
sign(-5.9, 1.25, -7.76, 0.8, 0.95, { h: 1, cell: 0, col: 'green', box: 1, i: 2.4, bare: 1 });
box(-7.0, 0.93, -8.12, 0.95, 1.86, 0.7, { c: [0.35, 0.05, 0.05], p: [0.5, 0, 0.35, 0.3] });
sign(-7.0, 1.25, -7.76, 0.8, 0.95, { h: 1, cell: 0, col: 'warm', box: 1, i: 1.8, bare: 1 });

NOB = 0;
// ── Signs
sign(-7.6, 7.0, FZ + 0.34, 1.7, 6.8, { col: 'magenta', i: 3.4, cell: 2 });                         // key neon, left
sign(7.2, 5.25, FZ + 0.34, 5.6, 1.9, { h: 1, col: 'cyan', i: 3.0, cell: 6 });                      // key neon, right
sign(-14.5, 6.4, FZ + 0.34, 1.3, 5.2, { col: 'red', i: 2.6 }); sign(13.6, 8.6, FZ + 0.34, 1.4, 5.6, { col: 'amber', i: 2.4, box: 1 });
sign(-11.2, 12.5, FZ + 0.34, 4.6, 1.6, { h: 1, col: 'violet', i: 2.2 }); sign(15.8, 4.6, FZ + 0.34, 1.0, 4.0, { col: 'green', i: 2.2 });
for (const f of avenue) {                                 // shop fascias + scattered verticals along the avenue
  const [fh, bay] = f.style, nb = Math.max(1, Math.round(f.sx / bay)), bw = f.sx / nb;
  for (let b = 0; b < nb; b++) if (rnd() < 0.75) sign(f.x0 + (b + 0.5) * bw, fh * 0.89, f.zf + 0.3, bw * 0.82, fh * 0.17, { h: 1, box: rnd() < 0.6 ? 1 : 0, i: rr(1.2, 2.2) });
  if (f !== cornerL && f !== cornerR) for (let k = 0; k < 3; k++) { const w = rr(0.9, 1.5); sign(rr(f.x0 + 1, f.x1 - 1), rr(6, Math.max(7, f.h - 5)), f.zf + 0.3, w, w * 4, { i: rr(1.4, 2.6), box: rnd() < 0.3 ? 1 : 0 }); }
  if (rnd() < 0.6) sign(f.x, f.h + 2.6, f.zf - 0.8, Math.min(f.sx * 0.7, 10), 3.6, { h: 1, box: 1, i: rr(1.0, 1.8) });   // rooftop board
}
for (let z = -10.5; z > -101; z -= rr(1.5, 3.4)) {        // blade signs stacked down the alley, all facing the viewer
  const side = rnd() < 0.5 ? -1 : 1, t = (-z - 10) / 91;
  if (rnd() < 0.72) { const w = rr(0.62, 1.05), h = w * rr(3.3, 4.2); sign(side * (3.25 - w / 2 - rr(0.1, 0.9)), rr(h / 2 + 2.5, lerp(13, 8, t)), z, w, h, { i: rr(1.5, 3.2), box: rnd() < 0.3 ? 1 : 0 }); }
  else { const w = rr(1.6, 2.8); sign(side * (3.2 - w / 2 - rr(0, 0.5)), rr(3.0, 6.5), z, w, w * 0.5, { h: 1, i: rr(1.4, 2.6), box: rnd() < 0.5 ? 1 : 0 }); }
}
sign(0, 24, -107.6, 5, 20, { col: 'amber', i: 3.2, box: 1, cell: 26 });                            // the tower's burning column
for (let k = 0; k < 10; k++) sign(rr(-12, 12), rr(4, 60), -107.7, rr(3, 6), rr(1.4, 2.4), { h: 1, i: rr(1.2, 2.4), box: rnd() < 0.5 ? 1 : 0 });
// holograms hanging in the wet air
sign(-0.3, 15.5, -46, 3.4, 13.6, { holo: 1, cell: 0, col: 'cyan', i: 1.5 });
sign(10.5, 15, FZ + 1.4, 2.2, 8.8, { holo: 1, col: 'pink', i: 1.1, cell: 27 });
sign(-13.5, 17.5, FZ + 1.2, 2.0, 8.0, { holo: 1, col: 'ice', i: 0.9, cell: 28 });

// ── Light shafts
ray(3.7, 7.95, -6.7, 3.4, 8.0, [0.62, 0.78, 1.0], 1.1);                      // street lamp cone over the kerb
ray(2.8, 6.4, -33, 3.0, 6.4, [1.0, 0.52, 0.1], 1.2);
ray(-2.9, 4.5, -19, 2.6, 4.5, [1.0, 0.06, 0.04], 0.9);
ray(-9, 27, -11, 5.5, 30, [1.0, 0.1, 0.5], 0.5, -0.5, -0.45);                // rooftop searchlights raking the rain
ray(10, 34, -12, 6, 38, [0.1, 0.8, 1.0], 0.45, -0.45, 0.5);
ray(0, 60, -100, 16, 70, [1.0, 0.4, 0.06], 0.55, -0.9, 0);

// ───────────────────────────────────────────────────────────────────────────
// The wider district. Everything below is generated after the original crossing,
// so that crossing keeps its exact random sequence (and its composed opening frame).
//   · the avenue runs 100 m each way, with a second row of buildings on its near side
//   · a market street leads south to a plaza closed by the terminal
// ───────────────────────────────────────────────────────────────────────────
// dress(): condensers, shop signs, awnings, blade signs and pipes for one street-facing wall.
//   face: 0 = +z, 1 = −z, 2 = +x, 3 = −x
function dress(f, face, o = {}) {
  const alongX = face < 2, len = alongX ? f.sx : f.sz, s = face % 2 ? -1 : 1, ry = [0, Math.PI, Math.PI / 2, -Math.PI / 2][face];
  const wall = alongX ? (s > 0 ? f.zf : f.zb) : (s > 0 ? f.x1 : f.x0);
  const at = (u, out) => alongX ? [f.x0 + u, wall + s * out] : [wall + s * out, f.zb + u];
  const B = (u, y, out, su, sy, so, opt) => { const [x, z] = at(u, out); box(x, y, z, alongX ? su : so, sy, alongX ? so : su, opt); };
  const [fh, bay] = f.style, nb = Math.max(1, Math.round(len / bay)), bw = len / nb, floors = Math.min(Math.floor(f.h / fh) - 1, o.dense ? 7 : 5);
  for (let b = 0; b < nb; b++) {
    const u = (b + 0.5) * bw;
    for (let fl = 1; fl <= floors; fl++) if (rnd() < (o.dense ? 0.4 : 0.22)) {
      const y = fl * fh + 0.42, uu = u + bw * 0.3 * (rnd() < 0.5 ? -1 : 1);
      B(uu, y, 0.32, 0.82, 0.56, 0.48, { c: C.pale, p: [0.05, 0, 0.5, 0.3] }); B(uu, y - 0.31, 0.3, 0.9, 0.04, 0.56, { c: C.steel, p: [1, 0, 0.5, 0.8] });
    }
    if (o.shop && rnd() < 0.72) { const [x, z] = at(u, 0.3); sign(x, fh * 0.89, z, bw * 0.82, fh * 0.17, { h: 1, ry, box: rnd() < 0.6 ? 1 : 0, i: rr(1.2, 2.2) }); }
    if (o.shop && rnd() < 0.4) B(u, fh * 0.8, 0.62, bw * 0.9, 0.05, 1.3, { rx: alongX ? 0.3 * s : 0, rz: alongX ? 0 : -0.3 * s, c: rnd() < 0.5 ? C.awnR : C.awnG, p: [0.5, 0, 0.7, 0] });
  }
  for (let k = 0; k < (o.signs ?? 2); k++) { const w = rr(0.9, 1.5), [x, z] = at(rr(1, Math.max(1.5, len - 1)), 0.3); sign(x, rr(6, Math.max(7, f.h - 5)), z, w, w * 4, { ry, i: rr(1.4, 2.6), box: rnd() < 0.3 ? 1 : 0 }); }
  for (let k = 0; k < 2; k++) { const [x, z] = at(rr(0.4, len - 0.4), 0.09), ph = Math.min(f.h, rr(9, 30)); cyl(x, ph / 2, z, 0.055, ph, { c: C.steel, p: [1, 0, 0.4, 0.8] }); }
  if (f.h < 60) { const [x, z] = at(rr(2, Math.max(2.5, len - 2)), -rr(2, 5)); cyl(x, f.h + 1.6, z, 1.1, 2.2, { c: C.tank, p: [0.25, 0, 0.5, 0.5] }); }
}
// ── near side of the avenue (fronts face north, onto the road)
const cornerSL = bld(-23, -4.2, 8.5, 27, 30, { fh: 3.4, bay: 3.1, win: 0.66, lit: 0.5 });
const cornerSR = bld(4.2, 21, 8.5, 25, 24, { fh: 3.5, bay: 3.2, win: 0.6, lit: 0.45 });
const southRow = [cornerSL, cornerSR];
{ let x = -23.9; for (let i = 0; i < 5; i++) { const w = rr(11, 18); southRow.push(bld(x - w, x, 8.5 + rr(0, 1.2), 8.5 + rr(16, 26), rr(16, 44))); x -= w + rr(0.7, 1.6); } }
{ let x = 21.9; for (let i = 0; i < 5; i++) { const w = rr(11, 18); southRow.push(bld(x, x + w, 8.5 + rr(0, 1.2), 8.5 + rr(16, 26), rr(16, 44))); x += w + rr(0.7, 1.6); } }
southRow.forEach((f, i) => dress(f, 1, { shop: 1, dense: i < 2 }));
sign(-13, 9, 8.16, 1.8, 7.2, { ry: Math.PI, col: 'cyan', i: 3.0 }); sign(12.5, 6.2, 8.16, 5.2, 1.8, { h: 1, ry: Math.PI, col: 'red', i: 2.8 });
// ── the market street south of the crossing
const sstL = [], sstR = [];
{ let z = 27.8; while (z < 44) { const d = 44 - z < 20 ? 44 - z : rr(9, 15); sstL.push(bld(-rr(15, 22), -4.2 - rr(0, 0.5), z, z + d, rr(14, 40))); z += d + rr(0.5, 1.2); } }
{ let z = 25.8; while (z < 44) { const d = 44 - z < 20 ? 44 - z : rr(9, 15); sstR.push(bld(4.2 + rr(0, 0.5), rr(15, 22), z, z + d, rr(14, 40))); z += d + rr(0.5, 1.2); } }
const gateL = bld(-46, -4.2, 44.8, 58, rr(24, 34)), gateR = bld(4.2, 46, 44.8, 58, rr(24, 34));       // these two close the plaza's north side
[cornerSL, ...sstL, gateL].forEach(f => dress(f, 2, { dense: 1, signs: 0 }));
[cornerSR, ...sstR, gateR].forEach(f => dress(f, 3, { dense: 1, signs: 0 }));
dress(gateL, 0, { shop: 1 }); dress(gateR, 0, { shop: 1 });
for (let z = 11; z < 57; z += rr(1.6, 3.4)) {             // blade signs: most face the crossing, some face the plaza
  const side = rnd() < 0.5 ? -1 : 1, ry = rnd() < 0.7 ? Math.PI : 0;
  if (rnd() < 0.72) { const w = rr(0.62, 1.05), h = w * rr(3.3, 4.2); sign(side * (4.15 - w / 2 - rr(0.1, 0.9)), rr(h / 2 + 2.5, 11), z, w, h, { ry, i: rr(1.5, 3.2), box: rnd() < 0.3 ? 1 : 0 }); }
  else { const w = rr(1.6, 2.8); sign(side * (4.1 - w / 2 - rr(0, 0.5)), rr(3.0, 6.5), z, w, w * 0.5, { h: 1, ry, i: rr(1.4, 2.6), box: rnd() < 0.5 ? 1 : 0 }); }
}
{ let prev = pNR, side = -1; for (let z = 17; z < 56; z += rr(16, 21)) { const p = pole(side * 3.75, z, rr(9.5, 11), rnd() < 0.5 ? -side : 0); span(prev, p); prev = p; side = -side; } }
for (let k = 0; k < 8; k++) { const z = rr(11, 55), y = rr(4.5, 12); wire([-4.2, y, z], [4.2, y + rr(-1.5, 1.5), z + rr(-3, 3)], rr(0.3, 1.1), 0.008); }
// ── the plaza and the terminal that closes it
const plzW = [], plzE = [], lamps = [];
{ let z = 58.6; while (z < 104) { const d = 104 - z < 24 ? 104 - z : rr(12, 18); plzW.push(bld(-26 - rr(14, 20), -26, z, z + d, rr(20, 52))); z += d + rr(0.5, 1.2); } }
{ let z = 58.6; while (z < 104) { const d = 104 - z < 24 ? 104 - z : rr(12, 18); plzE.push(bld(26, 26 + rr(14, 20), z, z + d, rr(20, 52))); z += d + rr(0.5, 1.2); } }
plzW.forEach(f => dress(f, 2, { shop: 1 })); plzE.forEach(f => dress(f, 3, { shop: 1 }));
const terminal = bld(-46, 46, 104, 128, 84, { fh: 3.6, bay: 2.6, win: 0.8, lit: 0.75, tint: [0.05, 0.055, 0.065] });
sign(0, 36, 103.66, 8.5, 34, { ry: Math.PI, col: 'ice', i: 3.4, box: 1, cell: 0 });                 // 维度坍缩, ten storeys tall
for (let k = 0; k < 12; k++) sign(rr(-40, 40), rr(4, 70), 103.7, rr(3, 6), rr(1.4, 2.4), { h: 1, ry: Math.PI, i: rr(1.2, 2.4), box: rnd() < 0.5 ? 1 : 0 });
NOB = 1;                                                  // the monument: a projector plinth and two crossed holograms
cyl(0, 0.2, 81, 3.0, 0.4, { c: C.conc, p: [0.2, 0, 0.6, 0] }); cyl(0, 0.75, 81, 0.6, 0.8, { c: C.steel, p: [1, 0, 0.3, 0.9] });
sign(0, 10, 81, 4.2, 16.8, { holo: 1, cell: 0, col: 'violet', i: 1.7 }); sign(0, 10, 81, 4.2, 16.8, { holo: 1, cell: 0, col: 'pink', i: 1.1, ry: Math.PI / 2 });
for (const [x, z] of [[-17, 66], [17, 66], [-17, 96], [17, 96], [-22, 81], [22, 81]]) {
  cyl(x, 3.2, z, 0.09, 6.4, { c: C.steel, p: [1, 0, 0.4, 0.8] }); box(x, 6.5, z, 0.7, 0.14, 0.7, { c: [0.75, 0.85, 1], p: [0, 26, 0.4, 0] }); lamps.push([x, z]);
}
NOB = 0;
// ── the avenue's two ends, and its poles
const capW = bld(-126, -101, -36, 36, 70, { fh: 3.6, bay: 2.8, win: 0.78, lit: 0.7, tint: [0.055, 0.05, 0.06] });
const capE = bld(101, 126, -36, 36, 76, { fh: 3.6, bay: 2.8, win: 0.78, lit: 0.7, tint: [0.05, 0.055, 0.065] });
dress(capW, 2, { shop: 1, signs: 4 }); dress(capE, 3, { shop: 1, signs: 4 });
sign(-100.66, 27, 0, 7, 28, { ry: Math.PI / 2, col: 'red', i: 3.2, box: 1 }); sign(100.66, 30, 0, 7.5, 30, { ry: -Math.PI / 2, col: 'cyan', i: 3.2, box: 1 });
function poleZ(x, z, h) {                                 // avenue pole: cross-arms across the pavement
  NOB = 1; cyl(x, h / 2, z, 0.14, h, { c: C.conc, p: [0.15, 0, 0.7, 0] });
  for (const dy of [0.5, 1.25]) box(x, h - dy, z, 0.09, 0.09, 2.3, { c: C.steel, p: [1, 0, 0.5, 0.7] });
  NOB = 0; const P = { x, z, h }; poles.push(P); return P;
}
function spanX(a, b) {
  for (const [dy, dz] of [[0.37, -1.05], [0.37, 0.5], [1.12, -0.5], [1.12, 1.05]]) wire([a.x, a.h - dy, a.z + dz], [b.x, b.h - dy, b.z + dz], rr(0.4, 1.1));
  wire([a.x, a.h - 3.6, a.z], [b.x, b.h - 3.8, b.z], rr(0.9, 1.7), 0.02);
}
for (const s of [-1, 1]) for (const zz of [-7.15, 7.2]) { let prev = null; for (let x = 30; x < 98; x += rr(21, 27)) { const p = poleZ(s * x, zz, rr(9.6, 11.2)); if (prev) spanX(prev, p); prev = p; } }
NOB = 1;                                                  // two tall street lamps for the avenue's dark stretches
for (const [x, z] of [[-62, 6.9], [62, -6.9]]) { cyl(x, 4, z, 0.08, 8, { c: C.steel, p: [1, 0, 0.4, 0.8] }); box(x, 8.05, z - Math.sign(z) * 0.5, 0.3, 0.12, 1.3, { c: [0.7, 0.85, 1], p: [0, 30, 0.4, 0] }); lamps.push([x, z]); ray(x, 8.0, z - Math.sign(z) * 0.9, 3.4, 8.0, [0.62, 0.78, 1.0], 1.0); }
NOB = 0;
// ── light shafts for the new streets
ray(-3.4, 5.1, 20, 2.6, 5.1, [1.0, 0.42, 0.08], 0.9); ray(3.6, 6.1, 38, 2.8, 6.1, [0.05, 0.9, 0.75], 0.8);
ray(-18, 44, 66, 6, 48, [0.9, 0.15, 1.0], 0.4, 0.5, 0.35); ray(19, 50, 97, 7, 54, [0.55, 0.75, 1.0], 0.4, -0.5, -0.4); ray(0, 70, 110, 14, 74, [0.55, 0.75, 1.0], 0.5, 0.75, 0);
// ── skyline to the east, south and west (the north already has one)
for (let i = 0; i < 34; i++) {
  const a = rr(-0.25, 1.25) * Math.PI, r = rr(180, 320), xx = Math.cos(a) * r, zz = Math.sin(a) * r, w = rr(14, 34), h = rr(50, 175);
  bld(xx - w / 2, xx + w / 2, zz - w / 2, zz + w / 2, h, { lit: rr(0.3, 0.7), tint: [0.04, 0.045, 0.05] });
  box(xx, h + 1.2, zz, 0.7, 0.7, 0.7, { c: [1, 0.03, 0.02], p: [1, -60, 0.5, 0] });
}
