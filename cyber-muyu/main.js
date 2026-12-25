/* Cyber wooden fish — 3D stage, tap logic and HUD. */
(() => {
'use strict';
const $ = s => document.querySelector(s);
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const root = document.documentElement, canvas = $('#gl'), AU = window.AU;
const MODE = ['zen', 'cyber', 'metal'];
const BANNER = [['禅', 'CHANT'], ['赛博', 'CYBERPUNK'], ['重金属', 'HEAVY METAL']];
const UP1 = 90, UP2 = 210, DOWN1 = 75, DOWN2 = 175, GAUGE_MAX = 360;
const S = { merit: 0, mode: 0, w: [1, 0, 0], taps: [], rate: 0, mean: 0, shown: 0, lastTap: -99, hitAge: 9, pulse: 0, beat: 0, flash: 0, shake: 0, glitch: 0, heart: 0, mal: { x: 1, v: 0 }, sq: { x: 0, v: 0 }, rip: [9, 9, 9, 9], ripI: 0, started: false, px: 0, py: 0, t: 0 };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ---------- renderer ---------- */
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); } catch (e) { $('#fail').style.display = 'flex'; return; }
const hdr = renderer.capabilities.isWebGL2 && (renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float'));
const RT_TYPE = hdr ? THREE.HalfFloatType : THREE.UnsignedByteType;
renderer.setClearColor(0x000000, 1);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 200);
let camDist = 8.4, pr = Math.min(window.devicePixelRatio || 1, 2);

const C = h => new THREE.Color(h);
const PAL = [
  { A: C('#ffbe5c'), B: C('#4fe3c1'), top: C('#03050d'), hor: C('#141d3c'), ground: C('#04060c'), key: C('#fff1d6') },
  { A: C('#19e3ff'), B: C('#ff2fd0'), top: C('#04010d'), hor: C('#360a58'), ground: C('#06030e'), key: C('#d6e8ff') },
  { A: C('#ff5a14'), B: C('#ff0f3c'), top: C('#050101'), hor: C('#220403'), ground: C('#070202'), key: C('#ffd9c2') }
];
const col = { A: C(0), B: C(0), top: C(0), hor: C(0), ground: C(0), key: C(0) };
function mixPal() { for (const k in col) { const c = col[k]; c.setRGB(0, 0, 0); for (let i = 0; i < 3; i++) { const p = PAL[i][k], w = S.w[i]; c.r += p.r * w; c.g += p.g * w; c.b += p.b * w; } } }
mixPal();
const U = { uA: { value: col.A }, uB: { value: col.B }, uTop: { value: col.top }, uHor: { value: col.hor }, uGround: { value: col.ground }, uW: { value: new THREE.Vector3(1, 0, 0) }, uTime: { value: 0 }, uBeat: { value: 0 }, uPulse: { value: 0 }, uHit: { value: 0 }, uHitAge: { value: 9 }, uHitDir: { value: new THREE.Vector3(0.22, 0.78, 0.58).normalize() }, uRip: { value: S.rip }, uPx: { value: 10 }, uScan: { value: 0 } };
const NOISE = `float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}`;

/* ---------- reflections for the lacquer ---------- */
(() => {
  const pm = new THREE.PMREMGenerator(renderer), es = new THREE.Scene();
  es.add(new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 d;void main(){float h=normalize(d).y;vec3 c=mix(vec3(.02,.02,.035),vec3(.10,.11,.16),smoothstep(-.3,1.,h));gl_FragColor=vec4(c,1.);}' })));
  const panel = (x, y, z, w, h, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(k, k, k * 1.1), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); es.add(m); };
  panel(-6, 9, 5, 7, 4, 2.6); panel(8, 5, -2, 3, 8, 2); panel(-9, 2, -4, 2, 9, 1.6); panel(0, 12, -3, 10, 2, 2.2); panel(3, -4, 8, 6, 2, 0.8);
  scene.environment = pm.fromScene(es, 0.03).texture; pm.dispose();
})();

/* ---------- engraved pattern: scales above, circuits below ---------- */
function patternTexture() {
  const W = 2048, H = 1024, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const R = '#ff0000', G = '#00ff00';
  // dharma wheel at the crown
  g.strokeStyle = R; g.lineWidth = 3; for (let i = 0; i < 24; i++) { const x = (i + 0.5) / 24 * W; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 84); g.stroke(); }
  g.lineWidth = 4; [88, 104].forEach(y => { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); });
  // fish scales
  let row = 0; for (let y = 132; y < 372; y += 40, row++) {
    const lat = (0.5 - y / H) * Math.PI, w = 38 / Math.cos(lat), n = Math.round(W / (2 * w)), ww = W / n / 2;
    for (let i = 0; i < n; i++) { const cx = (i + (row % 2) * 0.5) * 2 * ww;
      for (const dx of [0, -W, W]) { g.strokeStyle = R; g.lineWidth = 3.2; g.beginPath(); g.ellipse(cx + dx, y, ww, 38, 0, 0, Math.PI); g.stroke(); g.strokeStyle = '#005000'; g.lineWidth = 2; g.beginPath(); g.ellipse(cx + dx, y, ww * 0.55, 20, 0, 0.3, Math.PI - 0.3); g.stroke(); } }
  }
  // merit band
  g.strokeStyle = R; g.lineWidth = 2.5; [392, 446].forEach(y => { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); });
  g.fillStyle = G; g.font = 'bold 32px "PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans SC",sans-serif'; g.textBaseline = 'middle';
  const unit = '功德+1 ◆ MERIT++ ◆ 功德无量 ◆ 0x6C ◆ '; const uw = g.measureText(unit).width, reps = Math.max(1, Math.round(W / uw)), sx = W / (reps * uw);
  g.save(); g.scale(sx, 1); for (let i = 0; i < reps; i++) g.fillText(unit, i * uw, 420); g.restore();
  // circuits
  for (let i = 0; i < 90; i++) {
    let x = rnd() * W, y = 640 + rnd() * 250; const c = rnd() < 0.7 ? G : R; g.strokeStyle = c; g.fillStyle = c; g.lineWidth = 2.6;
    g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); g.beginPath(); g.moveTo(x, y);
    const segs = 2 + (rnd() * 3 | 0); for (let s = 0; s < segs; s++) { if (s % 2 === 0) x += 40 + rnd() * 150; else { const d = (rnd() < 0.5 ? -1 : 1) * (16 + rnd() * 30); x += Math.abs(d); y += d; } g.lineTo(x, y); }
    g.stroke(); g.beginPath(); g.arc(x, y, 7, 0, 7); g.lineWidth = 2; g.stroke();
  }
  g.strokeStyle = G; g.lineWidth = 3; [612, 920, 944].forEach(y => { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); });
  const t = new THREE.CanvasTexture(cv); t.wrapS = THREE.RepeatWrapping; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); return t;
}

/* ---------- the fish ---------- */
const FISH_HEAD = `uniform vec3 uA;uniform vec3 uB;uniform sampler2D uPat;uniform vec3 uHitDir;uniform float uHitAge,uPulse,uTime,uGrow,uInner,uScan;
varying vec3 vOP;varying vec2 vUv2;
float slitSD(vec3 d){float lon=atan(d.x,d.z);float lat=asin(clamp(d.y,-1.,1.));vec2 p=vec2(lon,lat+0.16-0.10*lon*lon);
float bar=max(abs(p.x)-1.05,abs(p.y)-0.062);float holes=length(vec2(abs(p.x)-1.05,p.y))-0.17;return min(bar,holes);}`;
const FISH_EMIT = `{vec3 dN=normalize(vOP);float ang=acos(clamp(dot(dN,uHitDir),-1.,1.));
float wave=exp(-pow((ang-uHitAge*5.5)/0.17,2.))*exp(-uHitAge*2.4);
float breathe=0.55+0.45*sin(uTime*1.3+vOP.y*3.);
vec3 pat=texture2D(uPat,vUv2).rgb*(1.-uInner);
float glow=0.38*breathe+uPulse*0.45+wave*2.2;
float scan=(1.-smoothstep(0.,0.035,abs(fract(vOP.y*0.5-uTime*0.35)-0.5)))*uScan;
totalEmissiveRadiance+=(uA*pat.r+uB*pat.g)*(glow*1.4+scan*1.6);
totalEmissiveRadiance+=uA*wave*0.45*(1.-uInner)+mix(uA,uB,0.5)*scan*0.12;
float edge=(1.-smoothstep(0.,0.05,sd-uGrow));
totalEmissiveRadiance+=mix(uA,uB,0.5+0.5*sin(atan(vOP.x,vOP.z)*3.+uTime))*edge*edge*(0.75+uPulse*2.6);
totalEmissiveRadiance+=uA*uInner*(0.05+uPulse*0.5);}`;
function lacquer(grow, inner, opts) {
  const m = new THREE.MeshPhysicalMaterial(Object.assign({ color: 0x0b0d15, metalness: 0.55, roughness: 0.27, clearcoat: 1, clearcoatRoughness: 0.12, envMapIntensity: 1.25 }, opts));
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { uA: U.uA, uB: U.uB, uPat: { value: patTex }, uHitDir: U.uHitDir, uHitAge: U.uHitAge, uPulse: U.uPulse, uTime: U.uTime, uScan: U.uScan, uGrow: { value: grow }, uInner: { value: inner } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP;varying vec2 vUv2;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP=position;vUv2=uv;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + FISH_HEAD)
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nfloat sd=slitSD(normalize(vOP));if(sd<uGrow)discard;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + FISH_EMIT);
  };
  return m;
}
const patTex = patternTexture();
const fish = new THREE.Group(); scene.add(fish);
const bodyGeo = new THREE.SphereGeometry(1, 144, 96);
const body = new THREE.Mesh(bodyGeo, lacquer(0, 0, {})); body.scale.set(1.3, 1.02, 1.12); fish.add(body);
const inner = new THREE.Mesh(bodyGeo, lacquer(-0.03, 1, { side: THREE.DoubleSide, color: 0x07080d, roughness: 0.5, clearcoat: 0 })); inner.scale.setScalar(0.93); body.add(inner);
const accents = []; // materials that follow the accent colours
function glowMat(key, k, extra) { const m = new THREE.MeshBasicMaterial(Object.assign({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }, extra)); accents.push({ m, key, k }); return m; }
const core = new THREE.Group(); fish.add(core);
const coreWire = new THREE.Mesh(new THREE.IcosahedronGeometry(0.34, 1), glowMat('A', 1.5, { wireframe: true })); core.add(coreWire);
const coreDot = new THREE.Mesh(new THREE.SphereGeometry(0.15, 20, 14), glowMat('B', 2.2, {})); core.add(coreDot);
// handle
const dark = new THREE.MeshPhysicalMaterial({ color: 0x0b0d15, metalness: 0.55, roughness: 0.27, clearcoat: 1, clearcoatRoughness: 0.12, envMapIntensity: 1.25 });
const handle = new THREE.Group(); handle.position.set(0, 0.9, -0.32); handle.rotation.x = -0.28; fish.add(handle);
handle.add(new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.105, 20, 56, Math.PI), dark));
handle.add(new THREE.Mesh(new THREE.TorusGeometry(0.492, 0.012, 8, 56, Math.PI), glowMat('A', 2.2, {})));
handle.add(new THREE.Mesh(new THREE.TorusGeometry(0.268, 0.01, 8, 56, Math.PI), glowMat('B', 1.8, {})));

// cushion and plinth
const stage = new THREE.Group(); scene.add(stage);
const cushion = new THREE.Mesh(new THREE.SphereGeometry(1, 56, 28), new THREE.MeshPhysicalMaterial({ color: 0x120a20, roughness: 0.8, metalness: 0.05, sheen: 0.5, sheenRoughness: 0.5, sheenColor: new THREE.Color(0x3a2670) })); cushion.scale.set(1.5, 0.34, 1.32); cushion.position.y = -1.05; stage.add(cushion);
const trim = new THREE.Mesh(new THREE.TorusGeometry(1.43, 0.016, 8, 120), glowMat('B', 1.8, {})); trim.rotation.x = Math.PI / 2; trim.scale.set(1.5 / 1.43 * 0.975, 1.32 / 1.43 * 0.975, 1); trim.position.y = -1.0; stage.add(trim);
const plinth = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 2.4, 0.16, 96), new THREE.MeshStandardMaterial({ color: 0x0a0c14, metalness: 0.85, roughness: 0.32, envMapIntensity: 1.1 })); plinth.position.y = -1.44; stage.add(plinth);
[[2.06, 2.1, 'A', 2.2], [1.84, 1.855, 'B', 1.4], [1.66, 1.67, 'A', 1]].forEach(([a, b, k, v]) => { const r = new THREE.Mesh(new THREE.RingGeometry(a, b, 128), glowMat(k, v, { side: THREE.DoubleSide })); r.rotation.x = -Math.PI / 2; r.position.y = -1.355; stage.add(r); });
const plinthEdge = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.014, 8, 128), glowMat('A', 1.6, {})); plinthEdge.rotation.x = Math.PI / 2; plinthEdge.position.y = -1.52; stage.add(plinthEdge);

// mallet
const mallet = new THREE.Group(); scene.add(mallet);
const PIVOT = new THREE.Vector3(2.9, 2.75, 1.7), HIT_LOCAL = new THREE.Vector3(), HEAD_R = 0.2;
{ const d = U.uHitDir.value; HIT_LOCAL.set(d.x * 1.3, d.y * 1.02, d.z * 1.12).addScaledVector(d, HEAD_R * 0.95); }
const LM = PIVOT.distanceTo(HIT_LOCAL);
{ const stickG = new THREE.CylinderGeometry(0.034, 0.05, 2.3, 14); stickG.rotateX(Math.PI / 2); stickG.translate(0, 0, LM - 1.2);
  mallet.add(new THREE.Mesh(stickG, new THREE.MeshPhysicalMaterial({ color: 0x15121c, metalness: 0.7, roughness: 0.3, clearcoat: 1 })));
  const head = new THREE.Mesh(new THREE.SphereGeometry(HEAD_R, 28, 20), new THREE.MeshPhysicalMaterial({ color: 0xb58a4a, metalness: 0.9, roughness: 0.28, envMapIntensity: 1.4 })); head.scale.set(1, 1, 1.3); head.position.z = LM; mallet.add(head);
  [[LM - 0.3, 0.05, 'A'], [LM - 0.42, 0.046, 'B'], [LM - 2.3, 0.06, 'A']].forEach(([z, r, k]) => { const t = new THREE.Mesh(new THREE.TorusGeometry(r, 0.012, 8, 24), glowMat(k, 2.4, {})); t.position.z = z; mallet.add(t); }); }

/* ---------- lights ---------- */
scene.add(new THREE.HemisphereLight(0x8890b0, 0x06060a, 0.35));
const keyL = new THREE.DirectionalLight(0xffffff, 1.5); keyL.position.set(-3, 6, 5); scene.add(keyL);
const rimA = new THREE.PointLight(0xffffff, 60, 0, 2); rimA.position.set(-3.4, 1.8, -2.2); scene.add(rimA);
const rimB = new THREE.PointLight(0xffffff, 50, 0, 2); rimB.position.set(3.6, 0.4, -1.6); scene.add(rimB);
const coreL = new THREE.PointLight(0xffffff, 2, 0, 2); scene.add(coreL);

/* ---------- sky, floor, mandala ---------- */
const sky = new THREE.Mesh(new THREE.SphereGeometry(70, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: U,
  vertexShader: 'varying vec3 vDir;void main(){vDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `uniform vec3 uTop,uHor,uA,uB,uW;uniform float uTime,uBeat;varying vec3 vDir;${NOISE}
void main(){vec3 d=normalize(vDir);float h=clamp(d.y,0.,1.);vec3 c=mix(uHor*1.5,uTop,pow(h,.5));
float az=atan(d.x,-d.z);vec2 sp=vec2(az*44.,d.y*70.);vec2 id=floor(sp);float st=step(.982,hash(id));float tw=.5+.5*sin(uTime*(1.+hash(id+3.)*3.)+hash(id)*40.);
c+=(uW.x*vec3(1.,.9,.72)+uW.y*mix(uA,uB,hash(id+7.))*.8)*st*tw*(1.-smoothstep(0.,.5,length(fract(sp)-.5)))*step(.04,d.y);
float cid=floor(az*70.);float tall=hash(vec2(cid,2.))*.16+.015;float tower=step(.45,hash(vec2(cid,1.)))*step(d.y,tall)*step(0.,d.y);
float win=step(.5,hash(vec2(cid,floor(d.y*260.))));c+=uW.y*mix(uA,uB,hash(vec2(cid,5.)))*tower*(.12+.5*win);
float fl=noise(vec2(az*3.,d.y*5.-uTime*.7));c+=uW.z*mix(uB,uA,fl)*pow(fl,3.)*exp(-h*5.5)*(.55+uBeat*.9);
gl_FragColor=vec4(c,1.);}` })); sky.renderOrder = -2; sky.frustumCulled = false; scene.add(sky);

const floor = new THREE.Mesh(new THREE.PlaneGeometry(140, 140), new THREE.ShaderMaterial({ uniforms: U,
  vertexShader: 'varying vec2 vP;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xz;gl_Position=projectionMatrix*viewMatrix*w;}',
  fragmentShader: `uniform vec3 uA,uB,uHor,uGround,uW;uniform float uTime,uBeat,uRip[4];varying vec2 vP;${NOISE}
float gridLine(float x){float f=abs(fract(x)-.5);float w=fwidth(x);return smoothstep(.475-w,.495,f)/(1.+w*10.);}
void main(){float d=length(vP);float fog=1.-exp(-d*.032);vec3 c=uGround;
float rip=0.;for(int i=0;i<4;i++){float a=uRip[i];rip+=exp(-pow((d-2.3-a*4.5)/(.10+a*.09),2.))*exp(-a*1.4);}
float rings=smoothstep(.46,.5,abs(fract(d*.55-uTime*.07)-.5))*(1.-smoothstep(2.4,16.,d));
vec3 zen=uA*(rings*.07+.06*exp(-d*.22));
vec2 g=vP*.55;g.y+=uTime*1.7;vec3 cyb=(uA*gridLine(g.x)+uB*gridLine(g.y))*(.4+uBeat*.6);
vec2 dir=vP/max(d,.001);float n=noise(dir*6.+20.)*(.45+.55*noise(vec2(d*.6-uTime*2.2,(dir.x-dir.y)*3.)));
vec3 met=mix(uB,uA,n)*pow(n,2.6)*(.3+uBeat*.9)*smoothstep(1.8,4.5,d)+uB*.02;
c+=zen*uW.x+cyb*uW.y+met*uW.z+mix(uA,uB,.3)*rip*.6;c=mix(c,uHor*1.5,fog);gl_FragColor=vec4(c,1.);}` }));
floor.rotation.x = -Math.PI / 2; floor.position.y = -1.52; scene.add(floor);

const mandala = new THREE.Mesh(new THREE.PlaneGeometry(10.5, 10.5), new THREE.ShaderMaterial({ uniforms: U, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `uniform vec3 uA,uB,uW;uniform float uTime,uBeat,uHit;varying vec2 vUv;
#define TAU 6.28318530718
float ring(float r,float r0,float w){return 1.-smoothstep(0.,w,abs(r-r0));}
float ngon(float a,float r,float n){float s=TAU/n;return cos(floor(.5+a/s)*s-a)*r;}
void main(){vec2 p=(vUv-.5)*2.;float r=length(p);float a=atan(p.y,p.x);float spin=uTime*(.05*uW.x+.3*uW.y+.7*uW.z);
vec3 c=uA*(ring(r,.9,.006)+ring(r,.865,.003));
float tk=smoothstep(.40,.47,abs(fract((a+spin)/TAU*72.)-.5))*step(.8,r)*step(r,.845);c+=uA*tk*.7;
float p1=.52+.13*pow(abs(cos((a-spin*.5)*4.)),.6);float p2=.36+.10*pow(abs(cos((a+spin*.5)*4.+.785)),.6);
vec3 zen=uA*(ring(r,p1,.006)+ring(r,p2,.005)*.8)+uB*ring(r,.23,.004)+uA*exp(-r*r*5.)*.12;
float a2=a+spin;float a3=a-spin*1.3;
vec3 cyb=uA*ring(ngon(a2,r,6.),.6,.006)+uB*ring(ngon(a3,r,3.),.3,.006)+uB*ring(r,.74,.012)*step(.5,fract((a-spin*2.)/TAU*6.))+uA*ring(r,.46,.005)*step(.3,fract((a+spin*3.)/TAU*24.))+uB*exp(-r*r*6.)*.1;
float st=.44+(.2+.22*uBeat)*pow(abs(sin((a+spin)*5.)),6.);float st2=.3+.12*pow(abs(sin((a-spin*1.5)*8.)),3.);
float rays=pow(abs(sin(a*20.+sin(uTime*3.)*.5)),30.)*(1.-smoothstep(.5,.85,r))*smoothstep(.3,.6,r)*(.12+uBeat*.7);
vec3 met=uA*(ring(r,st,.009)*1.3+rays)+uB*ring(r,st2,.007)+uB*exp(-r*r*4.)*(.12+uBeat*.4);
c+=zen*uW.x+cyb*uW.y+met*uW.z;c*=(1.+uHit*.9)*(1.-smoothstep(.93,1.,r));gl_FragColor=vec4(c*0.62,1.);}` }));
mandala.position.set(0, 1.15, -3.6); mandala.renderOrder = -1; scene.add(mandala);

/* ---------- drifting particles: incense, data rain, embers ---------- */
function particles(n, motion, frag, wIndex) {
  const g = new THREE.BufferGeometry(), a = new Float32Array(n * 4), p = new Float32Array(n * 3);
  for (let i = 0; i < n * 4; i++) a[i] = Math.random();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(a, 4));
  const u = Object.assign({ uK: { value: 0 } }, U);
  const m = new THREE.ShaderMaterial({ uniforms: u, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    vertexShader: `attribute vec4 aSeed;uniform float uTime,uPx,uK,uBeat;varying float vA;varying float vS;varying float vH;
void main(){vec3 p;float size;float alpha=1.;float h=0.;${motion}
vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=size*uPx/max(.5,-mv.z);vA=alpha*uK;vS=aSeed.w;vH=h;}`,
    fragmentShader: `uniform vec3 uA,uB;varying float vA;varying float vS;varying float vH;void main(){vec2 q=gl_PointCoord-.5;${frag}}` });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.userData.w = wIndex; scene.add(pts); return pts;
}
const P = [
  particles(520, `float ang=aSeed.x*6.283+uTime*.04*(aSeed.w-.5);float rad=1.3+aSeed.y*6.5;h=fract(aSeed.z+uTime*(.012+.022*aSeed.w));
p=vec3(cos(ang)*rad+sin(uTime*.4+aSeed.w*20.)*.18,-1.4+h*7.,sin(ang)*rad-1.);size=5.+11.*aSeed.w;alpha=sin(h*3.14159)*(.45+.4*sin(uTime*(1.+aSeed.x*2.)+aSeed.y*30.));`,
    `float a=(1.-smoothstep(0.,.5,length(q)));gl_FragColor=vec4(mix(uA,uB,step(.8,vS))*a*a*vA*1.6,1.);`, 0),
  particles(700, `h=fract(aSeed.z+uTime*(.3+.55*aSeed.w));p=vec3((aSeed.x-.5)*20.,7.5-h*9.5,-7.+aSeed.y*9.);size=30.+34.*aSeed.w;alpha=.8;`,
    `float a=(1.-smoothstep(0.,.07,abs(q.x)))*pow(clamp(gl_PointCoord.y,0.,1.),2.5);gl_FragColor=vec4(mix(uA,uB,step(.55,vS))*a*vA*1.8,1.);`, 1),
  particles(640, `float ang=aSeed.x*6.283;float rad=.9+aSeed.y*6.;h=fract(aSeed.z+uTime*(.2+.32*aSeed.w));
p=vec3(cos(ang)*rad+sin(h*9.+aSeed.w*30.)*.4,-1.5+h*7.5,sin(ang)*rad-1.);size=(5.+10.*aSeed.w)*(1.-h*.7);alpha=(1.-h)*(.6+.4*sin(uTime*18.*aSeed.x+aSeed.y*9.));`,
    `float a=(1.-smoothstep(0.,.5,length(q)));gl_FragColor=vec4(mix(vec3(1.,.85,.5),mix(uA,uB,vS),vH*1.4)*a*a*vA*2.4,1.);`, 2)
];

/* ---------- sparks and shock rings on each knock ---------- */
const NS = 220, sp = { pos: new Float32Array(NS * 3), vel: new Float32Array(NS * 3), life: new Float32Array(NS), i: 0 };
const spGeo = new THREE.BufferGeometry(); spGeo.setAttribute('position', new THREE.BufferAttribute(sp.pos, 3)); spGeo.setAttribute('aLife', new THREE.BufferAttribute(sp.life, 1));
const sparks = new THREE.Points(spGeo, new THREE.ShaderMaterial({ uniforms: U, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  vertexShader: 'attribute float aLife;uniform float uPx;varying float vL;void main(){vL=aLife;vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;gl_PointSize=(3.+9.*aLife)*uPx/max(.5,-mv.z)*step(.001,aLife);}',
  fragmentShader: 'uniform vec3 uA,uB;varying float vL;void main(){float a=(1.-smoothstep(0.,.5,length(gl_PointCoord-.5)));gl_FragColor=vec4(mix(uB,mix(uA,vec3(1.),.5),vL)*a*vL*3.,1.);}' })); sparks.frustumCulled = false; scene.add(sparks);
const rings = []; for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(new THREE.RingGeometry(0.97, 1, 96), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, opacity: 0 })); m.rotation.x = -Math.PI / 2; m.userData.age = 9; scene.add(m); rings.push(m); }
let ringI = 0;
const hitWorld = new THREE.Vector3(), tmpV = new THREE.Vector3(), tmpV2 = new THREE.Vector3();
function burst(power) {
  const n = Math.round((S.mode === 0 ? 9 : S.mode === 1 ? 14 : 22) * power), speed = [1.6, 3, 4.6][S.mode];
  for (let k = 0; k < n; k++) { const i = sp.i = (sp.i + 1) % NS, a = Math.random() * 6.283, e = Math.random() * 1.2, v = speed * (0.4 + Math.random() * 0.8);
    sp.pos[i * 3] = hitWorld.x; sp.pos[i * 3 + 1] = hitWorld.y; sp.pos[i * 3 + 2] = hitWorld.z;
    sp.vel[i * 3] = Math.cos(a) * Math.cos(e) * v; sp.vel[i * 3 + 1] = Math.sin(e) * v + 0.6; sp.vel[i * 3 + 2] = Math.sin(a) * Math.cos(e) * v; sp.life[i] = 1; }
  const r = rings[ringI = (ringI + 1) % rings.length]; r.userData.age = 0; r.userData.big = power > 1.5;
}

/* ---------- bloom and final grade ---------- */
const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), fsGeo = new THREE.BufferGeometry(); fsGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
const fsMesh = new THREE.Mesh(fsGeo, null); fsMesh.frustumCulled = false; const fsScene = new THREE.Scene(); fsScene.add(fsMesh);
const FSV = 'varying vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}';
const pass = (frag, uniforms) => new THREE.ShaderMaterial({ vertexShader: FSV, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false });
function run(mat, target) { fsMesh.material = mat; renderer.setRenderTarget(target); renderer.render(fsScene, fsCam); }
const rtScene = new THREE.WebGLRenderTarget(4, 4, { type: RT_TYPE, samples: renderer.capabilities.isWebGL2 ? 4 : 0, depthBuffer: true });
const levels = [0, 1, 2, 3].map(() => ({ a: new THREE.WebGLRenderTarget(2, 2, { type: RT_TYPE, depthBuffer: false }), b: new THREE.WebGLRenderTarget(2, 2, { type: RT_TYPE, depthBuffer: false }) }));
const brightM = pass('uniform sampler2D t;varying vec2 vUv;void main(){vec3 c=clamp(texture2D(t,vUv).rgb,vec3(0.),vec3(10.));float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(.7,1.5,l),1.);}', { t: { value: null } });
const blurM = pass('uniform sampler2D t;uniform vec2 dir;varying vec2 vUv;void main(){vec4 s=texture2D(t,vUv)*.227027;s+=(texture2D(t,vUv+dir*1.3846)+texture2D(t,vUv-dir*1.3846))*.316216;s+=(texture2D(t,vUv+dir*3.2308)+texture2D(t,vUv-dir*3.2308))*.07027;gl_FragColor=s;}', { t: { value: null }, dir: { value: new THREE.Vector2() } });
const FU = { tScene: { value: null }, tB0: { value: null }, tB1: { value: null }, tB2: { value: null }, tB3: { value: null }, uTime: U.uTime, uCA: { value: 0 }, uScan: { value: 0 }, uGlitch: { value: 0 }, uFlash: { value: 0 }, uBloom: { value: 0.5 }, uShake: { value: new THREE.Vector2() }, uRes: { value: new THREE.Vector2(1, 1) }, uFlashCol: { value: col.A } };
const finalM = pass(`uniform sampler2D tScene,tB0,tB1,tB2,tB3;uniform float uTime,uCA,uScan,uGlitch,uFlash,uBloom;uniform vec2 uShake,uRes;uniform vec3 uFlashCol;varying vec2 vUv;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){vec2 uv=vUv+uShake;float row=floor(uv.y*46.);float gs=step(.9,hash(vec2(row,floor(uTime*24.))));uv.x+=gs*uGlitch*.03*(hash(vec2(row,7.))-.5)*2.;
vec2 cc=uv-.5;float r2=dot(cc,cc);vec2 off=cc*uCA*(.5+r2*3.);
vec3 s;s.r=texture2D(tScene,uv+off).r;s.g=texture2D(tScene,uv).g;s.b=texture2D(tScene,uv-off).b;
vec3 b=texture2D(tB0,uv).rgb*.9+texture2D(tB1,uv).rgb+texture2D(tB2,uv).rgb*1.1+texture2D(tB3,uv).rgb*1.2;
vec3 c=s+b*uBloom;c+=uFlashCol*uFlash*(.2+r2*1.4);c=aces(c*1.05);
c*=1.-uScan*.13*(.5+.5*sin(uv.y*uRes.y*1.5708));c*=mix(.55,1.,(1.-smoothstep(.3,.95,length(cc))));
c+=(hash(uv*uRes+fract(uTime)*91.)-.5)*.022;gl_FragColor=vec4(pow(max(c,0.),vec3(1./2.2)),1.);}`, FU);

/* ---------- HUD ---------- */
const elCount = $('#count'), elSub = $('#sub'), elBpm = $('#bpm'), elMark = $('#mark'), elHeart = $('#heart'), elPops = $('#pops'), elBanner = $('#banner'), elHint = $('#hint'), elSnd = $('#snd');
const chips = [...document.querySelectorAll('#modes span')], zones = [...document.querySelectorAll('#gauge i')];
const ecg = $('#ecg'), eg = ecg.getContext('2d');
function showMerit() { elCount.textContent = S.merit.toLocaleString('en-US'); elSub.textContent = 'next blessing at ' + ((Math.floor(S.merit / 108) + 1) * 108).toLocaleString('en-US'); }
function banner(cn, en) { $('#bcn').textContent = cn; $('#ben').textContent = en; elBanner.classList.remove('go'); void elBanner.offsetWidth; elBanner.classList.add('go'); }
function pop(x, y, big) {
  const el = document.createElement('span'); el.className = 'pop ' + (big ? 'big' : MODE[S.mode]);
  el.innerHTML = big ? '<small>功德圆满</small>Merit ' + S.merit.toLocaleString('en-US') : '<small>功德</small>Merit +1';
  el.style.left = x + 'px'; el.style.top = y + 'px'; el.style.setProperty('--dx', ((Math.random() - 0.5) * 130 | 0) + 'px'); el.style.setProperty('--r', ((Math.random() - 0.5) * 18 | 0) + 'deg');
  elPops.appendChild(el); el.addEventListener('animationend', () => el.remove()); while (elPops.childElementCount > 36) elPops.firstChild.remove();
}
function save() { try { localStorage.setItem('cyber-muyu-merit', String(S.merit)); } catch (e) {} }
function pqrst(x) { if (x < -0.05 || x > 0.4) return 0; const g = (m, w, a) => a * Math.exp(-((x - m) * (x - m)) / (2 * w * w)); return g(-0.02, 0.012, -0.14) + g(0.012, 0.011, 1) + g(0.045, 0.014, -0.26) + g(0.2, 0.045, 0.2); }
function drawEcg(now) {
  const w = ecg.width, h = ecg.height; if (!w) return; eg.clearRect(0, 0, w, h);
  const cs = getComputedStyle(root), a = cs.getPropertyValue('--a').trim() || '#fff', span = 3.4, base = h * 0.7, amp = h * 0.6;
  eg.lineWidth = Math.max(1.5, h / 26); eg.lineJoin = 'round'; eg.strokeStyle = a; eg.shadowColor = a; eg.shadowBlur = h / 5; eg.beginPath();
  const taps = S.taps, n = Math.min(w, 420);
  for (let i = 0; i <= n; i++) { const tt = now - span * (1 - i / n); let v = Math.sin(tt * 7) * 0.012; for (let k = taps.length - 1; k >= 0; k--) { const d = tt - taps[k]; if (d > 0.45) break; v += pqrst(d); } const x = i / n * w, y = base - clamp(v, -0.4, 1.15) * amp; if (i) eg.lineTo(x, y); else eg.moveTo(x, y); }
  eg.stroke(); eg.shadowBlur = 0; eg.fillStyle = '#fff'; eg.beginPath(); eg.arc(w - 3, base - clamp(pqrst(now - (taps[taps.length - 1] || -9)), -0.4, 1.15) * amp, eg.lineWidth * 1.2, 0, 7); eg.fill();
}

/* ---------- mode and tap logic ---------- */
function setMode(m, quiet) {
  if (m === S.mode) return; S.mode = m; root.dataset.mode = MODE[m];
  chips.forEach((c, i) => c.classList.toggle('on', i === m)); zones.forEach((z, i) => z.classList.toggle('on', i === m));
  AU.setMode(m); S.flash = reduce ? 0.25 : 1; S.glitch = m === 1 ? 1 : 0.4; if (!quiet) banner(BANNER[m][0], BANNER[m][1]);
}
function tap(x, y) {
  const now = performance.now() / 1000;
  AU.init();
  if (!S.started) { S.started = true; elHint.classList.add('gone'); }
  S.taps.push(now); if (S.taps.length > 40) S.taps.shift();
  const iv = []; for (let i = S.taps.length - 1; i > 0 && iv.length < 3; i--) { const d = S.taps[i] - S.taps[i - 1]; if (d > 1.5) break; iv.push(d); }
  const mean = iv.length ? iv.reduce((a, b) => a + b) / iv.length : 0, rate = mean ? 60 / mean : 0;
  S.rate = rate; S.mean = mean; S.lastTap = now;
  let m = S.mode;
  if (iv.length >= 2 && rate >= UP2) m = 2;
  else if (m === 2) { if (rate < DOWN2) m = rate >= DOWN1 ? 1 : 0; }
  else if (m === 1) { if (rate < DOWN1) m = 0; }
  else if (iv.length >= 2 && rate >= UP1) m = 1;
  AU.tempoTarget[1] = clamp(108 + (rate - UP1) * 0.26, 108, 140); AU.tempoTarget[2] = clamp(170 + (rate - UP2) * 0.2, 168, 212);
  setMode(m);
  S.merit++; showMerit(); save();
  const milestone = S.merit % 108 === 0;
  if (x == null) { tmpV.copy(hitWorld).project(camera); x = (tmpV.x * 0.5 + 0.5) * canvas.clientWidth; y = (-tmpV.y * 0.5 + 0.5) * canvas.clientHeight - 20; }
  pop(x + (Math.random() - 0.5) * 30, y - 10, false);
  if (milestone) { pop(canvas.clientWidth / 2, canvas.clientHeight * 0.42, true); banner('功德圆满', S.merit.toLocaleString('en-US') + ' MERITS'); AU.gong(); S.flash = reduce ? 0.3 : 1.2; }
  S.hitAge = 0; S.pulse = 1; S.heart = 1; S.mal.x = 0; S.mal.v = 7; S.sq.x = 1; S.sq.v = 0; S.shake = Math.max(S.shake, [0.15, 0.3, 0.7][S.mode]);
  S.rip[S.ripI = (S.ripI + 1) % 4] = 0; burst(milestone ? 3 : 1);
  AU.tapSound(S.mode);
  elCount.style.transform = 'scale(1.06)'; requestAnimationFrame(() => { elCount.style.transition = 'transform .18s'; elCount.style.transform = 'scale(1)'; });
}
canvas.addEventListener('pointerdown', e => { if (e.button && e.pointerType === 'mouse') return; const r = canvas.getBoundingClientRect(); tap(e.clientX - r.left, e.clientY - r.top); e.preventDefault(); });
['pointerup', 'touchend', 'click', 'keyup'].forEach(ev => window.addEventListener(ev, () => { if (S.started) AU.resume(); }, { passive: true }));
window.addEventListener('keydown', e => { if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return; if (e.target === elSnd && (e.code === 'Space' || e.code === 'Enter')) return; if (e.code === 'Space' || e.code === 'Enter' || /^Key[A-Z]$/.test(e.code)) { e.preventDefault(); tap(null, null); } });
window.addEventListener('pointermove', e => { S.px = e.clientX / window.innerWidth - 0.5; S.py = e.clientY / window.innerHeight - 0.5; }, { passive: true });
elSnd.addEventListener('click', () => { const m = !AU.muted; AU.setMuted(m); elSnd.textContent = m ? 'Sound off' : 'Sound on'; elSnd.setAttribute('aria-pressed', String(!m)); try { localStorage.setItem('cyber-muyu-mute', m ? '1' : '0'); } catch (e) {} elSnd.blur(); });

/* ---------- size ---------- */
function resize() {
  const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
  renderer.setPixelRatio(pr); renderer.setSize(w, h, false);
  const W = Math.max(4, Math.floor(w * pr)), H = Math.max(4, Math.floor(h * pr));
  rtScene.setSize(W, H); levels.forEach((L, i) => { const s = 2 << i, lw = Math.max(2, W / s | 0), lh = Math.max(2, H / s | 0); L.a.setSize(lw, lh); L.b.setSize(lw, lh); });
  camera.aspect = w / h; camDist = Math.max(8.2, 8.8 / camera.aspect); camera.updateProjectionMatrix();
  U.uPx.value = H * 0.012; FU.uRes.value.set(W, H);
  const er = ecg.getBoundingClientRect(), d = Math.min(window.devicePixelRatio || 1, 2); ecg.width = Math.max(1, er.width * d | 0); ecg.height = Math.max(1, er.height * d | 0);
}
new ResizeObserver(resize).observe(canvas); window.addEventListener('resize', resize);

/* ---------- frame ---------- */
const spring = (s, target, k, c, dt) => { s.v += (-k * (s.x - target) - c * s.v) * dt; s.x += s.v * dt; };
let slow = 0, frames = 0;
function step(dt, now) {
  S.t += dt; const t = S.t;
  if (S.mode !== 0 && now - S.lastTap > 1.25) setMode(0);
  for (let i = 0; i < 3; i++) S.w[i] += ((i === S.mode ? 1 : 0) - S.w[i]) * Math.min(1, dt * 9);
  mixPal(); U.uW.value.set(S.w[0], S.w[1], S.w[2]);
  // events from the music clock
  if (AU.ready) { const at = AU.now(), v = AU.vis; let j = 0; for (let i = 0; i < v.length; i++) { const e = v[i]; if (e.t <= at) { if (at - e.t < 0.2) { if (e.k === 'kick') { S.beat = Math.max(S.beat, e.v); if (S.mode === 2) S.shake = Math.max(S.shake, 0.35 * e.v); } else if (e.k === 'snare') { if (S.mode === 2 && !reduce) S.flash = Math.max(S.flash, 0.14 * e.v); S.glitch = Math.max(S.glitch, S.mode === 1 ? 0.8 : 0); } else if (e.k === 'crash') { S.flash = Math.max(S.flash, reduce ? 0.15 : 0.5); } else if (e.k === 'bowl') { S.rip[S.ripI = (S.ripI + 1) % 4] = 0; S.pulse = Math.max(S.pulse, 0.5 * e.v); } else if (e.k === 'om') S.beat = Math.max(S.beat, 0.35); } } else v[j++] = e; } v.length = j; }
  const decay = (v, r) => v * Math.exp(-dt * r);
  S.beat = decay(S.beat, S.mode === 0 ? 1.6 : 9); S.pulse = decay(S.pulse, 5); S.flash = decay(S.flash, 7); S.shake = decay(S.shake, 9); S.glitch = decay(S.glitch, 6); S.heart = decay(S.heart, 7);
  S.hitAge += dt; for (let i = 0; i < 4; i++) S.rip[i] += dt;
  spring(S.mal, 1, 260, 19, dt); spring(S.sq, 0, 420, 16, dt);
  U.uTime.value = t; U.uBeat.value = S.beat; U.uPulse.value = S.pulse; U.uHit.value = S.pulse; U.uHitAge.value = S.hitAge; U.uScan.value = S.w[1];
  // fish
  const sq = S.sq.x; fish.rotation.y = -0.2 + Math.sin(t * 0.4) * 0.12 + S.px * 0.25; fish.rotation.z = Math.sin(t * 0.7) * 0.015;
  fish.position.y = Math.sin(t * 0.9) * 0.03 - sq * 0.06; fish.scale.set(1 + sq * 0.035, 1 - sq * 0.07, 1 + sq * 0.035);
  core.rotation.y = t * (0.4 + S.w[1] * 1.2 + S.w[2] * 3); core.rotation.x = t * 0.27; core.scale.setScalar(1 + S.pulse * 0.5 + S.beat * 0.25);
  fish.updateMatrixWorld(); hitWorld.copy(HIT_LOCAL); fish.localToWorld(hitWorld);
  tmpV2.copy(hitWorld).add(tmpV.set(0.55, 1.05, 0.2)); tmpV.copy(hitWorld).lerp(tmpV2, S.mal.x);
  mallet.position.copy(PIVOT); mallet.position.y += Math.sin(t * 1.1) * 0.04; mallet.lookAt(tmpV);
  // colours
  for (const a of accents) { const c = col[a.key], k = a.k * (1 + S.pulse * 0.45); a.m.color.setRGB(c.r * k, c.g * k, c.b * k); }
  keyL.color.copy(col.key); keyL.intensity = 1.5 + S.flash * 2; rimA.color.copy(col.A); rimB.color.copy(col.B); rimA.intensity = 60 * (1 + S.beat * 0.8); rimB.intensity = 50 * (1 + S.beat * 0.8);
  coreL.color.copy(col.A); coreL.intensity = 2 + S.pulse * 14;
  P.forEach(p => { p.material.uniforms.uK.value = S.w[p.userData.w]; p.visible = S.w[p.userData.w] > 0.01; });
  // sparks
  for (let i = 0; i < NS; i++) { if (sp.life[i] <= 0) continue; sp.life[i] = Math.max(0, sp.life[i] - dt * 1.9); sp.vel[i * 3 + 1] -= 5.5 * dt; for (let k = 0; k < 3; k++) sp.pos[i * 3 + k] += sp.vel[i * 3 + k] * dt; }
  spGeo.attributes.position.needsUpdate = true; spGeo.attributes.aLife.needsUpdate = true;
  for (const r of rings) { const a = r.userData.age += dt, life = r.userData.big ? 1.4 : 0.7; if (a > life) { r.visible = false; continue; } r.visible = true; const k = a / life, s = 1.5 + k * (r.userData.big ? 7 : 3.2); r.scale.set(s, s, 1); r.position.y = -0.25; const c = col.A, o = (1 - k) * (1 - k) * 1.1; r.material.color.setRGB(c.r * o, c.g * o, c.b * o); r.material.opacity = 1; }
  // camera
  const sh = reduce ? 0 : S.shake, yaw = Math.sin(t * 0.13) * 0.09 + S.px * 0.22, lift = 1.35 - S.py * 0.5;
  camera.position.set(Math.sin(yaw) * camDist + (Math.random() - 0.5) * sh * 0.08, lift + (Math.random() - 0.5) * sh * 0.08, Math.cos(yaw) * camDist - S.beat * (S.mode ? 0.12 : 0));
  camera.lookAt(0, 0.28, 0); camera.rotation.z += (Math.random() - 0.5) * sh * 0.012;
  FU.uCA.value = 0.0012 + S.w[1] * 0.004 + S.w[2] * 0.003 + S.pulse * 0.004 + S.glitch * 0.004; FU.uScan.value = S.w[1]; FU.uGlitch.value = reduce ? 0 : S.glitch * (S.w[1] + S.w[2] * 0.5);
  FU.uFlash.value = S.flash; FU.uBloom.value = 0.3 + S.w[1] * 0.06 + S.w[2] * 0.1 + S.pulse * 0.08; FU.uShake.value.set((Math.random() - 0.5) * sh * 0.006, (Math.random() - 0.5) * sh * 0.006);
  // HUD
  const since = now - S.lastTap; let target = 0; if (S.rate > 0) target = since < S.mean * 1.6 + 0.05 ? S.rate : Math.min(S.rate, since < 3 ? 60 / since : 0);
  S.shown += (target - S.shown) * Math.min(1, dt * 10); const bpm = Math.round(S.shown); if (elBpm._v !== bpm) { elBpm._v = bpm; elBpm.textContent = bpm; }
  elMark.style.left = (clamp(S.shown / GAUGE_MAX, 0, 1) * 100).toFixed(2) + '%'; elHeart.style.transform = 'scale(' + (1 + S.heart * 0.45).toFixed(3) + ')';
  drawEcg(now);
}
function render() {
  renderer.setRenderTarget(rtScene); renderer.render(scene, camera);
  brightM.uniforms.t.value = rtScene.texture; run(brightM, levels[0].a);
  for (let i = 0; i < 4; i++) { const L = levels[i], src = i === 0 ? L.a : levels[i - 1].a;
    blurM.uniforms.t.value = src.texture; blurM.uniforms.dir.value.set(1 / src.width, 0); run(blurM, L.b);
    blurM.uniforms.t.value = L.b.texture; blurM.uniforms.dir.value.set(0, 1 / L.b.height); run(blurM, L.a); }
  FU.tScene.value = rtScene.texture; FU.tB0.value = levels[0].a.texture; FU.tB1.value = levels[1].a.texture; FU.tB2.value = levels[2].a.texture; FU.tB3.value = levels[3].a.texture;
  run(finalM, null);
}
let last = performance.now() / 1000;
function loop(ms) {
  const now = ms / 1000, raw = now - last; last = now; step(Math.min(0.05, Math.max(0, raw)), now); render();
  // drop resolution if the device cannot keep up
  if (raw < 0.2) { slow += raw > 0.027 ? 1 : 0; if (++frames >= 90) { if (slow > 60 && pr > 0.8) { pr = Math.max(0.75, pr - 0.3); resize(); } slow = 0; frames = 0; } }
  requestAnimationFrame(loop);
}

/* ---------- start ---------- */
function start(data) {
  let m = 0; try { m = parseInt(localStorage.getItem('cyber-muyu-merit') || '0', 10) || 0; if (localStorage.getItem('cyber-muyu-mute') === '1') { AU.muted = true; elSnd.textContent = 'Sound off'; elSnd.setAttribute('aria-pressed', 'false'); } } catch (e) {}
  S.merit = Math.max(m, (data && data.merit) || 0); showMerit(); resize(); requestAnimationFrame(loop);
}
window.claude?.hot?.snapshot?.(() => ({ merit: S.merit }));
if (window.claude?.hot?.ready) window.claude.hot.ready(start); else start(window.claude?.hot?.data ?? {});

/* test hooks */
window.MUYU = { S, AU, tap, setMode, scene, P, sparks, rings, mandala, FU, step(dt) { const now = performance.now() / 1000; step(dt || 0.016, now); render(); }, shot(dt) { this.step(dt); return canvas.toDataURL('image/jpeg', 0.8); } };
})();
