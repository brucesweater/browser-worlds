/* ============================== 4. CORE (renderer) & WORLD BAKE ==============================
   The whole landscape is generated on the GPU at start-up from analytic shapes + integer-hash noise:
   height → normals / AO / curvature → land-use masks → noise tiles.  Heights are read back once so
   the CPU can do collision, object placement, lava flow and the Diamond-Fuji search. */
const R = { renderer: null, gl: null, canvas: null, HLIN: false, ok: true };
const fsGeo = new THREE.BufferGeometry();
fsGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
const fsScene = new THREE.Scene(), fsCam = new THREE.Camera();
const fsMesh = new THREE.Mesh(fsGeo, new THREE.MeshBasicMaterial()); fsMesh.frustumCulled = false; fsScene.add(fsMesh);
/** run a full-screen shader into a render target (null = canvas) */
function fsPass(mat, target) { fsMesh.material = mat; R.renderer.setRenderTarget(target || null); R.renderer.render(fsScene, fsCam); }
function fsMat(frag, uniforms, opts) {
  return new THREE.ShaderMaterial(Object.assign({ vertexShader: FS_VERT, fragmentShader: frag, uniforms: uniforms, depthTest: false, depthWrite: false }, opts || {}));
}
function makeRT(w, h, o) {
  o = o || {};
  const rt = new THREE.WebGLRenderTarget(w, h, {
    format: o.format || THREE.RGBAFormat, type: o.type || THREE.UnsignedByteType,
    minFilter: o.min || THREE.LinearFilter, magFilter: o.mag || THREE.LinearFilter,
    wrapS: o.wrapS || THREE.ClampToEdgeWrapping, wrapT: o.wrapT || THREE.ClampToEdgeWrapping,
    depthBuffer: !!o.depth, stencilBuffer: false, generateMipmaps: !!o.mips
  });
  rt.texture.generateMipmaps = !!o.mips;
  return rt;
}

function initCore(canvas) {
  R.canvas = canvas;
  const renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false, depth: false });
  R.renderer = renderer; R.gl = renderer.getContext();
  if (!renderer.capabilities.isWebGL2 || !R.gl.getExtension('EXT_color_buffer_float')) { R.ok = false; return false; }
  R.HLIN = !!R.gl.getExtension('OES_texture_float_linear');
  GLSL.defs = R.HLIN ? '#define HLIN\n' : '';
  renderer.autoClear = false; renderer.setClearColor(0x000000, 1);
  renderer.debug.checkShaderErrors = true;
  return true;
}

/* ---- world height function (GLSL).  Everything is in metres; geography comes from CONFIG.geo ---- */
GLSL.world = /* glsl */`
#define NR 24
#define NC 24
uniform vec4 uLk[6]; uniform vec4 uLkP[6];          // lake capsules a.xz,b.xz / radius, level, depth
uniform vec4 uRg[NR]; uniform vec4 uRgP[NR];        // mountain range segments / half-width, height
uniform vec4 uCn[NC];                               // parasitic cones x,z,radius,height
uniform vec3 uPk[8];                                // rim peaks: azimuth, height, width (rad)
uniform vec4 uHo[3]; uniform vec3 uHoD;             // Hoei craters x,z,radius,floor / wall rise
uniform vec4 uHz; uniform vec4 uKm; uniform vec4 uAo; uniform vec4 uAo2; uniform vec4 uHk;
uniform float uOsAz, uPeakFix; uniform int uOct;
float sdSeg(vec2 p,vec2 a,vec2 b){ vec2 pa=p-a, ba=b-a; float h=sat(dot(pa,ba)/max(dot(ba,ba),1e-3)); return length(pa-ba*h); }
float smin(float a,float b,float k){ float h=sat(0.5+0.5*(b-a)/k); return mix(b,a,h)-k*h*(1.0-h); }
float smax(float a,float b,float k){ return -smin(-a,-b,k); }
float angd(float a,float b){ float d=a-b; return atan(sin(d),cos(d)); }
vec3 noised(vec2 x){ vec2 p=floor(x), w=fract(x); vec2 u=w*w*w*(w*(w*6.0-15.0)+10.0); vec2 du=30.0*w*w*(w*(w-2.0)+1.0);
  float a=hash2(p), b=hash2(p+vec2(1,0)), c=hash2(p+vec2(0,1)), d=hash2(p+vec2(1,1));
  float k1=b-a, k2=c-a, k4=a-b-c+d;
  return vec3(-1.0+2.0*(a+k1*u.x+k2*u.y+k4*u.x*u.y), 2.0*du*vec2(k1+k4*u.y, k2+k4*u.x)); }
// derivative-damped fbm: slopes suppress detail → eroded-looking ridges and valleys
float erodeFbm(vec2 p,int oct){ float a=0.0,b=1.0; vec2 d=vec2(0.0);
  for(int i=0;i<oct;i++){ vec3 n=noised(p); d+=n.yz; a+=b*n.x/(1.0+dot(d,d)); b*=0.5; p=mat2(1.6,-1.2,1.2,1.6)*p; } return a; }
// concave stratovolcano profile: fits ~3000 m @1.7 km, ~2350 m @3.3 km, ~1400 m @7 km, ~230 m @20 km
float coneProfile(float r){ return 3620.0*exp(-r/7200.0)+450.0*exp(-r/900.0); }

float fuji(vec2 p){
  float r=length(p); vec2 dir=p/max(r,1.0); float th=atan(p.x,-p.y);
  float rr=375.0+22.0*sin(th*2.0+0.6)+12.0*sin(th*5.0+1.9);                  // crater rim radius (~780 m across)
  float rim=3688.0;
  for(int i=0;i<8;i++){ float d=angd(th,uPk[i].x)/uPk[i].z; rim+=uPk[i].y*exp(-d*d); }   // eight peaks, Kengamine highest (SW)
  rim+=(vnoise3(vec3(dir*9.0,1.7))-0.5)*18.0;
  float ho=coneProfile(r)+(rim-coneProfile(rr))*exp(-max(r-rr,0.0)/600.0);
  // radial gullies and ridges, sharpest on the upper cone
  float ga=smoothstep(rr,rr+450.0,r)*mix(1.0,0.2,smoothstep(3200.0,9000.0,r))*(1.0-smoothstep(11000.0,16000.0,r));
  float n1=vnoise3(vec3(dir*7.0,r*0.00022+3.0)), n2=vnoise3(vec3(dir*17.0,r*0.0005+9.0)), n3=vnoise3(vec3(dir*41.0,r*0.0012+5.0));
  float g=1.0-abs(2.0*n1-1.0); g*=g; float g2=1.0-abs(2.0*n2-1.0); g2*=g2; float g3=1.0-abs(2.0*n3-1.0);
  ho-=ga*(64.0*g+22.0*g2+7.0*g3*g3);
  // Osawa-kuzure: the great collapse ravine on the west face
  vec2 dw=vec2(sin(uOsAz),-cos(uOsAz)); float al=dot(p,dw), la=dot(p,vec2(-dw.y,dw.x));
  la+=(vnoise(vec2(al/260.0,3.0))-0.5)*170.0;
  float wd=140.0+al*0.075;
  float dp=175.0*smoothstep(380.0,1100.0,al)*(1.0-0.8*smoothstep(2600.0,6500.0,al))*(1.0-smoothstep(6500.0,9500.0,al));
  float uo=sat(abs(la)/wd); float vo=1.0-uo*uo;
  ho-=dp*vo*vo*step(0.0,al)*(0.8+0.4*vnoise(p/90.0));
  // summit crater: ~240 m deep, small flat floor
  float t=sat((r-50.0)/(rr-50.0));
  float hi=3536.0+(rim+10.0-3536.0)*pow(t,1.7)+(vnoise(p/40.0)-0.5)*16.0*t;
  float h=r<rr*1.7 ? smin(ho,hi,26.0) : ho;
  // Hoei craters (1707): three bowls in a row on the SE flank, then the Hoei-zan shoulder
  for(int i=0;i<3;i++){ float d=length(p-uHo[i].xy)/uHo[i].z; float hb=uHo[i].w+uHoD[i]*d*d+(vnoise(p/55.0)-0.5)*12.0; h=smin(h,hb,45.0); }
  float dz=length(p-uHz.xy)/uHz.z; h+=uHz.w*exp(-dz*dz);
  // Komitake shoulder (north)
  float dk=length(p-uKm.xy)/uKm.z; h+=uKm.w*exp(-dk*dk);
  h+=uPeakFix*(1.0-smoothstep(300.0,3000.0,r));
  return h;
}
// >0 inside Suruga Bay / Sagami Bay / Pacific (km)
float seaField(vec2 k){
  float zc=25.5+0.022*(k.x+4.0)*(k.x+4.0);
  float xw=-21.5-(k.y-37.0)*0.9, xe=9.0-(k.y-30.0)*0.12;
  float suruga=min(min(k.y-zc,(k.x-xw)*0.74), xe-k.x);
  float zs=12.0-0.36*(k.x-38.0);
  float xi=k.y<29.0 ? 38.0-0.41*(k.y-12.0) : 31.0+0.2*(k.y-29.0);
  float sagami=min(k.y-zs, k.x-xi);
  return max(suruga,sagami);
}
float lakeDist(vec2 p,int i){ float r=uLkP[i].x*(1.0+0.26*(vnoise(p/800.0+float(i)*7.3)-0.5)); return sdSeg(p,uLk[i].xy,uLk[i].zw)-r; }
float worldHeight(vec2 p){
  vec2 k=p*0.001;
  // --- regional base: northern lake plateau, southern slope to the bay, low Kanto / Fuji-river / Kofu basins
  float sN=smoothstep(6.0,-8.0,k.y);
  float ws=0.18, ls=0.18*900.0;
  for(int i=0;i<5;i++){ float d=sdSeg(p,uLk[i].xy,uLk[i].zw); float w=1.0/(1.0+d*d/(2500.0*2500.0)); w*=w; ws+=w; ls+=w*uLkP[i].y; }
  float plateau=ls/ws+22.0;
  float south=520.0*smoothstep(27.0,2.0,k.y);
  float base=mix(south,plateau,sN);
  base*=mix(0.16,1.0,smoothstep(56.0,24.0,k.x));
  base=mix(base,110.0+70.0*sN,0.92*smoothstep(-21.0,-28.0,k.x));
  base=mix(base,285.0,smoothstep(-25.5,-31.0,k.y)*smoothstep(12.0,2.0,k.x)*smoothstep(-36.0,-27.0,k.x));
  base+=(fbm(p/6000.0,4)-0.5)*90.0;
  // --- surrounding mountains
  float mm=0.0;
  for(int i=0;i<NR;i++){ if(uRgP[i].y>0.0){ float d=sdSeg(p,uRg[i].xy,uRg[i].zw)/uRgP[i].x; mm+=uRgP[i].y*exp(-d*d); } }
  float dh=(length(p-uHk.xy)-uHk.z)/uHk.w; mm+=760.0*exp(-dh*dh);                 // Hakone somma ring
  float er=0.5+0.36*erodeFbm(p/8200.0+3.7,uOct);
  float land=base+mm*(0.26+0.84*sat(er))+max(fbm(p/2300.0,5)-0.47,0.0)*260.0*smoothstep(40.0,400.0,mm+base*0.2);
  // --- the cone
  float h=smax(fuji(p)-24.0,land,130.0);
  // Aokigahara: the flat Jogan lava field
  vec2 q=p-uAo.xy; float ca=cos(uAo2.x), sa=sin(uAo2.x); q=vec2(ca*q.x-sa*q.y, sa*q.x+ca*q.y);
  float ao=1.0-smoothstep(0.55,1.0,length(q/uAo.zw));
  h=mix(h, uAo2.y+(p.y+12700.0)*0.012+(fbm(p/260.0,4)-0.5)*26.0, ao*0.82);
  // parasitic cones (Omuro first)
  for(int i=0;i<NC;i++){ vec4 c=uCn[i]; if(c.w>0.0){ float d=length(p-c.xy)/c.z; float s=1.0-smoothstep(0.0,1.0,d); h+=c.w*pow(s,1.35); if(c.z>340.0) h-=c.w*0.16*exp(-d*d*38.0); } }
  // fine relief
  float rough=mix(4.0,26.0,smoothstep(100.0,700.0,mm))*(1.0-0.65*ao);
  h+=(fbm(p/420.0,uOct-2)-0.5)*rough;
  // --- lakes: carve basins, flatten the shores
  for(int i=0;i<6;i++){
    float d=lakeDist(p,i); float lv=uLkP[i].y;
    float shore=lv+2.2+max(d,0.0)*0.03;
    float w=1.0-smoothstep(0.0,1250.0,d);
    h=mix(h,shore,w*w);
    if(d<700.0) h=max(h,lv+1.4+min(max(d,0.0),400.0)*0.02);
    if(d<0.0) h=lv-0.7-uLkP[i].z*smoothstep(0.0,-320.0,d);
  }
  // --- sea
  float s=seaField(k);
  if(s>0.0) h=-6.0-80.0*smoothstep(0.0,4.0,s); else h=max(mix(2.0,h,smoothstep(0.0,3.0,-s)),1.3);
  return h;
}
`;

const World = {
  hN: null, hF: null,          // Float32Array CPU copies of the two heightmaps
  m1: null,                    // Uint8Array copy of the land-use mask (urban, fields, forest, lava-forest)
  size: CONFIG.world.mapSize, tex: {}
};

/* CPU sampling of the baked terrain (same blend as GLSL heightRaw) */
function sampleMap(arr, half, x, z) {
  const N = World.size; let u = (x / (2 * half) + 0.5) * N - 0.5, v = (z / (2 * half) + 0.5) * N - 0.5;
  u = clamp(u, 0, N - 1.001); v = clamp(v, 0, N - 1.001);
  const i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j, o = j * N + i;
  return lerp(lerp(arr[o], arr[o + 1], fu), lerp(arr[o + N], arr[o + N + 1], fu), fv);
}
/** true-scale ground elevation (m) at world x,z */
function groundRaw(x, z) {
  const W = CONFIG.world, e = Math.max(Math.abs(x), Math.abs(z));
  let hF = sampleMap(World.hF, W.farHalf, x, z);
  if (e > W.farHalf && hF > 0) hF = lerp(hF, 140, sat((e - W.farHalf) / 40000));
  if (e < W.nearHalf) return lerp(sampleMap(World.hN, W.nearHalf, x, z), hF, smooth(0.86, 0.98, e / W.nearHalf));
  return hF;
}
/** ground height in render space (includes vertical exaggeration) */
const groundY = (x, z) => groundRaw(x, z) * U.uExag.value;
function maskAt(x, z, ch) {
  const N = World.size, half = CONFIG.world.farHalf;
  const i = clamp(Math.floor((x / (2 * half) + 0.5) * N), 0, N - 1), j = clamp(Math.floor((z / (2 * half) + 0.5) * N), 0, N - 1);
  return World.m1[(j * N + i) * 4 + ch] / 255;
}

function bakeWorld(progress) {
  const W = CONFIG.world, G = CONFIG.geo, N = W.mapSize, gl = R.gl, rdr = R.renderer;
  const filt = R.HLIN ? THREE.LinearFilter : THREE.NearestFilter;
  // --- uniforms describing the geography
  const lk = [], lkp = [], rg = [], rgp = [], cn = [], pk = [], ho = [];
  G.lakes.forEach(l => { lk.push(V4(l.a[0] * 1e3, l.a[1] * 1e3, l.b[0] * 1e3, l.b[1] * 1e3)); lkp.push(V4(l.r * 1e3, l.level, l.depth, 0)); });
  for (let i = 0; i < 24; i++) { const r = G.ranges[i]; rg.push(r ? V4(r.a[0] * 1e3, r.a[1] * 1e3, r.b[0] * 1e3, r.b[1] * 1e3) : V4(0, 0, 0, 0)); rgp.push(r ? V4(r.w * 1e3, r.h, 0, 0) : V4(1, 0, 0, 0)); }
  for (let i = 0; i < 24; i++) { const c = G.cones[i]; cn.push(c ? V4(c[0] * 1e3, c[1] * 1e3, c[2], c[3]) : V4(0, 0, 1, 0)); }
  G.rimPeaks.forEach(p => pk.push(V3(p[0] * DEG, p[1], p[2] * DEG)));
  const hoD = V3(0, 0, 0);
  G.hoei.craters.forEach((c, i) => { const p = azr(c[0], c[1]); ho.push(V4(p[0], p[1], c[2], c[3])); hoD.setComponent(i, c[4]); });
  const hz = azr(G.hoei.zan[0], G.hoei.zan[1]), ao = G.aokigahara;
  const WU = {
    uLk: { value: lk }, uLkP: { value: lkp }, uRg: { value: rg }, uRgP: { value: rgp }, uCn: { value: cn }, uPk: { value: pk },
    uHo: { value: ho }, uHoD: { value: hoD }, uHz: { value: V4(hz[0], hz[1], G.hoei.zan[2], G.hoei.zan[3]) },
    uKm: { value: V4(G.komitake[0] * 1e3, G.komitake[1] * 1e3, G.komitake[2], G.komitake[3]) },
    uAo: { value: V4(ao.c[0] * 1e3, ao.c[1] * 1e3, ao.rx * 1e3, ao.rz * 1e3) }, uAo2: { value: V4(ao.rot, ao.level, 0, 0) },
    uHk: { value: V4(G.hakone.c[0] * 1e3, G.hakone.c[1] * 1e3, G.hakone.r * 1e3, G.hakone.w * 1e3) },
    uOsAz: { value: G.osawaAz * DEG }, uPeakFix: { value: 0 }, uOct: { value: 9 }, uExt: { value: W.nearHalf }
  };
  World.WU = WU;
  // --- pass 1: heights (R32F)
  const hMat = fsMat(GLSL.common + GLSL.world + `varying vec2 vUv; uniform float uExt;
    void main(){ gl_FragColor=vec4(worldHeight((vUv-0.5)*2.0*uExt),0.0,0.0,1.0); }`, WU);
  const rtHN = makeRT(N, N, { format: THREE.RedFormat, type: THREE.FloatType, min: filt, mag: filt });
  const rtHF = makeRT(N, N, { format: THREE.RedFormat, type: THREE.FloatType, min: filt, mag: filt });
  function readHeights(rt) {
    const out = new Float32Array(N * N), strip = 256, buf = new Float32Array(N * strip * 4);
    rdr.setRenderTarget(rt);
    for (let y = 0; y < N; y += strip) { gl.readPixels(0, y, N, strip, gl.RGBA, gl.FLOAT, buf); for (let i = 0, n = N * strip, o = y * N; i < n; i++) out[o + i] = buf[i * 4]; }
    return out;
  }
  WU.uExt.value = W.nearHalf; WU.uOct.value = 9; fsPass(hMat, rtHN);
  let hN = readHeights(rtHN), mx = -1e9;
  for (let i = 0; i < hN.length; i++) if (hN[i] > mx) mx = hN[i];
  WU.uPeakFix.value = W.summit - mx;                       // pin Kengamine to exactly 3,776 m
  fsPass(hMat, rtHN); World.hN = readHeights(rtHN);
  WU.uExt.value = W.farHalf; WU.uOct.value = 7; fsPass(hMat, rtHF); World.hF = readHeights(rtHF);
  U.tHN.value = rtHN.texture; U.tHF.value = rtHF.texture;
  World.rtHN = rtHN; World.rtHF = rtHF;
  let pmx = -1e9, pi = 0; for (let i = 0; i < World.hN.length; i++) if (World.hN[i] > pmx) { pmx = World.hN[i]; pi = i; }
  World.peak = { x: ((pi % N) + 0.5) / N * 2 * W.nearHalf - W.nearHalf, z: (Math.floor(pi / N) + 0.5) / N * 2 * W.nearHalf - W.nearHalf, h: pmx };

  // --- pass 2: normals (rg), ambient occlusion (b), curvature (a: >0.5 gully, <0.5 ridge)
  const nMat = fsMat(GLSL.common + `varying vec2 vUv; uniform sampler2D tH; uniform float uTex, uSize;
    float H(vec2 uv){ return textureLod(tH, uv, 0.0).r; }
    void main(){
      float px=1.0/uSize; vec2 uv=vUv;
      float hc=H(uv), hl=H(uv-vec2(px,0)), hr=H(uv+vec2(px,0)), hd=H(uv-vec2(0,px)), hu=H(uv+vec2(0,px));
      vec3 n=normalize(vec3(hl-hr, 2.0*uTex, hd-hu));
      float ao=0.0, cv=0.0, cv2=0.0;
      for(int i=0;i<8;i++){ float a=float(i)*0.7854+0.3; vec2 d=vec2(cos(a),sin(a));
        float mxs=0.0;
        for(int j=1;j<=4;j++){ float rj=float(j*j)*1.5; float hs=H(uv+d*px*rj); mxs=max(mxs,(hs-hc)/(rj*uTex)); if(j==2) cv+=hs-hc; if(j==4) cv2+=hs-hc; }
        ao+=mxs/sqrt(1.0+mxs*mxs); }
      ao=1.0-0.85*ao/8.0;
      float curv=0.5+clamp(cv/8.0/(6.0*uTex)*1.5 + cv2/8.0/(24.0*uTex)*1.5, -0.5, 0.5);
      gl_FragColor=vec4(n.xz*0.5+0.5, sat(ao*ao), curv);
    }`, { tH: { value: null }, uTex: { value: 1 }, uSize: { value: N } });
  const MIP = { mips: true, min: THREE.LinearMipmapLinearFilter };              // mip-mapped so distant terrain never shimmers
  const rtNN = makeRT(N, N, MIP), rtNF = makeRT(N, N, MIP);
  const savedMin = [rtHN.texture.minFilter, rtHF.texture.minFilter];
  nMat.uniforms.tH.value = rtHN.texture; nMat.uniforms.uTex.value = 2 * W.nearHalf / N; fsPass(nMat, rtNN);
  nMat.uniforms.tH.value = rtHF.texture; nMat.uniforms.uTex.value = 2 * W.farHalf / N; fsPass(nMat, rtNF);
  U.tNN.value = rtNN.texture; U.tNF.value = rtNF.texture;

  // --- pass 3: land-use masks on the regional map
  const tw = [], NT = 24;
  for (let i = 0; i < NT; i++) { const t = G.towns[i]; tw.push(t ? V4(t.p[0] * 1e3, t.p[1] * 1e3, t.r * 1e3, t.d) : V4(0, 0, 1, 0)); }
  const fl = G.flowerFields.map(f => V4(f.p[0] * 1e3, f.p[1] * 1e3, f.r * 1e3, f.kind));
  const gr = G.grassland.map(g => V4(g[0] * 1e3, g[1] * 1e3, g[2] * 1e3, 0));
  const MU = Object.assign({}, WU, U, { uTw: { value: tw }, uFl: { value: fl }, uGr: { value: gr }, uPg: { value: V2(G.pagoda[0] * 1e3, G.pagoda[1] * 1e3) }, uWhich: { value: 0 } });
  const mMat = fsMat(GLSL.defs + GLSL.common + GLSL.uniforms + GLSL.terrain + GLSL.world + `varying vec2 vUv;
    uniform vec4 uTw[24]; uniform vec4 uFl[3]; uniform vec4 uGr[4]; uniform vec2 uPg; uniform float uWhich;
    void main(){
      vec2 p=(vUv-0.5)*2.0*uMap.y; vec2 k=p*0.001;
      float h=heightRaw(p); float e=90.0;
      vec2 gd=vec2(heightRaw(p+vec2(e,0.0))-heightRaw(p-vec2(e,0.0)), heightRaw(p+vec2(0.0,e))-heightRaw(p-vec2(0.0,e)))/(2.0*e);
      float s=length(gd);
      float dl=1e9, lv=0.0; int li=0;
      for(int i=0;i<6;i++){ float d=lakeDist(p,i); if(d<dl){ dl=d; lv=uLkP[i].y; li=i; } }
      float land=step(1.0,h)*step(0.0,dl);
      float n1=fbm(p/900.0,3), n2=fbm(p/2300.0+11.0,3), n3=fbm(p/5200.0+29.0,3);
      // towns
      float ur=0.0; for(int i=0;i<24;i++){ vec2 q=p-uTw[i].xy; ur=max(ur,uTw[i].w*exp(-dot(q,q)/(uTw[i].z*uTw[i].z))); }
      float urban=smoothstep(0.30,0.62,ur+(n1-0.5)*0.42)*(1.0-smoothstep(0.07,0.2,s))*land;
      // open grassland (pampas) areas
      float grs=0.0; for(int i=0;i<4;i++){ vec2 q=p-uGr[i].xy; grs=max(grs,exp(-dot(q,q)/(uGr[i].z*uGr[i].z))); }
      grs=smoothstep(0.35,0.7,grs+(n2-0.5)*0.5);
      // farmland on low flat ground
      float lowS=smoothstep(7.0,11.0,k.y)*(1.0-smoothstep(680.0,880.0,h));
      float kofu=(1.0-smoothstep(380.0,520.0,h))*smoothstep(-24.0,-28.0,k.y);
      float goten=smoothstep(11.0,15.0,k.x)*(1.0-smoothstep(600.0,820.0,h))*smoothstep(-2.0,2.0,k.y);
      float nplat=smoothstep(-8.0,-10.5,k.y)*(1.0-smoothstep(960.0,1060.0,h))*smoothstep(1.0,4.0,k.x)*0.7;
      float kanto=smoothstep(40.0,50.0,k.x)*(1.0-smoothstep(200.0,400.0,h));
      float fz=max(max(lowS,kofu),max(max(goten,nplat),kanto));
      float fields=fz*(1.0-smoothstep(0.045,0.13,s))*smoothstep(0.40,0.56,n2+fz*0.16)*(1.0-urban)*land;
      // tea plantations climb the gentle southern and south-western foothills
      float teaZone=smoothstep(6.5,9.5,k.y)*(1.0-smoothstep(720.0,880.0,h))*smoothstep(90.0,220.0,h)*smoothstep(6.0,0.0,k.x)*smoothstep(-19.0,-14.0,k.x);
      fields=max(fields,teaZone*(1.0-smoothstep(0.11,0.2,s))*smoothstep(0.33,0.47,n2*0.6+n1*0.5)*(1.0-urban)*land);
      // forest everywhere else below the tree line
      float aq; { vec2 q=p-uAo.xy; float ca=cos(uAo2.x), sa=sin(uAo2.x); q=vec2(ca*q.x-sa*q.y,sa*q.x+ca*q.y); aq=1.0-smoothstep(0.6,1.0,length(q/uAo.zw)); }
      float forest=land*(1.0-urban)*(1.0-fields*0.92)*(1.0-0.9*grs*(1.0-aq))*(1.0-smoothstep(0.85,1.2,s));
      forest*=mix(smoothstep(0.24,0.42,n1*0.6+n3*0.5), 1.0, max(aq, smoothstep(600.0,1100.0,h)));
      forest=max(forest, aq*land);
      if(uWhich<0.5){ gl_FragColor=vec4(urban,fields,forest,aq); return; }
      // ornamental zones: cherry by the lakes / towns / pagoda, maples (strongest on Kawaguchi's north shore)
      float shoreBand=smoothstep(-20.0,60.0,dl)*(1.0-smoothstep(260.0,520.0,dl));
      vec2 qp=p-uPg; float pag=sat(exp(-dot(qp,qp)/(620.0*620.0))*1.8);
      float cherry=max(max(shoreBand*0.8, pag), smoothstep(0.12,0.3,ur)*(1.0-smoothstep(0.45,0.7,ur))*0.6)*smoothstep(0.38,0.6,n1+0.12)*land;
      cherry=max(cherry,pag*land);
      float north=(li==1) ? smoothstep(-17300.0,-17700.0,p.y) : 0.35;
      float maple=shoreBand*north*smoothstep(0.35,0.6,n2+0.1)*land;
      float flw=0.0; for(int i=0;i<3;i++){ vec2 q=p-uFl[i].xy; flw=max(flw,(1.0-smoothstep(0.6,1.0,length(q)/uFl[i].z))); }
      float reed=smoothstep(-40.0,10.0,dl)*(1.0-smoothstep(30.0,140.0,dl))*(1.0-smoothstep(lv+3.0,lv+9.0,h));
      gl_FragColor=vec4(cherry,maple,flw*land,reed);
    }`, MU);
  const rtM1 = makeRT(N, N, MIP), rtM2 = makeRT(N, N, MIP);
  U.tLava.value = World.blankLava = new THREE.DataTexture(new Uint8Array(4), 1, 1, THREE.RGBAFormat); World.blankLava.needsUpdate = true;
  MU.uWhich.value = 0; fsPass(mMat, rtM1); MU.uWhich.value = 1; fsPass(mMat, rtM2);
  U.tM1.value = rtM1.texture; U.tM2.value = rtM2.texture;
  World.m1 = new Uint8Array(N * N * 4); rdr.setRenderTarget(rtM1); gl.readPixels(0, 0, N, N, gl.RGBA, gl.UNSIGNED_BYTE, World.m1);

  // --- tileable noise: detail tile (rg gradient, b fbm, a cells) and cloud tile (r,g fbm, b billow)
  const periodic = `
    float hp(vec2 p,float per){ return hash2(mod(p,per)); }
    float vnp(vec2 x,float per){ vec2 p=floor(x), f=fract(x); f=f*f*(3.0-2.0*f); return mix(mix(hp(p,per),hp(p+vec2(1,0),per),f.x),mix(hp(p+vec2(0,1),per),hp(p+vec2(1,1),per),f.x),f.y); }
    float fbp(vec2 uv,float f0,int oct){ float a=0.0,w=0.5,f=f0; for(int i=0;i<oct;i++){ a+=w*vnp(uv*f+float(i)*17.0,f); f*=2.0; w*=0.5; } return a; }
    float cellp(vec2 uv,float f){ vec2 x=uv*f; vec2 p=floor(x), fr=fract(x); float d=9.0;
      for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 o=vec2(float(i),float(j)); vec2 c=mod(p+o,f); vec2 r=o+vec2(hash2(c),hash2(c+vec2(57.0,113.0)))-fr; d=min(d,dot(r,r)); }
      return sqrt(d); }`;
  const dMat = fsMat(GLSL.common + periodic + `varying vec2 vUv;
    float hgt(vec2 uv){ return fbp(uv,4.0,6); }
    void main(){ float e=1.0/256.0; float h=hgt(vUv);
      vec2 g=vec2(hgt(vUv+vec2(e,0.0))-hgt(vUv-vec2(e,0.0)), hgt(vUv+vec2(0.0,e))-hgt(vUv-vec2(0.0,e)))*14.0;
      float c=cellp(vUv,9.0)*0.7+cellp(vUv+0.31,23.0)*0.3;
      gl_FragColor=vec4(clamp(g*0.5+0.5,0.0,1.0), h, sat(c)); }`, {});
  const rtD = makeRT(256, 256, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, mips: true, min: THREE.LinearMipmapLinearFilter });
  fsPass(dMat, rtD); U.tDetail.value = rtD.texture;
  const cMat = fsMat(GLSL.common + periodic + `varying vec2 vUv;
    void main(){ float a=fbp(vUv,3.0,6); float b=fbp(vUv+0.5,5.0,5);
      float w=1.0-(cellp(vUv,6.0)*0.6+cellp(vUv+0.2,13.0)*0.28+cellp(vUv+0.7,27.0)*0.12);
      gl_FragColor=vec4(smoothstep(0.22,0.78,a), smoothstep(0.2,0.8,b), sat(w), fbp(vUv+0.23,16.0,4)); }`, {});
  const rtC = makeRT(512, 512, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, mips: true, min: THREE.LinearMipmapLinearFilter });
  fsPass(cMat, rtC); U.tCloud2D.value = rtC.texture;

  // --- 64³ tileable volume noise for clouds and the eruption column (baked as an 8×8 atlas, re-packed to a 3-D texture)
  const vMat = fsMat(GLSL.common + `varying vec2 vUv;
    float h3p(vec3 p,float per){ return hash3(mod(p,per)); }
    float vn3p(vec3 x,float per){ vec3 p=floor(x), f=fract(x); f=f*f*(3.0-2.0*f);
      return mix(mix(mix(h3p(p,per),h3p(p+vec3(1,0,0),per),f.x),mix(h3p(p+vec3(0,1,0),per),h3p(p+vec3(1,1,0),per),f.x),f.y),
                 mix(mix(h3p(p+vec3(0,0,1),per),h3p(p+vec3(1,0,1),per),f.x),mix(h3p(p+vec3(0,1,1),per),h3p(p+vec3(1,1,1),per),f.x),f.y),f.z); }
    float wor(vec3 uvw,float f){ vec3 x=uvw*f; vec3 p=floor(x), fr=fract(x); float d=9.0;
      for(int k=-1;k<=1;k++) for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec3 o=vec3(float(i),float(j),float(k)); vec3 c=mod(p+o,f);
        vec3 r=o+vec3(hash3(c),hash3(c+vec3(31.0,57.0,11.0)),hash3(c+vec3(73.0,19.0,47.0)))-fr; d=min(d,dot(r,r)); }
      return 1.0-sat(sqrt(d)); }
    void main(){ vec2 t=vUv*8.0; vec2 ti=floor(t); vec3 p=vec3(fract(t),(ti.x+ti.y*8.0+0.5)/64.0);
      float pn=vn3p(p*4.0,4.0)*0.5+vn3p(p*8.0+3.0,8.0)*0.3+vn3p(p*16.0+7.0,16.0)*0.2;
      float w1=wor(p,4.0)*0.6+wor(p,8.0)*0.27+wor(p,16.0)*0.13;
      float w2=wor(p,8.0)*0.6+wor(p,16.0)*0.28+wor(p,32.0)*0.12;
      float pw=sat((pn-(1.0-w1)*0.55)/(1.0-(1.0-w1)*0.55)+0.12);       // Perlin–Worley: billowy base shape
      gl_FragColor=vec4(pw, w2, pn, w1); }`, {});
  const rtV = makeRT(512, 512, { min: THREE.NearestFilter, mag: THREE.NearestFilter });
  fsPass(vMat, rtV);
  const atlas = new Uint8Array(512 * 512 * 4); rdr.setRenderTarget(rtV); gl.readPixels(0, 0, 512, 512, gl.RGBA, gl.UNSIGNED_BYTE, atlas);
  const vol = new Uint8Array(64 * 64 * 64 * 4);
  for (let z = 0; z < 64; z++) { const tx = z % 8, ty = (z / 8) | 0; for (let y = 0; y < 64; y++) { const src = ((ty * 64 + y) * 512 + tx * 64) * 4; vol.set(atlas.subarray(src, src + 256), ((z * 64 + y) * 64) * 4); } }
  const t3 = new THREE.DataTexture3D(vol, 64, 64, 64);
  t3.format = THREE.RGBAFormat; t3.type = THREE.UnsignedByteType; t3.minFilter = THREE.LinearMipmapLinearFilter; t3.magFilter = THREE.LinearFilter;
  t3.wrapS = t3.wrapT = t3.wrapR = THREE.RepeatWrapping; t3.generateMipmaps = true; t3.unpackAlignment = 1; t3.needsUpdate = true;
  World.tex.vol = t3; rtV.dispose();

  // --- trails and roads (CPU polylines draped on the terrain, rasterised into two masks)
  buildPaths();
  rdr.setRenderTarget(null);
}

/* ---- trails, roads: polylines + mask textures ---- */
function catmull(pts, per) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(i - 1, 0)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(i + 2, pts.length - 1)];
    const n = Math.max(2, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / per));
    for (let j = 0; j < n; j++) { const t = j / n, t2 = t * t, t3 = t2 * t;
      out.push([0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
                0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3)]); }
  }
  out.push(pts[pts.length - 1]); return out;
}
function buildPaths() {
  const G = CONFIG.geo;
  // switchback trails: climb the fall line from the 5th station to the crater rim, zig-zagging
  World.trails = G.trails.map(t => {
    const pts = [], n = t.zig * 2, r1 = 395;
    for (let i = 0; i <= n; i++) {
      const f = i / n, r = lerp(t.r0, r1, Math.pow(f, 0.82));
      const amp = t.amp * (0.55 + 0.45 * (1 - f)) * (i === 0 || i === n ? 0 : 1);
      const side = (i % 2 === 0 ? -1 : 1) * amp, az = t.az * DEG + side / r;
      pts.push([Math.sin(az) * r, -Math.cos(az) * r]);
    }
    // cumulative length for moving headlamps along the path
    const len = [0]; for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    return { def: t, pts: pts, len: len, total: len[len.length - 1] };
  });
  World.roads = G.roads.map(r => ({ major: r.major, pts: catmull(r.p.map(km), 120) }));
  // rasterise as quads into mask textures
  function ribbons(paths, width) {
    const pos = [];
    paths.forEach(pp => { for (let i = 0; i < pp.length - 1; i++) { const a = pp[i], b = pp[i + 1]; let dx = b[0] - a[0], dz = b[1] - a[1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
      const nx = -dz * width * 0.5, nz = dx * width * 0.5, ex = dx * width * 0.3, ez = dz * width * 0.3;
      const ax = a[0] - ex, az = a[1] - ez, bx = b[0] + ex, bz = b[1] + ez;
      pos.push(ax + nx, az + nz, 0, ax - nx, az - nz, 0, bx + nx, bz + nz, 0, bx + nx, bz + nz, 0, ax - nx, az - nz, 0, bx - nx, bz - nz, 0); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); return g;
  }
  function raster(geo, half, size) {
    const rt = makeRT(size, size, { mips: true, min: THREE.LinearMipmapLinearFilter });
    const cam = new THREE.OrthographicCamera(-half, half, half, -half, -1, 1);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, depthTest: false })); m.frustumCulled = false;
    const sc = new THREE.Scene(); sc.add(m);
    R.renderer.setRenderTarget(rt); R.renderer.setClearColor(0x000000, 1); R.renderer.clear(); R.renderer.render(sc, cam);
    geo.dispose(); return rt;
  }
  // camera looks down -z in clip space: x→u, world z→v (y of the ortho camera), matching uv = xz/(2·half)+0.5
  World.trailHalf = 5120; World.roadHalf = 24576;
  U.tTrail.value = raster(ribbons(World.trails.map(t => t.pts), 6.5), World.trailHalf, 2048).texture;
  U.tRoad.value = raster(ribbons(World.roads.map(r => r.pts), 34), World.roadHalf, 2048).texture;
}
/** point at distance s along a trail polyline */
function trailPoint(tr, s, out) {
  s = clamp(s, 0, tr.total - 0.01); let i = 1; const L = tr.len;
  // binary search
  let lo = 0, hi = L.length - 1; while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (L[mid] <= s) lo = mid; else hi = mid; } i = hi;
  const t = (s - L[i - 1]) / Math.max(L[i] - L[i - 1], 1e-3), a = tr.pts[i - 1], b = tr.pts[i];
  out[0] = lerp(a[0], b[0], t); out[1] = lerp(a[1], b[1], t); return out;
}
