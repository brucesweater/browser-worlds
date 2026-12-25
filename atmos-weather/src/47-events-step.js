Fx.stepEvents = dt => {
  const cam = World.cam, amb = (.3 + .7 * A.amb), fog = World.scene.fog;
  // tornado wanders the far shore
  const k = S.tornado, tx = 30 + Math.sin(A.t * .07) * 120 + (fbm1(A.t * .05 + 3, 2) - .5) * 70, tz = -315 + Math.cos(A.t * .05) * 30;
  Fx.tornado.visible = Fx.debris.visible = k > .02; Fx.tu.uT.value = A.t; Fx.du.uPx.value = World.renderer.domElement.height / (2 * Math.tan(cam.fov * Math.PI / 360));
  if (k > .02) {
    Fx.tornado.position.set(tx, Math.max(Terrain.h(tx, tz), 0) - 2, tz); Fx.debris.position.copy(Fx.tornado.position);
    Fx.tu.uReach.value = smooth(0, .8, k); Fx.tu.uFogCol.value.copy(fog.color); Fx.tu.uFogDen.value = fog.density;
    Fx.tu.uCol.value.setRGB(.1 * amb + A.flash * .3, .115 * amb + A.flash * .32, .105 * amb + A.flash * .4); Fx.tu.uRim.value.setRGB(.34 * amb + A.flash * .5, .38 * amb + A.flash * .5, .34 * amb + A.flash * .6);
    Fx.du.uCol.value.setRGB(.2 * amb, .18 * amb, .15 * amb); Fx.du.uA.value = smooth(.8, 1, k);
  }
  Fx.su.uA.value = S.temp < 16 ? .34 : 0; Fx.su.uWind.value = A.windNow; Fx.su.uCol.value.setRGB(.62 * amb + A.flash * .3, .64 * amb + A.flash * .3, .68 * amb + A.flash * .3);

  const mk = S.meteor * A.night * (1 - S.cloud), R = V3(.28, .72, -.63).normalize(), mp = Fx.meteorMesh.geometry.attributes.position, mc = Fx.meteorMesh.geometry.attributes.color;
  if (mk > .2 && (Fx.meteorT -= dt) < 0 && Fx.meteors.length < 8) { Fx.meteorT = rand(.7, 3.2) / mk;
    const d = V3(rand(-1, 1), rand(.18, .8), rand(-1, .1)).normalize(), t = d.clone().sub(R.clone().multiplyScalar(d.dot(R))).normalize();
    Fx.meteors.push({ d, t, s: 0, v: rand(.35, .7), age: 0, life: rand(.4, .85) }); Sound.chime(); }
  Fx.meteors = Fx.meteors.filter(m => (m.age += dt) < m.life);
  for (let i = 0; i < 8; i++) { const m = Fx.meteors[i]; if (!m) { for (let j = 0; j < 6; j++) mc.array[i * 6 + j] = 0; continue; }
    m.s += m.v * dt; const a = Math.sin(Math.PI * m.age / m.life), h = m.d.clone().addScaledVector(m.t, m.s).normalize().multiplyScalar(2600).add(cam.position),
      tl = m.d.clone().addScaledVector(m.t, m.s - .07).normalize().multiplyScalar(2600).add(cam.position);
    mp.array.set([h.x, h.y, h.z, tl.x, tl.y, tl.z], i * 6); mc.array.set([a, a, a, 0, 0, 0], i * 6); }
  mp.needsUpdate = mc.needsUpdate = true; Fx.meteorMesh.visible = Fx.meteors.length > 0;

  const fair = A.day > .6 && S.rain < .08 && S.snow < .05 && A.windNow < .42 && S.fog < .5 && S.sand < .1 && S.hail < .05 && S.heat < .5;
  if ((Fx.birdT -= dt) < 0 && fair && !Fx.birds) { const a = rand(TAU); Fx.birds = { t: 0, o: V3(Math.sin(a) * 460, rand(40, 85), Math.cos(a) * 460), v: V3(-Math.sin(a + rand(-.5, .5)), 0, -Math.cos(a + rand(-.5, .5))).multiplyScalar(30),
    b: Array.from({ length: 5 + (Math.random() * 5 | 0) }, (_, i) => [rand(-9, 9) + i * 4, rand(-4, 4), rand(-9, 9) - i * 5, rand(TAU)]) }; }
  const B = Fx.birds, bp = Fx.birdMesh.geometry.attributes.position; Fx.birdMesh.visible = !!B;
  if (B) { B.t += dt; const f = B.v.clone().normalize(), side = V3(-f.z, 0, f.x); bp.array.fill(0);
    B.b.forEach(([ox, oy, oz, ph], i) => { const c = B.o.clone().addScaledVector(B.v, B.t).add(V3(ox, oy + Math.sin(A.t * .7 + ph) * 1.5, oz)), fl = Math.sin(A.t * 9 + ph) * 1.5, tail = c.clone().addScaledVector(f, -1.5);
      for (const sg of [1, -1]) { const tip = c.clone().addScaledVector(side, 2.6 * sg); tip.y += fl; bp.array.set([c.x, c.y, c.z, tail.x, tail.y, tail.z, tip.x, tip.y, tip.z], i * 18 + (sg > 0 ? 0 : 9)); } });
    bp.needsUpdate = true; if (B.t > 32) { Fx.birds = null; Fx.birdT = rand(8, 18); } }
};
