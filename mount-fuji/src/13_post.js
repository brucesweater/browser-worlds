/* ============================== 14. POST-PROCESSING ==============================
   scene (HDR + log depth) → volumetrics composite, heat shimmer, shock ripple → depth of field →
   eye adaptation → god rays → bloom → ACES tone map + time-of-day grade + lens flare + dither → FXAA */
const Post = { w: 0, h: 0, bloom: [], adapt: {}, volOn: false, dof: false, frame: 0 };
const HF = () => ({ type: THREE.HalfFloatType });

function resizePost(w, h, Q) {
  w = Math.max(8, Math.floor(w)); h = Math.max(8, Math.floor(h));
  if (Post.w === w && Post.h === h && Post.q === Q) return;
  Post.w = w; Post.h = h; Post.q = Q;
  const disp = o => { if (o) { if (o.depthTexture) o.depthTexture.dispose(); o.dispose(); } };
  [Post.scene, Post.vol, Post.comp, Post.dofRT, Post.god, Post.ldr].forEach(disp); Post.bloom.forEach(l => { disp(l.d); disp(l.u); });
  Post.scene = makeRT(w, h, { type: THREE.HalfFloatType, depth: true, min: THREE.NearestFilter, mag: THREE.NearestFilter });
  Post.scene.texture.minFilter = Post.scene.texture.magFilter = THREE.LinearFilter;
  const dt = new THREE.DepthTexture(w, h); dt.type = THREE.UnsignedIntType; dt.minFilter = dt.magFilter = THREE.NearestFilter; Post.scene.depthTexture = dt;
  const vw = Math.max(8, Math.floor(w * Q.volScale)), vh = Math.max(8, Math.floor(h * Q.volScale));
  Post.vol = makeRT(vw, vh, HF());
  Post.comp = makeRT(w, h, HF()); Post.dofRT = makeRT(w, h, HF());
  Post.god = makeRT(Math.max(8, w >> 2), Math.max(8, h >> 2), HF());
  Post.ldr = makeRT(w, h, {});
  Post.bloom = []; let bw = w, bh = h;
  for (let i = 0; i < Q.bloom; i++) { bw = Math.max(4, bw >> 1); bh = Math.max(4, bh >> 1); Post.bloom.push({ d: makeRT(bw, bh, HF()), u: makeRT(bw, bh, HF()), w: bw, h: bh }); }
}

function buildPost() {
  Post.lum = makeRT(64, 64, { type: THREE.HalfFloatType, mips: true, min: THREE.LinearMipmapLinearFilter });
  const camU = { uCamR: { value: V3(1, 0, 0) }, uCamU: { value: V3(0, 1, 0) }, uCamF: { value: V3(0, 0, -1) }, uCamP: { value: V3(0, 0, 0) } };
  Post.camU = camU;
  // --- composite: scene × cloud transmittance + cloud light, lava heat shimmer, blast shock ripple
  Post.compMat = fsMat(GLSL.common + /* glsl */`
    varying vec2 vUv; uniform sampler2D tScene,tDepth,tVol; uniform float uVolOn,uLogF,uTime,uAspect;
    uniform vec3 uCamR,uCamU,uCamF,uCamP; uniform vec4 uHeat[4]; uniform vec4 uShock; uniform vec2 uShockP; uniform vec2 uVolPx;
    float viewZ(float d){ return exp2(d/uLogF)-1.0; }
    void main(){
      vec2 uv=vUv;
      // heat shimmer over lava and vents (screen-space refraction around projected hot spots)
      vec2 off=vec2(0.0);
      for(int i=0;i<4;i++){ if(uHeat[i].w>0.0){ vec2 q=(uv-uHeat[i].xy)*vec2(uAspect,1.0); q.y-=uHeat[i].z*0.6; float f=exp(-dot(q,q)/(uHeat[i].z*uHeat[i].z))*uHeat[i].w;
        off+=f*0.004*vec2(sin(uv.y*190.0+uTime*9.0+uv.x*40.0), cos(uv.x*170.0-uTime*7.0)); } }
      // spherical shock front from the opening blast
      if(uShockP.y>0.0){
        float d0=texture2D(tDepth,uv).r; vec3 dir=normalize(uCamF+(uv.x*2.0-1.0)*uCamR+(uv.y*2.0-1.0)*uCamU);
        float t=d0>=0.99999 ? max(dot(uShock.xyz-uCamP,dir),0.0) : viewZ(d0)/max(dot(dir,normalize(uCamF)),1e-3);
        vec3 wp=uCamP+dir*t; float dd=length(wp-uShock.xyz);
        float ring=exp(-pow((dd-uShock.w)/uShockP.x,2.0))*uShockP.y;
        vec3 away=normalize(wp-uShock.xyz); off+=ring*0.012*vec2(dot(away,normalize(uCamR)),dot(away,normalize(uCamU)));
      }
      uv=clamp(uv+off,0.001,0.999);
      vec4 sc=texture2D(tScene,uv); float d=texture2D(tDepth,uv).r;
      vec3 col=max(sc.rgb,0.0); float skyv=d>=0.99999 ? 1.0 : 0.0;
      if(uVolOn>0.5){
        // 4-tap tent keeps the low-res volumetrics soft; they are noisy by design (jittered ray starts)
        vec4 v=texture2D(tVol,uv)*0.4+0.15*(texture2D(tVol,uv+uVolPx)+texture2D(tVol,uv-uVolPx)+texture2D(tVol,uv+vec2(uVolPx.x,-uVolPx.y))+texture2D(tVol,uv-vec2(uVolPx.x,-uVolPx.y)));
        col=col*v.a+max(v.rgb,0.0); skyv*=v.a;
      }
      if(!(col.r==col.r && col.g==col.g && col.b==col.b)) col=vec3(0.0);      // NaN guard
      gl_FragColor=vec4(min(col,vec3(4000.0)),skyv);
    }`, Object.assign({ tScene: { value: null }, tDepth: { value: null }, tVol: { value: null }, uVolOn: { value: 0 }, uLogF: U.uLogF, uTime: U.uTime, uAspect: { value: 1 },
      uHeat: { value: [V4(0, 0, 0, 0), V4(0, 0, 0, 0), V4(0, 0, 0, 0), V4(0, 0, 0, 0)] }, uShock: { value: V4(0, 0, 0, 0) }, uShockP: { value: V2(600, 0) }, uVolPx: { value: V2(0, 0) } }, camU));
  // --- depth of field (photo mode)
  Post.dofMat = fsMat(/* glsl */`
    varying vec2 vUv; uniform sampler2D tScene,tDepth; uniform float uLogF,uFocus,uAperture; uniform vec2 uPx;
    float coc(float d){ float z=exp2(d/uLogF)-1.0; return clamp(uAperture*abs(z-uFocus)/max(z,1.0),0.0,1.0)*14.0; }
    void main(){
      float c0=coc(texture2D(tDepth,vUv).r); vec4 acc=texture2D(tScene,vUv); float wsum=1.0;
      for(int i=0;i<24;i++){ float a=float(i)*2.39996; float r=sqrt((float(i)+0.5)/24.0); vec2 o=vec2(cos(a),sin(a))*r;
        vec2 uv=vUv+o*uPx*max(c0,2.0); float cs=coc(texture2D(tDepth,uv).r); float w=smoothstep(0.0,1.0,max(cs,c0*0.35)-r*c0+0.5)*step(0.5,c0+cs);
        acc+=texture2D(tScene,uv)*w; wsum+=w; }
      gl_FragColor=acc/wsum;
    }`, { tScene: { value: null }, tDepth: { value: null }, uLogF: U.uLogF, uFocus: { value: 2000 }, uAperture: { value: 0 }, uPx: { value: V2(0, 0) } });
  // --- log-luminance for eye adaptation
  Post.lumMat = fsMat(GLSL.common + `varying vec2 vUv; uniform sampler2D tScene;
    void main(){ vec2 e=vec2(1.0/128.0); vec3 c=(texture2D(tScene,vUv+e*vec2(-0.5,-0.5)).rgb+texture2D(tScene,vUv+e*vec2(0.5,-0.5)).rgb+texture2D(tScene,vUv+e*vec2(-0.5,0.5)).rgb+texture2D(tScene,vUv+e*vec2(0.5,0.5)).rgb)*0.25;
      float l=lum(c); float w=1.0-0.5*length(vUv-0.5); float lc=min(l,40.0);
      gl_FragColor=vec4(log(clamp(l,1e-4,60.0))*w,w,lc*lc,1.0); }`, { tScene: { value: null } });
  Post.adaptMat = fsMat(`varying vec2 vUv; uniform sampler2D tLum,tPrev; uniform float uRate,uReset;
    void main(){ vec3 m=textureLod(tLum,vec2(0.5),6.0).rgb; float la=exp(m.r/max(m.g,1e-4)); float rms=sqrt(max(m.b,0.0));
      float target=pow(la,0.45)*pow(max(rms,la),0.55);                 // log-average pulled toward the highlights: lava, lights and fire keep their colour
      float prev=texture2D(tPrev,vec2(0.5)).r;
      float v=uReset>0.5 ? target : prev+(target-prev)*uRate; gl_FragColor=vec4(max(v,1e-4),0.0,0.0,1.0); }`,
    { tLum: { value: null }, tPrev: { value: null }, uRate: { value: 1 }, uReset: { value: 1 } });
  const EXPO = `uniform sampler2D tAdapt; uniform vec4 uExpo;
    float exposure(){ float L=texture2D(tAdapt,vec2(0.5)).r; float e=uExpo.x/L*pow(min(L/0.25,1.0),0.40); return clamp(e,uExpo.y,uExpo.z)*uExpo.w; }`;
  const expoU = () => ({ tAdapt: { value: null }, uExpo: { value: V4(CONFIG.post.exposureKey, CONFIG.post.exposureMin, CONFIG.post.exposureMax, 1) } });
  // --- god rays: radial blur of the visible bright sky toward the sun
  Post.godMat = fsMat(GLSL.common + `varying vec2 vUv; uniform sampler2D tScene; uniform vec2 uSun; uniform float uAspect,uThresh;
    void main(){ vec2 d=uSun-vUv; float l=length(d*vec2(uAspect,1.0)); d*=min(1.0,0.75/max(l,1e-3)); vec3 acc=vec3(0.0); float w=1.0, ws=0.0;
      float j=hash2(gl_FragCoord.xy);
      for(int i=0;i<28;i++){ vec2 uv=vUv+d*(float(i)+j)/28.0; vec4 c=texture2D(tScene,clamp(uv,0.002,0.998));
        vec2 q=(uv-uSun)*vec2(uAspect,1.0); float near=exp(-dot(q,q)*5.0);
        acc+=min(max(c.rgb-uThresh,0.0),vec3(40.0))*c.a*w*near; ws+=w; w*=0.965; }
      gl_FragColor=vec4(acc/ws,1.0); }`, { tScene: { value: null }, uSun: { value: V2(0.5, 0.5) }, uAspect: { value: 1 }, uThresh: { value: 1 } });
  // --- bloom
  Post.brightMat = fsMat(GLSL.common + EXPO + `varying vec2 vUv; uniform sampler2D tScene; uniform vec2 uPx; uniform float uThresh;
    void main(){ vec3 c=(texture2D(tScene,vUv+uPx*vec2(-0.5,-0.5)).rgb+texture2D(tScene,vUv+uPx*vec2(0.5,-0.5)).rgb+texture2D(tScene,vUv+uPx*vec2(-0.5,0.5)).rgb+texture2D(tScene,vUv+uPx*vec2(0.5,0.5)).rgb)*0.25;
      c*=exposure(); float l=lum(c); c*=max(l-uThresh,0.0)/max(l,1e-4); gl_FragColor=vec4(min(c,vec3(64.0)),1.0); }`,
    Object.assign({ tScene: { value: null }, uPx: { value: V2(0, 0) }, uThresh: { value: CONFIG.post.bloomThresh } }, expoU()));
  Post.downMat = fsMat(`varying vec2 vUv; uniform sampler2D tSrc; uniform vec2 uPx;
    void main(){ gl_FragColor=(texture2D(tSrc,vUv+uPx*vec2(-1.0,-1.0))+texture2D(tSrc,vUv+uPx*vec2(1.0,-1.0))+texture2D(tSrc,vUv+uPx*vec2(-1.0,1.0))+texture2D(tSrc,vUv+uPx*vec2(1.0,1.0)))*0.25; }`,
    { tSrc: { value: null }, uPx: { value: V2(0, 0) } });
  Post.upMat = fsMat(`varying vec2 vUv; uniform sampler2D tSrc,tAdd; uniform vec2 uPx;
    void main(){ vec4 s=texture2D(tSrc,vUv)*4.0;
      s+=(texture2D(tSrc,vUv+uPx*vec2(1.0,0.0))+texture2D(tSrc,vUv-uPx*vec2(1.0,0.0))+texture2D(tSrc,vUv+uPx*vec2(0.0,1.0))+texture2D(tSrc,vUv-uPx*vec2(0.0,1.0)))*2.0;
      s+=texture2D(tSrc,vUv+uPx)+texture2D(tSrc,vUv-uPx)+texture2D(tSrc,vUv+uPx*vec2(1.0,-1.0))+texture2D(tSrc,vUv-uPx*vec2(1.0,-1.0));
      gl_FragColor=s/16.0*0.62+texture2D(tAdd,vUv); }`, { tSrc: { value: null }, tAdd: { value: null }, uPx: { value: V2(0, 0) } });
  // --- final: exposure, bloom, god rays, flare, ACES, grade, vignette, dither
  Post.finalMat = fsMat(GLSL.common + EXPO + /* glsl */`
    varying vec2 vUv; uniform sampler2D tScene,tBloom,tGod; uniform vec4 uGrade; uniform vec3 uTint; uniform vec4 uFlare; uniform vec4 uFx; uniform float uAspect,uFlash;
    vec3 acesFilm(vec3 x){ return sat((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14)); }
    void main(){
      vec3 c=texture2D(tScene,vUv).rgb;
      c+=texture2D(tGod,vUv).rgb*uFx.x;
      float ex=exposure();
      c*=ex;
      c+=texture2D(tBloom,vUv).rgb*uFx.y;
      // subtle lens flare: ghosts on the sun–centre axis, only while the sun itself is visible
      if(uFlare.z>0.001){
        float vis=0.0; for(int i=0;i<5;i++){ float a=float(i)*1.2566; vis+=texture2D(tScene,uFlare.xy+vec2(cos(a),sin(a))*0.004).a; } vis*=0.2*uFlare.z;
        vec2 ax=uFlare.xy-0.5; vec2 p=vUv-0.5; vec3 fl=vec3(0.0);
        float ks[5]; ks[0]=-0.45; ks[1]=-0.92; ks[2]=0.32; ks[3]=-1.55; ks[4]=0.62;
        for(int i=0;i<5;i++){ vec2 q=(p-ax*ks[i])*vec2(uAspect,1.0); float r=0.035+0.022*float(i); float g=smoothstep(r,r*0.55,length(q))*0.5+smoothstep(r*0.14,0.0,abs(length(q)-r))*0.5;
          fl+=g*mix(vec3(0.5,0.75,1.0),vec3(1.0,0.6,0.35),fract(float(i)*0.37))*0.06; }
        vec2 qs=(p-ax)*vec2(uAspect,1.0); float ls=length(qs);
        fl+=vec3(1.0,0.9,0.75)*(0.06/(1.0+ls*ls*900.0)+0.035*smoothstep(0.02,0.0,abs(ls-0.19))*smoothstep(0.0,0.3,abs(sin(atan(qs.y,qs.x)*6.0))));
        fl+=vec3(1.0,0.85,0.7)*0.05*exp(-abs(qs.y)*260.0)*exp(-abs(qs.x)*5.0);
        c+=fl*vis*uFlare.w;
      }
      c+=uFlash;
      c*=uTint;
      c=acesFilm(c);
      float l=lum(c); c=mix(vec3(l),c,uGrade.x); c=sat((c-0.5)*uGrade.y+0.5);
      vec2 vq=vUv-0.5; c*=1.0-uGrade.z*dot(vq,vq)*1.6;
      c=pow(c,vec3(1.0/2.2));
      c+=(ign(gl_FragCoord.xy+uFx.w)-0.5)/255.0*1.5;                  // dither: no banding in sky and fog gradients
      gl_FragColor=vec4(c,lum(c));
    }`, Object.assign({ tScene: { value: null }, tBloom: { value: null }, tGod: { value: null }, uGrade: { value: V4(1, 1, CONFIG.post.vignette, 0) }, uTint: { value: V3(1, 1, 1) },
      uFlare: { value: V4(0.5, 0.5, 0, 1) }, uFx: { value: V4(1, CONFIG.post.bloom, 0, 0) }, uAspect: { value: 1 }, uFlash: { value: 0 } }, expoU()));
  Post.fxaaMat = fsMat(/* glsl */`
    varying vec2 vUv; uniform sampler2D tSrc; uniform vec2 uPx; uniform float uOn;
    void main(){
      vec4 m=texture2D(tSrc,vUv);
      if(uOn<0.5){ gl_FragColor=vec4(m.rgb,1.0); return; }
      float lM=m.a, lNW=texture2D(tSrc,vUv+uPx*vec2(-1.0,-1.0)).a, lNE=texture2D(tSrc,vUv+uPx*vec2(1.0,-1.0)).a, lSW=texture2D(tSrc,vUv+uPx*vec2(-1.0,1.0)).a, lSE=texture2D(tSrc,vUv+uPx*vec2(1.0,1.0)).a;
      float lMin=min(lM,min(min(lNW,lNE),min(lSW,lSE))), lMax=max(lM,max(max(lNW,lNE),max(lSW,lSE)));
      vec2 dir=vec2(-((lNW+lNE)-(lSW+lSE)), (lNW+lSW)-(lNE+lSE));
      float red=max((lNW+lNE+lSW+lSE)*0.03125,0.0078125); float rcp=1.0/(min(abs(dir.x),abs(dir.y))+red);
      dir=clamp(dir*rcp,-8.0,8.0)*uPx;
      vec3 a=0.5*(texture2D(tSrc,vUv+dir*(1.0/3.0-0.5)).rgb+texture2D(tSrc,vUv+dir*(2.0/3.0-0.5)).rgb);
      vec3 b=a*0.5+0.25*(texture2D(tSrc,vUv-dir*0.5).rgb+texture2D(tSrc,vUv+dir*0.5).rgb);
      float lB=dot(b,vec3(0.299,0.587,0.114));
      gl_FragColor=vec4((lB<lMin||lB>lMax)?a:b,1.0);
    }`, { tSrc: { value: null }, uPx: { value: V2(0, 0) }, uOn: { value: 1 } });
}

function getAdapt(id) {
  if (!Post.adapt[id]) { const o = { type: THREE.FloatType, min: THREE.NearestFilter, mag: THREE.NearestFilter }; Post.adapt[id] = { a: makeRT(1, 1, o), b: makeRT(1, 1, o), fresh: true }; }
  return Post.adapt[id];
}

/** run the post chain on Post.scene and write the result to the canvas.
    view: { id, viewport:[x,y,w,h], scissor:[x,y,w,h]|null, sunUV:{x,y,z(visible 0..1)}, env, dt } */
function runPost(view, cam, Q, opts) {
  const rdr = R.renderer, w = Post.w, h = Post.h, env = view.env;
  const e = cam.matrixWorld.elements, ty = 1 / cam.projectionMatrix.elements[5], tx = 1 / cam.projectionMatrix.elements[0];
  Post.camU.uCamR.value.set(e[0], e[1], e[2]).multiplyScalar(tx); Post.camU.uCamU.value.set(e[4], e[5], e[6]).multiplyScalar(ty);
  Post.camU.uCamF.value.set(-e[8], -e[9], -e[10]); Post.camU.uCamP.value.set(e[12], e[13], e[14]);
  // 1. volumetrics (clouds, eruption column, lenticular clouds) at reduced resolution
  let volOn = false;
  if (typeof renderVolumetrics === 'function') volOn = renderVolumetrics(Post.vol, Post.scene.depthTexture, cam, Q, 1);
  // 2. composite
  const cu = Post.compMat.uniforms;
  cu.tScene.value = Post.scene.texture; cu.tDepth.value = Post.scene.depthTexture; cu.tVol.value = Post.vol.texture; cu.uVolOn.value = volOn ? 1 : 0;
  cu.uAspect.value = w / h; cu.uVolPx.value.set(0.75 / Post.vol.width, 0.75 / Post.vol.height);
  fsPass(Post.compMat, Post.comp);
  let src = Post.comp;
  // 3. depth of field
  if (opts.dof > 0.001) { const du = Post.dofMat.uniforms; du.tScene.value = src.texture; du.tDepth.value = Post.scene.depthTexture; du.uFocus.value = opts.focus; du.uAperture.value = opts.dof; du.uPx.value.set(1 / w, 1 / h); fsPass(Post.dofMat, Post.dofRT); src = Post.dofRT; }
  // 4. eye adaptation (per view, so split-screen halves adapt independently)
  Post.lumMat.uniforms.tScene.value = src.texture; fsPass(Post.lumMat, Post.lum);
  const ad = getAdapt(view.id), au = Post.adaptMat.uniforms;
  au.tLum.value = Post.lum.texture; au.tPrev.value = ad.a.texture; au.uReset.value = (ad.fresh || opts.snapExposure) ? 1 : 0; au.uRate.value = 1 - Math.exp(-view.dt * CONFIG.post.adapt);
  fsPass(Post.adaptMat, ad.b); const tmp = ad.a; ad.a = ad.b; ad.b = tmp; ad.fresh = false;
  // 5. god rays
  const sun = view.sunUV, godOn = Q.godrays && sun.z > 0.01;
  if (godOn) { const gu = Post.godMat.uniforms; gu.tScene.value = src.texture; gu.uSun.value.set(sun.x, sun.y); gu.uAspect.value = w / h; gu.uThresh.value = env.godThresh; fsPass(Post.godMat, Post.god); }
  else { rdr.setRenderTarget(Post.god); rdr.setClearColor(0x000000, 1); rdr.clear(true, false, false); }
  // 6. bloom chain
  const B = Post.bloom, bu = Post.brightMat.uniforms;
  bu.tScene.value = src.texture; bu.uPx.value.set(1 / w, 1 / h); bu.tAdapt.value = ad.a.texture; bu.uExpo.value.w = opts.exposure;
  fsPass(Post.brightMat, B[0].d);
  for (let i = 1; i < B.length; i++) { Post.downMat.uniforms.tSrc.value = B[i - 1].d.texture; Post.downMat.uniforms.uPx.value.set(0.5 / B[i - 1].w, 0.5 / B[i - 1].h); fsPass(Post.downMat, B[i].d); }
  let up = B[B.length - 1].d;
  for (let i = B.length - 2; i >= 0; i--) { const uu = Post.upMat.uniforms; uu.tSrc.value = up.texture; uu.tAdd.value = B[i].d.texture; uu.uPx.value.set(1 / up.width, 1 / up.height); fsPass(Post.upMat, B[i].u); up = B[i].u; }
  // 7. final grade
  const fu = Post.finalMat.uniforms;
  fu.tScene.value = src.texture; fu.tBloom.value = up.texture; fu.tGod.value = Post.god.texture; fu.tAdapt.value = ad.a.texture; fu.uExpo.value.w = opts.exposure;
  fu.uGrade.value.set(env.grade.sat, env.grade.con, CONFIG.post.vignette, 0); fu.uTint.value.set(env.grade.tint[0], env.grade.tint[1], env.grade.tint[2]);
  fu.uFlare.value.set(sun.x, sun.y, opts.flare ? sun.z * env.flare : 0, 1); fu.uFx.value.set(godOn ? env.godI : 0, CONFIG.post.bloom / Math.max(1, B.length * 0.5), 0, (Post.frame % 64) * 7.0);
  fu.uAspect.value = w / h; fu.uFlash.value = opts.flash || 0;
  fsPass(Post.finalMat, Post.ldr);
  // 8. FXAA to the canvas (viewport / scissor select the screen region for compare modes)
  const xu = Post.fxaaMat.uniforms; xu.tSrc.value = Post.ldr.texture; xu.uPx.value.set(1 / w, 1 / h); xu.uOn.value = Q.fxaa ? 1 : 0;
  rdr.setRenderTarget(null);
  const vp = view.viewport; rdr.setViewport(vp[0], vp[1], vp[2], vp[3]);
  if (view.scissor) { rdr.setScissorTest(true); rdr.setScissor(view.scissor[0], view.scissor[1], view.scissor[2], view.scissor[3]); } else rdr.setScissorTest(false);
  fsMesh.material = Post.fxaaMat; rdr.render(fsScene, fsCam);
  rdr.setScissorTest(false);
  Post.frame++;
}
