
// ================= snow cover shader hook =================
const SNOW = { value: 0 };
function addSnow(mat, k = 1) {
  mat.onBeforeCompile = sh => {
    sh.uniforms.uSnow = SNOW;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vUpN;')
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvUpN = normalize(mat3(modelMatrix) * objectNormal).y;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uSnow; varying float vUpN;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float sn = uSnow * smoothstep(0.3, 0.62, vUpN) * ${k.toFixed(2)};
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.92, 0.96), sn);`);
  };
  mat.customProgramCacheKey = () => 'snow' + k;
}
for (const m of [M.tile, M.tileGreen, M.tileBlack, M.tileGray, M.ridge, M.ridgeGreen, M.ridgeGray, M.grass, M.paving, M.plaza, M.ground, M.stone]) addSnow(m, 1);
addSnow(M.road, 0.55); addSnow(M.cityWall, 0.9); addSnow(M.earth, 1);

// ================= hutong city beyond the Imperial City =================
M.hutongWall = std({ color: 0xffffff, roughness: 1 });
{
  let s = 99; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const houses = [];
  for (let x = -2700; x <= 2700; x += 26) for (let z = -2700; z <= 2700; z += 26) {
    if (Math.hypot(x, z - 150) > 2750) continue;
    if (Math.abs(x) < 500 && z > -1110 && z < 1215) continue;
    if (z > 1110 && z < 1212) continue;
    if (Math.abs(x) < 590 && z > 1195 && z < 2050) continue;
    if (x > -1080 && x < -440 && z > -1480 && z < 900) continue;
    if (((x + 2700) % 390) < 30 || ((z + 2700) % 390) < 30) continue;
    if (rnd() < 0.18) continue;
    const rot = rnd() < 0.5 ? 0 : Math.PI / 2;
    houses.push([x + (rnd() - 0.5) * 6, z + (rnd() - 0.5) * 6, 10 + rnd() * 8, 8 + rnd() * 6, 3.4 + rnd() * 1.6, rot + (rnd() - 0.5) * 0.04, rnd()]);
    if (rnd() < 0.09) TREES.broad.push([x + 11, z + 11, 8 + rnd() * 6, 3.5 + rnd() * 2]);
  }
  const n = houses.length;
  const bodies = new THREE.InstancedMesh(UB, M.hutongWall, n), roofs = new THREE.InstancedMesh(UP, M.tileGray, n);
  const o = new THREE.Object3D(), c = new THREE.Color();
  houses.forEach(([x, z, w, d, h, ry, v], i) => {
    o.position.set(x, h / 2, z); o.rotation.set(0, ry, 0); o.scale.set(w, h, d); o.updateMatrix(); bodies.setMatrixAt(i, o.matrix);
    bodies.setColorAt(i, c.setRGB(0.5 + v * 0.08, 0.49 + v * 0.08, 0.47 + v * 0.07));
    o.position.set(x, h, z); o.scale.set(w + 1, 2.4, d + 1.4); o.updateMatrix(); roofs.setMatrixAt(i, o.matrix);
    roofs.setColorAt(i, c.setRGB(0.62 + v * 0.14, 0.63 + v * 0.14, 0.66 + v * 0.14));
  });
  bodies.receiveShadow = roofs.receiveShadow = true;
  scene.add(bodies, roofs);
}

// ================= trees (instanced) =================
{
  const kinds = {
    cypress: { crown: UCONE, color: 0x2e4a33, trunkK: 0.22 },
    pine: { crown: US, color: 0x34503a, trunkK: 0.55 },
    broad: { crown: US, color: 0x4f6b3a, trunkK: 0.38 },
    willow: { crown: US, color: 0x7c9651, trunkK: 0.32 },
  };
  const trunkMat = std({ color: 0x5a4636, roughness: 1 });
  const o = new THREE.Object3D(), c = new THREE.Color(), v = new THREE.Vector3();
  let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const [kind, list] of Object.entries(TREES)) {
    if (!list.length) continue;
    const k = kinds[kind];
    const crownMat = std({ color: 0xffffff, roughness: 0.95 });
    addSnow(crownMat, 0.55);
    const crowns = new THREE.InstancedMesh(k.crown, crownMat, list.length * (kind === 'pine' ? 2 : 1));
    const trunks = new THREE.InstancedMesh(UC6, trunkMat, list.length);
    let ci = 0;
    list.forEach((t, i) => {
      const [x0, z0, h, r, mtx, by] = t;
      v.set(x0, 0, z0); if (mtx) v.applyMatrix4(mtx);
      const y = by || 0, jitter = 0.85 + rnd() * 0.3, H = h * jitter;
      o.rotation.set(0, rnd() * 6.28, 0);
      o.position.set(v.x, y + H * k.trunkK / 2, v.z); o.scale.set(r * 0.18, H * k.trunkK, r * 0.18); o.updateMatrix(); trunks.setMatrixAt(i, o.matrix);
      const base = new THREE.Color(k.color).multiplyScalar(0.85 + rnd() * 0.3);
      if (kind === 'cypress') { o.position.set(v.x, y + H * 0.18 + H * 0.41, v.z); o.scale.set(r * 2, H * 0.82, r * 2); }
      else if (kind === 'pine') { o.position.set(v.x, y + H * 0.7, v.z); o.scale.set(r * 2.6, r * 1.1, r * 2.6); }
      else if (kind === 'willow') { o.position.set(v.x, y + H * 0.55, v.z); o.scale.set(r * 2, H * 0.75, r * 2); }
      else { o.position.set(v.x, y + H * 0.62, v.z); o.scale.set(r * 2, r * 1.8, r * 2); }
      o.updateMatrix(); crowns.setMatrixAt(ci, o.matrix); crowns.setColorAt(ci++, base);
      if (kind === 'pine') { o.position.y += r * 0.9; o.scale.multiplyScalar(0.62); o.updateMatrix(); crowns.setMatrixAt(ci, o.matrix); crowns.setColorAt(ci++, base.clone().multiplyScalar(1.08)); }
    });
    crowns.count = ci;
    crowns.castShadow = trunks.castShadow = true; crowns.receiveShadow = true;
    scene.add(crowns, trunks);
  }
}

// ================= merge everything built so far =================
{
  const flat = new Set([M.water, M.paving, M.plaza, M.road, M.grass, M.soilY, M.soilG, M.soilR, M.soilW, M.soilK, M.earth]);
  for (const [mat, arr] of BUCKETS) {
    for (let i = 0; i < arr.length; i += 6000) {
      const g = mergeGeometries(arr.slice(i, i + 6000), false);
      if (!g) continue;
      const mesh = new THREE.Mesh(g, mat);
      mesh.castShadow = !flat.has(mat);
      mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      scene.add(mesh);
    }
  }
  BUCKETS.clear();
}

// ================= falling snow =================
const snowPts = (() => {
  const N = 14000, pos = new Float32Array(N * 3), spd = new Float32Array(N);
  for (let i = 0; i < N; i++) { pos[i * 3] = (Math.random() - 0.5) * 1400; pos[i * 3 + 1] = Math.random() * 420; pos[i * 3 + 2] = (Math.random() - 0.5) * 1400; spd[i] = 5 + Math.random() * 6; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const sprite = canvasTex(32, 32, (ctx, w, h) => { const gr = ctx.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = gr; ctx.fillRect(0, 0, w, h); });
  const m = new THREE.PointsMaterial({ size: 3.2, map: sprite, transparent: true, depthWrite: false, opacity: 0, color: 0xffffff, fog: true });
  const p = new THREE.Points(g, m); p.frustumCulled = false; p.visible = false; p.userData.spd = spd;
  scene.add(p);
  return p;
})();

// ================= hit volumes and labels =================
const hitMat = new THREE.MeshBasicMaterial({ visible: false });
const hitGroup = new THREE.Group(); scene.add(hitGroup);
for (const L of Object.values(LM)) {
  const y0 = 0, hgt = Math.max(3, L.top - y0);
  const m = new THREE.Mesh(new THREE.BoxGeometry(L.w, hgt, L.d), hitMat);
  m.position.set(L.x, y0 + hgt / 2, L.z); m.userData.id = L.id;
  hitGroup.add(m);
}
