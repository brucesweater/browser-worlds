// ---------- terrain: a lake basin ringed by mountains, with pines, a cabin and a weather mast on the shore ----------
const Terrain = { SIZE: 2400, SEG: 256 };
Terrain.h = (x, z) => {
  const r = Math.hypot(x, z) / 1200, a = fbm2(x * .002 + 5, z * .002 + 9, 4);
  const lake = smooth(.215, .15, r * (.66 + .46 * a + .24 * fbm2(x * .0058 + 61, z * .0058 + 23, 3)));
  const rim = smooth(.36, 1, r + (a - .5) * .3), rg = 1 - Math.abs(2 * fbm2(x * .0026 + 31, z * .0026 + 17, 5) - 1);
  return 4.5 + (fbm2(x * .009, z * .009, 3) - .5) * 14 * smooth(.2, .45, r) + Math.pow(rim, 1.5) * (45 + 235 * rg * rg) - lake * 13; // water sits at y = 0
};
const shorePoint = (ang, lift = 3.2) => { for (let r = 170; r < 460; r += 2) { const x = Math.sin(ang) * r, z = Math.cos(ang) * r; if (Terrain.h(x, z) > lift) return V3(x, Terrain.h(x, z), z); } return V3(0, 5, 260); };
const mergeGeo = parts => { // [geometry, rgb] pairs -> one non-indexed, vertex-coloured geometry
  const gs = parts.map(([g, c]) => [g.index ? g.toNonIndexed() : g, c]), n = gs.reduce((s, [g]) => s + g.attributes.position.count, 0);
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3); let o = 0;
  for (const [g, c] of gs) { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3);
    for (let i = 0; i < g.attributes.position.count; i++) col.set(c, (o + i) * 3); o += g.attributes.position.count; }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return out;
};
const stdMat = (o = {}) => new THREE.MeshStandardMaterial(Object.assign({ vertexColors: true, flatShading: true, roughness: 1, metalness: 0 }, o));

Terrain.init = () => {
  const sc = World.scene, { SIZE, SEG } = Terrain;
  const g = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, Terrain.h(p.getX(i), p.getZ(i)));
  g.computeVertexNormals();
  const col = new Float32Array(p.count * 3), nrm = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), up = nrm.getY(i), n = fbm2(x * .02 + 3, z * .02 + 8, 3);
    let c = mix3(mix3([.24, .37, .17], [.14, .26, .13], n), mix3([.4, .38, .36], [.3, .29, .31], n), Math.max(smooth(.9, .72, up), smooth(55, 125, y + n * 40)));
    if (y < 2.2) c = mix3(mix3([.16, .2, .19], [.5, .46, .36], smooth(-5, 1.4, y)), c, smooth(1.2, 2.2, y));   // lake bed to shingle to grass
    if (y + n * 50 > 168 && up > .5) c = [.95, .97, 1];                                                          // permanent snow
    col.set(c, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const land = Terrain.mesh = new THREE.Mesh(g, World.weatherize(stdMat(), .55, .9)); land.receiveShadow = true; land.castShadow = true; sc.add(land);

  // pines: one merged low-poly tree, instanced; unrotated so the wind bends them all the same way
  const tiers = [[4.6, 6.5, 2.6], [3.8, 6, 5.6], [2.9, 5.4, 8.4], [1.9, 4.6, 11]].map(([r, h, y], i) => {
    const c = new THREE.ConeGeometry(r, h, 6); c.translate(0, y + h / 2, 0); return [c, [.07 + i * .012, .19 + i * .022, .11 + i * .01]]; });
  const trunk = new THREE.CylinderGeometry(.5, .7, 3.4, 5); trunk.translate(0, 1.7, 0);
  const pineGeo = mergeGeo([...tiers, [trunk, [.22, .15, .1]]]), spots = [];
  const cab = Terrain.cabinPos = shorePoint(-.1, 4), mastP = Terrain.mastPos = shorePoint(.24, 3.4);
  for (let i = 0; spots.length < 2300 && i < 30000; i++) {
    const x = (hash1(i * 1.37) - .5) * 2000, z = (hash1(i * 2.91 + 7) - .5) * 2000, y = Terrain.h(x, z), r = Math.hypot(x, z);
    if (r > 1000 || y < 2.4 || y > 125 || Math.abs(Terrain.h(x + 3, z) - y) > 2.3 || Math.abs(Terrain.h(x, z + 3) - y) > 2.3) continue;
    if (fbm2(x * .004 + 40, z * .004 + 3, 3) < .43 && r > 470) continue;
    if (r > 252 && r < 470) continue;                      // a meadow ring keeps the camera's path clear
    if (r <= 252 && hash1(i * 6.7) > .3) continue;
    if (Math.hypot(x - cab.x, z - cab.z) < 20 || Math.hypot(x - mastP.x, z - mastP.z) < 12) continue;
    spots.push([x, y - .4, z, .75 + hash1(i * 3.3) * .95]);
  }
  const pines = new THREE.InstancedMesh(pineGeo, World.weatherize(stdMat(), .2, .55, true), spots.length), m = new THREE.Matrix4();
  spots.forEach(([x, y, z, s], i) => { m.makeScale(s, s * (.9 + hash1(i * 9.9) * .35), s); m.setPosition(x, y, z); pines.setMatrixAt(i, m); });
  pines.castShadow = true; pines.receiveShadow = true; pines.frustumCulled = false; sc.add(pines);

  // cabin
  const box = (w, h, d, x, y, z) => { const b = new THREE.BoxGeometry(w, h, d); b.translate(x, y, z); return b; };
  const roof = new THREE.ConeGeometry(11.2, 5.6, 4); roof.rotateY(Math.PI / 4); roof.scale(1, 1, .78); roof.translate(0, 9.8, 0);
  const cabin = new THREE.Mesh(mergeGeo([[box(14, 7, 10, 0, 3.5, 0), [.34, .23, .16]], [roof, [.2, .13, .11]], [box(1.8, 5, 1.8, 3.6, 11, 1), [.3, .27, .26]]]), World.weatherize(stdMat(), .3, .7));
  cabin.position.copy(cab); cabin.position.y -= .5; cabin.rotation.y = Math.atan2(cab.x, cab.z) + .25; cabin.castShadow = cabin.receiveShadow = true; sc.add(cabin);
  Terrain.winMat = new THREE.MeshBasicMaterial({ color: 0x1a1d22 });
  for (const s of [1, -1]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2.6), Terrain.winMat); w.position.set(-3 * s, 3.9, 5.06 * s); if (s < 0) w.rotation.y = Math.PI; cabin.add(w); }
  Terrain.lamp = new THREE.PointLight(0xffb060, 0, 90, 2); Terrain.lamp.position.set(0, 4, 0); cabin.add(Terrain.lamp);
  Terrain.chimney = V3(3.6, 14, 1).applyMatrix4(cabin.updateMatrixWorld() || cabin.matrixWorld);

  // weather mast: cup anemometer, vane and windsock
  const mast = new THREE.Group(), metal = stdMat({ vertexColors: false, color: 0x9aa2aa, roughness: .6 }); mast.position.copy(mastP); sc.add(mast);
  const pole = new THREE.Mesh(mergeGeo([[new THREE.CylinderGeometry(.22, .32, 26, 6).translate(0, 13, 0), [1, 1, 1]], [box(7, .22, .22, 0, 24.6, 0), [1, 1, 1]]]), metal); pole.castShadow = true; mast.add(pole);
  const cups = Terrain.cups = new THREE.Group(); cups.position.set(-3.4, 25.5, 0); mast.add(cups);
  for (let i = 0; i < 3; i++) { const a = i * TAU / 3, cup = new THREE.Mesh(new THREE.SphereGeometry(.55, 8, 6), metal), arm = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, 1.7, 4), metal);
    cup.position.set(Math.cos(a) * 1.7, 0, Math.sin(a) * 1.7); arm.rotation.z = Math.PI / 2; arm.rotation.y = -a; arm.position.set(Math.cos(a) * .85, 0, Math.sin(a) * .85); cups.add(cup, arm); }
  const vane = Terrain.vane = new THREE.Mesh(mergeGeo([[box(3.4, .12, .12, 0, 0, 0), [1, 1, 1]], [box(1.1, .9, .06, -1.5, 0, 0), [1, 1, 1]]]), metal); vane.position.set(3.4, 25.6, 0); mast.add(vane);
  const sockGeo = new THREE.CylinderGeometry(1.15, .5, 8, 10, 5, true); sockGeo.rotateZ(Math.PI / 2); sockGeo.translate(4, 0, 0);
  const sp = sockGeo.attributes.position, sc2 = new Float32Array(sp.count * 3);
  for (let i = 0; i < sp.count; i++) sc2.set(Math.floor((sp.getX(i) + .01) / 1.6) % 2 ? [.96, .96, .93] : [1, .4, .1], i * 3);
  sockGeo.setAttribute('color', new THREE.BufferAttribute(sc2, 3));
  const sock = Terrain.sock = new THREE.Mesh(sockGeo, stdMat({ side: THREE.DoubleSide, flatShading: false })); sock.position.set(0, 18, 0); sock.castShadow = true; mast.add(sock);
  Terrain.beacon = new THREE.Mesh(new THREE.SphereGeometry(.45, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff3020, fog: false })); Terrain.beacon.position.set(0, 26.6, 0); mast.add(Terrain.beacon);
};

Terrain.update = dt => {
  const lamp = clamp(1.3 - A.amb * 1.7), fl = .9 + .1 * Math.sin(A.t * 9);
  Terrain.winMat.color.setRGB(.1 + lamp * fl, .11 + lamp * .72 * fl, .13 + lamp * .32); Terrain.lamp.intensity = lamp * 1.3;
  Terrain.cups.rotation.y -= dt * (.4 + A.windNow * 38);
  Terrain.vane.rotation.y = Math.sin(A.t * 1.7) * .5 * (1 - clamp(A.windNow * 3));
  Terrain.sock.rotation.z = -(lerp(1.4, .05, clamp(A.windNow * 1.9)) + Math.sin(A.t * (3 + A.windNow * 22)) * (.03 + A.windNow * .07));
  Terrain.sock.rotation.y = Math.sin(A.t * (2 + A.windNow * 9)) * (.05 + A.windNow * .08);
  Terrain.beacon.visible = A.amb < .5 && A.t % 1.6 < .25;
};
