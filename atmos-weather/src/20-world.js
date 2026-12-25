// ---------- world: renderer, orbiting camera, light and haze ----------
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const World = { az: .12, v: .1, dist: 340, tAz: .12, tV: .1, tDist: 340, idle: 0, target: V3(0, 14, 0), shake: 0, px: 1, lowQ: 0, wU: { uSnow: { value: 0 }, uWet: { value: 0 }, uSway: { value: new THREE.Vector2() } } };

World.init = () => {
  const r = World.renderer = new THREE.WebGLRenderer({ canvas: $('#gl'), antialias: true, powerPreference: 'high-performance' });
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  const sc = World.scene = new THREE.Scene(); sc.fog = new THREE.FogExp2(0x9fb2c8, .0006);
  const cam = World.cam = new THREE.PerspectiveCamera(50, 1, 1, 7000); cam.layers.enable(1); // layer 1 = things the lake should not mirror
  const sun = World.sun = new THREE.DirectionalLight(0xffffff, 1), s = sun.shadow;
  sun.castShadow = true; s.mapSize.set(2048, 2048); s.bias = -.0005; s.normalBias = 1.6;
  Object.assign(s.camera, { left: -720, right: 720, top: 720, bottom: -720, near: 100, far: 2800 }); s.camera.updateProjectionMatrix();
  World.hemi = new THREE.HemisphereLight(0xffffff, 0x333333, .6);
  World.boltLight = new THREE.PointLight(0xbfd0ff, 0, 0, 0); World.boltLight.position.set(0, 220, -200);
  sc.add(sun, sun.target, World.hemi, World.boltLight);
};

// shared material hook: settled snow on up-facing surfaces, rain-darkening, and wind sway for the pines
World.weatherize = (mat, lo, hi, sway) => {
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, World.wU);
    sh.fragmentShader = 'uniform float uSnow, uWet;\n' + sh.fragmentShader.replace('#include <normal_fragment_maps>',
      `#include <normal_fragment_maps>
      float snowK = smoothstep(${lo.toFixed(2)}, ${hi.toFixed(2)}, inverseTransformDirection(normal, viewMatrix).y) * uSnow;
      diffuseColor.rgb = mix(diffuseColor.rgb * (1. - uWet * .28), vec3(.92, .95, 1.), snowK);`);
    if (sway) sh.vertexShader = 'uniform vec2 uSway;\n' + sh.vertexShader.replace('#include <begin_vertex>',
      `#include <begin_vertex>
      float swK = transformed.y * transformed.y * .012;
      transformed.x += swK * uSway.x * (1. + .45 * sin(uSway.y * 2.3 + instanceMatrix[3].x * .07 + instanceMatrix[3].z * .05));
      transformed.z += swK * uSway.x * .3 * sin(uSway.y * 1.7 + instanceMatrix[3].x * .11);`);
  };
  return mat;
};

World.resize = () => {
  const { W, H } = A, r = World.renderer; if (!r) return;
  World.px = Math.min(window.devicePixelRatio || 1, W * H > 1.2e6 ? 1.25 : 1.6) * [1, .8, .62][World.lowQ];
  r.setPixelRatio(World.px); r.setSize(W, H, false);
  World.cam.aspect = W / H; World.cam.fov = W / H < .8 ? 72 : 58; World.cam.updateProjectionMatrix();
  Water.resize(); Post.resize();
};

World.stepCam = dt => {
  World.idle += dt;
  if (World.idle > 6 && !calmMotion) World.tAz += dt * .02; // slow drift while nobody is steering
  if (World.fly) { const f = World.fly, k = 1 - Math.exp(-dt * 1.4); // a preset may ask for a particular view
    if (f.az !== undefined) World.tAz += (((f.az - World.tAz) % TAU + TAU * 1.5) % TAU - Math.PI) * k; World.tV += (f.v - World.tV) * k;
    if ((f.t -= dt) < 0) World.fly = null; }
  const k = 1 - Math.exp(-dt * 5), c = World.cam, t = World.target;
  World.az += (World.tAz - World.az) * k; World.v += (World.tV - World.v) * k; World.dist += (World.tDist - World.dist) * k;
  const pol = 1.5 + Math.min(World.v, 0), sp = Math.sin(pol); // v < 0 lifts the camera; v > 0 tips the view up at the sky
  c.position.set(t.x + World.dist * sp * Math.sin(World.az), t.y + World.dist * Math.cos(pol), t.z + World.dist * sp * Math.cos(World.az));
  c.position.y = Math.max(c.position.y, Terrain.h(c.position.x, c.position.z) + 6, 3);
  c.lookAt(t.x, t.y + Math.tan(Math.max(World.v, 0) * .9) * World.dist, t.z);
  const sh = calmMotion ? 0 : World.shake; World.shake *= Math.exp(-dt * 6);
  if (sh > .01) { c.position.x += rand(-sh, sh); c.position.y += rand(-sh, sh); c.rotation.z += rand(-sh, sh) * .004; }
  c.updateMatrixWorld();
};

World.stepLight = dt => {
  const ovc = S.cloud * S.dark, sun = World.sun, k = 1 - Math.exp(-dt * 3), useSun = A.day > .03;
  const direct = A.day * (1 - .9 * ovc) * (1 - S.fog * .75) * (1 - S.sand * .6) * (1 - S.snow * .35) * (1 - S.cloud * .25);
  const moon = A.night * (1 - S.cloud * .85) * (1 - S.fog * .7) * .2, d = useSun ? A.sunDir : A.moonDir;
  sun.position.set(d[0] * 1400, Math.max(d[1], .06) * 1400, d[2] * 1400);
  const c = useSun ? A.sunCol : [.62, .72, 1];
  sun.color.setRGB(c[0], c[1], c[2]); sun.intensity += ((useSun ? direct * 1.05 : moon) - sun.intensity) * k;
  if (sun.castShadow !== World.lowQ < 2) sun.castShadow = World.lowQ < 2;
  const sky = mix3(A.zen, A.hor, .55), h = World.hemi, f = A.flash;
  h.color.setRGB(sky[0] + .25, sky[1] + .25, sky[2] + .28); h.groundColor.setRGB(A.hor[0] * .4 + .05, A.hor[1] * .4 + .05, A.hor[2] * .38 + .04);
  h.intensity = lerp(.36, .72, A.amb) * (1 - S.sand * .2) + f * .5;
  World.boltLight.intensity = f * 2.4;
  const fog = World.scene.fog, fc = mix3(A.hor, A.fogCol, clamp(S.fog + S.snow * .5 + S.rain * .3));
  fog.color.setRGB(fc[0] + f * .25, fc[1] + f * .27, fc[2] + f * .34);
  fog.density = .00034 + S.fog * S.fog * .0072 + S.rain * .001 + S.snow * .0022 * (1 + A.windNow) + S.sand * .0046 + S.hail * .0007 + S.sleet * .001 + S.heat * .0003;
  World.wU.uSnow.value = A.snowCover; World.wU.uWet.value = A.wet; World.wU.uSway.value.set(A.windNow * (1 + A.gust * .3), A.t * (1 + A.windNow * 2.5));
};

World.bind = (el, onPoke) => {
  const P = new Map(); let moved = 0, t0 = 0, pinch = 0;
  el.addEventListener('pointerdown', e => { P.set(e.pointerId, [e.clientX, e.clientY]); moved = 0; t0 = performance.now(); try { el.setPointerCapture(e.pointerId); } catch (_) {}
    if (P.size === 2) { const [a, b] = [...P.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); } });
  el.addEventListener('pointermove', e => {
    const p = P.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY;
    moved += Math.abs(dx) + Math.abs(dy); World.idle = 0; World.fly = null; World.hinted = false;
    if (P.size === 1) { World.tAz -= dx * .0052; World.tV = clamp(World.tV - dy * .0035, -.62, .62); }
    else if (P.size === 2) { const [a, b] = [...P.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); World.tDist = clamp(World.tDist * pinch / Math.max(d, 1), 245, 440); pinch = d; }
  });
  const up = e => { if (!P.delete(e.pointerId)) return; if (e.type === 'pointerup' && moved < 7 && performance.now() - t0 < 450 && !P.size) {
    const r = el.getBoundingClientRect(); onPoke((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height * 2 - 1)); } };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  el.addEventListener('wheel', e => { e.preventDefault(); World.tDist = clamp(World.tDist * Math.exp(e.deltaY * .0012), 245, 440); World.idle = 0; }, { passive: false });
  el.addEventListener('dblclick', () => { World.tAz = Math.round(World.tAz / TAU) * TAU + .12; World.tV = .1; World.tDist = 340; });
};
