/* ============================================================
   The west campus: Gehry's MPK 20 and MPK 21 with roof parks,
   MPK 22, MPK 23, the link, the Bay Trail footbridge, the tunnel
   ============================================================ */
function gehryGlassCanvas(o) {
  const W = HI ? 1024 : 512, H = Math.round((W * o.h) / o.w), [c, x] = cnv(W, H), n = Math.round(o.w / 1.5), mw = W / n;
  const g = x.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, o.top); g.addColorStop(0.55, o.mid); g.addColorStop(1, o.bot);
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  for (let k = 0; k < 40; k++) { x.fillStyle = `rgba(255,255,255,${(rand() * 0.08).toFixed(3)})`; const sx = rand() * W; x.beginPath(); x.moveTo(sx, 0); x.lineTo(sx + W * 0.04, 0); x.lineTo(sx - W * 0.03, H); x.lineTo(sx - W * 0.07, H); x.fill(); }
  x.fillStyle = 'rgba(16,24,30,.32)'; x.fillRect(0, H * 0.06, W, H * 0.05);
  const panels = new Set();
  for (let m = 0; m < n; m++) if (rand() < o.white) { panels.add(m); x.fillStyle = o.panel; x.fillRect(m * mw, 0, mw, H); x.fillStyle = 'rgba(0,0,0,.05)'; x.fillRect(m * mw, 0, 2, H); }
  x.fillStyle = o.band; x.fillRect(0, 0, W, H * 0.05); x.fillRect(0, H * 0.94, W, H * 0.06);
  x.fillStyle = 'rgba(205,212,216,.9)';
  for (const t of o.transoms) x.fillRect(0, H * t, W, Math.max(2, H * 0.006));
  for (let m = 0; m <= n; m++) x.fillRect(m * mw - 1.5, 0, 3, H);
  const [e, ex] = cnv(W, H);
  ex.fillStyle = '#000'; ex.fillRect(0, 0, W, H);
  for (let m = 0; m < n; m++) {
    if (panels.has(m)) continue;
    const a = 0.35 + rand() * 0.35;
    ex.fillStyle = rand() < 0.8 ? `rgba(236,242,255,${a.toFixed(2)})` : `rgba(255,220,170,${a.toFixed(2)})`;
    ex.fillRect(m * mw + 2, H * 0.11, mw - 4, H * 0.83);
  }
  return { c, e };
}
function glassMaterial(o) {
  const { c, e } = gehryGlassCanvas(o);
  const t = canvasTex(c, { repeat: true }), et = canvasTex(e, { repeat: true });
  facadeRepeat(t, o.w, o.h); facadeRepeat(et, o.w, o.h);
  const m = new T.MeshStandardMaterial({ map: t, emissiveMap: et, emissive: 0xffffff, emissiveIntensity: 0, metalness: 0.45, roughness: 0.2, envMapIntensity: 0.8 });
  NIGHT.push([m, 1.15]);
  return m;
}
function roofGarden(outer, holes, o) {
  const b = bounds(outer), k = o.res || (HI ? 4 : 2), w = b.maxX - b.minX, h = b.maxZ - b.minZ;
  const [c, x] = cnv(w * k, h * k), W = c.width / k, H = c.height / k;
  const P = painter(x, b.minX, b.minZ, k), pt = patternsFor(x);
  x.save();
  P.rings([outer].concat(holes || []));
  x.clip('evenodd');
  x.fillStyle = pt.lawn; x.fillRect(0, 0, c.width, c.height);
  for (let i = 0; i < (o.meadows || 0); i++) { const p = randomInPoly(outer, 10); if (p) P.fill(blobPts(p[0], p[1], rr(10, 26), i * 2.3 + o.seed, 24, 0.35), pt.dry); }
  for (let i = 0; i < (o.beds || 0); i++) { const p = randomInPoly(outer, 8); if (p) P.fill(blobPts(p[0], p[1], rr(3.5, 8), i * 5.1 + o.seed, 18, 0.3), 'rgba(58,76,42,.85)'); }
  for (const d of o.decks || []) {
    const r = rectPts(d[0], d[1], d[2], d[3], d[4]); P.fill(r, '#a37b52');
    for (let q = 1; q < d[3] / 0.6; q++) { const t = q / (d[3] / 0.6), a = [lerp(r[0][0], r[3][0], t), lerp(r[0][1], r[3][1], t)], bb = [lerp(r[1][0], r[2][0], t), lerp(r[1][1], r[2][1], t)]; P.stroke([a, bb], 0.05, 'rgba(60,40,24,.45)'); }
  }
  P.stroke(outer, 5, '#cfc9bb', null, true);
  for (const hh of holes || []) P.stroke(hh, 5, '#cfc9bb', null, true);
  let loop = null;
  if (o.loopInset) {
    loop = smoothClosed(insetPoly(outer, o.loopInset), 6);
    P.stroke(loop, 4.4, '#b6a682', null, true);
    P.stroke(loop, 3.3, '#d8c9a6', null, true);
    for (let i = 0; i < (o.spurs || 0); i++) {
      const a = loop[Math.floor(rand() * loop.length)], bb = loop[Math.floor(rand() * loop.length)];
      const mid = [(a[0] + bb[0]) / 2 + rr(-15, 15), (a[1] + bb[1]) / 2 + rr(-15, 15)];
      if (Math.hypot(a[0] - bb[0], a[1] - bb[1]) > 40) P.stroke(smoothPts([a, mid, bb], 8), 2.2, '#d8c9a6');
    }
  }
  x.restore();
  const t = canvasTex(c);
  t.repeat.set(1 / W, 1 / H); t.offset.set(-b.minX / W, 1 + b.minZ / H);
  return { tex: t, loop };
}
function roofTrees(outer, holes, loop, y, n, avoid) {
  let placed = 0, guard = 0;
  while (placed < n && guard++ < n * 40) {
    const c0 = randomInPoly(outer, 9); if (!c0) continue;
    const k = 2 + Math.floor(rand() * 6);
    for (let i = 0; i < k && placed < n; i++) {
      const x = c0[0] + rr(-9, 9), z = c0[1] + rr(-9, 9);
      if (!inPoly(x, z, outer) || distPoly(x, z, outer, true) < 5) continue;
      if ((holes || []).some((hh) => inPoly(x, z, hh) || distPoly(x, z, hh, true) < 4)) continue;
      if (loop && distPoly(x, z, loop, true) < 4.2) continue;
      if (avoid && avoid(x, z)) continue;
      TREES.push([x, y, z, rr(5.5, 10.5), rand() < 0.12 ? 1 : rand() < 0.25 ? 2 : 0]);
      placed++;
    }
  }
}
function addMesh(geo, mat, cast, recv) { const m = new T.Mesh(geo, mat); m.castShadow = cast !== false; m.receiveShadow = recv !== false; scene.add(m); return m; }
function framedBox(F, u, v, w, h, d, y, col) { const p = F.w(u, v); return boxG(w, h, d, 0, 0, 0, 0, col).rotateY(-F.ang).translate(p[0], y, p[1]); }

let SOFFIT_MAT, RAIL_MAT, PAVILION_MAT, WHITE_METAL;
function buildWest() {
  SOFFIT_MAT = new T.MeshStandardMaterial({ color: C('#efede6'), roughness: 0.7, emissive: C('#fff1d8'), emissiveIntensity: 0 });
  NIGHT.push([SOFFIT_MAT, 0.18]);
  RAIL_MAT = new T.MeshStandardMaterial({ color: C('#cfe1e8'), roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.32, depthWrite: false });
  PAVILION_MAT = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.15 });
  WHITE_METAL = new T.MeshStandardMaterial({ color: C('#eef0ee'), roughness: 0.32, metalness: 0.35 });
  const glass20 = glassMaterial({ w: 24, h: 7.8, top: '#7f95a3', mid: '#536b7b', bot: '#33444f', panel: '#e8ebe8', band: '#dfe2e1', white: 0.14, transoms: [0.38, 0.72] });
  const glass21 = glassMaterial({ w: 27, h: 8.8, top: '#768c9b', mid: '#4b6273', bot: '#2e3e49', panel: '#eef0ec', band: '#e6e8e6', white: 0.26, transoms: [0.33, 0.66] });
  const glass22 = glassMaterial({ w: 24, h: 9.4, top: '#879aa6', mid: '#5e7281', bot: '#3c4c57', panel: '#f0f1ee', band: '#f1f1ee', white: 0.08, transoms: [0.5, 0.52] });
  const lobbyMat = new T.MeshStandardMaterial({ color: C('#7f97a5'), metalness: 0.6, roughness: 0.12, emissive: C('#ffe9c8'), emissiveIntensity: 0 });
  NIGHT.push([lobbyMat, 0.35]);
  const misc = [];

  /* ---- MPK 20 ---- */
  {
    const P = P20, inner = insetPoly(P, 2.4);
    const cols = [];
    for (let u = -204; u <= 204; u += 12) for (let v = -42; v <= 46; v += 12) { const p = F20.w(u, v); if (inPoly(p[0], p[1], inner)) cols.push([p[0], 6.3, p[1]]); }
    buildColumns(cols, 0.45);
    for (const u of [-150, -20, 140]) misc.push({ g: framedBox(F20, u, -10, 26, 6.2, 14, 3.1, '#ffffff'), m: lobbyMat });
    addMesh(extrude(P, 6.3, 7.4), [SOFFIT_MAT, FASCIA_MAT]);
    addMesh(extrude(inner, 7.4, 15.2), [ROOF_MAT, glass20]);
    addMesh(extrude(P, 15.2, 16.3), [SOFFIT_MAT, FASCIA_MAT]);
    const cafe = F20.w(40, -6), cafeR = 18;
    const G = roofGarden(P, [], { meadows: 26, beds: 60, loopInset: 15, spurs: 6, seed: 3, decks: [[...F20.w(40, -6), 30, 18, F20.ang], [...F20.w(-120, 12), 16, 10, F20.ang]] });
    addMesh(flatShape(P, 16.32), new T.MeshStandardMaterial({ map: G.tex, roughness: 0.95 }), false, true);
    addMesh(extrude(P, 16.3, 17.4, [insetPoly(P, 0.18)]), RAIL_MAT, false, false);
    roofTrees(P, [], G.loop, 16.32, HI ? 400 : 260, (x, z) => Math.hypot(x - cafe[0], z - cafe[1]) < cafeR);
    // roof cafe pavilion, skylight boxes, white fins on the north face
    misc.push({ g: merge([framedBox(F20, 40, -6, 20, 3.6, 10, 18.1, '#8fa8b5'), framedBox(F20, 40, -6, 24, 0.45, 14, 20.1, '#f1f1ec')]), m: PAVILION_MAT });
    for (const [u, v] of [[-170, -10], [-90, 20], [100, 22], [170, -18], [-40, 28]]) misc.push({ g: merge([framedBox(F20, u, v, 10, 1.6, 6, 17.1, '#b9d0dc')]), m: PAVILION_MAT });
    const fins = [];
    for (let u = -190; u <= 190; u += 38) {
      const p = F20.w(u, -50.5), g = new T.BoxGeometry(0.5, 9.2, 5.5);
      g.rotateZ(rr(-0.25, 0.25)); g.rotateY(-F20.ang + rr(-0.2, 0.2)); g.translate(p[0], 11, p[1]);
      fins.push(tint(g, '#f2f2ee'));
    }
    misc.push({ g: merge(fins), m: PAVILION_MAT });
    // outdoor stair up to the roof at the west end
    const st = [];
    for (let k = 0; k < 4; k++) {
      const u0 = -226, dv = k % 2 ? 6 : -6, y0 = k * 4.1;
      st.push(framedBox(F20, u0, dv * 0.5, 3, 0.4, 14, y0 + 2.05, '#e8e6e0'));
      const a = F20.w(u0, dv), b = F20.w(u0, -dv);
      st.push(beam([a[0], y0, a[1]], [b[0], y0 + 4.1, b[1]], 0.35, '#c8c5bd'));
    }
    misc.push({ g: merge(st), m: PAVILION_MAT });
    ROOFWALK.pts = G.loop; ROOFWALK.y = 16.32;
    WALKERS.push({ kind: 'loop', pts: G.loop, y: 16.32, n: HI ? 70 : 34 });
  }

  /* ---- MPK 21 ---- */
  {
    const P = P21, H = H21, inner = insetPoly(P, 2.4), innerH = insetPoly(H, -2.4);
    const cols = [];
    for (let u = -116; u <= 116; u += 12) for (let v = -60; v <= 64; v += 12) { const p = F21.w(u, v); if (inPoly(p[0], p[1], inner) && !inPoly(p[0], p[1], innerH)) cols.push([p[0], 6.6, p[1]]); }
    buildColumns(cols, 0.5);
    for (const [u, v] of [[-90, -30], [70, 40]]) misc.push({ g: framedBox(F21, u, v, 22, 6.5, 14, 3.25, '#ffffff'), m: lobbyMat });
    addMesh(extrude(P, 6.6, 7.6, [H]), [SOFFIT_MAT, FASCIA_MAT]);
    addMesh(extrude(inner, 7.6, 16.4, [innerH]), [ROOF_MAT, glass21]);
    addMesh(extrude(P, 16.4, 17.5, [H]), [SOFFIT_MAT, FASCIA_MAT]);
    const G = roofGarden(P, [H], { meadows: 14, beds: 34, loopInset: 12, spurs: 3, seed: 9 });
    addMesh(flatShape(P, 17.52, [H]), new T.MeshStandardMaterial({ map: G.tex, roughness: 0.95 }), false, true);
    addMesh(extrude(P, 17.5, 18.6, [insetPoly(P, 0.18)]), RAIL_MAT, false, false);
    addMesh(extrude(H, 17.5, 18.6, [insetPoly(H, -0.18)]), RAIL_MAT, false, false);
    const EV = F21.pts([[70, -62], [118, -36], [112, 8], [64, -6]]);
    roofTrees(P, [H], G.loop, 17.52, HI ? 200 : 140, (x, z) => inPoly(x, z, insetPoly(EV, -4)));
    // the event hall rises through the roof in folded white metal
    addMesh(extrude(EV, 0, 22.5), [WHITE_METAL, WHITE_METAL]);
    const evTop = F21.pts([[78, -52], [110, -34], [106, 0], [74, -10]]);
    addMesh(extrude(evTop, 22.5, 25.5), [WHITE_METAL, WHITE_METAL]);
    // white sails over the north entrance
    const sails = [];
    for (let k = 0; k < 5; k++) {
      const p = F21.w(-46 + k * 10, -80 + rr(-2, 2)), sh = rr(11, 17), g = new T.BoxGeometry(0.35, sh, rr(7, 11));
      g.translate(0, sh / 2 - 0.5, 0);
      g.rotateZ(rr(-0.45, 0.45)); g.rotateX(rr(-0.25, 0.25)); g.rotateY(-F21.ang + Math.PI / 2 + rr(-0.5, 0.5));
      g.translate(p[0], 0, p[1]);
      sails.push(tint(g, '#f4f4f0'));
    }
    misc.push({ g: merge(sails), m: PAVILION_MAT });
    // redwoods in the open courtyard
    for (let k = 0; k < 16; k++) { const p = randomInPoly(H, 6); if (p) TREES.push([p[0], 0, p[1], rr(12, 22), 1]); }
    WALKERS.push({ kind: 'loop', pts: G.loop, y: 17.52, n: HI ? 34 : 16 });
  }

  /* ---- the enclosed link between MPK 20 and MPK 21 ---- */
  {
    const a = F20.w(212, -4), b = F21.w(-122, 2), L = Math.hypot(b[0] - a[0], b[1] - a[1]) + 6, ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const g1 = new T.BoxGeometry(L, 4.6, 9); g1.rotateY(-ang); g1.translate((a[0] + b[0]) / 2, 7.6 + 2.3, (a[1] + b[1]) / 2);
    addMesh(g1, lobbyMat);
    const g2 = new T.BoxGeometry(L, 0.6, 10.5); g2.rotateY(-ang); g2.translate((a[0] + b[0]) / 2, 12.5, (a[1] + b[1]) / 2);
    addMesh(g2, FASCIA_MAT);
    for (const t of [0.33, 0.66]) { const g3 = new T.CylinderGeometry(0.6, 0.6, 7.2, 10); g3.translate(lerp(a[0], b[0], t), 3.6, lerp(a[1], b[1], t)); addMesh(g3, CONCRETE_MAT); }
  }

  /* ---- MPK 22: four storeys around an atrium, terraced ---- */
  {
    const P = P22, H = H22, up = insetPoly(P, 7);
    addMesh(extrude(P, 0, 9.4, [H]), [ROOF_MAT, glass22]);
    const G = roofGarden(P, [H], { meadows: 2, beds: 26, loopInset: 3.6, seed: 13, decks: [[...F22.w(-60, -44), 20, 5, F22.ang], [...F22.w(40, 44), 26, 5, F22.ang]] });
    addMesh(flatShape(P, 9.42, [H]), new T.MeshStandardMaterial({ map: G.tex, roughness: 0.95 }), false, true);
    addMesh(extrude(P, 9.4, 10.5, [insetPoly(P, 0.15)]), RAIL_MAT, false, false);
    addMesh(extrude(up, 9.4, 18.8, [H]), [ROOF_MAT, glass22]);
    addMesh(extrude(up, 18.8, 19.7, [H]), [ROOF_MAT, FASCIA_MAT]);
    addMesh(flatShape(H, 19.4), RAIL_MAT, false, false);
    for (let k = 0; k < 70; k++) {
      const p = randomInPoly(P, 1.6, 60); if (!p) continue;
      if (inPoly(p[0], p[1], insetPoly(up, -1.5)) || inPoly(p[0], p[1], insetPoly(H, -2))) continue;
      TREES.push([p[0], 9.42, p[1], rr(3, 5.5), 2]);
    }
    for (let k = 0; k < 8; k++) { const p = randomInPoly(H, 4); if (p) TREES.push([p[0], 0, p[1], rr(8, 14), 0]); }
    const eq = [];
    for (let k = 0; k < 10; k++) { const p = randomInPoly(up, 6); if (p) eq.push(boxG(rr(3, 7), rr(1.2, 2.4), rr(3, 5), 0, 0, 0, 0, '#a7aaa8').rotateY(-F22.ang).translate(p[0], 20.4, p[1])); }
    misc.push({ g: merge(eq), m: PAVILION_MAT });
  }

  /* ---- MPK 23: a renovated two-storey office with a solar roof ---- */
  {
    const P = P23, W = HI ? 1024 : 512, Hh = W / 4, [c, x] = cnv(W, Hh);
    x.fillStyle = '#d3cbbd'; x.fillRect(0, 0, W, Hh);
    for (let f = 0; f < 2; f++) {
      const y0 = Hh - (f + 1) * (Hh / 2);
      const g = x.createLinearGradient(0, y0, 0, y0 + Hh / 2); g.addColorStop(0, '#536472'); g.addColorStop(1, '#2d3944');
      x.fillStyle = g; x.fillRect(0, y0 + Hh * 0.12, W, Hh * 0.24);
      x.fillStyle = 'rgba(220,224,224,.8)'; for (let m = 0; m <= 20; m++) x.fillRect((m * W) / 20 - 1, y0 + Hh * 0.12, 2, Hh * 0.24);
    }
    const [e, ex] = cnv(W, Hh); ex.fillStyle = '#000'; ex.fillRect(0, 0, W, Hh);
    for (let f = 0; f < 2; f++) for (let m = 0; m < 20; m++) if (rand() < 0.6) { ex.fillStyle = `rgba(240,240,255,${(0.4 + rand() * 0.4).toFixed(2)})`; ex.fillRect((m * W) / 20 + 2, Hh - (f + 1) * (Hh / 2) + Hh * 0.12, W / 20 - 4, Hh * 0.24); }
    const t = canvasTex(c, { repeat: true }), et = canvasTex(e, { repeat: true });
    facadeRepeat(t, 32, 10.4); facadeRepeat(et, 32, 10.4);
    const m = new T.MeshStandardMaterial({ map: t, emissiveMap: et, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.75 });
    NIGHT.push([m, 1.1]);
    addMesh(extrude(P, 0, 10.4), [ROOF_MAT, m]);
    addMesh(extrude(P, 10.4, 11.3, [insetPoly(P, 0.4)]), FASCIA_MAT);
    const pv = [];
    for (let v = -28; v <= 28; v += 5.5) for (let u = -52; u <= 52; u += 13) {
      const p = F23.w(u, v), g = new T.BoxGeometry(12, 0.12, 3.6);
      g.rotateX(-0.2); g.rotateY(-F23.ang); g.translate(p[0], 11.4, p[1]);
      pv.push(tint(g, '#24324a'));
    }
    misc.push({ g: merge(pv), m: new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.6, roughness: 0.25 }) });
  }
  buildGarage({ x: FGW.x, z: FGW.z, w: 110, d: 60, ang: FGW.ang, lv: 5 });

  for (const it of misc) addMesh(it.g, it.m);
  buildFootbridge();
  buildTunnelPortals();
}

let COLUMN_SETS = [];
function buildColumns(list, r) {
  const g = new T.CylinderGeometry(r, r, 1, 10); g.translate(0, 0.5, 0);
  const m = new T.InstancedMesh(g, CONCRETE_MAT, list.length), d = new T.Object3D();
  list.forEach(([x, h, z], i) => { d.position.set(x, 0, z); d.scale.set(1, h, 1); d.updateMatrix(); m.setMatrixAt(i, d.matrix); });
  m.castShadow = m.receiveShadow = true;
  scene.add(m);
  COLUMN_SETS.push(m);
}

/* ---- footbridge from MPK 21 over the expressway to the Bay Trail ---- */
function buildFootbridge() {
  const P = (x, off, y) => { const q = atX(EXPY, x, off); return new T.Vector3(q.x, y, q.z); };
  const curve = new T.CatmullRomCurve3([P(-60, 86, 7.6), P(-60, 52, 8.0), P(-60, 22, 8.5), P(-60, 0, 8.7), P(-60, -22, 8.5), P(-72, -44, 7.4), P(-100, -54, 5.6), P(-150, -57, 3.2), P(-200, -55, 1.2), P(-236, -52, 0.15)], false, 'centripetal');
  const N = 180, pts = curve.getSpacedPoints(N), parts = [], W = 4.6;
  for (let i = 0; i < N; i++) {
    const a = pts[i], b = pts[i + 1], dx = b.x - a.x, dz = b.z - a.z, dy = b.y - a.y, hl = Math.hypot(dx, dz), L = Math.hypot(hl, dy);
    const yaw = Math.atan2(dz, dx), pitch = Math.atan2(dy, hl);
    const seg = [boxG(L + 0.08, 0.7, W, 0, -0.35, 0, 0, '#ecebe6'), boxG(L + 0.08, 1.15, 0.12, 0, 0.58, W / 2 - 0.06, 0, '#f4f4f0'), boxG(L + 0.08, 1.15, 0.12, 0, 0.58, -W / 2 + 0.06, 0, '#f4f4f0')];
    const g = merge(seg); g.rotateZ(pitch); g.rotateY(-yaw); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    parts.push(g);
  }
  // piers under the ramps
  for (const t of [0.08, 0.5, 0.62, 0.72, 0.82]) { const p = curve.getPointAt(t); if (p.y > 1.5) parts.push(tint(new T.CylinderGeometry(0.55, 0.7, p.y, 10).translate(p.x, p.y / 2, p.z), '#d8d6cf')); }
  const deck = new T.Mesh(merge(parts), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }));
  deck.castShadow = deck.receiveShadow = true;
  scene.add(deck);
  // a white arch over the traffic lanes, with hangers
  const arch = new T.CatmullRomCurve3([P(-60, 36, 8.4), P(-60, 18, 18.5), P(-60, 0, 21.5), P(-60, -18, 18.5), P(-60, -36, 8.2)]);
  addMesh(new T.TubeGeometry(arch, 60, 0.55, 10, false), WHITE_METAL);
  const hang = [];
  for (let k = 1; k < 8; k++) {
    const top = arch.getPointAt(k / 8);
    let q = pts[0], best = 1e9;
    for (const p of pts) { const d = Math.hypot(p.x - top.x, p.z - top.z); if (d < best) { best = d; q = p; } }
    hang.push(beam([top.x, top.y, top.z], [top.x, q.y + 1.1, top.z], 0.12, '#e8e8e4'));
  }
  addMesh(merge(hang), PAVILION_MAT);
  FOOTBRIDGE_MID.copy(curve.getPointAt(0.32));
}
const FOOTBRIDGE_MID = new T.Vector3();

/* ---- the undercrossing portals ---- */
function buildTunnelPortals() {
  const parts = [];
  for (const sg of [-1, 1]) {
    const a = atX(EXPY, TUNNEL_X, sg * 20), tx = a.dx, tz = a.dz, yaw = -Math.atan2(tz, tx);
    parts.push(boxG(16, 1.2, 0.8, 0, 0, 0, 0, '#c9c6be').rotateY(yaw).translate(a.x, 0.6, a.z));
    for (const lat of [-5.4, 5.4]) {
      const b = atX(EXPY, TUNNEL_X + 0, sg * 43);
      const c = [b.x + tx * lat, b.z + tz * lat], g = new T.BoxGeometry(46, 1.0, 0.6);
      g.rotateY(yaw + Math.PI / 2); g.translate(c[0], 0.5, c[1]);
      parts.push(tint(g, '#c9c6be'));
    }
  }
  addMesh(merge(parts), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }));
}
