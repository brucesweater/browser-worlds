// ───────────────────────────────────────────────────────────────────────────
// 32 · Turn the build lists into a handful of instanced draw calls
// ───────────────────────────────────────────────────────────────────────────
function instanced(geo, material, list, attrs, layer = L_MAIN, order = 0) {
  const mesh = new THREE.InstancedMesh(geo, material, list.length);
  list.forEach((it, i) => mesh.setMatrixAt(i, it.m));
  for (const [name, size, get] of attrs) {
    const arr = new Float32Array(list.length * size);
    list.forEach((it, i) => arr.set(get(it), i * size));
    geo.setAttribute(name, new THREE.InstancedBufferAttribute(arr, size));
  }
  mesh.frustumCulled = false; mesh.layers.set(layer); mesh.renderOrder = order; mesh.matrixAutoUpdate = false;
  scene.add(mesh); return mesh;
}
facades.forEach((f, i) => { f.i = i; f.m = TRS(f.x, f.h / 2, f.z, f.sx, f.h, f.sz); });
// Intact buildings are one cheap instanced draw. A second draw holds every building twice more (stump + the top a cut
// has set sliding) in the CUT variant of the shader; each instance shows itself only while its building is cut.
const facadeAttrs = [['aSize', 3, f => [f.sx, f.h, f.sz]], ['aStyle', 4, f => f.style], ['aTint', 3, f => f.tint], ['aSeed', 1, f => [f.seed]],
  ['aB', 1, f => [f.i]], ['aPart', 1, f => [f.part || 0]]];
instanced(new THREE.BoxGeometry(1, 1, 1), facadeMat, facades, facadeAttrs);
instanced(new THREE.BoxGeometry(1, 1, 1), facadeCutMat, facades.concat(facades.map(f => ({ ...f, part: 1 }))), facadeAttrs);
// Which building does each prop hang on? The nearest one within 1.6 m of its footprint; street furniture stays free.
function attach(list) {
  for (const it of list) {
    it.b = -1; if (it.nb) continue;
    const e = it.m.elements, x = e[12], y = e[13], z = e[14]; let bd = 1.6;
    for (const f of facades) {
      if (y > f.h + 8) continue;
      const d = Math.hypot(Math.max(f.x0 - x, 0, x - f.x1), Math.max(f.zb - z, 0, z - f.zf));
      if (d < bd) { bd = d; it.b = f.i; }
    }
  }
}
[boxes, cyls, signs, holos].forEach(attach);
const propAttrs = [['aCol', 3, o => o.c], ['aPar', 4, o => o.p], ['aB', 1, o => [o.b]]];
instanced(new THREE.BoxGeometry(1, 1, 1), propMat(), boxes, propAttrs);
instanced(new THREE.CylinderGeometry(1, 1, 1, 14, 1), propMat(), cyls, propAttrs);
const signAttrs = [['aUV', 4, o => o.uv], ['aCol', 3, o => o.c], ['aFx', 4, o => o.fx], ['aB', 1, o => [o.b]]];
instanced(new THREE.PlaneGeometry(1, 1), signMat, signs, signAttrs);
instanced(new THREE.PlaneGeometry(1, 1), holoMat, holos, signAttrs, L_MAIN, 2);
instanced(new THREE.ConeGeometry(1, 1, 28, 1, true), rayMat, rays, [['aCol', 4, o => o.c]], L_MAIN, 3);

// Cables: every catenary becomes a 5-sided tube in one merged buffer. The vertex
// shader inflates them so a wire is never thinner than a pen stroke.
{
  const pos = [], nor = [], idx = []; const SIDES = 5; let base = 0;
  const T = new THREE.Vector3(), Nn = new THREE.Vector3(), Bn = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), n = new THREE.Vector3();
  for (const w of wires) {
    const P = w.pts, L = P.length;
    for (let i = 0; i < L; i++) {
      T.subVectors(P[Math.min(i + 1, L - 1)], P[Math.max(i - 1, 0)]).normalize();
      Nn.crossVectors(T, up).normalize(); Bn.crossVectors(Nn, T).normalize();
      for (let s = 0; s < SIDES; s++) {
        const a = (s / SIDES) * Math.PI * 2;
        n.copy(Nn).multiplyScalar(Math.cos(a)).addScaledVector(Bn, Math.sin(a));
        pos.push(P[i].x + n.x * w.r, P[i].y + n.y * w.r, P[i].z + n.z * w.r); nor.push(n.x, n.y, n.z);
      }
      if (i < L - 1) for (let s = 0; s < SIDES; s++) {
        const a = base + i * SIDES + s, b = base + i * SIDES + (s + 1) % SIDES, c = a + SIDES, d = b + SIDES;
        idx.push(a, c, b, b, c, d);
      }
    }
    base += L * SIDES;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  const m = new THREE.Mesh(g, propMat({ col: [0.012, 0.012, 0.014], par: [1, 0, 0.35, 0.2], thin: [0.009, 0.5], id: 0.77, side: THREE.DoubleSide }));
  m.frustumCulled = false; scene.add(m);
}

// Ground, sky
{
  const g = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), groundMat);
  g.rotation.x = -Math.PI / 2; g.position.set(0, 0, -200); g.frustumCulled = false; g.layers.set(L_NOREFL); scene.add(g);
  const s = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), skyMat);
  s.frustumCulled = false; s.renderOrder = -10; scene.add(s);
}
// Rain + splashes
function seeded(count, material, order) {
  const geo = new THREE.PlaneGeometry(1, 1), arr = new Float32Array(count * 4);
  for (let i = 0; i < arr.length; i++) arr[i] = rnd();
  geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(arr, 4));
  const mesh = new THREE.InstancedMesh(geo, material, count);
  mesh.frustumCulled = false; mesh.layers.set(L_NOREFL); mesh.renderOrder = order; scene.add(mesh); return mesh;
}
const RAIN_COUNT = 5200;
seeded(RAIN_COUNT, rainMat, 5);
seeded(900, splashMat, 4);
