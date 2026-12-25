// ───────────────────────── shaders ─────────────────────────
const GLSL_NOISE = /* glsl */`
vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 permute(vec4 x){return mod289(((x*34.0)+1.0)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1.0/6.0,1.0/3.0); const vec4 D=vec4(0.0,0.5,1.0,2.0);
  vec3 i=floor(v+dot(v,C.yyy)); vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz); vec3 l=1.0-g; vec3 i1=min(g.xyz,l.zxy); vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx; vec3 x2=x0-i2+C.yyy; vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
  float n_=0.142857142857; vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.0*floor(p*ns.z*ns.z); vec4 x_=floor(j*ns.z); vec4 y_=floor(j-7.0*x_);
  vec4 x=x_*ns.x+ns.yyyy; vec4 y=y_*ns.x+ns.yyyy; vec4 h=1.0-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy); vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.0+1.0; vec4 s1=floor(b1)*2.0+1.0; vec4 sh=-step(h,vec4(0.0));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy; vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x); vec3 p1=vec3(a0.zw,h.y); vec3 p2=vec3(a1.xy,h.z); vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x; p1*=norm.y; p2*=norm.z; p3*=norm.w;
  vec4 m=max(0.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0); m=m*m;
  return 42.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}
vec3 snoise3(vec3 x){
  return vec3(snoise(x), snoise(x+vec3(31.416,-47.853,12.793)), snoise(x+vec3(-233.145,97.42,-11.7)));
}
vec3 curlNoise(vec3 p){
  const float e=0.08;
  vec3 dx=vec3(e,0.0,0.0), dy=vec3(0.0,e,0.0), dz=vec3(0.0,0.0,e);
  vec3 px0=snoise3(p-dx), px1=snoise3(p+dx);
  vec3 py0=snoise3(p-dy), py1=snoise3(p+dy);
  vec3 pz0=snoise3(p-dz), pz1=snoise3(p+dz);
  float x=py1.z-py0.z-pz1.y+pz0.y;
  float y=pz1.x-pz0.x-px1.z+px0.z;
  float z=px1.y-px0.y-py1.x+py0.x;
  return vec3(x,y,z)/(2.0*e);
}
float hash12(vec2 p){ vec3 p3=fract(vec3(p.xyx)*0.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
`;

const SIM_VERT = /* glsl */`
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

const VEL_FRAG = /* glsl */`
precision highp float;
uniform sampler2D uPos, uVel, uTargetA, uTargetB;
uniform float uMorph, uTime, uDt, uSpring, uTurb, uNoiseFreq, uDampBase, uScale, uImpulse, uMaxSpeed;
uniform mat3 uRot;
uniform vec3 uHandPos[2];
uniform vec3 uHandVel[2];
uniform vec4 uHandParams[2]; // x mode (1 repel, 2 attract, 3 pin), y radius, z strength, w active
varying vec2 vUv;
${GLSL_NOISE}
void main(){
  vec4 P = texture2D(uPos, vUv); vec3 p = P.xyz;
  vec3 v = texture2D(uVel, vUv).xyz;
  vec3 tA = texture2D(uTargetA, vUv).xyz;
  vec3 tB = texture2D(uTargetB, vUv).xyz;
  float m = smoothstep(0.0, 1.0, uMorph);
  vec3 tgt = uRot * (mix(tA, tB, m) * uScale);
  vec3 toT = tgt - p;
  v += toT * uSpring * uDt;
  vec3 cn = curlNoise(p * uNoiseFreq + vec3(0.0, uTime * 0.06, uTime * 0.04));
  v += cn * uTurb * (0.35 + P.w * 2.0) * uDt;
  for (int i = 0; i < 2; i++) {
    vec4 hp = uHandParams[i];
    if (hp.w < 0.5) continue;
    vec3 d = p - uHandPos[i];
    float r = length(d) + 1e-4;
    vec3 dir = d / r;
    float fall = exp(-(r * r) / (hp.y * hp.y));
    float wide = exp(-r / (hp.y * 2.6));
    if (hp.x < 1.5) {
      // open palm: shove + wind
      v += dir * fall * hp.z * uDt;
      v += uHandVel[i] * (fall * 1.6 + wide * 0.25) * uDt;
    } else if (hp.x < 2.5) {
      // fist: gravity well with a swirl; a short-range push keeps a hollow core so an accretion ring forms
      float core = exp(-(r * r) / (0.42 * 0.42));
      v -= dir * (fall * hp.z * 0.8 + wide * hp.z * 0.07 - core * hp.z * 1.6) * uDt;
      vec3 tang = cross(vec3(0.0, 0.0, 1.0), dir);
      v += tang * (fall * 1.1 + wide * 0.35) * hp.z * uDt;
      v += uHandVel[i] * fall * 0.8 * uDt;
    } else {
      // pinch / fingertip: tight knot that orbits
      v -= dir * (fall * hp.z + wide * hp.z * 0.08) * uDt;
      vec3 tang = cross(vec3(0.0, 1.0, 0.0), dir);
      v += tang * fall * hp.z * 0.55 * uDt;
      v += uHandVel[i] * fall * 1.2 * uDt;
    }
  }
  if (uImpulse > 0.0) {
    vec3 radial = normalize(p + vec3(0.0013, -0.0007, 0.0011));
    v += radial * uImpulse * (0.55 + 0.9 * hash12(vUv * 913.7));
    v += cn * uImpulse * 0.35;
  }
  v *= pow(uDampBase, uDt * 60.0);
  float sp = length(v);
  if (sp > uMaxSpeed) v *= uMaxSpeed / sp;
  gl_FragColor = vec4(v, 1.0);
}
`;

const POS_FRAG = /* glsl */`
precision highp float;
uniform sampler2D uPos, uVel;
uniform float uDt, uHeatK;
varying vec2 vUv;
void main(){
  vec4 P = texture2D(uPos, vUv);
  vec3 v = texture2D(uVel, vUv).xyz;
  vec3 p = P.xyz + v * uDt;
  float heat = max(P.w * pow(0.965, uDt * 60.0), clamp(length(v) * uHeatK, 0.0, 1.0));
  gl_FragColor = vec4(p, heat);
}
`;

const POINT_VERT = /* glsl */`
precision highp float;
attribute vec2 aUv;
attribute float aRand;
uniform sampler2D uPos;
uniform float uSize, uPR, uScale, uTime;
uniform vec3 uColA, uColB, uColC;
varying vec3 vCol;
varying float vSoft;
void main(){
  vec4 P = texture2D(uPos, aUv);
  vec3 pos = P.xyz; float heat = P.w;
  vec4 mv = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mv;
  float depth = max(-mv.z, 0.5);
  float sz = uSize * (0.5 + 1.0 * aRand * aRand) * (1.0 + heat * 0.8);
  gl_PointSize = clamp(sz * uPR * (10.0 / depth), 0.0, 48.0);
  float t = clamp(length(pos) / (3.3 * uScale), 0.0, 1.0);
  t = clamp(t + (aRand - 0.5) * 0.4 + 0.08 * sin(uTime * 0.4 + aRand * 6.2831), 0.0, 1.0);
  vec3 base = mix(uColA, uColB, t);
  vec3 col = mix(base, uColC, clamp(heat * 1.15, 0.0, 1.0));
  float twinkle = 0.85 + 0.3 * sin(uTime * (2.0 + aRand * 5.0) + aRand * 40.0);
  vCol = col * (0.3 + heat * 0.9 + aRand * 0.12) * twinkle;
  vSoft = 0.55 + 0.45 * aRand;
}
`;

const POINT_FRAG = /* glsl */`
precision highp float;
varying vec3 vCol;
varying float vSoft;
void main(){
  vec2 c = gl_PointCoord - 0.5;
  float d = length(c) * 2.0;
  if (d > 1.0) discard;
  float a = pow(1.0 - d, 1.6 + vSoft * 1.2);
  gl_FragColor = vec4(vCol * a, a);
}
`;

const SPARK_VERT = /* glsl */`
precision highp float;
attribute float aLife;
attribute float aSize;
uniform float uPR;
varying float vLife;
void main(){
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  float depth = max(-mv.z, 0.5);
  gl_PointSize = clamp(aSize * uPR * (10.0 / depth) * (0.4 + 0.6 * aLife), 0.0, 40.0);
  vLife = aLife;
}
`;

const SPARK_FRAG = /* glsl */`
precision highp float;
uniform vec3 uColor;
varying float vLife;
void main(){
  vec2 c = gl_PointCoord - 0.5;
  float d = length(c) * 2.0;
  if (d > 1.0 || vLife <= 0.0) discard;
  float a = pow(1.0 - d, 2.2) * vLife;
  gl_FragColor = vec4(uColor * (0.8 + 1.4 * vLife) * a, a);
}
`;

const STAR_VERT = /* glsl */`
precision highp float;
attribute float aSize;
attribute float aPhase;
uniform float uPR, uTime;
varying float vA;
void main(){
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = aSize * uPR;
  vA = 0.55 + 0.45 * sin(uTime * 0.7 + aPhase);
}
`;
const STAR_FRAG = /* glsl */`
precision highp float;
varying float vA;
void main(){
  vec2 c = gl_PointCoord - 0.5; float d = length(c) * 2.0; if (d > 1.0) discard;
  float a = pow(1.0 - d, 2.0) * vA * 0.5;
  gl_FragColor = vec4(vec3(0.75, 0.8, 1.0) * a, a);
}
`;
