// ───────────────────────────────────────────────────────────────────────────
// 51 · Post pipeline, part 2 — physically-based bloom (13-tap downsample /
//      tent upsample mip chain, no hard threshold), then the FINAL pass:
//      wavefront refraction with RGB dispersion, zoom-velocity chromatic
//      aberration, ACES filmic, a hard Wong Kar-wai / 2049 grade, vignette,
//      and the composite of drawing over world. Optional step-printed smear.
// ───────────────────────────────────────────────────────────────────────────
class BloomPass extends Pass {
  constructor(levels = 6) {
    super(); this.needsSwap = false; this.levels = levels; this.mips = [];
    for (let i = 0; i < levels; i++) this.mips.push(new THREE.WebGLRenderTarget(2, 2, { ...HDR, depthBuffer: false }));
    this.down = fsMat(/* glsl */`
      layout(location=0) out vec4 o; in vec2 vUv; uniform sampler2D t; uniform vec2 uTx; uniform float uPre;
      vec3 S(float x,float y){return texture(t,vUv+vec2(x,y)*uTx).rgb;}
      void main(){
        vec3 e=S(0.,0.),a=S(-2.,2.),b=S(0.,2.),c=S(2.,2.),d=S(-2.,0.),f=S(2.,0.),g=S(-2.,-2.),h=S(0.,-2.),i=S(2.,-2.);
        vec3 j=S(-1.,1.),k=S(1.,1.),l=S(-1.,-1.),m=S(1.,-1.);
        vec3 col=e*.125+(a+c+g+i)*.03125+(b+d+f+h)*.0625+(j+k+l+m)*.125;
        if(uPre>.5){col=min(col,vec3(48.));float br=max(col.r,max(col.g,col.b));col*=.02+.98*smoothstep(.3,2.6,br);}   // soft knee, kills fireflies
        o=vec4(col,1.);
      }`, { t: { value: null }, uTx: { value: new THREE.Vector2() }, uPre: { value: 0 } });
    this.up = fsMat(/* glsl */`
      layout(location=0) out vec4 o; in vec2 vUv; uniform sampler2D t; uniform vec2 uTx;
      vec3 S(float x,float y){return texture(t,vUv+vec2(x,y)*uTx).rgb;}
      void main(){
        vec3 c=S(-1.,1.)+S(1.,1.)+S(-1.,-1.)+S(1.,-1.)+2.*(S(0.,1.)+S(0.,-1.)+S(1.,0.)+S(-1.,0.))+4.*S(0.,0.);
        o=vec4(c/16.,1.);
      }`, { t: { value: null }, uTx: { value: new THREE.Vector2() } },
      { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor });
    this.fq = new FullScreenQuad(this.down);
  }
  setSize(w, h) { this.mips.forEach((m, i) => m.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1)))); }
  get texture() { return this.mips[0].texture; }
  render(renderer) {
    let src = resolveRT.textures[0], sw = resolveRT.width, sh = resolveRT.height;
    this.fq.material = this.down;
    for (let i = 0; i < this.levels; i++) {
      const m = this.mips[i];
      this.down.uniforms.t.value = src; this.down.uniforms.uTx.value.set(1 / sw, 1 / sh); this.down.uniforms.uPre.value = i === 0 ? 1 : 0;
      renderer.setRenderTarget(m); this.fq.render(renderer);
      src = m.texture; sw = m.width; sh = m.height;
    }
    this.fq.material = this.up;
    for (let i = this.levels - 2; i >= 0; i--) {
      const s = this.mips[i + 1];
      this.up.uniforms.t.value = s.texture; this.up.uniforms.uTx.value.set(1 / s.width, 1 / s.height);
      renderer.setRenderTarget(this.mips[i]); this.fq.render(renderer);
    }
  }
}

const FU = {
  tH: { value: resolveRT.textures[0] }, tI: { value: resolveRT.textures[1] }, tB: { value: null },
  uRes: { value: new THREE.Vector2(1, 1) }, uHeroS: { value: new THREE.Vector2(0.5, 0.4) },
  uCut: { value: [new THREE.Vector4(0.5, 0.5, 0, 0), new THREE.Vector4(0.5, 0.5, 0, 0), new THREE.Vector4(0.5, 0.5, 0, 0)] },   // SEVER: point, angle, opening
  uCutF: { value: [0, 0, 0] }, uInv: { value: 0 },
  uCA: { value: 0 }, uTime: U.uTime, uBloom: { value: 0.36 }, uExpo: { value: 1.15 }, uVig: { value: 0.9 }, uLevels: { value: 6 },
};
const finalMat = fsMat(/* glsl */`
layout(location=0) out vec4 o; in vec2 vUv;
uniform sampler2D tH,tI,tB; uniform vec2 uRes,uHeroS; uniform float uCA,uTime,uBloom,uExpo,uVig,uLevels,uInv;
uniform vec4 uCut[3]; uniform float uCutF[3];
float sq(float x){return x*x;}
vec3 spectrum(float t){return .5+.5*cos(6.28318*(t+vec3(0.,.33,.67)));}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
// ACES filmic (RRT+ODT fit, S. Hill)
vec3 aces(vec3 c){
  c=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*c;
  c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081);
  return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c,0.,1.);
}
void main(){
  vec2 uv=vUv;float asp=uRes.x/uRes.y;
  // SEVER: each cut slides the two halves of the picture apart along itself and opens a wound between them
  float gapM=0.,gapS=0.,cutE=0.,cutF=0.;vec3 cutC=vec3(0.);
  for(int i=0;i<3;i++){
    vec4 k=uCut[i];float fz=uCutF[i];
    if(k.w<=.0005&&fz<=.0005)continue;
    vec2 d=vec2(cos(k.z),sin(k.z)),n=vec2(-d.y,d.x),q=(uv-k.xy)*vec2(asp,1.);
    float sd=dot(q,n),al=dot(q,d),sg=sd<0.?-1.:1.,a=abs(sd);
    float gw=.017*k.w*(1.-.6*smoothstep(.2,1.25,abs(al)))*(1.+.22*sin(al*21.+k.z*9.));   // the wound narrows toward its ends
    float in0=1.-smoothstep(gw-.0016,gw,a);
    gapM=max(gapM,in0);gapS=max(gapS,in0*smoothstep(gw*.25,gw,a));
    uv-=(n*sg*gw+d*sg*.05*k.w)/vec2(asp,1.);
    float eg=exp(-sq((a-gw)/.0038))*min(k.w*4.,1.);
    cutE+=eg+fz*exp(-sq(sd/.004));cutF+=fz*exp(-sq(sd/.0021));
    cutC+=(eg*1.5+fz*exp(-sq(sd/.004)))*(.35+spectrum(al*1.6+sg*.17+uTime*.5+float(i)*.31))+fz*exp(-sq(sd/.0016))*2.;
  }
  vec2 c=uv-.5;
  // the wavefront is a lens: bend the image radially from the protagonist, more for red than blue
  float band=texture(tH,uv).a;
  vec2 dh=uv-uHeroS;dh.x*=asp;dh/=length(dh)+1e-4;dh.x/=asp;
  vec2 disp=dh*band*.016;
  vec2 ca=c*(dot(c,c)*1.6+.12)*uCA;                                        // lens CA ∝ |dθ/dt|
  vec3 hdr=vec3(texture(tH,uv-disp*1.8-ca).r,texture(tH,uv-disp).g,texture(tH,uv-disp*.25+ca).b);
  vec3 bl=vec3(texture(tB,uv-ca*1.5).r,texture(tB,uv).g,texture(tB,uv+ca*1.5).b)/uLevels;
  vec3 strk=vec3(0.);                                                      // anamorphic streak: bloom smeared along x, cold
  for(int i=-6;i<=6;i++){float w=1.-abs(float(i))/7.;strk+=texture(tB,uv+vec2(float(i)*.016,0.)).rgb*w;}
  strk/=7.*uLevels;
  vec3 lit=(hdr+bl*uBloom*vec3(1.06,.98,.96)+strk*vec3(.3,.55,1.)*.34)*uExpo;   // faint warm halation
  vec3 g=pow(aces(lit),vec3(1./2.2));
  // grade: crushed blacks, hard S-curve, teal-green shadows, amber highlights, heavy saturation
  g=mix(g,g*g*(3.-2.*g),.8);
  float lum=dot(g,vec3(.2126,.7152,.0722));
  g=mix(vec3(lum),g,1.34);
  g+=vec3(-.016,.012,.018)*smoothstep(0.,.22,lum)*(1.-lum)*(1.-lum);
  g*=mix(vec3(1.),vec3(1.06,1.,.9),smoothstep(.55,1.,lum));
  g=max(g-.02,0.)*1.03;
  g*=1.-uVig*pow(length(c)*1.42,2.6);
  g=max(g+(h21(uv*uRes+fract(uTime)*91.)-.5)*.024,0.);
  // drawing over world. On paper, light cannot add — it stains, like colour bleeding into the sheet;
  // on ink it does add, so pen lines catch fire before they dissolve.
  float r=texture(tI,uv).a;
  vec3 ink=vec3(texture(tI,uv-disp*2.4).r,texture(tI,uv-disp*1.2).g,texture(tI,uv).b);
  float gm=max(g.r,max(g.g,g.b));vec3 hue=g/max(gm,1e-3);
  float paperness=clamp(dot(ink,vec3(.38)),0.,1.);
  vec3 stained=ink*mix(vec3(1.),hue*.88+.12,clamp(gm*1.35,0.,.92))+g*.8*(1.-paperness);
  vec3 col=mix(stained,g,r);
  // beneath the neon world lies the paper; beneath the paper, the dark
  vec3 pap=vec3(.925,.893,.826)*(1.-.05*h21(floor(vUv*uRes*.5))-.45*gapS);
  vec3 und=mix(vec3(.012,.007,.03)+spectrum(vUv.x*1.5+vUv.y+uTime*.15)*.07*(1.-gapS),pap,r);
  col=mix(col,und,gapM);
  vec3 cn=cutC/max(max(cutC.r,max(cutC.g,cutC.b)),1e-3);
  col=mix(col*mix(vec3(1.),cn*.9,clamp(cutE,0.,1.)*.85),col+cutC,r);           // on paper the edge stains, in the world it burns
  col=mix(col,vec3(.07,.07,.09),clamp(cutF,0.,1.)*(1.-r));
  col=mix(col,1.-col,uInv);
  o=vec4(clamp(col,0.,1.),1.);
}`, FU);

// Step-printing: when time dilates, frames smear into each other (Chungking Express).
const SM = { k: 0 };
class FinalPass extends Pass {
  constructor() {
    super(); this.fq = new FullScreenQuad(finalMat); this.valid = false; this.i = 0;
    const LDR = { type: THREE.UnsignedByteType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
    this.cur = new THREE.WebGLRenderTarget(2, 2, LDR); this.hist = [new THREE.WebGLRenderTarget(2, 2, LDR), new THREE.WebGLRenderTarget(2, 2, LDR)];
    this.mix = fsMat(/* glsl */`layout(location=0) out vec4 o; in vec2 vUv; uniform sampler2D a,b; uniform float k;
      void main(){vec3 x=texture(a,vUv).rgb,y=texture(b,vUv).rgb;o=vec4(mix(x,y,k),1.);}`, { a: { value: null }, b: { value: null }, k: { value: 0 } });
  }
  setSize(w, h) { this.cur.setSize(w, h); this.hist.forEach(t => t.setSize(w, h)); this.valid = false; }
  blit(renderer, a, b, k, target) {
    this.fq.material = this.mix; this.mix.uniforms.a.value = a; this.mix.uniforms.b.value = b; this.mix.uniforms.k.value = k;
    renderer.setRenderTarget(target); this.fq.render(renderer);
  }
  render(renderer) {
    FU.tB.value = bloomPass.texture; FU.uRes.value.set(resolveRT.width, resolveRT.height);
    this.fq.material = finalMat;
    if (SM.k < 0.01) { renderer.setRenderTarget(null); this.fq.render(renderer); this.valid = false; return; }
    renderer.setRenderTarget(this.cur); this.fq.render(renderer);
    const h0 = this.hist[this.i], h1 = this.hist[1 - this.i];
    this.blit(renderer, this.cur.texture, this.valid ? h0.texture : this.cur.texture, this.valid ? SM.k : 0, h1);
    this.blit(renderer, h1.texture, h1.texture, 0, null);
    this.i = 1 - this.i; this.valid = true;
  }
}

const bloomPass = new BloomPass(6);
const finalPass = new FinalPass();
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(2, 2));
composer.addPass(new GBufferPass());
composer.addPass(new ResolvePass());
composer.addPass(bloomPass);
composer.addPass(finalPass);

function resize() {
  const w = Math.max(1, canvas.clientWidth || innerWidth), h = Math.max(1, canvas.clientHeight || innerHeight);
  const pr = pixelRatioFor(w, h);
  renderer.setPixelRatio(pr); renderer.setSize(w, h, false);
  const bw = Math.max(2, Math.floor(w * pr)), bh = Math.max(2, Math.floor(h * pr));
  gRT.setSize(bw, bh); resolveRT.setSize(bw, bh); mirrorRT.setSize(bw >> 1, bh >> 1);
  bloomPass.setSize(bw, bh); finalPass.setSize(bw, bh);
  RU.uLine.value = clamp(bh / 1000, 1.0, 2.2);
  camera.aspect = w / h;
}
addEventListener('resize', resize); resize();
