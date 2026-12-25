// ───────────────────────────────────────────────────────────────────────────
// 30 · World-building helpers and the procedural sign atlas
// World: +x right, +y up, camera looks down −z. The protagonist stands at the
// origin, mid-crossing on an avenue (along x). Beyond the far kerb a narrow
// alley runs away down −z between two corner blocks.
// ───────────────────────────────────────────────────────────────────────────
const _e = new THREE.Euler(), _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _s = new THREE.Vector3();
function TRS(x, y, z, sx, sy, sz, ry = 0, rx = 0, rz = 0) {
  _e.set(rx, ry, rz, 'YXZ'); _q.setFromEuler(_e);
  return new THREE.Matrix4().compose(_v.set(x, y, z), _q, _s.set(sx, sy, sz));
}
const boxes = [], cyls = [], facades = [], signs = [], holos = [], rays = [], wires = [];
let NOB = 0;                                              // while set, new props are free-standing (never ride a falling building)
const C = {
  dark: [0.018, 0.018, 0.02], steel: [0.08, 0.085, 0.09], rust: [0.11, 0.045, 0.028], conc: [0.1, 0.098, 0.094],
  pale: [0.32, 0.32, 0.31], awnR: [0.16, 0.02, 0.02], awnG: [0.02, 0.09, 0.06], tank: [0.07, 0.08, 0.085],
};
// par = [ink tone, emissive, roughness, metalness]
function box(x, y, z, sx, sy, sz, o = {}) { boxes.push({ m: TRS(x, y, z, sx, sy, sz, o.ry, o.rx, o.rz), c: o.c || C.steel, p: o.p || [0.22, 0, 0.5, 0.6], nb: NOB }); }
function cyl(x, y, z, r, h, o = {}) { cyls.push({ m: TRS(x, y, z, r, h, r, o.ry, o.rx, o.rz), c: o.c || C.steel, p: o.p || [0.22, 0, 0.42, 0.7], nb: NOB }); }
const TINTS = [[0.1, 0.1, 0.105], [0.13, 0.115, 0.1], [0.075, 0.085, 0.095], [0.15, 0.14, 0.13], [0.09, 0.07, 0.065], [0.06, 0.065, 0.07]];
function bld(x0, x1, z0, z1, h, o = {}) {
  const f = {
    x: (x0 + x1) / 2, z: (z0 + z1) / 2, sx: Math.abs(x1 - x0), sz: Math.abs(z1 - z0), h,
    x0: Math.min(x0, x1), x1: Math.max(x0, x1), zf: Math.max(z0, z1), zb: Math.min(z0, z1),
    style: [o.fh || rr(3.1, 3.6), o.bay || rr(2.3, 3.6), o.win || rr(0.45, 0.8), o.lit ?? rr(0.25, 0.6)],
    tint: o.tint || pick(TINTS), seed: rnd(),
  };
  facades.push(f); return f;
}
// Catenary through two anchors with a given mid-span sag:  y = a·cosh(x/a).
// a is solved from  a·(cosh(L/2a) − 1) = sag  by bisection.
function catenary(A, B, sag, n = 22) {
  const L = Math.hypot(B[0] - A[0], B[2] - A[2]) || 1e-3;
  let lo = L * 0.05, hi = L * 400;
  for (let k = 0; k < 44; k++) { const a = Math.sqrt(lo * hi); (a * (Math.cosh(L / (2 * a)) - 1) > sag) ? lo = a : hi = a; }
  const a = Math.sqrt(lo * hi), top = a * (Math.cosh(L / (2 * a)) - 1), pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, s = (t - 0.5) * L;
    pts.push(new THREE.Vector3(lerp(A[0], B[0], t), lerp(A[1], B[1], t) + a * (Math.cosh(s / a) - 1) - top, lerp(A[2], B[2], t)));
  }
  return pts;
}
function wire(A, B, sag, r = 0.009) { wires.push({ pts: catenary(A, B, sag), r }); }

// ── Sign atlas: R = glyphs, G = frame. 2048², drawn once with system CJK fonts.
const NEON = {
  magenta: [1, 0.05, 0.45], cyan: [0.05, 0.85, 1], red: [1, 0.06, 0.04], amber: [1, 0.52, 0.1], green: [0.18, 1, 0.42],
  violet: [0.6, 0.18, 1], warm: [1, 0.88, 0.72], pink: [1, 0.28, 0.6], yellow: [1, 0.84, 0.14], ice: [0.7, 0.85, 1],
};
const NEON_KEYS = Object.keys(NEON);
const VTXT = ['维度坍缩', '酒場', 'ラーメン', 'カラオケ', '薬局', '喫茶', '居酒屋', '焼肉', '寿司', '麻雀', '質屋', '珈琲', '中華料理', '理容', '写真館', '古書',
  'バー', 'スナック', 'サウナ', '餃子', '天ぷら', '銭湯', '占い', '時計', '眼鏡', '雨', '夜行', '夢', '記憶', '電気', 'ホテル', '立呑み'];
const HTXT = ['▦', 'OPEN', '24H', 'BAR', '酒', '麺', 'HOTEL', 'CLUB', 'CAFE', '薬', '本', '夜', '雨', 'CINEMA', 'RECORDS', 'TAXI',
  '餃子', 'PARKING', 'VIDEO', 'LIVE', 'JAZZ', '空', '満', '営業中', 'SAUNA', 'GAME', 'NOODLE', 'カメラ', 'たばこ', '花', '茶', '東口'];
const ATLAS = (() => {
  const S = 2048, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const g = cv.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, S, S);
  g.globalCompositeOperation = 'lighter'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  const GOTH = '"Hiragino Kaku Gothic ProN","Hiragino Sans","Yu Gothic","Noto Sans CJK JP","PingFang SC","Microsoft YaHei",sans-serif';
  const MINCHO = '"Hiragino Mincho ProN","Yu Mincho","Songti SC","Noto Serif CJK JP",serif';
  const V = [], Hc = [];
  const rect = (x, y, w, h) => [x / S, 1 - (y + h) / S, w / S, h / S];
  const frame = (x, y, w, h, i) => {
    g.strokeStyle = '#0f0'; g.lineWidth = 5; g.strokeRect(x + 9, y + 9, w - 18, h - 18);
    if (i % 3 === 0) { g.lineWidth = 2; g.strokeRect(x + 17, y + 17, w - 34, h - 34); }
  };
  VTXT.forEach((t, i) => {                                // 32 vertical cells, 128×512
    const x = (i % 16) * 128, y = Math.floor(i / 16) * 512, w = 128, h = 512, ch = [...t];
    frame(x, y, w, h, i);
    const fs = Math.min(w * 0.72, (h - 56) / ch.length * 0.92);
    g.font = `900 ${fs}px ${i % 4 === 1 || i === 0 ? MINCHO : GOTH}`; g.fillStyle = '#f00';
    const step = (h - 56) / ch.length;
    ch.forEach((c, k) => g.fillText(c, x + w / 2, y + 28 + step * (k + 0.5) + fs * 0.04));
    V.push(rect(x, y, w, h));
  });
  HTXT.forEach((t, i) => {                                // 32 horizontal cells, 256×128
    const x = (i % 8) * 256, y = 1024 + Math.floor(i / 8) * 128, w = 256, h = 128;
    if (i === 0) {                                        // vending-machine face: rows of cans
      g.fillStyle = '#f00';
      for (let r = 0; r < 3; r++) for (let c = 0; c < 9; c++) g.fillRect(x + 22 + c * 24, y + 14 + r * 36, 13, 26);
      g.strokeStyle = '#0f0'; g.lineWidth = 3; g.strokeRect(x + 12, y + 8, w - 24, h - 16);
    } else {
      frame(x, y, w, h, i);
      let fs = h * 0.6; g.font = `900 ${fs}px ${i % 3 === 0 ? MINCHO : GOTH}`;
      const tw = g.measureText(t).width; if (tw > w - 52) { fs *= (w - 52) / tw; g.font = `900 ${fs}px ${i % 3 === 0 ? MINCHO : GOTH}`; }
      g.fillStyle = '#f00'; g.fillText(t, x + w / 2, y + h / 2 + fs * 0.05);
    }
    Hc.push(rect(x, y, w, h));
  });
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.NoColorSpace; tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return { tex, V, H: Hc };
})();
U.tAtlas.value = ATLAS.tex;

// sign(): a lit face on a dark housing. o.h = horizontal cell, o.box = acrylic light-box style.
function sign(x, y, z, w, h, o = {}) {
  const cells = o.h ? ATLAS.H : ATLAS.V;
  const uv = cells[o.cell ?? (1 + Math.floor(rnd() * (cells.length - 1)))];
  const col = NEON[o.col || pick(NEON_KEYS)];
  const list = o.holo ? holos : signs;
  list.push({ m: TRS(x, y, z, w, h, 1, o.ry || 0), uv, c: col, fx: [rnd(), o.box ? 1 : 0, o.i ?? rr(1.3, 3.0), rnd() > 0.5 ? 1 : 0], nb: NOB || (o.holo ? 1 : 0) });
  if (!o.holo && !o.bare) {
    const ry = o.ry || 0, bx = -Math.sin(ry) * 0.085, bz = -Math.cos(ry) * 0.085;
    box(x + bx, y, z + bz, w + 0.1, h + 0.1, 0.15, { ry, c: C.dark, p: [1, 0, 0.4, 0.5] });
  }
}
function ray(x, yTop, z, radius, h, col, I, rx = 0, rz = 0) {
  _e.set(rx, 0, rz, 'YXZ'); _q.setFromEuler(_e);
  const ax = new THREE.Vector3(0, -1, 0).applyQuaternion(_q);                 // apex → base
  rays.push({ m: new THREE.Matrix4().compose(new THREE.Vector3(x, yTop, z).addScaledVector(ax, h / 2), _q.clone(), new THREE.Vector3(radius, h, radius)), c: [...col, I] });
}
