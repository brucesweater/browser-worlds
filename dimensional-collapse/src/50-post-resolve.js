// ───────────────────────────────────────────────────────────────────────────
// 50 · Post pipeline, part 1 — render targets, G-buffer + mirror pass, and the
//      RESOLVE pass that decides, per pixel, whether the world is still a
//      drawing, a neon wireframe, or fully materialised.
// ───────────────────────────────────────────────────────────────────────────
const depthTex = new THREE.DepthTexture(2, 2);
depthTex.type = THREE.FloatType; depthTex.format = THREE.DepthFormat;
depthTex.minFilter = depthTex.magFilter = THREE.NearestFilter;
const HDR = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, stencilBuffer: false };
const gRT = new THREE.WebGLRenderTarget(2, 2, { ...HDR, count: 2, samples: Q.msaa, depthBuffer: true, depthTexture: depthTex });
const mirrorRT = new THREE.WebGLRenderTarget(2, 2, { ...HDR, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, depthBuffer: true });
const resolveRT = new THREE.WebGLRenderTarget(2, 2, { ...HDR, count: 2, depthBuffer: false });
U.tMirror.value = mirrorRT.texture;

const FS_VS = /* glsl */`out vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;
function fsMat(fs, uniforms, opts = {}) {
  return new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms, vertexShader: FS_VS, fragmentShader: fs, depthTest: false, depthWrite: false, ...opts });
}

class GBufferPass extends Pass {
  constructor() { super(); this.needsSwap = false; }
  render(renderer) {
    const eye = U.uEye.value, cp = camera.position;
    if (U.uWaveR.value > 0.02 || U.uFold.value.w > 0.05) {                          // wet-ground mirror: same scene, world reflected in y = 0
      U.uMirror.value = -1; eye.set(cp.x, -cp.y, cp.z); U.uRes.value.set(mirrorRT.width, mirrorRT.height);
      camera.layers.set(L_MAIN);
      renderer.setRenderTarget(mirrorRT); renderer.clear(); renderer.render(scene, camera);
    }
    U.uMirror.value = 1; eye.copy(cp); U.uRes.value.set(gRT.width, gRT.height);
    camera.layers.enableAll();
    renderer.setRenderTarget(gRT); renderer.clear(); renderer.render(scene, camera);
  }
}

const RU = {
  tC: { value: gRT.textures[0] }, tA: { value: gRT.textures[1] }, tD: { value: depthTex },
  uCamW: { value: camera.matrixWorld }, uPr: { value: new THREE.Vector4() }, uPz: { value: new THREE.Vector4() }, uRes: { value: new THREE.Vector2(1, 1) },
  uHero: { value: HERO }, uFlat: U.uFlat, uFocus: U.uFocus, uWaveR: U.uWaveR, uTime: U.uTime,
  uFold: U.uFold, uShockR: { value: 0 }, uShockA: { value: 0 }, uLine: { value: 1.2 }, uGate: { value: 0 }, uBoil: { value: 0 },
};
const resolveMat = fsMat(/* glsl */`
layout(location=0) out vec4 o0;          // rgb: HDR light (zero where the page is still paper)   a: refraction strength of the wavefront
layout(location=1) out vec4 o1;          // rgb: the drawing (display-referred)                    a: reveal 0 paper → 1 world
in vec2 vUv;
uniform sampler2D tC,tA,tD;
uniform mat4 uCamW; uniform vec4 uPr,uPz; uniform vec2 uRes; uniform vec3 uHero;
uniform float uFlat,uFocus,uWaveR,uTime,uShockR,uShockA,uLine,uGate,uBoil; uniform vec4 uFold;
${GLSL_NOISE}
float vz(float d){float n=d*2.-1.;return (uPz.y-n*uPz.w)/(n*uPz.z-uPz.x);}  // view z from depth (general projective z/w rows)
float cw(float z){return uPz.z*z+uPz.w;}                                  // clip w at view z
vec3 wpos(vec2 uv,float z){float w=cw(z);vec2 n=uv*2.-1.;                  // inverse projection, flatten included
  return (uCamW*vec4(n.x*w/uPr.x,n.y*w/uPr.y,z,1.)).xyz;}
float sq(float x){return x*x;}
vec3 spectrum(float t){return .5+.5*cos(6.28318*(t+vec3(0.,.33,.67)));}
void main(){
  vec2 px=1./uRes,fc=vUv*uRes;
  // the pen never follows the model exactly: low-frequency tremor, re-drawn a few times a second
  vec2 wob=(vec2(vn(fc/70.+uBoil),vn(fc/70.+31.7+uBoil))-.5)*1.7*px;
  vec2 uv=vUv+wob;
  vec4 C=texture(tC,vUv),A=texture(tA,uv);
  float z=vz(texture(tD,vUv).x);vec3 W=wpos(vUv,z);
  float dist=min(length(W-uHero),430.);
  // ── Roberts-cross edges on depth, normal and line-id ──
  float lw=uLine*(.82+.42*vn(fc/37.+uBoil*2.));                           // pen pressure
  vec2 e=px*lw;
  vec2 q0=uv-e,q1=uv+e,q2=uv+vec2(e.x,-e.y),q3=uv+vec2(-e.x,e.y);
  vec4 a0=texture(tA,q0),a1=texture(tA,q1),a2=texture(tA,q2),a3=texture(tA,q3);
  float z0=vz(texture(tD,q0).x),z1=vz(texture(tD,q1).x),z2=vz(texture(tD,q2).x),z3=vz(texture(tD,q3).x);
  float nE=length(a0.xy-a1.xy)+length(a2.xy-a3.xy);
  float iE=abs(a0.w-a1.w)+abs(a2.w-a3.w);
  vec2 nxy=A.xy*2.-1.;float nz=sqrt(max(1.-dot(nxy,nxy),0.));
  float wpx=2.*cw(z)/(uPr.y*uRes.y);                        // metres per pixel at this depth
  float slope=sqrt(max(1.-nz*nz,0.))/max(nz,.05);
  float zE=(abs(z0-z1)+abs(z2-z3))/(wpx*lw*2.83*(1.+2.*slope)+.02);        // jump vs. what a tilted plane would give
  float edge=max(max(smoothstep(.22,.5,nE)*.9,smoothstep(.004,.03,iE)*.8),smoothstep(2.2,4.,zE));
  // ── the drawing: cel bands → hatch / cross-hatch / solid sumi, on fibrous paper ──
  float tone=A.z;vec2 hp=fc/uLine;
  float hn=vn(hp*.045);
  float l1=abs(fract((hp.x+hp.y)/6.5+hn*.3)-.5)*2.,l2=abs(fract((hp.x-hp.y)/6.5+hn*.3+.3)-.5)*2.;
  float t1=smoothstep(.24,.42,tone),t2=smoothstep(.52,.7,tone),t3=smoothstep(.84,.93,tone);
  float h1=t1*(1.-smoothstep(.16,.38,l1+(1.-t1)*.3)),h2=t2*(1.-smoothstep(.16,.38,l2));
  float ink=max(max(max(h1,h2),t3),edge);
  ink=max(ink,clamp(C.a,0.,1.)*.92);                                      // rain strokes, hologram ghosts
  vec3 paper=vec3(.925,.893,.826)*(1.-.04*fbm(fc*.011/uLine)-.028*vn(fc*.9+uBoil*13.));
  paper*=1.-.11*smoothstep(.32,.86,length(vUv-.5));
  vec3 inkRGB=mix(paper,vec3(.082,.078,.092),clamp(ink*(.86+.14*vn(fc*.35)),0.,1.));
  // ── the shockwave ──  s<0 ahead of the front (paper), 0..1 the wireframe band, >1 materialised
  float nse=fbm(W.xz*.32+W.y*.21+uTime*.07)*2.-1.;
  float wv=1.2+.1*uWaveR;
  float s=(uWaveR-dist+nse*wv*.4)/wv-.7*(1.-smoothstep(0.,2.5,uWaveR));
  float r=smoothstep(0.,.32,s),matz=smoothstep(.38,1.15,s);
  // FLATLAND: inside the thrown sphere the dimension is inverted — world becomes drawing, drawing becomes world
  float fl=length(W-uFold.xyz),fd=uFold.w-fl+nse*.3,fon=step(.02,uFold.w);
  float fm=smoothstep(0.,.16+.03*uFold.w,fd)*fon;
  r=mix(r,1.-r,fm);matz=mix(matz,1.-matz,fm);
  vec3 fband=vec3(exp(-sq((fd+.1)/.09)),exp(-sq(fd/.09)),exp(-sq((fd-.1)/.09)))*fon;
  vec3 ffront=fband*(.5+1.2*spectrum(.9*(1.-nz)+fl*.35+uTime*.22))*(3.5+8.*edge);
  vec3 Nw=mat3(uCamW)*vec3(nxy,nz);
  vec3 gq=W*.5,gf=abs(fract(gq-.5)-.5)/max(fwidth(gq),1e-4);               // 2 m world lattice
  vec3 gl3=(1.-smoothstep(0.,1.3,gf))*(1.-abs(Nw));
  float grid=max(max(gl3.x,gl3.y),gl3.z)/(1.+dist*.035);
  vec3 wcol=mix(vec3(.04,.85,1.),vec3(1.,.1,.55),.5+.5*sin(dist*.33-uTime*1.4+W.y*.25));
  vec3 hdr=mix(vec3(.002,.004,.012)+wcol*(edge*5.+grid*.7),C.rgb,matz);
  hdr+=wcol*edge*2.2*matz*(1.-smoothstep(1.15,2.4,s));                     // lines keep glowing a beat after the surface forms
  // chromatic dispersion: three fronts, red leads and blue trails; hue also turns with facing like a thin film
  const float sg=.085;
  vec3 band=vec3(exp(-sq((s+.1)/sg)),exp(-sq(s/sg)),exp(-sq((s-.1)/sg)));
  vec3 irid=spectrum(.85*(1.-nz)+dist*.045-uTime*.08+nse*.25);
  vec3 front=band*(.55+1.15*irid)*(5.+9.*edge)*uGate;
  // kinetic ring thrown off when bullet-time is released
  float sw=1.+.06*uShockR,ss=(uShockR-dist)/sw;
  vec3 sband=vec3(exp(-sq((ss+.28)/.3)),exp(-sq(ss/.3)),exp(-sq((ss-.28)/.3)))*uShockA;
  vec3 shock=sband*(.5+spectrum(dist*.06+.6*(1.-nz)-uTime*.3))*(2.5+6.*edge);
  float bandS=exp(-sq(s/.16))*uGate+exp(-sq(ss/.5))*uShockA*1.4;
  o0=vec4(hdr*r+front+ffront+shock*(.35+.65*r),bandS+fband.g*.7);
  o1=vec4(inkRGB,r);
}`, RU);

class ResolvePass extends Pass {
  constructor() { super(); this.needsSwap = false; this.fsq = new FullScreenQuad(resolveMat); }
  render(renderer) {
    const pe = camera.projectionMatrix.elements;
    RU.uPr.value.set(pe[0], pe[5], 0, 0); RU.uPz.value.set(pe[10], pe[14], pe[11], pe[15]);
    RU.uRes.value.set(gRT.width, gRT.height);
    renderer.setRenderTarget(resolveRT); this.fsq.render(renderer);
  }
}
