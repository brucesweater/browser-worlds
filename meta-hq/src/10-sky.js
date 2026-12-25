/* ============================================================
   Sky, sun and time of day (Menlo Park, October 16)
   ============================================================ */
const SKY_VS = `
varying vec3 vDir;
void main(){
  vDir = position;
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww;
  gl_Position.z *= 0.99999;
}`;
const SKY_FS = `
uniform vec3 uSun, uMoon, uZenith, uHorizon, uGround, uSunCol, uGlow;
uniform float uNight;
varying vec3 vDir;
float h3(vec3 p){ p = fract(p * vec3(443.897, 441.423, 437.195)); p += dot(p, p.yzx + 19.19); return fract((p.x + p.y) * p.z); }
void main(){
  vec3 d = normalize(vDir);
  float h = d.y;
  vec3 col = mix(uHorizon, uZenith, pow(clamp(h, 0.0, 1.0), 0.5));
  float sd = dot(d, uSun);
  float s = max(sd, 0.0);
  float band = 1.0 - clamp(abs(h) * 2.2, 0.0, 1.0);
  col += uGlow * pow(s, 4.0) * band;
  col += uSunCol * (pow(s, 14.0) * 0.16 + pow(s, 420.0) * 1.1);
  col += uSunCol * smoothstep(0.99955, 0.99978, sd) * 9.0;
  col = mix(col, uGround, smoothstep(0.0, -0.07, h));
  if (uNight > 0.001) {
    vec3 q = floor(d * 380.0);
    float st = smoothstep(0.9966, 1.0, h3(q)) * smoothstep(0.03, 0.3, h);
    col += vec3(0.9, 0.94, 1.0) * st * uNight * 1.8;
    float md = dot(d, uMoon);
    col += vec3(0.86, 0.9, 1.0) * (smoothstep(0.99962, 0.99978, md) * 2.4 + pow(max(md, 0.0), 80.0) * 0.06) * uNight;
  }
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <encodings_fragment>
}`;

const S = { hour: 16.5, el: 20, az: 3.9, night: 0, lights: 0, day: 1, sunDir: new T.Vector3(0, 1, 0), lightDir: new T.Vector3(0, 1, 0) };
const MOON_DIR = new T.Vector3(-0.36, 0.6, 0.48).normalize();
const skyU = {
  uSun: { value: new T.Vector3(0, 1, 0) }, uMoon: { value: MOON_DIR.clone() },
  uZenith: { value: new T.Color() }, uHorizon: { value: new T.Color() }, uGround: { value: new T.Color() },
  uSunCol: { value: new T.Color() }, uGlow: { value: new T.Color() }, uNight: { value: 0 },
};
let sun, hemi, skyMesh, envScene, pmrem, envRT = null, lastEnvHour = -99, lastEnvAt = 0;

function mkRamp(stops) { return stops.map(([e, h]) => [e, new T.Color(h)]); }
const R_ZEN = mkRamp([[-20, '#02040a'], [-10, '#08101f'], [-4, '#1a2748'], [0, '#2c4579'], [5, '#3a62a5'], [15, '#3d74c0'], [40, '#336fc4'], [90, '#2a66c0']]);
const R_HOR = mkRamp([[-20, '#04070e'], [-10, '#0e1526'], [-5, '#3b3550'], [-1, '#c0745a'], [2, '#eaa275'], [6, '#efcfae'], [14, '#d3dfe8'], [90, '#c6d8e7']]);
const R_SUN = mkRamp([[-3, '#000000'], [0, '#ff6a2a'], [3, '#ff9e5a'], [8, '#ffd2a0'], [20, '#fff0dc'], [90, '#fff8ef']]);
const R_GLOW = mkRamp([[-8, '#000000'], [-3, '#4a2434'], [0, '#ff7a40'], [5, '#ffae6a'], [12, '#3c3026'], [30, '#000000'], [90, '#000000']]);
function ramp(R, e) {
  if (e <= R[0][0]) return R[0][1].clone().convertSRGBToLinear();
  for (let i = 1; i < R.length; i++) {
    if (e <= R[i][0]) { const t = (e - R[i - 1][0]) / (R[i][0] - R[i - 1][0]); return R[i - 1][1].clone().lerp(R[i][1], t).convertSRGBToLinear(); }
  }
  return R[R.length - 1][1].clone().convertSRGBToLinear();
}

// Solar position for Menlo Park (37.485° N, 122.15° W) on October 16, local daylight time.
function sunAt(hour) {
  const lat = 37.485 * D2R, dec = -9.1 * D2R, noon = 12.91;
  const H = (hour - noon) * 15 * D2R;
  const sinEl = Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(H);
  const el = Math.asin(sinEl);
  const cosAz = (Math.sin(dec) - Math.sin(el) * Math.sin(lat)) / (Math.cos(el) * Math.cos(lat));
  let az = Math.acos(clamp(cosAz, -1, 1));
  if (Math.sin(H) > 0) az = TAU - az;
  return { el, az };
}

function buildSky() {
  const mat = new T.ShaderMaterial({ uniforms: skyU, vertexShader: SKY_VS, fragmentShader: SKY_FS, side: T.BackSide, depthWrite: false, depthTest: false });
  skyMesh = new T.Mesh(new T.SphereGeometry(100, 48, 24), mat);
  skyMesh.renderOrder = -1000;
  skyMesh.frustumCulled = false;
  scene.add(skyMesh);
  envScene = new T.Scene();
  envScene.add(new T.Mesh(new T.SphereGeometry(10, 48, 24), mat));
  pmrem = new T.PMREMGenerator(renderer);

  sun = new T.DirectionalLight(0xffffff, 2.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(HI ? 4096 : 2048, HI ? 4096 : 2048);
  sun.shadow.bias = -0.00025;
  sun.shadow.camera.near = 10;
  sun.shadow.camera.far = 5000;
  scene.add(sun, sun.target);
  hemi = new T.HemisphereLight(0xffffff, 0x554a3a, 0.3);
  scene.add(hemi);
  scene.fog = new T.FogExp2(0xc8d6e2, 0.00005);
}

function applyTime(h) {
  h = ((h % 24) + 24) % 24;
  S.hour = h;
  const { el, az } = sunAt(h);
  const e = el / D2R;
  S.el = e; S.az = az;
  S.sunDir.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
  S.night = 1 - smooth(-9, -2, e);
  S.lights = 1 - smooth(-3, 7, e);
  S.day = smooth(-2, 10, e);

  skyU.uSun.value.copy(S.sunDir);
  const zen = ramp(R_ZEN, e), hor = ramp(R_HOR, e), sc = ramp(R_SUN, e);
  skyU.uZenith.value.copy(zen);
  skyU.uHorizon.value.copy(hor);
  skyU.uGround.value.copy(hor).multiplyScalar(0.5);
  skyU.uSunCol.value.copy(sc);
  skyU.uGlow.value.copy(ramp(R_GLOW, e));
  skyU.uNight.value = S.night;

  const sunI = 2.7 * smooth(-2.5, 9, e), moonI = 0.22 * S.night;
  if (sunI >= moonI) {
    S.lightDir.copy(S.sunDir);
    if (S.lightDir.y < 0.05) { S.lightDir.y = 0.05; S.lightDir.normalize(); }
    sun.color.copy(sc).lerp(new T.Color(1, 1, 1), 0.1);
    sun.intensity = Math.max(sunI, moonI);
  } else {
    S.lightDir.copy(MOON_DIR);
    sun.color.set(0x9fb5e0);
    sun.intensity = moonI;
  }
  hemi.color.copy(zen).lerp(new T.Color(1, 1, 1), 0.35);
  hemi.groundColor.set(0x5a4d3a).multiplyScalar(0.3 + 0.7 * S.day);
  hemi.intensity = 0.14 + 0.22 * S.day;
  scene.fog.color.copy(hor).multiplyScalar(0.94);
  scene.fog.density = lerp(0.00008, 0.000048, S.day);
  renderer.toneMappingExposure = lerp(1.28, 1.0, S.day);
  for (const [m, k] of NIGHT) m.emissiveIntensity = S.lights * k;
  for (const f of ON_TIME) f(S);
}

function updateEnv() {
  const rt = pmrem.fromScene(envScene, 0.035);
  if (envRT) envRT.dispose();
  envRT = rt;
  scene.environment = rt.texture;
  lastEnvHour = S.hour;
  lastEnvAt = performance.now();
}
function maybeUpdateEnv() {
  if (Math.abs(S.hour - lastEnvHour) > 0.12 && performance.now() - lastEnvAt > 250) updateEnv();
}
