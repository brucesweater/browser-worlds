import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Coordinates: metres. x = east, z = south, y = up. Origin ≈ the Chahe river at Tianqu Road.
// Real distances are compressed about 2:1 east–west (the Grand Canal to Dezhou East Station is ~15 km; here ~7 km).
// Building heights are true metres.

// ================= renderer, scene, camera =================
const app = document.getElementById('app');
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
app.appendChild(renderer.domElement);

const labelRenderer = new CSS2DRenderer();
labelRenderer.setSize(innerWidth, innerHeight);
labelRenderer.domElement.className = 'label-layer';
app.appendChild(labelRenderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 2, 80000);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.maxPolarAngle = Math.PI * 0.47;
controls.minDistance = 30;
controls.maxDistance = 16000;
controls.screenSpacePanning = false;
controls.zoomSpeed = 1.2;

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.25, 0.5, 0.88);
composer.addPass(bloom);
composer.addPass(new OutputPass());

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;
let SEED = 20250928;
const rnd = () => (SEED = (SEED * 16807) % 2147483647) / 2147483647;
const rr = (a, b) => a + (b - a) * rnd();
const pickOf = arr => arr[(rnd() * arr.length) | 0];

// ================= lights & sky =================
const hemi = new THREE.HemisphereLight(0xdfe8f5, 0x5c5540, 0.9);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff1dc, 2.6);
sun.castShadow = true;
sun.shadow.mapSize.set(3072, 3072);
sun.shadow.camera.near = 10;
sun.shadow.camera.far = 12000;
sun.shadow.bias = -0.0004;
scene.add(sun, sun.target);

const skyUniforms = {
  top: { value: new THREE.Color(0x3f78c2) },
  horizon: { value: new THREE.Color(0xcfe0ee) },
  ground: { value: new THREE.Color(0x9aa3a8) },
  sunDir: { value: new THREE.Vector3(0.3, 0.8, 0.4).normalize() },
  sunColor: { value: new THREE.Color(0xfff2d0) },
  sunSize: { value: 0.9995 },
  stars: { value: 0 },
  moon: { value: 0 }
};
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(50000, 48, 24),
  new THREE.ShaderMaterial({
    uniforms: skyUniforms, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position.z = gl_Position.w; }`,
    fragmentShader: `uniform vec3 top, horizon, ground, sunColor, sunDir; uniform float sunSize, stars, moon; varying vec3 vDir;
      float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,45.164))) * 43758.5453); }
      void main(){
        vec3 d = normalize(vDir); float y = d.y;
        vec3 c = y > 0.0 ? mix(horizon, top, pow(clamp(y,0.0,1.0), 0.5)) : mix(horizon, ground, clamp(-y*6.0,0.0,1.0));
        float s = dot(d, normalize(sunDir));
        c += sunColor * smoothstep(sunSize, 1.0, s) * 1.6;
        c += sunColor * pow(max(s,0.0), 10.0) * 0.3 * (1.0 - moon);
        if (stars > 0.0 && y > 0.04) { vec3 q = floor(d * 420.0); float r = h(q); c += vec3(step(0.9972, r) * stars * (0.45 + 0.55*h(q+1.0))); }
        gl_FragColor = vec4(c, 1.0);
      }`
  })
);
sky.renderOrder = -1;
sky.frustumCulled = false;
scene.add(sky);
scene.fog = new THREE.Fog(0xcfe0ee, 9000, 42000);

// ================= canvas textures =================
function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return t;
}
const speckle = (g, w, h, n, cols, s = 2) => { for (let i = 0; i < n; i++) { g.fillStyle = cols[(Math.random() * cols.length) | 0]; g.fillRect(Math.random() * w, Math.random() * h, s, s); } };
// barrel-tile rows for traditional roofs
const tileTex = canvasTex(64, 64, (g, w, h) => {
  const grd = g.createLinearGradient(0, 0, w, 0);
  grd.addColorStop(0, '#7c7c7c'); grd.addColorStop(0.16, '#c8c8c8'); grd.addColorStop(0.36, '#ffffff');
  grd.addColorStop(0.58, '#d2d2d2'); grd.addColorStop(0.8, '#9c9c9c'); grd.addColorStop(1, '#7c7c7c');
  g.fillStyle = grd; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(0,0,0,.2)';
  for (let y = 0; y < h; y += 16) g.fillRect(0, y, w, 2);
});
const grassTex = canvasTex(128, 128, (g, w, h) => {
  g.fillStyle = '#6f8448'; g.fillRect(0, 0, w, h);
  speckle(g, w, h, 1800, ['rgba(80,105,48,.5)', 'rgba(140,150,84,.45)', 'rgba(96,120,60,.5)']);
});
const groundTex = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#8b8a62'; g.fillRect(0, 0, w, h);
  speckle(g, w, h, 5000, ['rgba(120,118,78,.5)', 'rgba(150,146,100,.45)', 'rgba(104,112,70,.5)'], 3);
});
const urbanTex = canvasTex(128, 128, (g, w, h) => {
  g.fillStyle = '#a9a69c'; g.fillRect(0, 0, w, h);
  speckle(g, w, h, 1500, ['rgba(150,148,140,.5)', 'rgba(180,176,166,.45)', 'rgba(120,122,110,.4)']);
});
const pavingTex = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#c5bfb2'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 32) for (let x = 0; x < w; x += 32) {
    const v = 178 + Math.random() * 30 | 0;
    g.fillStyle = `rgb(${v},${v - 4},${v - 12})`; g.fillRect(x + 1, y + 1, 30, 30);
  }
});
// road: lanes run along u; v spans the full carriageway once
function roadTex(lanes) {
  return canvasTex(128, 256, (g, w, h) => {
    g.fillStyle = '#3f4144'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, 900, ['rgba(80,82,86,.6)', 'rgba(52,54,56,.6)']);
    g.fillStyle = '#9a978f'; g.fillRect(0, 0, w, 10); g.fillRect(0, h - 10, w, 10); // kerbs / verge
    g.fillStyle = '#e9e6dc'; g.fillRect(0, 14, w, 3); g.fillRect(0, h - 17, w, 3);
    g.fillStyle = '#e0b43c'; g.fillRect(0, h / 2 - 4, w, 3); g.fillRect(0, h / 2 + 1, w, 3);
    g.fillStyle = '#e9e6dc';
    const half = lanes / 2;
    for (let i = 1; i < half; i++) for (const side of [-1, 1]) {
      const y = h / 2 + side * (i * (h / 2 - 17) / half);
      for (let x = 0; x < w; x += 64) g.fillRect(x, y - 1, 36, 2.5);
    }
  });
}
const roadMainTex = roadTex(6), roadSecTex = roadTex(4);
const railTex = canvasTex(64, 128, (g, w, h) => {
  g.fillStyle = '#7a7166'; g.fillRect(0, 0, w, h);
  speckle(g, w, h, 900, ['rgba(60,56,50,.6)', 'rgba(150,140,128,.5)'], 2);
  for (const c of [32]) {
    g.fillStyle = '#4a3b2d'; for (let x = 0; x < w; x += 8) g.fillRect(x, c - 24, 5, 48);
    g.fillStyle = '#c9ccd0'; g.fillRect(0, c - 16, w, 3); g.fillRect(0, c + 13, w, 3);
  }
  for (const c of [96]) {
    g.fillStyle = '#4a3b2d'; for (let x = 0; x < w; x += 8) g.fillRect(x, c - 24, 5, 48);
    g.fillStyle = '#c9ccd0'; g.fillRect(0, c - 16, w, 3); g.fillRect(0, c + 13, w, 3);
  }
});
// flat-plate solar collector / PV: blue cells with silver frame
const solarTex = canvasTex(128, 128, (g, w, h) => {
  g.fillStyle = '#c9ced4'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
    const grd = g.createLinearGradient(0, y * 32, 0, y * 32 + 32);
    grd.addColorStop(0, '#2c4b86'); grd.addColorStop(1, '#16274d');
    g.fillStyle = grd; g.fillRect(x * 32 + 2, y * 32 + 2, 28, 28);
    g.fillStyle = 'rgba(160,190,240,.25)'; g.fillRect(x * 32 + 2, y * 32 + 15, 28, 1);
  }
});
// evacuated-tube water heater: the rooftop fixture of Chinese cities, Dezhou above all
const tubeTex = canvasTex(64, 32, (g, w, h) => {
  g.fillStyle = '#9aa0a6'; g.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 4) { g.fillStyle = '#1c2436'; g.fillRect(x, 0, 3, h); g.fillStyle = 'rgba(210,225,255,.35)'; g.fillRect(x, 0, 1, h); }
});
const fieldTex = canvasTex(64, 64, (g, w, h) => {
  g.fillStyle = '#d8d8d8'; g.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 4) { g.fillStyle = 'rgba(0,0,0,.14)'; g.fillRect(x, 0, 2, h); }
  speckle(g, w, h, 300, ['rgba(255,255,255,.3)', 'rgba(0,0,0,.12)']);
});
const reedTex = canvasTex(64, 64, (g, w, h) => {
  g.fillStyle = '#8e9a5a'; g.fillRect(0, 0, w, h);
  speckle(g, w, h, 700, ['rgba(190,180,120,.6)', 'rgba(90,110,60,.6)', 'rgba(210,200,160,.5)'], 2);
});
// sign boards: dark text on light, or glowing characters
function signTex(text, opts = {}) {
  const w = opts.w || 512, h = opts.h || 128;
  return canvasTex(w, h, (g) => {
    g.fillStyle = opts.bg || '#f4f1e8'; g.fillRect(0, 0, w, h);
    g.fillStyle = opts.fg || '#1d2a30';
    g.font = `${opts.weight || 700} ${opts.size || 84}px ${opts.font || '"ZCOOL XiaoWei","Songti SC","STSong",serif'}`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, w / 2, h / 2 + (opts.dy || 4));
  });
}

// ================= facade shader =================
// Windows are drawn procedurally from world position, so every building in an instanced batch
// gets floors and window bays at true scale, and a random share of windows light up at night.
const FAC = { night: { value: 0 }, skyA: { value: new THREE.Color(0xcfe0ee) }, skyB: { value: new THREE.Color(0x3f78c2) }, time: { value: 0 } };
function facadeMat(key, color, o) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: o.rough ?? 0.86, metalness: 0 });
  const f = v => Number(v).toFixed(3);
  m.onBeforeCompile = sh => {
    sh.uniforms.uNight = FAC.night; sh.uniforms.uSkyA = FAC.skyA; sh.uniforms.uSkyB = FAC.skyB;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec4 fwp = vec4(transformed, 1.0); vec3 fwn = objectNormal;
        #ifdef USE_INSTANCING
          fwp = instanceMatrix * fwp; fwn = mat3(instanceMatrix) * fwn;
        #endif
        vWP = (modelMatrix * fwp).xyz; vWN = normalize(mat3(modelMatrix) * fwn);`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uNight; uniform vec3 uSkyA, uSkyB; varying vec3 vWP; varying vec3 vWN;
        float fh(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7))) * 43758.5453); }
        float gWin = 0.0; vec3 gLit = vec3(0.0);`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          vec3 an = abs(vWN);
          if (an.y < 0.5) {
            float hz = an.x > an.z ? vWP.z : vWP.x;
            float dep = an.x > an.z ? vWP.x : vWP.z;
            vec2 fc = vec2(hz / ${f(o.winW)}, (vWP.y - ${f(o.base)}) / ${f(o.floorH)});
            vec2 cell = floor(fc); vec2 fr = fract(fc);
            float w = step(${f(o.gx)}, fr.x) * step(fr.x, ${f(1 - o.gx)}) * step(${f(o.gy0)}, fr.y) * step(fr.y, ${f(o.gy1)});
            w *= step(0.0, fc.y);
            float r = fh(vec3(cell, floor(dep * 0.43)));
            float r2 = fh(vec3(cell.yx, floor(dep * 0.43) + 3.0));
            ${o.band ? `diffuseColor.rgb *= 1.0 - 0.1 * step(0.9, fr.y);` : ''}
            vec3 glass = mix(vec3(0.07,0.10,0.14), uSkyA * 0.55, 0.25 + 0.25 * r2);
            diffuseColor.rgb = mix(diffuseColor.rgb, glass, w * ${f(o.glass ?? 0.92)});
            gWin = w;
            float lit = step(1.0 - uNight * ${f(o.lit ?? 0.5)}, r);
            vec3 lc = mix(vec3(1.0, 0.74, 0.42), vec3(0.78, 0.88, 1.0), step(0.78, r2));
            gLit = w * lit * lc * (0.6 + 0.6 * r2) * ${f(o.glow ?? 1.4)};
          } else {
            diffuseColor.rgb *= 0.86;
          }
        }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.18, gWin);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        {
          float fres = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 3.0);
          totalEmissiveRadiance += gLit + gWin * uSkyB * fres * 0.35 * (1.0 - uNight);
        }`);
  };
  m.customProgramCacheKey = () => 'fac-' + key;
  return m;
}

// ================= water shader =================
const WATER_T = { value: 0 };
function waterMat(color) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.1, metalness: 0.15 });
  m.onBeforeCompile = sh => {
    sh.uniforms.uT = WATER_T; sh.uniforms.uSkyA = FAC.skyA; sh.uniforms.uSkyB = FAC.skyB; sh.uniforms.uNight = FAC.night;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP = (modelMatrix * vec4(transformed,1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uT, uNight; uniform vec3 uSkyA, uSkyB; varying vec3 vWP;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          vec2 p = vWP.xz;
          float dx = cos(p.x * 0.09 + uT * 1.3) * 0.6 + cos((p.x + p.y) * 0.21 + uT * 2.1) * 0.35 + cos(p.x * 0.55 - uT * 3.0) * 0.12;
          float dz = cos(p.y * 0.11 - uT * 1.1) * 0.6 + cos((p.x - p.y) * 0.19 + uT * 1.7) * 0.35 + cos(p.y * 0.61 + uT * 2.6) * 0.12;
          vec3 nw = normalize(vec3(-dx * 0.07, 1.0, -dz * 0.07));
          normal = normalize((viewMatrix * vec4(nw, 0.0)).xyz);
        }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        {
          float fres = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 4.0);
          totalEmissiveRadiance += mix(uSkyB, uSkyA, 0.6) * (0.08 + fres * 0.55) * (1.0 - 0.75 * uNight);
        }`);
  };
  m.customProgramCacheKey = () => 'water';
  return m;
}

// ================= materials =================
const std = o => new THREE.MeshStandardMaterial(o);
const M = {
  ground: std({ color: 0xffffff, map: groundTex, roughness: 1 }),
  urban: std({ color: 0xffffff, map: urbanTex, roughness: 1 }),
  grass: std({ color: 0xffffff, map: grassTex, roughness: 1 }),
  dike: std({ color: 0x7e8a50, map: grassTex, roughness: 1 }),
  earth: std({ color: 0x8c7a5a, roughness: 1 }),
  roadMain: std({ color: 0xffffff, map: roadMainTex, roughness: 0.92 }),
  roadSec: std({ color: 0xffffff, map: roadSecTex, roughness: 0.92 }),
  asphalt: std({ color: 0x414346, roughness: 0.92 }),
  lane: std({ color: 0x8f8b80, roughness: 0.95 }),
  rail: std({ color: 0xffffff, map: railTex, roughness: 0.95 }),
  paving: std({ color: 0xffffff, map: pavingTex, roughness: 0.95 }),
  water: waterMat(0x3a6668),
  waterCanal: waterMat(0x4a6a5a),
  stone: std({ color: 0xb9b4a8, roughness: 0.9 }),
  stoneDark: std({ color: 0x77736c, roughness: 0.95 }),
  concrete: std({ color: 0xc9c6bd, roughness: 0.9 }),
  white: std({ color: 0xf1f1ec, roughness: 0.55 }),
  whiteMatte: std({ color: 0xe8e6de, roughness: 0.85 }),
  steel: std({ color: 0xb8bec4, roughness: 0.35, metalness: 0.8 }),
  darkSteel: std({ color: 0x3b4146, roughness: 0.5, metalness: 0.6 }),
  glass: std({ color: 0x3a5870, roughness: 0.12, metalness: 0.6 }),
  glassGreen: std({ color: 0x4d7b78, roughness: 0.15, metalness: 0.5 }),
  solar: std({ color: 0xffffff, map: solarTex, roughness: 0.28, metalness: 0.35, emissive: 0xffa640, emissiveIntensity: 0 }),
  tubes: std({ color: 0xffffff, map: tubeTex, roughness: 0.35, metalness: 0.3, emissive: 0xffa640, emissiveIntensity: 0 }),
  tank: std({ color: 0xe9ebec, roughness: 0.4, metalness: 0.4 }),
  field: std({ color: 0xffffff, map: fieldTex, roughness: 1 }),
  reed: std({ color: 0xffffff, map: reedTex, roughness: 1 }),
  brick: std({ color: 0x7d8185, roughness: 0.95 }),          // 青砖 grey-blue brick
  redBrick: std({ color: 0x9c5a44, roughness: 0.95 }),
  plaster: std({ color: 0xe9e3d6, roughness: 0.95 }),
  lacquer: std({ color: 0x8e2a20, roughness: 0.65 }),
  wood: std({ color: 0x6b4a33, roughness: 0.85 }),
  tile: std({ color: 0xdc9e2c, map: tileTex, roughness: 0.4, metalness: 0.15 }),
  tileGreen: std({ color: 0x3f8a63, map: tileTex, roughness: 0.45, metalness: 0.1 }),
  tileGray: std({ color: 0x5f6266, map: tileTex, roughness: 0.85 }),
  tileDark: std({ color: 0x3b3d42, map: tileTex, roughness: 0.7 }),
  ridge: std({ color: 0xcf9024, roughness: 0.42, metalness: 0.15 }),
  ridgeGreen: std({ color: 0x357652, roughness: 0.5 }),
  ridgeGray: std({ color: 0x4a4c50, roughness: 0.85 }),
  rafter: std({ color: 0x3d4a4c, roughness: 0.85, side: THREE.DoubleSide }),
  gable: std({ color: 0x7e7b76, roughness: 0.9, side: THREE.DoubleSide }),
  gold: std({ color: 0xdcab3c, roughness: 0.28, metalness: 0.85 }),
  lantern: std({ color: 0xb8261c, emissive: 0xff5a2a, emissiveIntensity: 0.1, roughness: 0.6 }),
  lampGlow: std({ color: 0xfff1d0, emissive: 0xffd9a0, emissiveIntensity: 0, roughness: 0.5 }),
  neon: std({ color: 0x9fd8ff, emissive: 0x6fc8ff, emissiveIntensity: 0, roughness: 0.4 }),
  signGlow: std({ color: 0xffffff, emissive: 0xffc070, emissiveIntensity: 0, roughness: 0.6 }),
  track: std({ color: 0xa4473a, roughness: 0.95 }),
  pitch: std({ color: 0x4f8a3e, roughness: 1 }),
  mound: std({ color: 0x6d7a45, map: grassTex, roughness: 1 }),
  bark: std({ color: 0x5a4636, roughness: 1 }),
};
const F = {
  resi: facadeMat('resi', 0xffffff, { winW: 3.3, floorH: 2.9, base: 0.4, gx: 0.2, gy0: 0.3, gy1: 0.8, band: true, lit: 0.55 }),
  office: facadeMat('office', 0xffffff, { winW: 1.6, floorH: 3.9, base: 0.2, gx: 0.05, gy0: 0.1, gy1: 0.95, rough: 0.5, lit: 0.4, glass: 0.95 }),
  low: facadeMat('low', 0xffffff, { winW: 3.8, floorH: 3.1, base: 0.3, gx: 0.28, gy0: 0.35, gy1: 0.78, lit: 0.5 }),
  shed: facadeMat('shed', 0xffffff, { winW: 6.0, floorH: 7.0, base: 1.0, gx: 0.08, gy0: 0.55, gy1: 0.78, lit: 0.25, glow: 0.9 }),
  shop: facadeMat('shop', 0xffffff, { winW: 4.5, floorH: 5.0, base: 0.2, gx: 0.06, gy0: 0.12, gy1: 0.86, rough: 0.6, lit: 0.8, glow: 1.8 }),
  white: facadeMat('white', 0xf3f2ee, { winW: 2.2, floorH: 4.2, base: 0.2, gx: 0.1, gy0: 0.2, gy1: 0.88, rough: 0.5, lit: 0.7, glow: 1.6 }),
};
const TILE = { yellow: [M.tile, M.ridge], green: [M.tileGreen, M.ridgeGreen], gray: [M.tileGray, M.ridgeGray], dark: [M.tileDark, M.ridgeGray] };

// ================= geometry builder (merged per material) =================
const BUCKETS = new Map();
function push(mat, g) { let a = BUCKETS.get(mat); if (!a) BUCKETS.set(mat, a = []); a.push(g); }
function prep(geo) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
  g.morphAttributes = {};
  return g;
}
const UB = prep(new THREE.BoxGeometry(1, 1, 1));
const UC = prep(new THREE.CylinderGeometry(0.5, 0.5, 1, 16, 1));
const UC6 = prep(new THREE.CylinderGeometry(0.5, 0.5, 1, 6, 1));
const US = prep(new THREE.SphereGeometry(0.5, 12, 8));
const UICO = prep(new THREE.IcosahedronGeometry(0.5, 1));
const UCONE = prep(new THREE.ConeGeometry(0.5, 1, 8, 1));
// triangular prism along x: base z −0.5..0.5 at y=0, apex y=1
const UP = (() => {
  const a = [-.5, 0, -.5], b = [-.5, 0, .5], c = [-.5, 1, 0], d = [.5, 0, -.5], e = [.5, 0, .5], f = [.5, 1, 0];
  const tris = [a, b, c, d, f, e, b, f, c, b, e, f, a, f, d, a, c, f, a, e, b, a, d, e];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(tris.flat(), 3));
  g.computeVertexNormals();
  return prep(g);
})();

let FRAME = new THREE.Matrix4();
const _o = new THREE.Object3D(), _m = new THREE.Matrix4();
function withFrame(x, z, ry, fn, y = 0) {
  const saved = FRAME;
  FRAME = saved.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(1, 1, 1)));
  try { fn(); } finally { FRAME = saved; }
}
function inst(mat, base, x, y, z, sx, sy, sz, ry = 0, rx = 0, rz = 0) {
  _o.position.set(x, y, z); _o.rotation.set(rx, ry, rz); _o.scale.set(sx, sy, sz); _o.updateMatrix();
  _m.multiplyMatrices(FRAME, _o.matrix);
  const g = base.clone(); g.applyMatrix4(_m); push(mat, g);
}
function instQ(mat, base, pos, quat, sx, sy, sz) {
  _m.compose(pos, quat, new THREE.Vector3(sx, sy, sz)).premultiply(FRAME);
  const g = base.clone(); g.applyMatrix4(_m); push(mat, g);
}
function pushGeo(mat, geo, x = 0, y = 0, z = 0, ry = 0) {
  _o.position.set(x, y, z); _o.rotation.set(0, ry, 0); _o.scale.set(1, 1, 1); _o.updateMatrix();
  _m.multiplyMatrices(FRAME, _o.matrix);
  const g = prep(geo); g.applyMatrix4(_m); push(mat, g);
}
const box = (mat, x, y0, z, sx, sy, sz, ry = 0) => inst(mat, UB, x, y0 + sy / 2, z, sx, sy, sz, ry);
const cyl = (mat, x, y0, z, r, h, cheap) => inst(mat, cheap ? UC6 : UC, x, y0 + h / 2, z, 2 * r, h, 2 * r);
const prism = (mat, x, y0, z, len, h, wid, ry = 0) => inst(mat, UP, x, y0, z, len, h, wid, ry);
const _up = new THREE.Vector3(1, 0, 0), _q = new THREE.Quaternion(), _d = new THREE.Vector3(), _p = new THREE.Vector3();
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
function beam(mat, a, b, w, h, lift = 0) {
  _d.subVectors(b, a); const len = _d.length(); if (len < 1e-4) return;
  _d.divideScalar(len); _q.setFromUnitVectors(_up, _d);
  _p.addVectors(a, b).multiplyScalar(0.5); _p.y += lift;
  instQ(mat, UB, _p, _q, len + w * 0.4, h, w);
}
// flat ground patch with world-scale UVs (texture repeat = `rep` metres)
function patch(mat, x, z, w, d, y = 0, rep = 8, ry = 0) {
  const g = new THREE.PlaneGeometry(w, d); g.rotateX(-Math.PI / 2);
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / rep, uv.getY(i) * d / rep);
  pushGeo(mat, g, x, y, z, ry);
}
function shapePatch(mat, pts, y = 0, rep = 8) {
  const s = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], -p[1])));
  const g = new THREE.ShapeGeometry(s, 24); g.rotateX(-Math.PI / 2);
  const pos = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / rep, pos.getZ(i) / rep);
  pushGeo(mat, g, 0, y, 0);
}
// extruded footprint (world xz polygon) from y0 to y0+h
function extrude(mat, pts, y0, h) {
  const s = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], -p[1])));
  const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 24 });
  g.rotateX(-Math.PI / 2);
  pushGeo(mat, g, 0, y0, 0);
}
function ellipsePts(cx, cz, rx, rz, n = 48, wob = 0, seed = 1) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const k = 1 + wob * (Math.sin(a * 3 + seed) * 0.6 + Math.sin(a * 5 + seed * 2.3) * 0.4);
    out.push([cx + Math.cos(a) * rx * k, cz + Math.sin(a) * rz * k]);
  }
  return out;
}
// smooth centreline → evenly spaced samples with tangents
function sampleLine(pts, step = 20) {
  const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], 0, p[1])), false, 'centripetal');
  const n = Math.max(2, Math.round(curve.getLength() / step));
  const P = curve.getSpacedPoints(n);
  return P.map((p, i) => {
    const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)];
    const t = new THREE.Vector3().subVectors(b, a).normalize();
    return { x: p.x, z: p.z, tx: t.x, tz: t.z, nx: -t.z, nz: t.x };
  });
}
// ribbon along a sampled line; profile = [[offset, y], ...] across, left to right
function ribbon(mat, S, profile, repV = 20) {
  const P = [], UV = [], idx = [], np = profile.length;
  let s = 0;
  S.forEach((q, i) => {
    if (i) s += Math.hypot(q.x - S[i - 1].x, q.z - S[i - 1].z);
    profile.forEach(([off, y], j) => { P.push(q.x + q.nx * off, y, q.z + q.nz * off); UV.push(s / repV, j / (np - 1)); });
  });
  for (let i = 0; i < S.length - 1; i++) for (let j = 0; j < np - 1; j++) {
    const a = i * np + j, b = a + 1, c = a + np, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
  g.setIndex(idx); g.computeVertexNormals();
  if (g.attributes.normal.getY(0) < 0 && g.attributes.normal.getY(np) < 0) { for (let k = 0; k < idx.length; k += 3) { const t = idx[k + 1]; idx[k + 1] = idx[k + 2]; idx[k + 2] = t; } g.setIndex(idx); g.computeVertexNormals(); }
  pushGeo(mat, g);
}
function distToSamples(S, x, z) {
  let best = 1e9;
  for (let i = 0; i < S.length; i += 2) { const d = Math.hypot(S[i].x - x, S[i].z - z); if (d < best) best = d; }
  return best;
}
function pointInPoly(pts, x, z) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, zi] = pts[i], [xj, zj] = pts[j];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}
// tree registry, filled by every builder and instanced once at the end
const TREES = { round: [], poplar: [], willow: [], cypress: [], pine: [] };
const tree = (kind, x, z, h, r, y = 0) => TREES[kind].push([x, z, h, r, y]);

// ================= Chinese roof generator =================
// types: wudian 庑殿 (hip), xieshan 歇山 (hip-and-gable), yingshan 硬山 (gable), cuanjian 攒尖 (pyramid), skirt (lower eave of 重檐)
function gridGeo(P, nu, nt, UV, wantUp) {
  const pos = new Float32Array(P.length * 3), uv = new Float32Array(P.length * 2);
  P.forEach((p, i) => { pos[i * 3] = p[0]; pos[i * 3 + 1] = p[1]; pos[i * 3 + 2] = p[2]; uv[i * 2] = UV[i][0]; uv[i * 2 + 1] = UV[i][1]; });
  const idx = [];
  for (let j = 0; j < nt; j++) for (let i = 0; i < nu; i++) {
    const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
    idx.push(a, b, d, a, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  const mid = Math.floor(nt / 2) * (nu + 1) + Math.floor(nu / 2);
  const ny = g.attributes.normal.getY(mid);
  if ((wantUp && ny < 0) || (!wantUp && ny > 0)) {
    for (let k = 0; k < idx.length; k += 3) { const t = idx[k + 1]; idx[k + 1] = idx[k + 2]; idx[k + 2] = t; }
    g.setIndex(idx); g.computeVertexNormals();
  }
  return g;
}

function roof(o) {
  // o: x,y,z (eave base), ex,ez (eave half-extents), H (rise), type, tile ('yellow'...), rx, tg, xTop,zTop (skirt), lift, flare, beasts, chiwen, finial
  const [tileMat, ridgeMat] = TILE[o.tile || 'yellow'];
  const type = o.type, ex = o.ex, ez = o.ez, H = o.H;
  const size = Math.min(ex, ez);
  const lift = o.lift ?? (type === 'yingshan' ? 0 : size * 0.12);
  const flare = o.flare ?? (type === 'yingshan' ? 0 : size * 0.1);
  const tg = o.tg ?? 0.42;
  const gx = o.gx ?? Math.max(ex - ez * tg * 1.05, ex * 0.35);
  const rx = o.rx ?? Math.max(ex - ez * 0.9, 0);
  const prof = type === 'skirt' ? (t => 0.55 * t + 0.45 * t * t) : (t => 0.26 * t + 0.74 * t * t);
  const tl = type === 'xieshan' ? tg : type === 'skirt' ? 1.5 : 0.8;
  const gf = t => { const v = Math.max(0, 1 - t / tl); return v * v; };
  const zTop = type === 'skirt' ? o.zTop : 0;
  const xTop = type === 'wudian' ? rx : type === 'cuanjian' ? 0 : type === 'skirt' ? o.xTop : ex;
  const hz = t => ez + (zTop - ez) * t;
  const hx = type === 'xieshan' ? (t => t < tg ? ex + (gx - ex) * (t / tg) : gx) : (t => ex + (xTop - ex) * t);
  const Y = (t, c) => H * prof(t) + lift * c * c * c * gf(t);
  const FL = (t, c) => flare * c * c * c * c * gf(t);
  const tSide = ['wudian', 'cuanjian', 'skirt'].includes(type) ? 1 : type === 'xieshan' ? tg : 0;
  const big = ex > 14;
  const nu = o.nu || (big ? 22 : 12), nt = o.nt || (big ? 12 : 7);
  const thick = Math.max(0.25, size * 0.035);
  const tw = o.tileW || (big ? 0.75 : 0.5);

  const parts = [];
  const addSurface = (fn, nuu, ntt, t1, uvf) => {
    const P = [], UV = [], Pb = [];
    for (let j = 0; j <= ntt; j++) {
      const t = (j / ntt) * t1;
      for (let i = 0; i <= nuu; i++) {
        const s = -1 + (2 * i) / nuu, p = fn(s, t);
        P.push(p); UV.push(uvf(p, t)); Pb.push([p[0], p[1] - thick, p[2]]);
      }
    }
    parts.push([tileMat, gridGeo(P, nuu, ntt, UV, true)]);
    parts.push([M.rafter, gridGeo(Pb, nuu, ntt, UV, false)]);
    // eave fascia
    const F = [], FUV = [];
    for (let i = 0; i <= nuu; i++) F.push(P[i]);
    for (let i = 0; i <= nuu; i++) F.push(Pb[i]);
    for (let i = 0; i < F.length; i++) FUV.push([0, 0]);
    parts.push([M.rafter, gridGeo(F, nuu, 1, FUV, true)]);
  };
  const slopeLen = t => (ez - hz(t)) + H * prof(t);
  for (const sz of [1, -1]) {
    addSurface((s, t) => { const c = Math.abs(s), f = FL(t, c); return [s * hx(t) + Math.sign(s) * f, Y(t, c), sz * (hz(t) + f)]; },
      nu, nt, 1, (p, t) => [p[0] / tw, slopeLen(t) / tw]);
  }
  if (tSide > 0) for (const sx of [1, -1]) {
    const nuz = Math.max(6, Math.round(nu * ez / ex));
    addSurface((s, t) => { const c = Math.abs(s), f = FL(t, c); return [sx * (hx(t) + f), Y(t, c), s * hz(t) + Math.sign(s) * f]; },
      nuz, Math.max(3, Math.round(nt * tSide)), tSide, (p, t) => [p[2] / tw, ((ex - hx(t)) + H * prof(t)) / tw]);
  }
  // gables (山花)
  const gable = (xg, t0) => {
    const P = [], UV = [], n = 8;
    for (let j = 0; j <= n; j++) { const t = t0 + (1 - t0) * j / n; P.push([xg, Y(t, 1) - thick * 0.5, -hz(t)], [xg, Y(t, 1) - thick * 0.5, hz(t)]); UV.push([0, 0], [0, 0]); }
    parts.push([M.gable, gridGeo(P, 1, n, UV, true)]);
  };
  if (type === 'xieshan') { gable(gx - thick * 1.5, tg); gable(-(gx - thick * 1.5), tg); }
  if (type === 'yingshan') { gable(ex - 0.15, 0); gable(-(ex - 0.15), 0); }

  withFrame(o.x, o.z, o.ry || 0, () => {
    for (const [m, g] of parts) pushGeo(m, g, 0, 0, 0);
    // ridges
    const rw = Math.max(0.3, size * 0.045), rh = rw * 1.3;
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    const hip = (sx, sz, t0, t1, n = 8) => {
      let prev = null;
      for (let k = 0; k <= n; k++) {
        const t = t0 + (t1 - t0) * k / n, f = FL(t, 1);
        const p = V(sx * (hx(t) + f), Y(t, 1), sz * (hz(t) + f));
        if (prev) beam(ridgeMat, prev, p, rw, rh, rh * 0.3);
        prev = p;
      }
    };
    if (type !== 'yingshan') for (const sx of [1, -1]) for (const sz of [1, -1]) hip(sx, sz, 0, tSide);
    if (type === 'xieshan' || type === 'yingshan') {
      for (const sx of [1, -1]) for (const sz of [1, -1]) {
        const xg = type === 'xieshan' ? gx : ex; let prev = null;
        for (let k = 0; k <= 8; k++) {
          const t = (type === 'xieshan' ? tg : 0) + (1 - (type === 'xieshan' ? tg : 0)) * k / 8;
          const p = V(sx * xg, Y(t, 1), sz * hz(t)); if (prev) beam(ridgeMat, prev, p, rw, rh, rh * 0.3); prev = p;
        }
      }
      if (type === 'xieshan') for (const sx of [1, -1]) beam(ridgeMat, V(sx * gx, Y(tg, 1), -hz(tg)), V(sx * gx, Y(tg, 1), hz(tg)), rw, rh * 0.8, rh * 0.2);
    }
    if (type === 'skirt') {
      const yT = Y(1, 1);
      for (const sz of [1, -1]) beam(ridgeMat, V(-o.xTop, yT, sz * o.zTop), V(o.xTop, yT, sz * o.zTop), rw, rh * 0.8, 0);
      for (const sx of [1, -1]) beam(ridgeMat, V(sx * o.xTop, yT, -o.zTop), V(sx * o.xTop, yT, o.zTop), rw, rh * 0.8, 0);
    }
    const rl = type === 'wudian' ? rx : type === 'xieshan' ? gx : type === 'yingshan' ? ex : 0;
    if (rl > 0) {
      beam(ridgeMat, V(-rl, H, 0), V(rl, H, 0), rw * 1.3, rh * 1.8, rh * 0.7);
      if (o.chiwen !== false) for (const sx of [1, -1]) {
        const cw = rh * (big ? 3.2 : 2.4);
        inst(ridgeMat, UB, sx * (rl - cw * 0.15), H + cw * 0.55, 0, cw * 0.55, cw * 1.35, rw * 1.6);
        inst(ridgeMat, UB, sx * (rl - cw * 0.45), H + cw * 1.05, 0, cw * 0.55, cw * 0.35, rw * 1.3, 0, 0, sx * 0.5);
      }
    }
    if (type === 'cuanjian' || o.finial) {
      const fr = Math.max(0.5, size * 0.07);
      cyl(M.gold, 0, H - 0.2, 0, fr * 0.6, fr * 1.2);
      inst(M.gold, US, 0, H + fr * 1.6, 0, fr * 1.6, fr * 2, fr * 1.6);
    }
    // roof figurines 走兽 along the lower hips; count encodes rank
    const nb = o.beasts || 0;
    if (nb && type !== 'yingshan') for (const sx of [1, -1]) for (const sz of [1, -1]) {
      for (let k = 0; k <= nb; k++) {
        const t = 0.03 + k * (0.3 * Math.min(tSide, 0.9)) / (nb + 1), f = FL(t, 1);
        const s = k === 0 ? rh * 0.95 : rh * 0.7;
        inst(k === 0 ? M.ridge : ridgeMat, UB, sx * (hx(t) + f), Y(t, 1) + rh * 0.8 + s * 0.4, sz * (hz(t) + f), s * 0.8, s * 1.2, s * 0.8);
      }
    }
  }, o.y);
  return { top: o.y + H };
}

// round pavilion roof via lathe-like grid
function roundRoof(x, y, z, R, H, tile = 'yellow') {
  const [tileMat] = TILE[tile];
  const nu = 28, nt = 8, P = [], UV = [], Pb = [];
  for (let j = 0; j <= nt; j++) {
    const t = j / nt, r = R * (1 - t), yy = H * (0.26 * t + 0.74 * t * t);
    for (let i = 0; i <= nu; i++) {
      const a = (i / nu) * Math.PI * 2;
      P.push([Math.cos(a) * r, yy, Math.sin(a) * r]); Pb.push([Math.cos(a) * r, yy - 0.25, Math.sin(a) * r]);
      UV.push([(i / nu) * R * 6.28 / 0.5, t * R * 2]);
    }
  }
  pushGeo(tileMat, gridGeo(P, nu, nt, UV, true), x, y, z);
  pushGeo(M.rafter, gridGeo(Pb, nu, nt, UV, false), x, y, z);
  cyl(M.gold, x, y + H - 0.2, z, R * 0.05, R * 0.14);
  inst(M.gold, US, x, y + H + R * 0.14, z, R * 0.16, R * 0.2, R * 0.16);
}

// registries shared by the builders
const STREETLAMPS = [];                 // [x, z, ry, side]
const LM = {}, VIEWS = {};              // landmark boxes and custom camera views
const reg = (id, x, z, w, d, top, y = 0) => (LM[id] = { id, x, z, w, d, top, y });
const EXCL = [];                        // rectangles the procedural city must leave alone
const excl = (x0, z0, x1, z1) => EXCL.push([Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1)]);
const LINE_LABELS = [];                 // non-clickable labels for roads, railways and rivers
const OLDCITY = [], STREETLANTERNS = [], REEDS = [], PARKED = [];
M.whiteDS = std({ color: 0xf1f1ec, roughness: 0.55, side: THREE.DoubleSide });
M.sail = std({ color: 0xe6ebee, roughness: 0.4, metalness: 0.35, emissive: 0x7fd0ff, emissiveIntensity: 0 });
