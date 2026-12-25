/* ============================================================
   Ground: a painted site plan, the bay, salt ponds, far hills
   ============================================================ */
const TILE = HI ? 512 : 256;
const TILES = {}, PAT = {};
function gradAt(stops, t) {
  for (let i = 1; i < stops.length; i++) if (t <= stops[i][0]) {
    const a = stops[i - 1], b = stops[i], k = (t - a[0]) / (b[0] - a[0] || 1);
    return [a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, a[3] + (b[3] - a[3]) * k];
  }
  const l = stops[stops.length - 1]; return [l[1], l[2], l[3]];
}
function makeTile(size, stops, o) {
  const [c, x] = cnv(size, size), img = x.createImageData(size, size), d = img.data;
  const P = o.period || 8, oct = o.oct || 4, con = o.contrast || 1, gr = o.grain || 0.1, sd = o.seed || 1;
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    let n = pfbm((i / size) * P, (j / size) * P, P, oct, sd);
    n = clamp((n - 0.5) * con + 0.5 + (hash2(i, j, sd + 99) - 0.5) * gr, 0, 1);
    const col = gradAt(stops, n), k = (j * size + i) * 4;
    d[k] = col[0]; d[k + 1] = col[1]; d[k + 2] = col[2]; d[k + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  return c;
}
function makeTiles() {
  const S2 = TILE;
  TILES.dry = makeTile(S2, [[0, 146, 134, 90], [0.5, 172, 156, 106], [1, 194, 176, 124]], { period: 6, contrast: 1.6, grain: 0.14, seed: 2 });
  TILES.lawn = makeTile(S2, [[0, 78, 108, 52], [0.5, 98, 128, 62], [1, 122, 146, 74]], { period: 10, contrast: 1.4, grain: 0.12, seed: 3 });
  TILES.marsh = makeTile(S2, [[0, 100, 80, 60], [0.33, 126, 100, 70], [0.55, 110, 116, 72], [0.8, 90, 108, 64], [1, 138, 126, 88]], { period: 12, contrast: 2.0, grain: 0.18, seed: 4 });
  TILES.asph = makeTile(S2, [[0, 58, 61, 66], [1, 80, 83, 88]], { period: 16, contrast: 1.0, grain: 0.3, seed: 5 });
  TILES.conc = makeTile(S2, [[0, 172, 168, 160], [1, 200, 196, 188]], { period: 12, contrast: 1.0, grain: 0.22, seed: 6 });
  TILES.dirt = makeTile(S2, [[0, 146, 120, 90], [1, 180, 154, 116]], { period: 8, contrast: 1.4, grain: 0.22, seed: 7 });
  TILES.mud = makeTile(S2, [[0, 100, 95, 82], [1, 126, 118, 100]], { period: 10, contrast: 1.3, grain: 0.12, seed: 8 });
  TILES.levee = makeTile(S2, [[0, 148, 134, 108], [1, 176, 162, 134]], { period: 8, contrast: 1.2, grain: 0.16, seed: 9 });
  TILES.urban = makeTile(256, [[0, 88, 100, 78], [0.5, 116, 122, 102], [1, 146, 146, 128]], { period: 16, contrast: 1.0, grain: 0.35, seed: 10 });
  { const x = TILES.urban.getContext('2d'); x.fillStyle = 'rgba(78,80,78,.16)'; for (let i = 0; i < 256; i += 8) { x.fillRect(i, 0, 1, 256); x.fillRect(0, i, 256, 1); } }
}
function patternsFor(ctx) { const o = {}; for (const k in TILES) o[k] = ctx.createPattern(TILES[k], 'repeat'); return o; }

function painter(ctx, x0, z0, s) {
  const X = (x) => (x - x0) * s, Z = (z) => (z - z0) * s;
  const trace = (pts, close) => {
    ctx.beginPath();
    for (let i = 0; i < pts.length; i++) { const p = pts[i]; if (i) ctx.lineTo(X(p[0]), Z(p[1])); else ctx.moveTo(X(p[0]), Z(p[1])); }
    if (close !== false) ctx.closePath();
  };
  const rings = (list) => {
    ctx.beginPath();
    for (const pts of list) { for (let i = 0; i < pts.length; i++) { const p = pts[i]; if (i) ctx.lineTo(X(p[0]), Z(p[1])); else ctx.moveTo(X(p[0]), Z(p[1])); } ctx.closePath(); }
  };
  const fill = (pts, style) => { trace(pts); ctx.fillStyle = style; ctx.fill(); };
  const stroke = (pts, wm, style, dash, close) => {
    trace(pts, !!close);
    ctx.lineWidth = Math.max(wm * s, 0.6); ctx.strokeStyle = style;
    ctx.setLineDash(dash ? dash.map((d) => d * s) : []);
    ctx.lineCap = dash ? 'butt' : 'round'; ctx.lineJoin = 'round';
    ctx.stroke(); ctx.setLineDash([]);
  };
  const circle = (x, z, r, style) => { ctx.beginPath(); ctx.arc(X(x), Z(z), Math.max(r * s, 0.5), 0, TAU); ctx.fillStyle = style; ctx.fill(); };
  return { ctx, X, Z, s, trace, rings, fill, stroke, circle };
}
function ellipsePts(a, b, n) { const o = []; for (let i = 0; i < n; i++) { const t = (i / n) * TAU; o.push(ringPt(t, a, b)); } return o; }
function meander(a, b, amp, wl, seed) {
  const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), nx = -dz / L, nz = dx / L, N = Math.ceil(L / 5), pts = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N, o = (fbm((t * L) / wl, seed, 3, seed) - 0.5) * 2.4 * amp * Math.pow(Math.sin(Math.PI * clamp(t * 0.9 + 0.05, 0, 1)), 0.5);
    pts.push([a[0] + dx * t + nx * o, a[1] + dz * t + nz * o]);
  }
  return pts;
}

/* ---------------- the core site plan ---------------- */
const MAP = { x0: -1100, z0: -900, w: 2600, h: 2000 };
MAP.cw = HI ? 4096 : 2048; MAP.s = MAP.cw / MAP.w; MAP.ch = Math.round(MAP.h * MAP.s);
const SHORE = smoothPts([[-1100, -260], [-1030, -420], [-985, -615], [-860, -760], [-700, -770], [-560, -650], [-430, -575], [-280, -615], [-120, -660], [60, -690], [260, -718], [480, -735], [700, -718], [900, -780], [1150, -830], [1500, -870]], 5);
const LAND = [[-1100, 1100]].concat(SHORE, [[1500, 1100]]);
const PONDS = [
  { pts: [[1010, -690], [1230, -745], [1245, -430], [1020, -395]], tint: '#b4553f', amt: 0.7 },
  { pts: [[1265, -750], [1520, -790], [1520, -440], [1280, -425]], tint: '#c27a45', amt: 0.6 },
  { pts: [[1015, -350], [1520, -400], [1520, -120], [1030, -70]], tint: '#7c8d5c', amt: 0.55 },
  { pts: [[-640, -560], [-420, -520], [-400, -360], [-620, -380]], tint: '#a35b4a', amt: 0.5 },
];
const LEVEES = [[[990, -712], [1520, -812], [1520, -55], [1000, -42]], [[-662, -582], [-398, -544], [-378, -338], [-642, -358]]];
const LOBE = smoothPts([[-30, -80], [-28, -300], [110, -490], [330, -572], [600, -575], [805, -485], [910, -300], [935, -100], [920, 160]], 4)
  .concat(EXPY.offsetPts(-22, EXPY.sAtX(-30), EXPY.sAtX(905), 15).reverse().map((p) => [p[0], p[1]]));
const SLOUGHS = [
  { a: [-200, -700], b: [-95, -60], w0: 34, w1: 10, amp: 55, wl: 130, seed: 3 },
  { a: [-175, -420], b: [-420, -300], w0: 12, w1: 4, amp: 25, wl: 60, seed: 5 },
  { a: [-130, -260], b: [-330, -150], w0: 10, w1: 3, amp: 20, wl: 50, seed: 8 },
  { a: [-640, -700], b: [-660, -240], w0: 20, w1: 5, amp: 40, wl: 90, seed: 11 },
  { a: [-660, -400], b: [-920, -300], w0: 9, w1: 3, amp: 18, wl: 50, seed: 13 },
  { a: [960, -790], b: [950, 150], w0: 30, w1: 12, amp: 18, wl: 120, seed: 17 },
  { a: [1520, -40], b: [1080, 70], w0: 16, w1: 5, amp: 25, wl: 80, seed: 19 },
  { a: [-1110, -150], b: [-880, -230], w0: 10, w1: 4, amp: 20, wl: 60, seed: 23 },
];
const LOTRECTS = [];
const HOUSES = [];
const MISC_BOXES = []; // generic buildings: [x, z, w, d, h, ang, wallHex, roofHex]
const BHG = { u0: -930, u1: 1160, v0: 300, rows: 11, dv: 72, du: 230 };
const willowXAt = (z) => { const p = WILLOW.p; for (let i = 0; i < p.length - 1; i++) if ((z - p[i][1]) * (z - p[i + 1][1]) <= 0) return lerp(p[i][0], p[i + 1][0], (z - p[i][1]) / (p[i + 1][1] - p[i][1] || 1)); return p[p.length - 1][0]; };
// residential land: south of the old rail line and west of Willow Road
const BH_CLIP = (() => {
  const r = RAIL.p.filter((q) => q[0] < willowXAt(q[1]) - 14).map((q) => [q[0], q[1] + 7]);
  const last = r[r.length - 1], w = WILLOW.p.filter((q) => q[1] > last[1] + 10).map((q) => [q[0] - 15, q[1]]);
  return r.concat(w, [[-1700, 1400], [-1700, r[0][1]]]);
})();
const WVILLAGE = [[810, 530], [1330, 575], [1345, 900], [830, 890]];
const EAST_IND = [[800, 262], [1405, 322], [1405, 470], [800, 440]];
const westRegion = (o0, o1) => EXPY.offsetPts(o0, EXPY.sAtX(-700), EXPY.sAtX(812), 15).map((p) => [p[0], p[1]])
  .concat(EXPY.offsetPts(o1, EXPY.sAtX(-700), EXPY.sAtX(812), 15).reverse().map((p) => [p[0], p[1]]));

function lot(P, cx, cz, w, d, ang, occ) {
  const c = Math.cos(ang), s = Math.sin(ang), W = (u, v) => [cx + u * c - v * s, cz + u * s + v * c];
  const rect = [W(-w / 2, -d / 2), W(w / 2, -d / 2), W(w / 2, d / 2), W(-w / 2, d / 2)];
  LOTRECTS.push(rect);
  P.fill(rect, PAT.asph);
  const ctx = P.ctx;
  ctx.strokeStyle = 'rgba(236,236,226,.8)'; ctx.lineWidth = Math.max(0.14 * P.s, 0.5);
  const rows = Math.max(1, Math.floor((d - 2) / 18.5)), v0 = (-rows * 18.5) / 2;
  for (let r = 0; r < rows; r++) {
    const vA = v0 + r * 18.5 + 0.25;
    for (const [va, vb, face] of [[vA, vA + 5.5, 1], [vA + 12.5, vA + 18, -1]]) {
      const n = Math.floor((w - 6) / 2.7), u0 = (-n * 2.7) / 2;
      ctx.beginPath();
      for (let k = 0; k <= n; k++) { const u = u0 + k * 2.7, p = W(u, va), q = W(u, vb); ctx.moveTo(P.X(p[0]), P.Z(p[1])); ctx.lineTo(P.X(q[0]), P.Z(q[1])); }
      ctx.stroke();
      for (let k = 0; k < n; k++) if (rand() < occ) {
        const p = W(u0 + (k + 0.5) * 2.7, (va + vb) / 2);
        PARKED.push([p[0], p[1], ang + (Math.PI / 2) * face + (rand() - 0.5) * 0.05, 0]);
      }
    }
    for (let u = -w / 2 + 16; u < w / 2 - 10; u += 34) { const p = W(u, vA + 9); LAMPS.push([p[0], p[1], 9]); }
  }
}
function road(P, path, lanes, o) {
  o = o || {};
  const pts = path.offsetPts(0, 0, path.len, 6), lw = 3.6, med = o.median || 0, half = med / 2 + lanes * lw;
  if (o.walk) P.stroke(pts, (half + 2.6) * 2, PAT.conc);
  P.stroke(pts, half * 2 + 0.8, PAT.asph);
  if (med) P.stroke(pts, med, o.medFill || '#7c8656');
  else P.stroke(pts, 0.2, 'rgba(236,200,80,.9)', o.dashCenter ? [3, 6] : null);
  for (let k = 1; k < lanes; k++) for (const sg of [-1, 1]) P.stroke(path.offsetPts(sg * (med / 2 + k * lw), 0, path.len, 6), 0.18, 'rgba(240,240,232,.85)', [3, 9]);
  for (const sg of [-1, 1]) P.stroke(path.offsetPts(sg * (half - 0.3), 0, path.len, 6), 0.16, 'rgba(240,240,232,.75)');
}

function paintCore() {
  const [c, M] = cnv(MAP.cw, MAP.ch);
  Object.assign(PAT, patternsFor(M));
  const P = painter(M, MAP.x0, MAP.z0, MAP.s);

  // mudflats fringe, then the land itself
  P.stroke(SHORE, 90, PAT.mud);
  M.save();
  P.trace(LAND); M.clip();
  M.fillStyle = PAT.dry; M.fillRect(0, 0, MAP.cw, MAP.ch);
  // tidal marsh north of the expressway
  P.fill(EXPY.offsetPts(-21, EXPY.sAtX(-1150), EXPY.sAtX(1560), 15).map((p) => [p[0], p[1]]).concat([[1560, -960], [-1150, -960]]), PAT.marsh);
  // sloughs and marsh pans open to the bay
  M.globalCompositeOperation = 'destination-out';
  for (const sl of SLOUGHS) {
    const pts = meander(sl.a, sl.b, sl.amp, sl.wl, sl.seed);
    for (let i = 1; i < pts.length; i++) P.stroke([pts[i - 1], pts[i]], lerp(sl.w0, sl.w1, i / pts.length), '#000');
  }
  for (let k = 0; k < 46; k++) {
    const x = rr(-1080, 1500), z = rr(-760, -60);
    const q = atX(EXPY, x, 0);
    if (z > q.z - 40) continue;
    if (inPoly(x, z, LOBE) || Math.hypot(x - BEDWELL.x, z - BEDWELL.z) < BEDWELL.r + 30 || LEVEES.some((L) => inPoly(x, z, L))) continue;
    P.fill(blobPts(x, z, rr(3, 13), k * 3.1, 16, 0.4), '#000');
  }
  M.globalCompositeOperation = 'source-over';
  // salt pond levees, then the ponds themselves
  for (const L of LEVEES) P.fill(L, PAT.levee);
  M.globalCompositeOperation = 'destination-out';
  for (const p of PONDS) P.fill(p.pts, '#000');
  M.globalCompositeOperation = 'source-over';
  // Bedwell Bayfront Park, a grassy capped hill
  P.fill(blobPts(BEDWELL.x, BEDWELL.z, BEDWELL.r, 4.2, 40, 0.18), PAT.dry);
  P.stroke(blobPts(BEDWELL.x, BEDWELL.z, BEDWELL.r * 0.72, 9.3, 40, 0.15), 3, 'rgba(214,198,160,.9)', null, true);
  P.stroke([[BEDWELL.x - 60, BEDWELL.z + 110], [BEDWELL.x - 20, BEDWELL.z + 40], [BEDWELL.x + 10, BEDWELL.z - 20]], 3, 'rgba(214,198,160,.9)');
  // the classic campus lobe and the developed land south of the expressway
  P.fill(LOBE, PAT.lawn);
  P.fill(westRegion(20, 232), PAT.lawn);
  P.fill(WVILLAGE, PAT.dirt);
  P.fill(EAST_IND, PAT.dry);
  M.globalAlpha = 0.6; P.fill(BH_CLIP, PAT.lawn); M.globalAlpha = 1;

  // large-scale variation so nothing reads as a tiled texture
  {
    const lw = 360, lh = Math.round(360 * MAP.h / MAP.w), [vc, vx] = cnv(lw, lh), img = vx.createImageData(lw, lh);
    for (let j = 0; j < lh; j++) for (let i = 0; i < lw; i++) {
      const n = fbm(i / 38, j / 38, 5, 77), k = (j * lw + i) * 4;
      if (n > 0.5) { img.data[k] = 0; img.data[k + 1] = 0; img.data[k + 2] = 0; img.data[k + 3] = (n - 0.5) * 2 * 70; }
      else { img.data[k] = 255; img.data[k + 1] = 248; img.data[k + 2] = 225; img.data[k + 3] = (0.5 - n) * 2 * 46; }
    }
    vx.putImageData(img, 0, 0);
    M.globalCompositeOperation = 'source-atop';
    M.imageSmoothingEnabled = true;
    M.drawImage(vc, 0, 0, MAP.cw, MAP.ch);
    M.globalCompositeOperation = 'source-over';
  }

  /* --- classic campus hardscape, loop road, lots --- */
  P.fill(ellipsePts(RING.ra - 12, RING.rb - 12, 120), PAT.conc);
  P.stroke(ellipsePts(RING.ra, RING.rb, 160).concat([ringPt(0, RING.ra, RING.rb)]), 13, PAT.asph);
  P.stroke(ellipsePts(RING.ra, RING.rb, 160).concat([ringPt(0, RING.ra, RING.rb)]), 0.2, 'rgba(236,200,80,.9)', [3, 6]);
  for (const b of CLASSIC) P.fill(b.pts, '#8a8780');
  // planting strips between ring buildings and the loop road
  for (let i = 0; i < 26; i++) { const t = (i / 26) * TAU; const p = ringPt(t, RING.ra - 26, RING.rb - 26); P.fill(blobPts(p[0], p[1], rr(7, 11), i * 1.7, 16, 0.2), PAT.lawn); }
  lot(P, 152, -250, 92, 232, CC.rot, 0.74);
  lot(P, 430, -505, 300, 92, CC.rot, 0.7);
  lot(P, 708, -270, 104, 250, CC.rot, 0.72);
  lot(P, 330, 10, 300, 58, atX(EXPY, 330).ang, 0.7);
  lot(P, 832, 106, 56, 40, 0.22, 0.45);
  for (const g of GARAGES) { const r = rectPts(g.x, g.z, g.w + 4, g.d + 4, g.ang); P.fill(r, PAT.conc); LOTRECTS.push(r); }
  for (const a of ANNEX) P.fill(rectPts(a.x, a.z, a.w + 8, a.d + 8, a.ang), PAT.conc);
  // walkways from the lots into the ring
  for (const th of [0, 70, 125, 180, 230, 275, 335]) { const a = ringPt(th * D2R, RING.ra + 6, RING.rb + 6), b = ringPt(th * D2R, RING.ao, RING.bo); P.stroke([a, b], 5, PAT.conc); }
  P.stroke([ringPt(40 * D2R, RING.ra, RING.rb), ringPt(40 * D2R, RING.ai, RING.bi)], 16, PAT.conc);
  // perimeter path around the lobe
  P.stroke(insetPoly(LOBE, 12).concat([insetPoly(LOBE, 12)[0]]), 3, 'rgba(206,190,152,.95)');
  // sign lawn
  P.fill(blobPts(SIGN.x, SIGN.z, 26, 2.2, 20, 0.15), PAT.lawn);

  /* --- west campus: parking under the raised Gehry buildings, plazas, courtyard --- */
  lot(P, F20.x, F20.z, 404, 92, F20.ang, 0.62);
  lot(P, F21.x, F21.z, 236, 112, F21.ang, 0.6);
  NOPARK.push(insetPoly(H21, -3));
  P.fill(insetPoly(H21, -2), PAT.lawn);
  P.fill(blobPts(...F21.w(-8, 2), 13, 3.3, 20, 0.25), '#4f6f78');
  P.fill(insetPoly(P22, -10), PAT.conc);
  P.fill(insetPoly(P23, -8), PAT.conc);
  P.fill(insetPoly(PGW, -3), PAT.conc); LOTRECTS.push(insetPoly(PGW, -3));
  { const f = frame(352, 196); lot(P, f.x, f.z, 62, 76, f.ang, 0.7); }
  for (const x of [-560, -250, 70, 420]) { const f = frame(x, 262); lot(P, f.x, f.z, 230, 38, f.ang, 0.66); }
  // entry plazas
  for (const [F, u, v] of [[F20, -150, -66], [F20, 140, -62], [F21, -20, -84], [F21, 60, 82], [F22, 0, -60], [F23, 0, -46]]) {
    const p = F.w(u, v); P.fill(rectPts(p[0], p[1], 34, 18, F.ang), PAT.conc);
  }
  // berm path along the expressway
  P.stroke(EXPY.offsetPts(46, EXPY.sAtX(-700), EXPY.sAtX(720), 12), 3, 'rgba(206,190,152,.95)');

  /* --- Belle Haven: houses on a grid south of the old Dumbarton rail line --- */
  {
    const vs = [], us = [];
    for (let k = 0; k < BHG.rows; k++) vs.push(BHG.v0 + k * BHG.dv);
    for (let u = BHG.u0; u <= BHG.u1; u += BHG.du) us.push(u);
    const W = BH.w;
    M.save(); P.trace(BH_CLIP); M.clip();
    for (const v of vs) P.stroke([W(BHG.u0, v), W(BHG.u1, v)], 10, PAT.asph);
    for (const u of us) P.stroke([W(u, vs[0]), W(u, vs[vs.length - 1])], 10, PAT.asph);
    M.restore();
    const WALLS = ['#e8dcc4', '#d9c8a8', '#c9d3cf', '#e3cfb6', '#bfc8b5', '#efe6d6', '#d8b9a0', '#cbbfae', '#e9d7c0'];
    const ROOFS = ['#6b625a', '#7a6a5c', '#5b5f63', '#8a6e5a', '#4f4a48', '#73665c', '#605750'];
    for (let k = 0; k < vs.length - 1; k++) for (let j = 0; j < us.length - 1; j++) {
      const park = (k === 3 && j === 3), school = (k === 5 && j === 6);
      if (park) { P.fill([W(us[j] + 6, vs[k] + 6), W(us[j + 1] - 6, vs[k] + 6), W(us[j + 1] - 6, vs[k + 1] - 6), W(us[j] + 6, vs[k + 1] - 6)], PAT.lawn); for (let t = 0; t < 14; t++) { const p = W(rr(us[j] + 14, us[j + 1] - 14), rr(vs[k] + 12, vs[k + 1] - 12)); TREES.push([p[0], 0, p[1], rr(7, 12), 0]); } continue; }
      if (school) { P.fill([W(us[j] + 6, vs[k] + 6), W(us[j + 1] - 6, vs[k] + 6), W(us[j + 1] - 6, vs[k + 1] - 6), W(us[j] + 6, vs[k + 1] - 6)], PAT.lawn); const p = W((us[j] + us[j + 1]) / 2 - 40, (vs[k] + vs[k + 1]) / 2); MISC_BOXES.push([p[0], p[1], 70, 34, 7, BH.ang, '#d8cdb8', '#8c8f8c']); continue; }
      for (const side of [0, 1]) {
        for (let u = us[j] + 12; u < us[j + 1] - 12; u += 17) {
          if (rand() < 0.07) continue;
          const w = rr(9, 12.5), d = rr(10.5, 13.5);
          const v = side === 0 ? vs[k] + 5 + 6 + d / 2 : vs[k + 1] - 5 - 6 - d / 2;
          const p = W(u + rr(-1, 1), v);
          if (!inPoly(p[0], p[1], LAND) || !inPoly(p[0], p[1], BH_CLIP) || p[1] > 1080 || CHILCO.dist(p[0], p[1]) < 16 || RAIL.dist(p[0], p[1]) < 24 || WILLOW.dist(p[0], p[1]) < 24) continue;
          const drv = W(u + w / 2 - 1.8, side === 0 ? vs[k] + 5 + 3 : vs[k + 1] - 5 - 3);
          P.fill(rectPts(drv[0], drv[1], 3.2, 6, BH.ang), 'rgba(186,182,172,.95)');
          HOUSES.push([p[0], p[1], BH.ang + (rand() - 0.5) * 0.03, w, d, rr(3.0, 3.6), rr(1.4, 2.4), pick(WALLS), pick(ROOFS)]);
          if (rand() < 0.6) { const t = W(u + rr(-5, 5), (vs[k] + vs[k + 1]) / 2 + rr(-3, 3)); TREES.push([t[0], 0, t[1], rr(6, 11), rand() < 0.15 ? 1 : 0]); }
          if (rand() < 0.25) { const t = W(u + rr(-4, 4), side === 0 ? vs[k] + 7.5 : vs[k + 1] - 7.5); TREES.push([t[0], 0, t[1], rr(5, 8), 2]); }
        }
      }
    }
  }
  /* --- east of Willow Road: older offices, and the Willow Village site --- */
  {
    for (let i = 0; i < 9; i++) {
      const p = randomInPoly(EAST_IND, 30); if (!p) continue;
      const w = rr(40, 80), d = rr(30, 50), a = atX(EXPY, p[0]).ang;
      if (MISC_BOXES.some((b) => Math.hypot(b[0] - p[0], b[1] - p[1]) < 70)) continue;
      P.fill(rectPts(p[0], p[1], w + 30, d + 26, a), PAT.asph);
      MISC_BOXES.push([p[0], p[1], w, d, rr(8, 12), a, pick(['#cfc8b8', '#bfc5c8', '#d6cfc2']), '#8e908c']);
    }
    // stockpiles and haul roads on the paused village site
    for (let i = 0; i < 7; i++) { const p = randomInPoly(WVILLAGE, 30); if (p) P.fill(blobPts(p[0], p[1], rr(10, 22), i * 4.4, 18, 0.3), 'rgba(122,98,72,.55)'); }
    P.stroke([[820, 600], [1000, 640], [1200, 620], [1320, 700]], 7, 'rgba(196,172,136,.9)');
    P.stroke([[1000, 640], [1040, 860]], 7, 'rgba(196,172,136,.9)');
    for (let i = 0; i < 4; i++) { const p = randomInPoly(WVILLAGE, 50); if (p) MISC_BOXES.push([p[0], p[1], rr(50, 80), rr(34, 50), rr(9, 13), 0.08, '#c9c5bb', '#7f827f']); }
  }

  /* --- roads --- */
  P.stroke(RAIL.offsetPts(0, 0, RAIL.len, 10), 9, '#8d8370');
  for (const o of [-0.75, 0.75]) P.stroke(RAIL.offsetPts(o, 0, RAIL.len, 10), 0.2, 'rgba(60,52,44,.9)');
  road(P, CHILCO, 1, { walk: true });
  road(P, FBWAY, 1, { walk: true });
  road(P, BEDWELL_RD, 1);
  lot(P, -900, -420, 70, 40, -0.4, 0.3);
  road(P, UNIV, 2, { median: 2.5, walk: true });
  road(P, WILLOW, 2, { median: 3.0, walk: true });
  road(P, HACKER, 1, { median: 4, medFill: PAT.lawn });
  {
    const s0 = EXPY.sAtX(-1150), s1 = EXPY.sAtX(1560), C0 = EXPY.offsetPts(0, s0, s1, 6);
    P.stroke(C0, 44, '#8d8672');
    P.stroke(C0, 37.4, PAT.asph);
    P.stroke(C0, 3.0, '#a3a097');
    for (const o of [-13.2, 13.2]) P.stroke(EXPY.offsetPts(o, s0, s1, 6), 0.24, 'rgba(240,240,232,.9)');
    for (const o of [-5.7, -9.4, 5.7, 9.4]) P.stroke(EXPY.offsetPts(o, s0, s1, 6), 0.2, 'rgba(240,240,232,.85)', [3, 9]);
    for (const o of [-1.9, 1.9]) P.stroke(EXPY.offsetPts(o, s0, s1, 6), 0.2, 'rgba(236,200,80,.9)');
    // Bay Trail on the marsh side
    P.stroke(EXPY.offsetPts(-40, s0, s1, 10), 3.4, 'rgba(206,190,152,.95)');
    // intersection box at Willow / Hacker Way
    M.fillStyle = PAT.asph; M.beginPath(); M.arc(P.X(XW.x), P.Z(XW.z), 26 * MAP.s, 0, TAU); M.fill();
    // zebra crosswalks either side of the intersection
    for (const o of [-24, 24]) {
      const a = atX(EXPY, 745 + o, -17), b = atX(EXPY, 745 + o, 17);
      P.stroke([[a.x, a.z], [b.x, b.z]], 3.5, 'rgba(240,240,232,.6)', [0.6, 0.6]);
    }
  }
  /* --- the undercrossing: ramps down on both sides of the expressway --- */
  for (const sg of [-1, 1]) {
    const a = atX(EXPY, TUNNEL_X, sg * 20), b = atX(EXPY, TUNNEL_X, sg * 66);
    const nx = -a.dz, nz = a.dx; // across-road direction
    const tx = a.dx, tz = a.dz;
    const quad = [[a.x - tx * 5, a.z - tz * 5], [a.x + tx * 5, a.z + tz * 5], [b.x + tx * 5, b.z + tz * 5], [b.x - tx * 5, b.z - tz * 5]];
    const g = M.createLinearGradient(P.X(a.x), P.Z(a.z), P.X(b.x), P.Z(b.z));
    g.addColorStop(0, '#16181b'); g.addColorStop(0.55, '#5a5b5a'); g.addColorStop(1, '#a8a49a');
    P.fill(quad, g);
  }
  // blend the edges of the detailed map into the coarse surroundings
  {
    M.globalCompositeOperation = 'source-atop';
    const band = 170 * MAP.s, solid = 'rgba(116,121,102,0.97)', clear = 'rgba(116,121,102,0)';
    const fade = (x0, y0, x1, y1, rx, ry, rw, rh) => {
      const g = M.createLinearGradient(x0, y0, x1, y1);
      g.addColorStop(0, clear); g.addColorStop(1, solid);
      M.fillStyle = g; M.fillRect(rx, ry, rw, rh);
    };
    fade(0, MAP.ch - band, 0, MAP.ch, 0, MAP.ch - band, MAP.cw, band);   // south
    fade(band, 0, 0, 0, 0, 0, band, MAP.ch);                              // west
    fade(MAP.cw - band, 0, MAP.cw, 0, MAP.cw - band, 0, band, MAP.ch);    // east
    M.globalCompositeOperation = 'source-over';
  }
  M.restore();
  return canvasTex(c);
}

/* ---------------- the wider bay, coarse ---------------- */
const FAR = { x0: -15000, z0: -17000, w: 32000, h: 32000 };
FAR.cw = HI ? 2048 : 1024; FAR.s = FAR.cw / FAR.w;
const FAR_BAY = [[-15000, -10500], [-9000, -6500], [-5000, -3600], [-2500, -1500], [-1100, -260]].concat(SHORE, [[1800, -700], [2150, -200], [2300, 180], [2650, 520], [3800, 1600], [6000, 3600], [9000, 6800], [12500, 9500], [17000, 12000],
  [17000, 6000], [11000, 2600], [7500, 300], [5400, -1350], [4200, -3400], [1500, -6800], [-2500, -11000], [-6000, -17000], [-15000, -17000]]);
function paintFar() {
  const [c, M] = cnv(FAR.cw, FAR.cw), P = painter(M, FAR.x0, FAR.z0, FAR.s), pt = patternsFor(M);
  M.fillStyle = pt.urban; M.fillRect(0, 0, FAR.cw, FAR.cw);
  // baylands marsh and salt ponds along both shores
  P.stroke(FAR_BAY, 700, pt.marsh, null, true);
  const fp = [
    [[[5600, -1200], [7600, 350], [8400, -300], [6400, -1900]], '#b0503c'], [[[7800, 450], [11000, 2700], [11600, 2000], [8600, -200]], '#c98a52'],
    [[[4400, -3300], [5500, -1500], [6300, -2100], [5200, -3900]], '#6f8a66'], [[[2800, 800], [3900, 1800], [3400, 2400], [2400, 1300]], '#a46a4a'],
    [[[8800, -400], [11800, 1900], [12600, 900], [9600, -1300]], '#8a3d3a'], [[[3000, -4800], [4300, -3500], [4900, -4300], [3600, -5600]], '#9a9a6a'],
  ];
  for (const [pts, col] of fp) { P.fill(pts, '#a39477'); P.fill(insetPoly(pts, 60), col); }
  M.globalCompositeOperation = 'destination-out';
  P.fill(FAR_BAY, '#000');
  M.globalCompositeOperation = 'source-over';
  // highways
  const hw = (pts, w) => P.stroke(pts, w * 0.55, 'rgba(92,94,96,.8)');
  hw(EXPY.offsetPts(0, 0, EXPY.sAtX(-1000), 60), 60); hw(EXPY.offsetPts(0, EXPY.sAtX(1500), EXPY.sAtX(2400), 60), 60);
  hw([[-15000, -6200], [-6000, -1500], [-2000, 700], [0, 1500], [2000, 2300], [5000, 4600], [9000, 8000], [15000, 12000]], 70);
  hw([[17000, 4300], [10000, 1700], [7600, -700], [3000, -6600], [-500, -12500]], 70);
  hw([[6300, -2050], [9200, -3900], [12000, -5200]], 50);
  // leave a hole where the detailed site plan sits
  M.globalCompositeOperation = 'destination-out';
  M.fillRect(P.X(MAP.x0) + 1, P.Z(MAP.z0) + 1, MAP.w * FAR.s - 2, MAP.h * FAR.s - 2);
  M.globalCompositeOperation = 'source-over';
  return canvasTex(c);
}

/* ---------------- water ---------------- */
const WATER_VS = `
varying vec3 vW;
#include <fog_pars_vertex>
void main(){
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vW = wp.xyz;
  vec4 mvPosition = viewMatrix * wp;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const WATER_FS = `
uniform float uTime, uTintAmt, uSpec;
uniform vec3 uSun, uSunCol, uZenith, uHorizon, uDeep, uTint;
varying vec3 vW;
#include <fog_pars_fragment>
void main(){
  vec2 p = vW.xz;
  float dist = length(cameraPosition - vW);
  // each wave fades out before it gets small enough on screen to alias into rings
  vec2 g = vec2(0.0);
  #define WAVE(dx, dz, amp, f, sp) { vec2 d = normalize(vec2(dx, dz)); float w = 1.0 - smoothstep(0.25, 0.9, f * dist * 0.0016); g += d * amp * w * cos(dot(d, p) * f + uTime * sp); }
  WAVE(0.8, 0.6, 0.45, 0.31, 1.1)
  WAVE(-0.55, 0.83, 0.42, 0.43, 1.35)
  WAVE(0.97, -0.24, 0.4, 0.57, 1.6)
  WAVE(-0.6, -0.8, 0.38, 0.79, 1.9)
  WAVE(0.2, -1.0, 0.5, 1.13, 2.2)
  WAVE(-0.9, -0.3, 0.45, 1.9, 2.9)
  WAVE(0.5, -0.85, 0.35, 3.1, 3.8)
  WAVE(-0.3, 0.95, 0.3, 4.3, 4.6)
  float big = sin(p.x * 0.004 + p.y * 0.003 + uTime * 0.05) * 0.5 + 0.5;
  vec3 n = normalize(vec3(-g.x * 0.09, 1.0, -g.y * 0.09));
  vec3 v = normalize(cameraPosition - vW);
  float fres = 0.025 + 0.975 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
  vec3 r = reflect(-v, n);
  vec3 sky = mix(uHorizon, uZenith, pow(clamp(r.y, 0.0, 1.0), 0.6));
  vec3 base = mix(uDeep * (0.9 + 0.2 * big), uTint, uTintAmt);
  vec3 col = mix(base, sky, fres * (1.0 - uTintAmt * 0.55));
  float sp = max(dot(r, uSun), 0.0);
  col += uSunCol * (pow(sp, 700.0) * 5.0 + pow(sp, 50.0) * 0.1) * uSpec;
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <encodings_fragment>
  #include <fog_fragment>
}`;
const WATER_MATS = [];
const DEEP = new T.Color('#3d585e').convertSRGBToLinear();
function waterMat(tintHex, amt) {
  const u = T.UniformsUtils.merge([T.UniformsLib.fog, {
    uTime: { value: 0 }, uTintAmt: { value: amt || 0 }, uSpec: { value: 1 },
    uSun: { value: new T.Vector3(0, 1, 0) }, uSunCol: { value: new T.Color() }, uZenith: { value: new T.Color() }, uHorizon: { value: new T.Color() },
    uDeep: { value: new T.Color() }, uTint: { value: new T.Color() },
  }]);
  const m = new T.ShaderMaterial({ uniforms: u, vertexShader: WATER_VS, fragmentShader: WATER_FS, fog: true });
  m.userData.tint = C(tintHex || '#3d585e');
  WATER_MATS.push(m);
  return m;
}
ON_TIME.push((s) => {
  const night = s.night, k = 0.06 + 0.94 * s.day;
  for (const m of WATER_MATS) {
    const u = m.uniforms;
    if (s.el > -2) { u.uSun.value.copy(s.sunDir); u.uSunCol.value.copy(skyU.uSunCol.value); u.uSpec.value = 1; }
    else { u.uSun.value.copy(MOON_DIR); u.uSunCol.value.setRGB(0.35, 0.38, 0.46); u.uSpec.value = night; }
    u.uZenith.value.copy(skyU.uZenith.value); u.uHorizon.value.copy(skyU.uHorizon.value);
    u.uDeep.value.copy(DEEP).multiplyScalar(k);
    u.uTint.value.copy(m.userData.tint).multiplyScalar(k);
  }
});
TICKERS.push((dt, t) => { for (const m of WATER_MATS) m.uniforms.uTime.value = t; });

/* ---------------- hills on the horizon ---------------- */
function hillProfile(azDeg) {
  const g = (c, w) => { let d = Math.abs(azDeg - c); d = Math.min(d, 360 - d); return Math.exp(-(d * d) / (2 * w * w)); };
  const n = fbm(azDeg * 0.11, 3.7, 5, 41), n2 = fbm(azDeg * 0.5, 9.1, 3, 43);
  const santaCruz = g(232, 42) * (420 + 520 * n) + g(285, 18) * 180;
  const eastBay = g(95, 34) * (330 + 520 * n) + g(118, 6) * 260; // Mission Peak shoulder
  const north = g(330, 18) * (90 + 140 * n) + g(20, 14) * (120 + 140 * n);
  const diablo = g(150, 14) * (240 + 200 * n);
  const h = santaCruz + eastBay + north + diablo;
  const dist = 11500 + g(95, 40) * 2500 + g(330, 30) * 14000 + g(20, 20) * 9000 + g(150, 15) * 18000;
  return { h: h * (0.9 + 0.2 * n2), dist };
}
function buildHills() {
  const N = 480, rows = [0, 0.18, 0.42, 0.7, 1.0], pos = [], col = [], idx = [];
  const lo = new T.Color('#6f7a5c'), hi = new T.Color('#8592a2');
  for (let i = 0; i <= N; i++) {
    const az = (i / N) * 360, { h, dist } = hillProfile(az), a = az * D2R;
    const dx = Math.sin(a), dz = -Math.cos(a);
    for (let r = 0; r < rows.length; r++) {
      const t = rows[r], R = dist + t * 9000, y = r === 0 ? -6 : h * Math.sin(Math.min(t * 1.25, 1) * Math.PI * 0.5) * (r === rows.length - 1 ? 0.75 : 1);
      pos.push(500 + dx * R, y, dz * R);
      const c = lo.clone().lerp(hi, clamp(y / 700, 0, 1)); col.push(c.r, c.g, c.b);
    }
  }
  const R = rows.length;
  for (let i = 0; i < N; i++) for (let r = 0; r < R - 1; r++) {
    const a = i * R + r, b = (i + 1) * R + r;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  const m = new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }));
  m.frustumCulled = false;
  scene.add(m);
}

/* ---------------- build ---------------- */
let GROUND_MAT = null;
function buildGround() {
  makeTiles();
  const coreTex = paintCore();
  const g = new T.PlaneGeometry(MAP.w, MAP.h);
  g.rotateX(-Math.PI / 2);
  g.translate(MAP.x0 + MAP.w / 2, 0, MAP.z0 + MAP.h / 2);
  GROUND_MAT = new T.MeshStandardMaterial({ map: coreTex, roughness: 0.96, metalness: 0, alphaTest: 0.5, envMapIntensity: 0.7 });
  const ground = new T.Mesh(g, GROUND_MAT);
  ground.receiveShadow = true;
  scene.add(ground);

  const farTex = paintFar();
  const fg = new T.PlaneGeometry(FAR.w, FAR.h);
  fg.rotateX(-Math.PI / 2);
  fg.translate(FAR.x0 + FAR.w / 2, -0.35, FAR.z0 + FAR.h / 2);
  scene.add(new T.Mesh(fg, new T.MeshStandardMaterial({ map: farTex, roughness: 1, alphaTest: 0.5, envMapIntensity: 0.6 })));

  const wg = new T.PlaneGeometry(90000, 90000);
  wg.rotateX(-Math.PI / 2);
  wg.translate(1000, -1.6, -1000);
  const water = new T.Mesh(wg, waterMat('#3d585e', 0));
  water.renderOrder = -1;
  scene.add(water);
  for (const p of PONDS) {
    const m = new T.Mesh(flatShape(p.pts, -0.9), waterMat(p.tint, p.amt));
    scene.add(m);
  }

  // Bedwell Bayfront Park mound, textured with the same site plan
  {
    const R = BEDWELL.r * 1.06, n = 72, mg = new T.PlaneGeometry(R * 2, R * 2, n, n);
    mg.rotateX(-Math.PI / 2);
    const p = mg.attributes.position, uv = mg.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) + BEDWELL.x, z = p.getZ(i) + BEDWELL.z, r = Math.hypot(x - BEDWELL.x, z - BEDWELL.z) / R;
      const h = r < 1 ? 24 * Math.pow(1 - r * r, 2) * (0.85 + 0.3 * fbm(x / 60, z / 60, 3, 5)) : -0.8;
      p.setXYZ(i, x, h, z);
      uv.setXY(i, (x - MAP.x0) / MAP.w, 1 - (z - MAP.z0) / MAP.h);
    }
    mg.computeVertexNormals();
    const mm = GROUND_MAT.clone();
    mm.polygonOffset = true; mm.polygonOffsetFactor = -1; mm.polygonOffsetUnits = -1;
    const mound = new T.Mesh(mg, mm);
    mound.receiveShadow = true; mound.castShadow = true;
    scene.add(mound);
  }
  buildHills();
}
