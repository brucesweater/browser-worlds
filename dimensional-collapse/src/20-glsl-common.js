// ───────────────────────────────────────────────────────────────────────────
// 20 · GLSL shared chunks — projection (dolly + anamorphic flatten + mirror),
//      lighting (GGX, 10 practicals), analytic volumetric fog, ink G-buffer.
//
// G-buffer layout (two HDR attachments + depth):
//   oC.rgb  lit HDR colour            oC.a  ink overlay (additive sprites draw ink here)
//   oA.rg   view-space normal xy      oA.b  ink tone 0..1 (0 paper → 1 solid sumi)
//   oA.a    line id (any discontinuity becomes a drawn line)
// ───────────────────────────────────────────────────────────────────────────
const GLSL_NOISE = /* glsl */`
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+17.1;a*=.5;}return s;}
`;

// Vertex: every material projects through proj(). Three things happen there:
//  1. uMirror=-1 reflects the world in the wet ground plane (and flips clip-y so
//     triangle winding survives) — used by the planar-reflection pass.
//  2. Anamorphic compensation lives in projectionMatrix itself (see flattenProjection
//     in 70-main): its w row is blended from perspective (w = -z) toward the constant
//     focal distance (w = d), which is an exact orthographic projection matching the
//     perspective frustum at the focal plane. Still one projective matrix, so depth
//     stays screen-linear and the depth buffer stays valid.
const GLSL_VERT = /* glsl */`
uniform float uMirror,uFlat,uFocus,uTime;
uniform vec2 uRes;
uniform vec3 uEye;
out vec3 vW; out vec3 vN; out float vCw;
vec4 proj(vec3 wp){
  vec4 c=projectionMatrix*(viewMatrix*vec4(wp.x,wp.y*uMirror,wp.z,1.));
  c.y*=uMirror;return c;
}
float pxW(float w){return 2.*w/(projectionMatrix[1][1]*uRes.y);}   // metres per pixel at clip-w
`;

const GLSL_FRAG = /* glsl */`
layout(location=0) out vec4 oC;
layout(location=1) out vec4 oA;
uniform float uMirror,uTime,uFlash,uP,uGlitch,uFog,uScat,uWet,uFogStart,uWaveR;
uniform vec3 uEye,uAmb,uHazeA,uHazeB,uHazeDir,uHeroW;
uniform vec4 uFold;
uniform vec4 uLPos[${NL}];
uniform vec3 uLCol[${NL}];
uniform vec3 uLDir[${NL}];
in vec3 vW; in vec3 vN; in float vCw;
const float PI=3.14159265;
${GLSL_NOISE}
vec3 gGath;                                   // un-shadowed light arriving at the point (for rims, rain)
bool paper(vec3 P){return distance(P,uHeroW)>uWaveR*1.45+4.&&distance(P,uFold.xyz)>uFold.w+1.;}   // still ahead of the wavefront: skip all light
float lAtt(int i,vec3 P,out vec3 L){
  L=uLPos[i].xyz-P; float d2=dot(L,L); float d=sqrt(d2); L/=d;
  float q=d/uLPos[i].w; q*=q; float win=clamp(1.-q*q,0.,1.);
  float cone=dot(uLDir[i],uLDir[i])<.5?.6:smoothstep(-.3,.35,dot(-L,uLDir[i]));
  return win*win*cone/(1.+d2);
}
vec3 lights(vec3 P,vec3 N,vec3 V,vec3 alb,float rough,float metal,float ao){
  vec3 F0=mix(vec3(.04),alb,metal),dif=alb*(1.-metal);
  float a=max(rough*rough,.0025),a2=a*a,nv=max(dot(N,V),1e-3);
  float k=(rough+1.);k=k*k/8.;
  gGath=vec3(0.);if(paper(P))return vec3(0.);
  vec3 c=dif*uAmb*ao;
  for(int i=0;i<${NL};i++){
    vec3 L;float at=lAtt(i,P,L);
    gGath+=uLCol[i]*at;
    float nl=max(dot(N,L),0.);
    if(nl*at<1e-6)continue;
    vec3 Hh=normalize(L+V);float nh=max(dot(N,Hh),0.),vh=max(dot(V,Hh),0.);
    float dn=nh*nh*(a2-1.)+1.;float D=a2/(PI*dn*dn);
    float G=(nv/(nv*(1.-k)+k))*(nl/(nl*(1.-k)+k));
    vec3 F=F0+(1.-F0)*pow(max(1.-vh,0.),5.);
    c+=(dif/PI+min(D*G/(4.*nv*nl+1e-3),60.)*F)*uLCol[i]*at*nl*ao;
  }
  // lightning: one hard cold key from the sky
  vec3 Lf=normalize(vec3(.35,.85,-.38));
  c+=(dif*max(dot(N,Lf),0.)+F0*pow(max(dot(N,normalize(Lf+V)),0.),40./max(rough,.05)))*vec3(.62,.74,1.)*uFlash*3.2;
  return c;
}
// Haze colour seen along a direction (also used as a cheap environment for glass)
vec3 hazeEnv(vec3 rd){
  float g=pow(max(dot(rd,uHazeDir),0.),9.);
  float up=clamp(rd.y,0.,1.);
  return mix(uHazeA*(1.-.7*up),uHazeB,g*(1.-up*.6))+vec3(.5,.62,1.)*uFlash*.6*(.3+up);
}
// Distance fog + closed-form single scattering from the practical lights:
//   ∫ dt / |q + v t|²  =  [atan((T+b)/s) − atan(b/s)] / s
vec3 fog(vec3 col,vec3 P){
  if(paper(P))return col;
  vec3 rd=P-uEye;float T=length(rd);rd/=T;
  float T0=min(uFogStart,T);vec3 O=uEye+rd*T0;T-=T0;     // air only counts from where the 68° camera would stand
  float tr=exp(-T*uFog);
  vec3 ins=vec3(0.);
  for(int i=0;i<${NL};i++){
    vec3 q=O-uLPos[i].xyz;float b=dot(rd,q);float s=sqrt(max(dot(q,q)-b*b,.09));
    ins+=uLCol[i]*(atan((T+b)/s)-atan(b/s))/s;
  }
  return col*tr+hazeEnv(rd)*(1.-tr)+ins*uScat;
}
float fogTr(vec3 P){return exp(-max(length(P-uEye)-uFogStart,0.)*uFog);}
float cel(vec3 N){return 1.-smoothstep(-.12,.42,dot(N,normalize(vec3(-.5,.72,.48))));}
vec4 aux(vec3 N,float tone,float id){vec3 n=normalize(mat3(viewMatrix)*N);return vec4(n.xy*.5+.5,clamp(tone,0.,1.),id);}
`;

// Material factory: all share the U uniform objects by reference.
function mat(vs, fs, extra = {}, opts = {}) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    uniforms: Object.assign({}, U, extra),
    vertexShader: GLSL_VERT + vs,
    fragmentShader: GLSL_FRAG + fs,
    ...opts,
  });
}
// Blend presets that keep the G-buffer coherent (see layout note above).
const BLEND_ADD = {       // rgb += src.rgb, ink overlay += src.a, aux untouched when oA = 0
  transparent: true, depthWrite: false, blending: THREE.CustomBlending,
  blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
  blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor,
};
const BLEND_OVER = {      // premultiplied over for colour, full overwrite for aux (oA.a = 1)
  transparent: true, depthWrite: true, blending: THREE.CustomBlending,
  blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
};
