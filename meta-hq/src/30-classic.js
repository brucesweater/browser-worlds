/* ============================================================
   The classic campus (1 Hacker Way): ring buildings, Main Street,
   red footbridges, Hacker Square, garages and the entrance sign
   ============================================================ */
const FACADE_COLS = ['#d9c4a2', '#c8876a', '#93a1ab', '#d4ad5a', '#e6ddcb', '#a7b090', '#b86e57'];
const CF = { mw: 3.6, fh: 4.2, nx: 8, ny: 4 };
function windowGrid(W, H, draw) {
  const mw = W / CF.nx, fh = H / CF.ny;
  for (let f = 0; f < CF.ny; f++) for (let m = 0; m < CF.nx; m++) {
    const x0 = m * mw, y0 = H - (f + 1) * fh;
    const ww = mw * 0.68, wh = fh * (f === 0 ? 0.62 : 0.5);
    const wx = x0 + (mw - ww) / 2, wy = y0 + fh - fh * (f === 0 ? 0.08 : 0.24) - wh;
    draw({ x0, y0, mw, fh, f, m, wx, wy, ww, wh });
  }
}
function classicFacadeCanvas(hex) {
  const W = HI ? 1024 : 512, H = W / 2, [c, x] = cnv(W, H);
  x.fillStyle = hex; x.fillRect(0, 0, W, H);
  for (let k = 0; k < 900; k++) { x.fillStyle = `rgba(${rand() < 0.5 ? '0,0,0' : '255,255,255'},${(rand() * 0.05).toFixed(3)})`; x.fillRect(rand() * W, rand() * H, 3 + rand() * 14, 2 + rand() * 8); }
  windowGrid(W, H, (q) => {
    x.fillStyle = 'rgba(0,0,0,.10)'; x.fillRect(q.x0, q.y0 + q.fh * 0.95, q.mw, q.fh * 0.05);
    x.fillStyle = 'rgba(255,255,255,.5)'; x.fillRect(q.wx - 3, q.wy - 3, q.ww + 6, q.wh + 6);
    const g = x.createLinearGradient(q.wx, q.wy, q.wx + q.ww * 0.6, q.wy + q.wh);
    g.addColorStop(0, '#6d8191'); g.addColorStop(0.45, '#3c4a57'); g.addColorStop(1, '#2a343e');
    x.fillStyle = g; x.fillRect(q.wx, q.wy, q.ww, q.wh);
    x.fillStyle = 'rgba(225,230,232,.75)'; x.fillRect(q.wx + q.ww / 2 - 1.5, q.wy, 3, q.wh);
    x.fillStyle = 'rgba(0,0,0,.2)'; x.fillRect(q.wx - 3, q.wy + q.wh + 3, q.ww + 6, 4);
  });
  return c;
}
function classicEmissiveCanvas() {
  const W = HI ? 1024 : 512, H = W / 2, [c, x] = cnv(W, H);
  x.fillStyle = '#000'; x.fillRect(0, 0, W, H);
  windowGrid(W, H, (q) => {
    if (rand() > 0.56) return;
    x.fillStyle = rand() < 0.6 ? `rgba(255,212,150,${(0.55 + rand() * 0.45).toFixed(2)})` : `rgba(226,236,255,${(0.5 + rand() * 0.4).toFixed(2)})`;
    x.fillRect(q.wx, q.wy, q.ww, q.wh);
  });
  return c;
}
function facadeRepeat(t, w, h) { t.repeat.set(1 / w, -1 / h); t.offset.set(0, 1 / h); }
function ringTangentRY(x, z) {
  const l = toRingLocal(x, z), th = Math.atan2(l[1] / RING.bi, l[0] / RING.ai);
  const tx = -RING.ai * Math.sin(th), tz = RING.bi * Math.cos(th), c = Math.cos(CC.rot), s = Math.sin(CC.rot);
  return -Math.atan2(tx * s + tz * c, tx * c - tz * s);
}
function gravelTile() {
  return makeTile(256, [[0, 128, 128, 124], [1, 168, 168, 162]], { period: 8, contrast: 1.1, grain: 0.35, seed: 31 });
}
let ROOF_MAT, FASCIA_MAT, CONCRETE_MAT;

function buildClassic() {
  const em = canvasTex(classicEmissiveCanvas(), { repeat: true });
  facadeRepeat(em, CF.mw * CF.nx, CF.fh * CF.ny);
  const rt = canvasTex(gravelTile(), { repeat: true }); rt.repeat.set(1 / 30, 1 / 30);
  ROOF_MAT = new T.MeshStandardMaterial({ map: rt, color: C('#c4c2bc'), roughness: 0.95 });
  FASCIA_MAT = new T.MeshStandardMaterial({ color: C('#eceae4'), roughness: 0.6 });
  CONCRETE_MAT = new T.MeshStandardMaterial({ color: C('#bdb9b0'), roughness: 0.9 });
  const mats = FACADE_COLS.map((h) => {
    const t = canvasTex(classicFacadeCanvas(h), { repeat: true });
    facadeRepeat(t, CF.mw * CF.nx, CF.fh * CF.ny);
    const m = new T.MeshStandardMaterial({ map: t, emissiveMap: em, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.82 });
    NIGHT.push([m, 1.4]);
    return m;
  });
  const capMats = FACADE_COLS.map((h) => new T.MeshStandardMaterial({ color: C(h).multiplyScalar(0.92), roughness: 0.85 }));

  const roofParts = [];
  const blds = CLASSIC.map((b) => ({ pts: b.pts, h: b.h, ci: b.ci, ring: true }))
    .concat(ANNEX.map((a) => ({ pts: rectPts(a.x, a.z, a.w, a.d, a.ang), h: a.h, ci: a.ci, ry: -a.ang })));
  for (const b of blds) {
    const m = new T.Mesh(extrude(b.pts, 0, b.h), [ROOF_MAT, mats[b.ci]]);
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
    const par = new T.Mesh(extrude(b.pts, b.h, b.h + 1.0, [insetPoly(b.pts, 0.45)]), capMats[b.ci]);
    par.castShadow = true;
    scene.add(par);
    const n = Math.round(Math.abs(polyArea(b.pts)) / 650);
    for (let k = 0; k < n; k++) {
      const p = randomInPoly(b.pts, 7); if (!p) continue;
      const ry = b.ring ? ringTangentRY(p[0], p[1]) : b.ry, w = rr(3, 9), d = rr(3, 6.5), hh = rr(1.2, 2.8);
      roofParts.push(boxG(w, hh, d, 0, 0, 0, 0, pick(['#b9bab5', '#a3a5a3', '#cfd0cb', '#8f9290'])).rotateY(ry).translate(p[0], b.h + hh / 2, p[1]));
    }
    for (let k = 0; k < n / 3; k++) {
      const p = randomInPoly(b.pts, 9); if (!p) continue;
      const ry = b.ring ? ringTangentRY(p[0], p[1]) : b.ry;
      roofParts.push(boxG(9, 0.5, 2.2, 0, 0, 0, 0, '#9fb4c2').rotateY(ry).translate(p[0], b.h + 0.25, p[1]));
    }
  }
  const roofStuff = new T.Mesh(merge(roofParts), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.2 }));
  roofStuff.castShadow = roofStuff.receiveShadow = true;
  scene.add(roofStuff);

  buildMainStreet();
  buildRedBridges();
  buildPlaza();
  for (const g of GARAGES) buildGarage(g);
  buildSign();
}

/* ---------- Main Street storefronts ---------- */
const SHOPS = ['CAFÉ', 'GAME ROOM', 'PRINT SHOP', 'BIKES', 'DESSERT', 'BARBER', 'PIZZA', 'NOODLES', 'TECH BAR', 'BBQ', 'COFFEE', 'JUICE', 'TACOS', 'BOOKS', 'WELLNESS', 'BURGERS'];
const AWN = ['#b8322a', '#2f6f73', '#d8a73a', '#27415f', '#5b7d3a', '#c8643c', '#7b3f5e', '#e9e2d0'];
function buildMainStreet() {
  const W = HI ? 1024 : 512, H = W / 2, [c, x] = cnv(W, H), sw = W / 4, sh = H / 4;
  for (let i = 0; i < 16; i++) {
    const col = i % 4, row = Math.floor(i / 4), x0 = col * sw, y0 = row * sh;
    x.fillStyle = ['#1f2a36', '#6b1f1c', '#203a2e', '#efe7d5', '#2c2c2c', '#3a2a4a', '#0d4a5e', '#5b3b1f'][i % 8];
    x.fillRect(x0, y0, sw, sh);
    x.fillStyle = i % 8 === 3 ? '#1f2a36' : '#f3ead6';
    x.textAlign = 'center'; x.textBaseline = 'middle';
    let fs = sh * 0.46; x.font = `700 ${fs}px Archivo, "Arial Narrow", Arial, sans-serif`;
    const tw = x.measureText(SHOPS[i]).width; if (tw > sw * 0.86) { fs *= (sw * 0.86) / tw; x.font = `700 ${fs}px Archivo, "Arial Narrow", Arial, sans-serif`; }
    x.fillText(SHOPS[i], x0 + sw / 2, y0 + sh / 2 + 1);
  }
  const atlas = canvasTex(c);
  const awn = [], signs = [];
  let shop = 0;
  for (const b of CLASSIC) {
    for (let a = b.a0 + 2.2; a < b.a1 - 2.2; a += 5.6) {
      const f = wallFrame(a * D2R, RING.ai, RING.bi);
      const g = new T.BoxGeometry(5.0, 0.16, 2.0);
      g.rotateX(0.26); g.translate(0, 3.55, 1.0); g.rotateY(f.phi); g.translate(f.x, 0, f.z);
      awn.push(tint(g, pick(AWN)));
      if (rand() < 0.7) {
        const s = new T.PlaneGeometry(3.4, 0.85), uv = s.attributes.uv, slot = shop++ % 16, col = slot % 4, row = Math.floor(slot / 4);
        for (let i = 0; i < uv.count; i++) uv.setXY(i, (col + uv.getX(i)) / 4, 1 - (row + 1) / 4 + uv.getY(i) / 4);
        s.translate(0, 4.6, 0.09); s.rotateY(f.phi); s.translate(f.x, 0, f.z);
        signs.push(s);
      }
    }
  }
  const am = new T.Mesh(merge(awn), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }));
  am.castShadow = am.receiveShadow = true;
  scene.add(am);
  const sm = new T.MeshStandardMaterial({ map: atlas, emissiveMap: atlas, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.6 });
  NIGHT.push([sm, 0.9]);
  scene.add(new T.Mesh(merge(signs), sm));
}

/* ---------- red footbridges between the ring buildings ---------- */
function buildRedBridges() {
  const parts = [], red = '#b8322a', a = lerp(RING.ai, RING.ao, 0.28), b = lerp(RING.bi, RING.bo, 0.28);
  for (let i = 0; i < CLASSIC.length; i++) {
    const A = CLASSIC[i], B = CLASSIC[(i + 1) % CLASSIC.length];
    let g0 = A.a1, g1 = B.a0; if (g1 < g0) g1 += 360;
    if (g1 - g0 > 10 || i === 2 || i === 6) continue;
    const th = ((g0 + g1) / 2) * D2R, dth = (g1 - g0) * D2R;
    const L = dth * Math.hypot(a * Math.sin(th), b * Math.cos(th)) + 9;
    const f = wallFrame(th, a, b), y0 = 4.5, H = 2.7, Wd = 3.4, local = [];
    local.push(boxG(L, 0.45, Wd, 0, y0, 0, 0, '#8f2a24'));
    local.push(boxG(L, 0.14, Wd + 0.6, 0, y0 + H + 0.12, 0, 0, red));
    for (const sz of [-Wd / 2, Wd / 2]) {
      local.push(boxG(L, 0.22, 0.22, 0, y0 + H, sz, 0, red), boxG(L, 0.22, 0.22, 0, y0 + 0.35, sz, 0, red));
      const n = Math.max(2, Math.round(L / 2.6)), step = L / n;
      for (let k = 0; k <= n; k++) {
        const x = -L / 2 + k * step;
        local.push(boxG(0.2, H, 0.2, x, y0 + H / 2 + 0.2, sz, 0, red));
        if (k < n) local.push(beam([x, y0 + 0.35, sz], [x + step, y0 + H, sz], 0.13, red));
      }
      local.push(boxG(L, 1.0, 0.04, 0, y0 + 0.8, sz * 0.97, 0, '#9fb8c4'));
    }
    const g = merge(local); g.rotateY(f.phi); g.translate(f.x, 0, f.z);
    parts.push(g);
  }
  const m = new T.Mesh(merge(parts), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.3 }));
  m.castShadow = m.receiveShadow = true;
  scene.add(m);
}

/* ---------- Hacker Square ---------- */
function paverTile(base, vary, size, n) {
  const [c, x] = cnv(size, size), p = size / n;
  x.fillStyle = 'rgba(0,0,0,1)'; x.fillRect(0, 0, size, size);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = (rand() - 0.5) * vary, off = j % 2 ? p / 2 : 0;
    x.fillStyle = `rgb(${clamp(base[0] + k, 0, 255) | 0},${clamp(base[1] + k, 0, 255) | 0},${clamp(base[2] + k * 0.9, 0, 255) | 0})`;
    x.fillRect(((i * p + off) % size) + 0.6, j * p + 0.6, p - 1.2, p - 1.2);
    if (off) x.fillRect(0.6 - p / 2, j * p + 0.6, p - 1.2, p - 1.2);
  }
  return c;
}
function buildPlaza() {
  const PW = 236, PH = 184, res = HI ? 2048 : 1024, s = res / PW, [c, x] = cnv(res, Math.round(PH * s));
  const P = painter(x, -PW / 2, -PH / 2, s), pt = patternsFor(x);
  const L = (a, b, n) => { const o = []; for (let i = 0; i < n; i++) { const t = (i / n) * TAU; o.push([a * Math.cos(t), b * Math.sin(t)]); } return o; };
  const pavA = x.createPattern(paverTile([190, 178, 160], 22, 120, 10), 'repeat');
  const pavB = x.createPattern(paverTile([156, 92, 72], 26, 120, 10), 'repeat');
  x.fillStyle = pt.conc; x.fillRect(0, 0, c.width, c.height);
  P.fill(L(RING.ai + 4, RING.bi + 4, 120), pavA);
  P.stroke(L(RING.ai - 11, RING.bi - 11, 120), 0.5, 'rgba(90,80,70,.45)', null, true);
  P.fill(L(86, 62, 100), 'rgba(0,0,0,.06)');
  // planting ring broken by walkways
  for (let i = 0; i < 12; i++) {
    const t0 = (i / 12) * TAU + 0.09, t1 = ((i + 1) / 12) * TAU - 0.09, seg = [];
    for (let k = 0; k <= 8; k++) { const t = lerp(t0, t1, k / 8); seg.push([84 * Math.cos(t), 60 * Math.sin(t)]); }
    for (let k = 8; k >= 0; k--) { const t = lerp(t0, t1, k / 8); seg.push([72 * Math.cos(t), 50 * Math.sin(t)]); }
    P.fill(seg, pt.lawn);
    for (let k = 0; k < 2; k++) {
      const t = lerp(t0, t1, 0.3 + k * 0.4), lp = ringLocal(78 * Math.cos(t), 55 * Math.sin(t));
      TREES.push([lp[0], 0.06, lp[1], rr(8, 12.5), rand() < 0.2 ? 1 : 0]);
    }
  }
  P.fill(L(68, 47, 100), pavB);
  P.stroke(L(68, 47, 100), 0.6, 'rgba(240,232,215,.6)', null, true);
  // HACK, laid into the paving
  {
    x.save();
    x.translate(P.X(0), P.Z(0));
    let fs = 13.5 * s;
    x.font = `900 ${fs}px Archivo, "Arial Black", Arial, sans-serif`;
    const tw = x.measureText('HACK').width, want = 54 * s;
    x.scale(want / tw, 1);
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillStyle = 'rgba(60,40,30,.35)'; x.fillText('HACK', 0.25 * s * tw / want, 0.35 * s);
    x.fillStyle = '#ece5d6'; x.fillText('HACK', 0, 0);
    x.restore();
  }
  const tex = canvasTex(c);
  const g = new T.PlaneGeometry(PW, PH); g.rotateX(-Math.PI / 2); g.rotateY(-CC.rot); g.translate(CC.x, 0.06, CC.z);
  const m = new T.Mesh(g, new T.MeshStandardMaterial({ map: tex, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  m.receiveShadow = true;
  scene.add(m);

  // furniture: umbrellas, tables, cabanas, benches
  const parts = [], UMB = ['#f2efe6', '#22395a', '#b8322a', '#e3b341', '#2f6f73'];
  const occupied = (lx, lz) => Math.abs(lx) < 31 && Math.abs(lz) < 9;
  for (let k = 0; k < 38; k++) {
    const t = rr(0, TAU), rad = rand() < 0.55 ? rr(0.35, 0.92) : rr(1.08, 1.18);
    const lx = 66 * rad * Math.cos(t), lz = 46 * rad * Math.sin(t);
    if (occupied(lx, lz)) continue;
    const p = ringLocal(lx, lz), col = pick(UMB);
    parts.push(tint(new T.CylinderGeometry(0.05, 0.05, 2.5, 5).translate(p[0], 1.25, p[1]), '#555'));
    parts.push(tint(new T.ConeGeometry(1.7, 0.55, 10, 1, true).translate(p[0], 2.55, p[1]), col));
    parts.push(tint(new T.CylinderGeometry(0.55, 0.55, 0.06, 10).translate(p[0], 0.75, p[1]), '#e6e1d6'));
    for (let q = 0; q < 4; q++) { const a = q * (TAU / 4) + t; parts.push(boxG(0.45, 0.45, 0.45, p[0] + Math.cos(a) * 0.95, 0.23, p[1] + Math.sin(a) * 0.95, 0, '#3b3f44')); }
  }
  for (let i = 0; i < 6; i++) {
    const t = (i / 6) * TAU + 0.26, p = ringLocal(78 * Math.cos(t), 55 * Math.sin(t)), ry = rr(0, TAU);
    parts.push(boxG(3.2, 2.5, 2.6, 0, 1.25, 0, 0, '#9c7651').rotateY(ry).translate(p[0], 0, p[1]));
    parts.push(boxG(3.8, 0.18, 3.2, 0, 2.6, 0, 0, '#6e5238').rotateY(ry).translate(p[0], 0, p[1]));
  }
  for (let i = 0; i < 26; i++) {
    const t = (i / 26) * TAU + 0.12, f = wallFrame(t, RING.ai - 8, RING.bi - 8);
    parts.push(boxG(2.2, 0.45, 0.55, 0, 0.23, 0, 0, '#7a5a3c').rotateY(f.phi).translate(f.x, 0, f.z));
  }
  const fm = new T.Mesh(merge(parts), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: T.DoubleSide }));
  fm.castShadow = fm.receiveShadow = true;
  scene.add(fm);

  const pb = ellipsePts(RING.ai - 3, RING.bi - 3, 40);
  WALKERS.push({ kind: 'area', test: (px, pz) => inEllipse(px, pz, RING.ai - 4, RING.bi - 4) && !(Math.abs(toRingLocal(px, pz)[0]) < 31 && Math.abs(toRingLocal(px, pz)[1]) < 9 && rand() < 0.6), box: bounds(pb), y: 0.06, n: HI ? 170 : 90 });
}

/* ---------- parking garages ---------- */
function buildGarage(g) {
  const parts = [], lh = 3.3, top = g.lv * lh;
  for (let L = 0; L <= g.lv; L++) {
    const y = L * lh;
    parts.push(boxG(g.w, 0.45, g.d, 0, y + (L === 0 ? 0.06 : 0), 0, 0, '#bdbab2'));
    if (L > 0) {
      parts.push(boxG(g.w, 1.05, 0.3, 0, y + 0.72, -g.d / 2, 0, '#cdcac2'), boxG(g.w, 1.05, 0.3, 0, y + 0.72, g.d / 2, 0, '#cdcac2'));
      parts.push(boxG(0.3, 1.05, g.d, -g.w / 2, y + 0.72, 0, 0, '#cdcac2'), boxG(0.3, 1.05, g.d, g.w / 2, y + 0.72, 0, 0, '#cdcac2'));
    }
  }
  for (let u = -g.w / 2 + 2; u <= g.w / 2 - 2; u += 9) for (let v = -g.d / 2 + 2; v <= g.d / 2 - 2; v += 16) parts.push(boxG(0.6, top, 0.6, u, top / 2, v, 0, '#a9a69e'));
  parts.push(boxG(6, top + 3.2, 6, g.w / 2 - 3, (top + 3.2) / 2, g.d / 2 - 3, 0, '#8d8a84'));
  parts.push(boxG(5.2, top + 3.4, 5.2, -g.w / 2 + 3, (top + 3.4) / 2, -g.d / 2 + 3, 0, '#7f8a92'));
  const geo = merge(parts); geo.rotateY(-g.ang); geo.translate(g.x, 0, g.z);
  const m = new T.Mesh(geo, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }));
  m.castShadow = m.receiveShadow = true;
  scene.add(m);
  const c = Math.cos(g.ang), s = Math.sin(g.ang);
  for (let L = 1; L <= g.lv; L++) {
    const occ = L === g.lv ? 0.55 : 0.7, rows = Math.floor(g.d / 18), v0 = (-rows * 18) / 2;
    for (let r = 0; r < rows; r++) for (const dv of [2.9, 15.1]) {
      for (let u = -g.w / 2 + 4; u < g.w / 2 - 4; u += 2.7) {
        if (rand() > occ) continue;
        const v = v0 + r * 18 + dv;
        PARKED.push([g.x + u * c - v * s, g.z + u * s + v * c, g.ang + Math.PI / 2, L * lh + 0.22]);
      }
    }
  }
}

/* ---------- the entrance sign ---------- */
function roundedRect(w, h, r) {
  const s = new T.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}
class LoopCurve extends T.Curve {
  getPoint(t, o) { o = o || new T.Vector3(); const a = t * TAU; return o.set(1.62 * Math.sin(a), 0.98 * Math.sin(2 * a), 0.16 * Math.cos(a)); }
}
function buildSign() {
  const grp = new T.Group();
  grp.position.set(SIGN.x, 0, SIGN.z);
  grp.rotation.y = SIGN.ry;
  scene.add(grp);
  const lawn = new T.MeshStandardMaterial({ color: C('#4f6d32'), roughness: 1 });
  const berm = new T.Mesh(new T.SphereGeometry(1, 40, 10, 0, TAU, 0, Math.PI / 2), lawn);
  berm.scale.set(15, 0.9, 9); berm.receiveShadow = true;
  grp.add(berm);
  const plinth = new T.Mesh(new T.BoxGeometry(8.8, 0.9, 1.6), CONCRETE_MAT);
  plinth.position.set(0, 1.0, 0); plinth.castShadow = plinth.receiveShadow = true;
  grp.add(plinth);
  const pg = new T.ExtrudeGeometry(roundedRect(8, 3.8, 0.55), { depth: 0.7, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 2, curveSegments: 8 });
  pg.translate(0, 1.45 + 1.9, -0.35);
  const panelMat = new T.MeshStandardMaterial({ color: C('#f4f5f2'), roughness: 0.35, emissive: 0xffffff, emissiveIntensity: 0 });
  NIGHT.push([panelMat, 0.32]);
  const panel = new T.Mesh(pg, panelMat);
  panel.castShadow = panel.receiveShadow = true;
  grp.add(panel);
  const tg = new T.TubeGeometry(new LoopCurve(), 260, 0.21, 16, true);
  tg.scale(1.18, 1.18, 1.18); tg.translate(0, 3.35, 0.68);
  const p = tg.attributes.position, col = new Float32Array(p.count * 3), c0 = C('#0058d6'), c1 = C('#1d9bff'), cc = new T.Color();
  for (let i = 0; i < p.count; i++) { cc.copy(c0).lerp(c1, clamp((p.getX(i) / 1.18 + 1.85) / 3.7, 0, 1)); col.set([cc.r, cc.g, cc.b], i * 3); }
  tg.setAttribute('color', new T.BufferAttribute(col, 3));
  const logoMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 0.1, emissive: C('#2a74ff'), emissiveIntensity: 0 });
  NIGHT.push([logoMat, 0.85]);
  const logo = new T.Mesh(tg, logoMat);
  logo.castShadow = true;
  grp.add(logo);
  // address plaque
  const [pc, px] = cnv(512, 64);
  px.fillStyle = '#bdb9b0'; px.fillRect(0, 0, 512, 64);
  px.fillStyle = '#2a2d31'; px.font = '600 34px "IBM Plex Mono", Menlo, monospace'; px.textAlign = 'center'; px.textBaseline = 'middle';
  px.fillText('1 HACKER WAY', 256, 34);
  const plaque = new T.Mesh(new T.PlaneGeometry(3.6, 0.45), new T.MeshStandardMaterial({ map: canvasTex(pc), roughness: 0.8 }));
  plaque.position.set(0, 1.0, 0.81);
  grp.add(plaque);
  // visitors lining up for the photo
  for (let i = 0; i < 7; i++) {
    const lx = rr(-6, 6), lz = rr(7, 14), c = Math.cos(SIGN.ry), s = Math.sin(SIGN.ry);
    WALKERS.push({ kind: 'spot', x: SIGN.x + lx * c + lz * s, z: SIGN.z - lx * s + lz * c, y: 0, face: SIGN.ry + Math.PI + rr(-0.4, 0.4) });
  }
}
