// ---------- lake: a real planar reflection of the scene, broken up by wind ripples, rain rings, glitter and ice ----------
const Water = {};
Water.init = () => {
  Water.rt = new THREE.WebGLRenderTarget(4, 4); Water.mcam = new THREE.PerspectiveCamera();
  const u = Water.u = { tRefl: { value: Water.rt.texture }, uTexMat: { value: new THREE.Matrix4() }, uSun: { value: V3(0, 1, 0) } };
  for (const k of ['uSunCol', 'uDeep', 'uFogCol', 'uSkyCol', 'uIceCol']) u[k] = { value: new THREE.Color() };
  for (const k of ['uT', 'uWind', 'uRain', 'uIce', 'uFogDen', 'uSunVis', 'uReflOn', 'uAmb']) u[k] = { value: 0 };
  const mat = new THREE.ShaderMaterial({ uniforms: u, fog: false,
    vertexShader: `uniform mat4 uTexMat; varying vec3 vW; varying vec4 vR;
      void main(){ vec4 w = modelMatrix*vec4(position, 1.); vW = w.xyz; vR = uTexMat*w; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `precision highp float;
      uniform sampler2D tRefl; uniform vec3 uSun, uSunCol, uDeep, uFogCol, uSkyCol, uIceCol;
      uniform float uT, uWind, uRain, uIce, uFogDen, uSunVis, uReflOn, uAmb;
      varying vec3 vW; varying vec4 vR;
      float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float noise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.-2.*f);
        return mix(mix(hash(i), hash(i+vec2(1,0)), u.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), u.x), u.y); }
      vec2 grad(vec2 p){ float n0 = noise(p); return vec2(noise(p + vec2(.35, 0.)) - n0, noise(p + vec2(0., .35)) - n0)/.35; }
      float rings(vec2 p){ // each grid cell drops one expanding ring on its own clock
        vec2 id = floor(p), f = fract(p) - .5; float r = hash(id), ph = fract(uT*(.7 + r*.6) + r*7.);
        float d = length(f - (vec2(hash(id + 1.7), hash(id + 5.3)) - .5)*.5) - ph*.42;
        return sin(d*70.) * smoothstep(.07, 0., abs(d)) * (1. - ph);
      }
      void main(){
        vec3 V = cameraPosition - vW; float dist = length(V); V /= dist;
        vec2 q = vW.xz; float sp = 1. + uWind*3., amp = (.035 + uWind*.34) * (1. - uIce*.93), far = clamp(1.25 - dist/1100., .25, 1.);
        vec2 g = grad(q*.08 + vec2(-uT*.3*sp, uT*.06)) + grad(q*.25 + vec2(-uT*.5*sp, -uT*.2))*.6 + grad(q*.85 + vec2(-uT*.8*sp, uT*.5))*.28;
        float rr = (rings(q*.2) + rings(q*.33 + 3.7) + rings(q*.55 + 8.1)*.6) * uRain * (1. - uIce) * far;
        vec3 n = normalize(vec3(-g.x*amp*far + rr*.13, 1., -g.y*amp*far + rr*.13));
        float fres = .04 + .96*pow(1. - max(dot(n, V), 0.), 5.);
        vec3 refl = mix(uSkyCol, texture2D(tRefl, clamp(vR.xy/vR.w + n.xz*.28, .002, .998)).rgb, uReflOn);
        vec3 col = mix(uDeep, refl, clamp(fres*1.25 + .2, 0., 1.));
        col += uSunCol * pow(max(dot(n, normalize(V + uSun)), 0.), 240.) * 2.4 * uSunVis * (1. - uIce*.8);
        float foam = smoothstep(.6, .82, noise(q*.11 + vec2(-uT*1.4, 0.)) * noise(q*.5 + vec2(-uT*.9, uT*.3)) * 1.7) * smoothstep(.42, 1., uWind);
        col = mix(col, vec3(.86, .9, .95)*uAmb, foam*.55*(1. - uIce));
        col = mix(col, uIceCol*(.8 + .2*noise(q*.06)) + refl*.12, uIce*.82);
        gl_FragColor = vec4(mix(col, uFogCol, 1. - exp(-uFogDen*uFogDen*dist*dist)), 1.);
      }` });
  const g = new THREE.PlaneGeometry(Terrain.SIZE, Terrain.SIZE); g.rotateX(-Math.PI / 2);
  Water.mesh = new THREE.Mesh(g, mat); World.scene.add(Water.mesh);
};
Water.resize = () => { if (Water.rt) { const k = World.px * (World.lowQ ? .4 : .55); Water.rt.setSize(Math.max(2, A.W * k | 0), Math.max(2, A.H * k | 0)); } };

Water.update = () => {
  const u = Water.u, fog = World.scene.fog, moonUp = A.day < .03, d = moonUp ? A.moonDir : A.sunDir, open = (1 - S.cloud * S.dark) * (1 - S.cloud * .5) * (1 - S.fog) * (1 - S.sand * .8);
  u.uT.value = A.t; u.uWind.value = A.windNow; u.uRain.value = clamp(S.rain * 1.4 + S.sleet * .5 + S.hail * .5); u.uIce.value = A.ice; u.uAmb.value = A.amb;
  u.uSun.value.set(d[0], d[1], d[2]); u.uSunVis.value = (moonUp ? A.night * .45 : smooth(-.06, .08, A.el)) * open;
  const sc = moonUp ? [.8, .86, 1] : A.sunCol, deep = A.zen.map(v => v * .32 + .012 + A.flash * .12), ice = [.8, .88, .96].map((v, i) => v * A.light[i] * (1 + A.snowCover * .15) + A.flash * .4);
  u.uSunCol.value.setRGB(sc[0], sc[1], sc[2]); u.uDeep.value.setRGB(deep[0], deep[1], deep[2] * 1.15); u.uIceCol.value.setRGB(ice[0], ice[1], ice[2]);
  u.uSkyCol.value.setRGB(A.hor[0], A.hor[1], A.hor[2]); u.uFogCol.value.copy(fog.color); u.uFogDen.value = fog.density;
};

// render the world from the camera's mirror image below the surface, into the texture the lake samples
Water.reflect = () => {
  const cam = World.cam, m = Water.mcam, r = World.renderer, u = Water.u;
  if (cam.position.y < .5 || World.lowQ > 1) { u.uReflOn.value = 0; return; }
  u.uReflOn.value = 1;
  const look = V3(0, 0, -1).applyQuaternion(cam.quaternion).add(cam.position), up = V3(0, 1, 0).applyQuaternion(cam.quaternion);
  m.position.set(cam.position.x, -cam.position.y, cam.position.z); m.up.set(up.x, -up.y, up.z); m.lookAt(look.x, -look.y, look.z);
  m.projectionMatrix.copy(cam.projectionMatrix); m.updateMatrixWorld(); m.matrixWorldInverse.copy(m.matrixWorld).invert();
  u.uTexMat.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(m.projectionMatrix).multiply(m.matrixWorldInverse);
  const auto = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false;
  Water.mesh.visible = false; Sky.mesh.position.copy(m.position);
  r.setRenderTarget(Water.rt); r.render(World.scene, m); r.setRenderTarget(null);
  Water.mesh.visible = true; Sky.mesh.position.copy(cam.position); r.shadowMap.autoUpdate = auto;
};

// ---------- heat shimmer: the finished frame is bent near the horizon ----------
const Post = {};
Post.init = () => {
  Post.rt = new THREE.WebGLRenderTarget(4, 4); Post.scene = new THREE.Scene(); Post.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  Post.u = { tMap: { value: Post.rt.texture }, uT: { value: 0 }, uHeat: { value: 0 }, uHz: { value: .5 } };
  Post.scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: Post.u, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `uniform sampler2D tMap; uniform float uT, uHeat, uHz; varying vec2 vUv;
      void main(){ float k = uHeat * (exp(-pow((vUv.y - uHz)*6., 2.)) + smoothstep(uHz, 0., vUv.y)*.4);
        vec2 o = vec2(sin(vUv.y*240. + uT*7.)*.0017 + sin(vUv.y*90. - uT*3.)*.0011, sin(vUv.x*110. + uT*5.)*.0013);
        gl_FragColor = texture2D(tMap, vUv + o*k); }` })));
};
Post.resize = () => { if (Post.rt) Post.rt.setSize(Math.max(2, A.W * World.px | 0), Math.max(2, A.H * World.px | 0)); };
Post.render = () => {
  const r = World.renderer, cam = World.cam;
  if (S.heat < .03) { r.render(World.scene, cam); return; }
  r.setRenderTarget(Post.rt); r.render(World.scene, cam); r.setRenderTarget(null);
  const f = V3(0, 0, -1).applyQuaternion(cam.quaternion); f.y = 0; f.normalize().multiplyScalar(4000).add(cam.position); f.y = 0;
  Post.u.uHz.value = f.project(cam).y * .5 + .5; Post.u.uT.value = A.t; Post.u.uHeat.value = S.heat;
  r.render(Post.scene, Post.cam);
};
