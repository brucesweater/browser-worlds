// ---------- precipitation: GPU particles living in a box that travels with the camera ----------
// Each particle is only a random seed; the vertex shader wraps (seed * box + drift) around the camera, so nothing is simulated on the CPU.
const Fx = { sys: {}, bolts: [], strikeT: 3, meteorT: 2, birdT: 5 };
const WRAP = `vec3 wrapped(vec3 s){ return mod(s*uBox + uOff*(.8 + .4*fract(s.x*91.7 + s.z*37.3)) - uCam, uBox) - uBox*.5; }`;
const seeds = (n, per) => { const a = new Float32Array(n * per * 3); for (let i = 0; i < n; i++) { const s = [Math.random(), Math.random(), Math.random()]; for (let j = 0; j < per; j++) a.set(s, (i * per + j) * 3); } return a; };
const baseU = box => ({ uOff: { value: V3() }, uCam: { value: V3() }, uBox: { value: V3(...box) }, uCol: { value: new THREE.Color() }, uA: { value: 1 } });

const mkStreaks = (n, box) => { // rain and blown sand: two vertices per particle, the second trailing behind
  const g = new THREE.BufferGeometry(), end = new Float32Array(n * 2); for (let i = 0; i < n; i++) end[i * 2 + 1] = 1;
  g.setAttribute('position', new THREE.BufferAttribute(seeds(n, 2), 3)); g.setAttribute('aEnd', new THREE.BufferAttribute(end, 1));
  const u = Object.assign(baseU(box), { uStreak: { value: V3() } });
  const o = new THREE.LineSegments(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, fog: false,
    vertexShader: `attribute float aEnd; uniform vec3 uOff, uCam, uBox, uStreak; varying float vA; ${WRAP}
      void main(){ vec3 p = wrapped(position); vec4 mv = viewMatrix*vec4(uCam + p + uStreak*aEnd*(.6 + fract(position.y*53.1)*.9), 1.);
        gl_Position = projectionMatrix*mv; vA = (1. - aEnd*.8) * smoothstep(uBox.x*.5, uBox.x*.3, length(p.xz)) * smoothstep(1.5, 10., -mv.z); }`,
    fragmentShader: 'uniform vec3 uCol; uniform float uA; varying float vA; void main(){ gl_FragColor = vec4(uCol, vA*uA); }' }));
  o.frustumCulled = false; o.layers.set(1); o.userData = { n, per: 2, u, off: u.uOff.value }; World.scene.add(o); return o;
};
const mkPoints = (n, box) => { // snow, hail, leaves: soft round sprites sized by distance
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(seeds(n, 1), 3));
  const u = Object.assign(baseU(box), { uSize: { value: 1 }, uSwirl: { value: 0 }, uT: { value: 0 }, uPx: { value: 800 }, uFlick: { value: 0 } });
  const o = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, fog: false,
    vertexShader: `uniform vec3 uOff, uCam, uBox; uniform float uSize, uSwirl, uT, uPx, uFlick; varying float vA; ${WRAP}
      void main(){ vec3 s = position, p = wrapped(s);
        p.x += sin(uT*1.3 + s.x*40.)*uSwirl; p.z += cos(uT*1.1 + s.z*33.)*uSwirl; p.y += sin(uT*2.1 + s.y*61.)*uSwirl*.4;
        vec4 mv = viewMatrix*vec4(uCam + p, 1.); gl_Position = projectionMatrix*mv;
        gl_PointSize = max(1., uSize*(.55 + .9*fract(s.z*71.1))*uPx/(-mv.z));
        vA = smoothstep(uBox.x*.5, uBox.x*.32, length(p.xz)) * smoothstep(3., 16., -mv.z) * (1. - uFlick*(.5 + .5*sin(uT*9. + s.x*80.))); }`,
    fragmentShader: `uniform vec3 uCol; uniform float uA; varying float vA;
      void main(){ vec2 c = gl_PointCoord - .5; float d = dot(c, c); if(d > .25) discard; gl_FragColor = vec4(uCol, vA*uA*smoothstep(.25, .1, d)); }` }));
  o.frustumCulled = false; o.layers.set(1); o.userData = { n, per: 1, u, off: u.uOff.value }; World.scene.add(o); return o;
};

Fx.init = () => {
  const s = Fx.sys;
  s.rain = mkStreaks(15000, [170, 110, 170]); s.sand = mkStreaks(9000, [190, 70, 190]);
  s.snow = mkPoints(13000, [180, 110, 180]); s.hail = mkPoints(3200, [140, 95, 140]); s.leaves = mkPoints(280, [190, 60, 190]);
  Fx.initEvents();
};

// k = how much of the system to draw (0..1); vel = drift in world units per second
const drive = (o, k, vel, col, alpha, center) => {
  const d = o.userData, u = d.u; o.visible = k > .004; if (!o.visible) return;
  o.geometry.setDrawRange(0, Math.max(1, d.n * clamp(k) | 0) * d.per);
  d.off.x += vel[0] * A.dt; d.off.y += vel[1] * A.dt; d.off.z += vel[2] * A.dt;
  u.uCam.value.copy(center); u.uCol.value.setRGB(col[0], col[1], col[2]); u.uA.value = alpha;
  if (u.uStreak) u.uStreak.value.set(-vel[0] * .03, -vel[1] * .03, -vel[2] * .03);
  if (u.uT) { u.uT.value = A.t; u.uPx.value = World.renderer.domElement.height / (2 * Math.tan(World.cam.fov * Math.PI / 360)); }
};

Fx.stepPrecip = () => {
  const s = Fx.sys, w = A.windNow, cam = World.cam, f = V3(0, 0, -1).applyQuaternion(cam.quaternion);
  const c = V3(cam.position.x + f.x * 62, cam.position.y + 14, cam.position.z + f.z * 62); // keep the box mostly in front of the lens
  const br = k => clamp((.25 + .75 * A.amb) * k + A.flash * .6), icy = S.sleet > S.rain;
  drive(s.rain, S.rain * .95 + S.sleet * .3 + S.hail * .08, [w * 46, -66, w * 5], mix3(A.hor, [1, 1, 1], icy ? .8 : .55).map(br), .5, c);
  drive(s.snow, S.snow, [w * 34, -(6 + w * 9), w * 4], [.95, .97, 1].map(br), .92, c);
  s.snow.userData.u.uSize.value = .5; s.snow.userData.u.uSwirl.value = 1.7 * (1 - clamp(w * 1.6));
  const tot = S.hail + S.sleet + 1e-3;
  drive(s.hail, S.hail * .85 + S.sleet * .7, [w * 14, -78, 0], [.92, .96, 1].map(br), .95, c);
  s.hail.userData.u.uSize.value = lerp(.3, .72, S.hail / tot);
  drive(s.sand, S.sand, [70 + w * 80, -3, 9], [1, .78, .48].map(br), .34, c);
  drive(s.leaves, (Math.max(0, w - .42) * 1.5 + S.tornado * .4) * (S.temp > 2 ? 1 : .12), [w * 40, -4, w * 6], [.5, .36, .14].map(v => v * A.amb + A.flash * .3), 1, c);
  const lu = s.leaves.userData.u; lu.uSize.value = .6; lu.uSwirl.value = 5; lu.uFlick.value = .7;
};
