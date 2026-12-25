/* ============================== 3. SHARED UNIFORMS & GLSL CHUNKS ==============================
   One central set of uniform objects (U) is referenced by every material, so sun / moon / sky /
   fog / snow / lava light can never disagree between terrain, trees, water, clouds and particles. */
const V2 = (x, y) => new THREE.Vector2(x, y), V3 = (x, y, z) => new THREE.Vector3(x, y, z), V4 = (x, y, z, w) => new THREE.Vector4(x, y, z, w);
const U = {
  uCamPos: { value: V3(0, 0, 0) }, uTime: { value: 0 }, uCurv: { value: 1 / (2 * CONFIG.world.earthR) }, uExag: { value: 1 },
  uLogF: { value: 1 / Math.log2(CONFIG.world.camFar + 1) }, uOrtho: { value: 0 }, uClipY: { value: -1e9 },
  tHN: { value: null }, tHF: { value: null }, tNN: { value: null }, tNF: { value: null }, tM1: { value: null }, tM2: { value: null },
  tTrail: { value: null }, tRoad: { value: null }, tLava: { value: null }, tDetail: { value: null }, tSky: { value: null },
  tShN: { value: null }, tShF: { value: null }, tCsm: { value: null }, tCloud2D: { value: null },
  uMap: { value: V4(CONFIG.world.nearHalf, CONFIG.world.farHalf, CONFIG.world.mapSize, CONFIG.world.mapSize) },
  uKeyDir: { value: V3(0, 1, 0) }, uKeyE: { value: V3(6, 6, 6) }, uExtinct: { value: V3(0.1, 0.15, 0.3) },
  uSunDir: { value: V3(0, 1, 0) }, uMoonDir: { value: V3(0, -1, 0) },
  uNight: { value: 0 }, uAmb: { value: 1 }, uLights: { value: 0 },
  uFog: { value: V4(5e-5, 1200, 0, 900) },      // x haze density /m at sea level, y haze scale height, z valley-fog density, w fog thickness above the local basin
  uFog2: { value: V4(60, 1, 0, 0) },            // x fog falloff height, y rayleigh scale, z ash-fall amount, w unused
  uSnow: { value: V4(2400, 0.5, 0, 0) },        // x snow line (m), y streakiness, z low-level dusting, w frost
  uSeason: { value: V4(3.5, 0, 0, 0) },         // x month 0..12, y wetness, z ash cover, w flower bloom weight
  uCloud: { value: V4(0.1, 2500, 3500, 1) },    // x coverage, y base, z top, w density
  uCloud2: { value: V4(0, 1, 0, 0) },           // x type, y shadow strength, zw wind scroll offset (m)
  uWind: { value: V4(1, 0, 0.25, 0) },          // xy unit direction the wind blows toward (x,z), z strength 0..1, w quake amplitude
  uPLPos: { value: [V4(0, -1e6, 0, 1), V4(0, -1e6, 0, 1), V4(0, -1e6, 0, 1), V4(0, -1e6, 0, 1), V4(0, -1e6, 0, 1), V4(0, -1e6, 0, 1)] },  // xyz + radius
  uPLCol: { value: [V3(0, 0, 0), V3(0, 0, 0), V3(0, 0, 0), V3(0, 0, 0), V3(0, 0, 0), V3(0, 0, 0)] },                                    // 0 vent, 1-3 lava, 4 lightning, 5 fireworks
  uCsmMat: { value: [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4()] }, uCsm: { value: V4(0, 1 / 1024, 0, 0) },
  uPlA: { value: V4(0, 0, 0, 0) }, uPlB: { value: V4(300, 0.12, 0, 1) }, uPlC: { value: V4(12000, 0, 2500, 0) }, uPlD: { value: V4(1, 0, 0, 0) },
  uAshA: { value: V4(0, 0, 1, 0) },             // xy vent xz, zw plume drift direction
  uMelt: { value: [V4(0, 0, 0, 0), V4(0, 0, 0, 0), V4(0, 0, 0, 0), V4(0, 0, 0, 0)] },    // steam vents melting the snow: x,z,radius
  uDamage: { value: 1 },                        // fades lava / ash / scorch out when the landscape is reset
  uLake: { value: CONFIG.geo.lakes.map(l => V4(l.a[0] * 1e3, l.a[1] * 1e3, l.b[0] * 1e3, l.b[1] * 1e3)) },
  uLakeP: { value: CONFIG.geo.lakes.map(l => V4(l.r * 1e3, l.level, l.depth, 0)) },
  uSp: { value: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(() => V4(0.1, 0.2, 0.1, 1)) }, uLavaOn: { value: 0 }, uPLOn: { value: 0 }, uFogB: { value: V2(0, 0) }
};
/** material uniforms = shared set (same objects, not clones) + extras */
const mkU = extra => Object.assign({}, U, extra || {});

const GLSL = {};
GLSL.defs = '';       // filled at init with capability defines (e.g. HLIN when float textures filter linearly)

GLSL.common = /* glsl */`
#define PI 3.14159265359
#define sat(x) clamp(x,0.0,1.0)
// integer hashes: identical results on every GPU, so the baked world is deterministic
uint hashu(uint x){ x^=x>>16; x*=0x7feb352dU; x^=x>>15; x*=0x846ca68bU; x^=x>>16; return x; }
float hash2(vec2 p){ ivec2 i=ivec2(floor(p)); uint h=hashu(uint(i.x)*0x9E3779B1U+hashu(uint(i.y)*0x85EBCA77U+0x165667B1U)); return float(h>>8)*(1.0/16777216.0); }
float hash3(vec3 p){ ivec3 i=ivec3(floor(p)); uint h=hashu(uint(i.x)*0x9E3779B1U+hashu(uint(i.y)*0x85EBCA77U+hashu(uint(i.z)*0xC2B2AE3DU+0x165667B1U))); return float(h>>8)*(1.0/16777216.0); }
vec2 hash22(vec2 p){ return vec2(hash2(p), hash2(p+vec2(71.0,-133.0))); }
float vnoise(vec2 x){ vec2 p=floor(x), f=fract(x); f=f*f*(3.0-2.0*f);
  return mix(mix(hash2(p),hash2(p+vec2(1,0)),f.x), mix(hash2(p+vec2(0,1)),hash2(p+vec2(1,1)),f.x), f.y); }
float vnoise3(vec3 x){ vec3 p=floor(x), f=fract(x); f=f*f*(3.0-2.0*f);
  return mix(mix(mix(hash3(p),hash3(p+vec3(1,0,0)),f.x), mix(hash3(p+vec3(0,1,0)),hash3(p+vec3(1,1,0)),f.x), f.y),
             mix(mix(hash3(p+vec3(0,0,1)),hash3(p+vec3(1,0,1)),f.x), mix(hash3(p+vec3(0,1,1)),hash3(p+vec3(1,1,1)),f.x), f.y), f.z); }
float fbm(vec2 p,int oct){ float a=0.0,w=0.5; for(int i=0;i<oct;i++){ a+=w*vnoise(p); p=mat2(1.6,-1.2,1.2,1.6)*p; w*=0.5; } return a; }
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(0.06711056,0.00583715)))); }
float lum(vec3 c){ return dot(c,vec3(0.2126,0.7152,0.0722)); }
`;

GLSL.uniforms = /* glsl */`
uniform vec3 uCamPos; uniform float uTime, uCurv, uExag, uLogF, uOrtho, uClipY;
uniform sampler2D tHN, tHF, tNN, tNF, tM1, tM2, tTrail, tRoad, tLava, tDetail, tSky, tShN, tShF, tCsm, tCloud2D;
uniform vec4 uMap;
uniform vec3 uKeyDir, uKeyE, uExtinct, uSunDir, uMoonDir;
uniform float uNight, uAmb, uLights, uDamage;
uniform vec4 uFog, uFog2, uSnow, uSeason, uCloud, uCloud2, uWind;
uniform vec4 uPLPos[6]; uniform vec3 uPLCol[6];
uniform mat4 uCsmMat[3]; uniform vec4 uCsm;
uniform vec4 uPlA, uPlB, uPlC, uPlD, uAshA; uniform vec4 uMelt[4];
uniform vec4 uLake[6]; uniform vec4 uLakeP[6];        // lake capsules a.xz,b.xz / radius, level, depth
uniform vec4 uSp[12]; uniform float uLavaOn, uPLOn; uniform vec2 uFogB;      // fog weather: x ground height under the camera, y how much the fog follows it           // seasonal colour + leaf amount per species row · 1 while lava / scorch data exists
`;

/* ---- logarithmic depth: every material writes the same log2(1+w) depth, so 0.6 m … 900 km never z-fights ---- */
GLSL.logV = `varying float vLogZ;\n`;
GLSL.logVmain = `vLogZ = 1.0 + gl_Position.w;\n`;
GLSL.logF = `varying float vLogZ;\n`;
GLSL.logFmain = `gl_FragDepth = uOrtho > 0.5 ? gl_FragCoord.z : log2(max(vLogZ, 1e-6)) * uLogF;\n`;

/* ---- terrain height sampling, vertical exaggeration and earth curvature ---- */
GLSL.terrain = /* glsl */`
float hTex(sampler2D t, vec2 uv, float size){
#ifdef HLIN
  return textureLod(t, uv, 0.0).r;
#else
  vec2 p=uv*size-0.5; vec2 i=floor(p); vec2 f=p-i; ivec2 ip=ivec2(i); ivec2 mx=ivec2(int(size)-1);
  float a=texelFetch(t,clamp(ip,ivec2(0),mx),0).r, b=texelFetch(t,clamp(ip+ivec2(1,0),ivec2(0),mx),0).r;
  float c=texelFetch(t,clamp(ip+ivec2(0,1),ivec2(0),mx),0).r, d=texelFetch(t,clamp(ip+ivec2(1,1),ivec2(0),mx),0).r;
  return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);
#endif
}
// weight of the far map (0 inside the high-res area around the cone, 1 outside)
float farBlend(vec2 xz){ vec2 q=abs(xz); return smoothstep(0.86,0.98,max(q.x,q.y)/uMap.x); }
// true-scale ground elevation in metres
float heightRaw(vec2 xz){
  float hF=hTex(tHF, clamp(xz/(2.0*uMap.y)+0.5,0.0,1.0), uMap.w);
  vec2 q=abs(xz); float e=max(q.x,q.y);
  if(e>uMap.y){ float o=sat((e-uMap.y)/40000.0); if(hF>0.0) hF=mix(hF,140.0,o); }   // beyond the map: fade into a low horizon plain
  if(e<uMap.x){ float hN=hTex(tHN, xz/(2.0*uMap.x)+0.5, uMap.z); return mix(hN,hF,smoothstep(0.86,0.98,e/uMap.x)); }
  return hF;
}
float lavaThick(vec2 xz){ return textureLod(tLava, xz/40960.0+0.5, 0.0).g*25.0*uDamage; }
vec3 groundPos(vec2 xz){ return vec3(xz.x,(heightRaw(xz)+lavaThick(xz))*uExag,xz.y); }
// earth-curvature drop d²/2R relative to the camera (sign flips for the mirrored reflection pass)
vec3 curved(vec3 wp){ vec2 d=wp.xz-uCamPos.xz; wp.y-=dot(d,d)*uCurv; return wp; }
vec4 normTex(vec2 xz){ return mix(texture2D(tNN, xz/(2.0*uMap.x)+0.5), texture2D(tNF, clamp(xz/(2.0*uMap.y)+0.5,0.0,1.0)), farBlend(xz)); }
vec4 normTexL(vec2 xz){ return mix(textureLod(tNN, xz/(2.0*uMap.x)+0.5,0.0), textureLod(tNF, clamp(xz/(2.0*uMap.y)+0.5,0.0,1.0),0.0), farBlend(xz)); }
vec3 decodeN(vec4 t){ vec2 n=t.rg*2.0-1.0; n*=uExag; return normalize(vec3(n.x, sqrt(max(1.0-dot(t.rg*2.0-1.0,t.rg*2.0-1.0),0.02)), n.y)); }
// depth of lake water above ground of elevation elev at p (<= 0 on dry land)
float lakeDepth(vec2 p,float elev){ float dp=-1.0; for(int i=0;i<6;i++){ vec2 pa=p-uLake[i].xy, ba=uLake[i].zw-uLake[i].xy; float h=sat(dot(pa,ba)/max(dot(ba,ba),1e-3)); if(length(pa-ba*h)<uLakeP[i].x*1.5+300.0) dp=max(dp,uLakeP[i].y-elev); } return dp; }
// altitude of the local basin floor: valley fog and lake mist pool above this
float basinAlt(vec2 xz){ return (835.0+min(abs(xz.x)*0.009,150.0))*smoothstep(11000.0,-9000.0,xz.y); }
`;

/* ---- sky look-up mapping (azimuth × elevation with extra resolution at the horizon) ---- */
GLSL.skyMap = /* glsl */`
vec2 skyUV(vec3 d){ float az=atan(d.x,-d.z); float el=asin(clamp(d.y,-1.0,1.0)); return vec2(az/(2.0*PI)+0.5, 0.5+0.5*sign(el)*sqrt(abs(el)/(0.5*PI))); }
vec3 skyDir(vec2 uv){ float az=(uv.x-0.5)*2.0*PI; float s=(uv.y-0.5)*2.0; float el=sign(s)*s*s*0.5*PI; return vec3(sin(az)*cos(el), sin(el), -cos(az)*cos(el)); }
`;
GLSL.sky = GLSL.skyMap + /* glsl */`
vec3 skyColor(vec3 d,float lod){ return textureLod(tSky, skyUV(d), lod).rgb; }
// hemisphere light from the current sky: one blurred lookup, biased toward the surface normal
vec3 skyAmbient(vec3 n){ return textureLod(tSky, skyUV(normalize(n+vec3(0.0,0.55,0.0))), 5.0).rgb*uAmb; }
`;

/* ---- light: key light (sun or moon) with altitude-dependent extinction, shadows, lava / lightning point lights ---- */
GLSL.light = /* glsl */`
// direct light reaching a point. Higher points see the sun past the horizon dip (first light on the summit, alpenglow).
vec3 keyLightAt(vec3 wp){
  float alt=max(wp.y/uExag,0.0);
  float e=uKeyDir.y+sqrt(alt*3.139e-7);
  float vis=smoothstep(-0.010,0.012,e);
  float ep=max(e,0.0);
  float am=1.0/(sin(ep)+0.50572*pow(ep*57.2958+6.07995,-1.6364));
  float dens=mix(1.0,exp(-alt/8000.0),smoothstep(0.02,0.25,uKeyDir.y));
  return uKeyE*exp(-uExtinct*am*dens)*vis;
}
vec2 terrSh(vec2 xz){ return mix(texture2D(tShN, xz/(2.0*uMap.x)+0.5).rg, texture2D(tShF, clamp(xz/(2.0*uMap.y)+0.5,0.0,1.0)).rg, farBlend(xz)); }
// baked heightfield shadow. r = soft ground shadow, g = height above ground at which the point is lit again
float terrainShadow(vec3 wp,float above){
  vec2 s=terrSh(wp.xz); float lit=s.r;
  if(above>0.5) lit=max(lit, smoothstep(s.g*0.85-4.0, s.g*1.05+4.0, above));
  return lit;
}
float csmTap(vec2 uv,float z){ return step(z, texture2D(tCsm,uv).r); }
// cascaded shadow maps for trees, huts, buildings and boats near the camera
float csmShadow(vec3 wp,float seed){
  if(uCsm.x<0.5) return 1.0;
  vec3 dc=wp-uCamPos; if(dot(dc,dc)>uCsm.z*uCsm.z) return 1.0;      // beyond the last cascade
  float res=1.0;
  for(int i=0;i<3;i++){
    if(float(i)>=uCsm.x) break;
    vec4 lp=uCsmMat[i]*vec4(wp,1.0); vec3 c=lp.xyz*0.5+0.5;
    vec2 e=abs(c.xy-0.5);
    if(max(e.x,e.y)<0.47 && c.z>0.0 && c.z<1.0){
      float bias=0.0009+0.0009*float(i);
      vec2 base=vec2((c.x+float(i))/3.0, c.y); float a=seed*6.2831; vec2 r=vec2(cos(a),sin(a))*uCsm.y*1.3;
      float s=csmTap(base,c.z-bias)*0.3;
      s+=csmTap(base+vec2(r.x/3.0,r.y),c.z-bias)*0.175+csmTap(base-vec2(r.x/3.0,r.y),c.z-bias)*0.175;
      s+=csmTap(base+vec2(-r.y/3.0,r.x),c.z-bias)*0.175+csmTap(base-vec2(-r.y/3.0,r.x),c.z-bias)*0.175;
      float fade=(float(i)+1.5>uCsm.x)? smoothstep(0.47,0.40,max(e.x,e.y)) : 1.0;
      res=mix(1.0,s,fade); break;
    }
  }
  return res;
}
// shared 2-D cloud coverage field (also used by the cloud renderers, so shadows match the clouds)
float cloudCov(vec2 xz){ vec2 p=xz+uCloud2.zw; return texture2D(tCloud2D,p/61000.0).r*0.62+texture2D(tCloud2D,p/19000.0+0.37).g*0.38; }
float cloudCovL(vec2 xz,float lod){ vec2 p=xz+uCloud2.zw; return textureLod(tCloud2D,p/61000.0,lod).r*0.62+textureLod(tCloud2D,p/19000.0+0.37,lod).g*0.38; }
// coverage 0..1 → threshold on the cloud noise field (shared by sheets, volumetrics and shadows)
float covTh(){ return mix(0.86,0.27,sat(uCloud.x)); }
float cloudShadow(vec3 wp){
  float mid=0.5*(uCloud.y+uCloud.z)*uExag;
  if(wp.y>mid || uCloud.x<0.02) return 1.0;
  float t=(mid-wp.y)/max(uKeyDir.y,0.08);
  float c=smoothstep(covTh()-0.03, covTh()+0.17, cloudCov(wp.xz+uKeyDir.xz*t)*0.62+0.21);
  return 1.0-c*uCloud2.y*sat(uCloud.w);
}
// shadow of the eruption column / umbrella cloud
float plumeShadow(vec3 wp){
  if(uPlB.z<0.01) return 1.0;
  float hu=uPlA.y+uPlC.x; float t=(hu-wp.y)/max(uKeyDir.y,0.05); if(t<0.0) return 1.0;
  vec2 q=wp.xz+uKeyDir.xz*t-uPlA.xz-uPlD.xy*uPlC.w*0.45;
  float al=dot(q,uPlD.xy), cr=dot(q,vec2(-uPlD.y,uPlD.x));
  float e=length(vec2(al/(uPlC.y+uPlC.w*0.55+1.0), cr/(uPlC.y+1.0)));
  return 1.0-(1.0-smoothstep(0.55,1.05,e))*sat(uPlB.z)*0.9;
}
float sceneShadow(vec3 wp,float above,float seed){ return terrainShadow(wp,above)*csmShadow(wp,seed)*cloudShadow(wp)*plumeShadow(wp); }
vec3 pointLights(vec3 wp,vec3 N){
  vec3 s=vec3(0.0);
  for(int i=0;i<6;i++){ vec3 L=uPLPos[i].xyz-wp; float d2=dot(L,L); float r=uPLPos[i].w; float a=1.0/(1.0+d2/(r*r)); a*=a;
    s+=uPLCol[i]*a*(0.35+0.65*max(dot(N,L*inversesqrt(d2+1.0)),0.0)); }
  return s;
}
vec3 shade(vec3 wp,vec3 N,vec3 V,vec3 alb,float ao,float sh,float specAmt,float gloss,float wrap,float trans){
  vec3 key=keyLightAt(wp)*sh;
  float nl=dot(N,uKeyDir);
  float dif=max((nl+wrap)/(1.0+wrap),0.0);
  vec3 col=alb*(key*dif+skyAmbient(N)*ao);
  col+=alb*key*trans*max(-nl,0.0)*0.6;
  vec3 H=normalize(uKeyDir+V); float nh=max(dot(N,H),0.0);
  col+=key*specAmt*pow(nh,gloss)*max(nl,0.0)*(gloss+8.0)*0.0398;
  if(uPLOn>0.5) col+=alb*pointLights(wp,N)*mix(1.0,ao,0.5);
  return col;
}
`;

/* ---- aerial perspective: Rayleigh + haze + valley fog, coloured by the sky in the view direction ---- */
GLSL.fog = /* glsl */`
// mean of exp(-y/H) along a segment from height y0 to y0+dy (numerically safe for any camera altitude)
float expInt(float y0,float dy,float H){ y0=max(y0,-H); float y1=max(y0+dy,-H); float d=y1-y0;
  if(abs(d)<1e-3*H) return exp(-y0/H);
  return H/d*(exp(-y0/H)-exp(-y1/H)); }
// transmittance (rgb) and in-scatter colour for the segment camera → wp (un-curved world position)
vec3 fogTrans(vec3 wp, out vec3 ins){
  vec3 d=wp-uCamPos; float dist=length(d); vec3 dir=d/max(dist,1e-3);
  float y0=uCamPos.y/uExag, y1=wp.y/uExag;
  float oR=expInt(y0,y1-y0,8000.0)*dist*uFog2.y;
  float oM=expInt(y0,y1-y0,uFog.y)*dist*uFog.x;
  float top=mix(0.5*(basinAlt(uCamPos.xz)+basinAlt(wp.xz)),uFogB.x,uFogB.y)+uFog.w;
  float f0=max(y0-top,0.0), f1=max(y1-top,0.0);
  float oF=expInt(f0,f1-f0,uFog2.x)*dist*uFog.z;
  vec3 tau=vec3(5.8e-6,13.5e-6,33.1e-6)*oR + vec3(1.0,1.04,1.10)*oM + vec3(oF);
  vec3 T=exp(-tau);
  vec3 hd=normalize(vec3(dir.x, max(dir.y,0.0)*0.35+0.03, dir.z));
  vec3 sky=skyColor(hd,2.0);
  vec3 fogCol=skyAmbient(vec3(0.0,1.0,0.0))*0.95+keyLightAt(vec3(wp.x,top*uExag,wp.z))*0.10;
  float wf=oF/max(oF+oM+oR*1.5e-5,1e-6);
  ins=mix(sky,fogCol,sat(wf)*0.85);
  // ash fall: brown murk
  ins=mix(ins, lum(ins)*vec3(0.62,0.47,0.33), uFog2.z*0.8);
  return T;
}
vec3 applyFog(vec3 col,vec3 wp){ vec3 ins; vec3 T=fogTrans(wp,ins); return col*T+ins*(1.0-T); }
`;

/* ---- seasonal state shared by ground, trees, roofs: snow cover, ash cover, species colour table ---- */
GLSL.season = /* glsl */`
vec4 seasonRow(float row){ return uSp[int(row+0.5)]; }      // interpolated on the CPU from CONFIG.seasonLUT for the current date
// footprint of the ash plume on the ground (1 near the vent and down-wind)
float ashAt(vec2 xz){
  vec2 q=xz-uAshA.xy; float al=dot(q,uAshA.zw), cr=dot(q,vec2(-uAshA.w,uAshA.z));
  float w=7000.0+max(al,0.0)*0.42;
  float f=exp(-cr*cr/(w*w))*(al>0.0? exp(-al/110000.0) : exp(-al*al/(9000.0*9000.0)));
  return sat(f*1.15)*uSeason.z*uDamage;
}
// snow cover 0..1. curv: 0.5 flat, >0.5 gully, <0.5 ridge. nz: any smooth noise 0..1
float snowCover(vec2 xz,float elev,vec3 N,float curv,float nz){
  float th=atan(xz.x,-xz.y), r=length(xz);
  float st=textureLod(tDetail, vec2(th*(7.0/(2.0*PI)), r*0.00007), 2.0).b;       // radial fingers (seamless: 7 tiles round the cone)
  float st2=textureLod(tDetail, vec2(th*(19.0/(2.0*PI)), r*0.00021), 1.0).b;
  float fingers=(st-0.5)*1500.0+(st2-0.5)*600.0;
  float line=uSnow.x + fingers*uSnow.y*smoothstep(13000.0,3000.0,r) - (curv-0.5)*1500.0*uSnow.y + (nz-0.5)*260.0 + N.z*160.0;
  float c=smoothstep(line-110.0,line+110.0,elev);
  c*=1.0-0.92*smoothstep(0.50,0.80,1.0-N.y);                 // steep rock sheds snow
  float dust=uSnow.z*smoothstep(0.55,0.9,N.y+(nz-0.5)*0.35); // fresh snowfall / frost on flat ground everywhere
  c=max(c,dust);
  if(uLavaOn>0.5) for(int i=0;i<4;i++){ vec2 m=xz-uMelt[i].xy; c*=smoothstep(uMelt[i].z*0.5,uMelt[i].z*1.15+1.0,length(m)+ (nz-0.5)*uMelt[i].z*0.5); }
  return sat(c);
}
`;

/* ---- forest composition: probability of each species (fir, larch, birch, broadleaf, red pine, cherry, maple) ---- */
GLSL.species = /* glsl */`
// normalised weights: wA = fir, larch, birch, broadleaf · wB = red pine, cherry, maple
// (kept in vectors on purpose: local arrays with dynamic indexing spill to memory and were the terrain's main cost)
void speciesW(float e2,float aok,float cherry,float maple,out vec4 wA,out vec3 wB){
  float wH=smoothstep(2100.0,2380.0,e2), wL=1.0-smoothstep(1450.0,1750.0,e2), wM=sat(1.0-wH-wL);
  wA=vec4(wH*0.2+wM*0.6+wL*0.27, wH*0.55+wM*0.2+wL*0.08, wH*0.25+wM*0.2, wL*0.33);
  wB=vec3(wL*0.18, wL*0.05, wL*0.09);
  wA*=1.0-aok*0.9; wB*=1.0-aok*0.9; wA.x+=aok*0.9;
  float os=cherry*0.75+maple*0.7, o=sat(os*1.35);
  wA*=1.0-o; wB*=1.0-o; wB.y+=cherry*0.75*o/max(os,1e-3); wB.z+=maple*0.7*o/max(os,1e-3);
  float sum=dot(wA,vec4(1.0))+dot(wB,vec3(1.0)); wA/=max(sum,1e-4); wB/=max(sum,1e-4);
}
// species index whose cumulative weight first exceeds h (0..6)
float pickSpecies(vec4 wA,vec3 wB,float h){
  float c0=wA.x, c1=c0+wA.y, c2=c1+wA.z, c3=c2+wA.w, c4=c3+wB.x, c5=c4+wB.y;
  return step(c0,h)+step(c1,h)+step(c2,h)+step(c3,h)+step(c4,h)+step(c5,h);
}
`;

/* ---- helpers to assemble shaders ---- */
const VHEAD = () => GLSL.defs + GLSL.common + GLSL.uniforms + GLSL.terrain + GLSL.logV;
const FHEAD = () => GLSL.defs + GLSL.common + GLSL.uniforms + GLSL.terrain + GLSL.sky + GLSL.light + GLSL.fog + GLSL.season + GLSL.species + GLSL.logF;
const FS_VERT = `varying vec2 vUv; void main(){ vUv=position.xy*0.5+0.5; gl_Position=vec4(position.xy,0.0,1.0); }`;
