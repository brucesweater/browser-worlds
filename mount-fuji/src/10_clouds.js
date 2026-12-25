/* ============================== 11. CLOUDS & VOLUMETRICS ==============================
   · High / Ultra: ray-marched volumetric cloud layer (3-D Perlin–Worley noise, self-shadowing).
   · Low / Medium (and inside lake reflections): stacked soft impostor sheets driven by the same coverage field.
   · Always: analytic lens clouds (kasagumo cap cloud, tsurushigumo stack) and the eruption column +
     umbrella cloud, ray-marched at reduced resolution and composited with the scene depth.
   All of it is lit by the shared key light, sky ambient, lava glow, lightning and fireworks. */
const Clouds = { layers: [], volMat: null, prof: V4(0.12, 0.35, 1, 0.9), lens: [], lensR: [] };
const CLOUD_PROF = [[0.12, 0.35, 1.0, 0.95], [0.20, 0.60, 1.0, 0.45], [0.30, 0.74, 1.0, 0.60], [0.06, 0.50, 1.0, 0.85]];   // base fade, top fade, -, erosion per cloud type

GLSL.cloudShape = /* glsl */`
uniform vec4 uProf;
float cloudProfile(float hf){ return smoothstep(0.0,uProf.x,hf)*smoothstep(1.0,uProf.y,hf); }
`;

function buildClouds(Q) {
  Clouds.layers.forEach(m => { World.gClouds.remove(m); m.geometry.dispose(); m.material.dispose(); }); Clouds.layers = [];
  Clouds.U = Clouds.U || { uProf: { value: Clouds.prof } };
  /* ---- impostor sheets ---- */
  const rings = 44, seg = 56, P = [], I = [];
  for (let r = 0; r <= rings; r++) { const rad = 190000 * Math.pow(r / rings, 2.1); for (let s = 0; s < seg; s++) { const a = s / seg * Math.PI * 2; P.push(Math.cos(a) * rad, 0, Math.sin(a) * rad); } }
  for (let r = 0; r < rings; r++) for (let s = 0; s < seg; s++) { const a = r * seg + s, b = r * seg + (s + 1) % seg, c = a + seg, d = b + seg; I.push(a, c, b, b, c, d); }
  const L = Q.layers;
  for (let i = 0; i < L; i++) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setIndex(I);
    const hf = (i + 0.5) / L;
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: mkU(Object.assign({ uLay: { value: V4(hf, L, i, 0) } }, Clouds.U)),
      vertexShader: VHEAD() + `uniform vec4 uLay; varying vec3 vW;
        void main(){ float alt=mix(uCloud.y,uCloud.z,uLay.x); vec3 wp=vec3(uCamPos.x+position.x,alt*uExag,uCamPos.z+position.z); vW=wp;
          gl_Position=projectionMatrix*viewMatrix*vec4(curved(wp),1.0); ${GLSL.logVmain} }`,
      fragmentShader: FHEAD() + GLSL.cloudShape + /* glsl */`
        uniform vec4 uLay; varying vec3 vW;
        // density of one sheet; shp returns the un-thresholded noise so tops can be shaded as billows
        float sheet(vec2 xz,float hf,out float shp){
          vec2 q=xz+uCloud2.zw;
          float bil=texture2D(tCloud2D,q/8300.0+hf*0.37).b*0.62+texture2D(tCloud2D,q/2100.0+hf*0.71).a*0.38;
          shp=cloudCov(xz)*0.62+bil*0.38;
          return sat((shp-covTh()-(1.0-cloudProfile(hf))*0.35)/0.2);
        }
        void main(){
          vec2 xz=vW.xz; float hf=uLay.x; float alt=mix(uCloud.y,uCloud.z,hf); float thick=(uCloud.z-uCloud.y);
          float shp; float d=sheet(xz,hf,shp);
          float a=1.0-exp(-d*uCloud.w*(7.5/uLay.y));
          a*=smoothstep(10.0,120.0,alt-heightRaw(xz));                         // the mountain pokes through softly
          a*=1.0-smoothstep(120000.0,185000.0,length(xz-uCamPos.xz));
          if(a<0.004) discard;
          vec3 V=normalize(uCamPos-vW);
          // light: Beer attenuation through the cloud above toward the key light, plus a soft billow normal
          float bl2; float up=thick*(1.0-hf); vec2 so=uKeyDir.xz/max(uKeyDir.y,0.12)*up*0.5;
          float od=(d*0.45+sheet(xz+so,min(hf+0.25,0.95),bl2)*0.55)*(1.0-hf)*thick*0.0026*uCloud.w;
          float e=260.0; float bx,bz; sheet(xz+vec2(e,0.0),hf,bx); sheet(xz+vec2(0.0,e),hf,bz);
          vec3 N=normalize(vec3(-(bx-shp)*16.0,0.4+0.5*hf,-(bz-shp)*16.0));
          vec3 key=keyLightAt(vW)*terrainShadow(vW,max(alt-heightRaw(xz),0.0)*uExag)*plumeShadow(vW);
          float cs=dot(-V,uKeyDir); float ph=0.42+0.9*pow(max(cs,0.0),5.0)+0.55*max(dot(N,uKeyDir),0.0)+0.25*smoothstep(0.0,0.25,shp-covTh());
          vec3 amb=skyAmbient(vec3(0.0,1.0,0.0))*(0.55+0.45*hf)+skyAmbient(vec3(0.0,-1.0,0.0))*(1.0-hf)*0.5;
          float urb=texture2D(tM1,clamp(xz/(2.0*uMap.y)+0.5,0.0,1.0)).r;
          amb+=vec3(1.0,0.56,0.26)*uLights*(0.012+0.11*urb)*(1.0-hf);          // city glow on the cloud base
          vec3 pl=vec3(0.0); for(int i=0;i<6;i++){ vec3 Lp=uPLPos[i].xyz-vW; float d2=dot(Lp,Lp); float r=uPLPos[i].w*1.8; float f=1.0/(1.0+d2/(r*r)); pl+=uPLCol[i]*f*f; }
          vec3 col=(key*exp(-od)*ph*0.62+key*exp(-od*0.22)*0.27+amb*mix(0.72,1.0,smoothstep(0.0,0.22,shp-covTh())))*0.94+pl*0.45*(1.0-hf*0.7);
          col=applyFog(col,vW);
          gl_FragColor=vec4(col,a);
          ${GLSL.logFmain}
        }` }));
    m.frustumCulled = false; World.gClouds.add(m); Clouds.layers.push(m);
  }

  /* ---- ray-marched volumetrics (post pass) ---- */
  if (Clouds.volMat) Clouds.volMat.dispose();
  for (let i = Clouds.lens.length; i < 4; i++) { Clouds.lens.push(V4(0, 0, 0, 0)); Clouds.lensR.push(V4(1, 1, 1, 0)); }
  Clouds.volU = Object.assign({ tDepth: { value: null }, tVol: { value: World.tex.vol }, uVq: { value: V4(0, 0, 0, 0) }, uLens: { value: Clouds.lens }, uLensR: { value: Clouds.lensR } }, Clouds.U, Post.camU);
  Clouds.volMat = fsMat(GLSL.defs + 'precision highp sampler3D;\n' + GLSL.common + GLSL.uniforms + GLSL.terrain + GLSL.sky + GLSL.light + GLSL.fog + GLSL.cloudShape + /* glsl */`
    varying vec2 vUv; uniform sampler2D tDepth; uniform sampler3D tVol;
    uniform vec3 uCamR,uCamU,uCamF,uCamP; uniform vec4 uVq;           // x cloud steps (0 = off), y plume steps (0 = off), z lens on, w quality
    uniform vec4 uLens[4]; uniform vec4 uLensR[4];
    const float SIG=0.019;
    vec3 toFlat(vec3 pr){ vec2 dd=pr.xz-uCamPos.xz; return vec3(pr.x,pr.y+dot(dd,dd)*uCurv,pr.z); }
    float hg(float c,float g){ return (1.0-g*g)/pow(max(1.0+g*g-2.0*g*c,1e-3),1.5)*0.0796; }
    vec3 pLights(vec3 p,float k){ vec3 s=vec3(0.0); for(int i=1;i<6;i++){ vec3 L=uPLPos[i].xyz-p; float d2=dot(L,L); float r=uPLPos[i].w*k; float f=1.0/(1.0+d2/(r*r)); s+=uPLCol[i]*f*f; } return s; }
    // ---------- weather cloud layer ----------
    float cloudDens(vec3 p,float lod,bool cheap){
      float alt=p.y/uExag; float hf=(alt-uCloud.y)/(uCloud.z-uCloud.y);
      if(hf<=0.0||hf>=1.0) return 0.0;
      vec3 q=vec3(p.x+uCloud2.z,alt,p.z+uCloud2.w);
      float base=textureLod(tVol,q/vec3(6100.0,4300.0,6100.0),lod).r;
      float shape=cloudCovL(p.xz,lod)*0.58+base*0.42;
      float d=sat((shape-covTh()-(1.0-cloudProfile(hf))*0.35)/0.2);
      if(d<=0.0) return 0.0;
      if(!cheap){ vec4 n2=textureLod(tVol,q/1330.0+vec3(0.31,0.17,0.53),lod); d=sat(d-(n2.g*0.65+n2.a*0.35)*uProf.w*0.55*(1.0-d)); }
      return cheap ? d*uCloud.w : d*uCloud.w*smoothstep(0.0,60.0,alt-heightRaw(p.xz)+40.0);
    }
    // ---------- eruption column + umbrella ----------
    float columnDens(vec3 p){
      vec3 q=p-uPlA.xyz; float H=uPlA.w; float h=q.y;
      if(h<-80.0||h>H*1.12) return 0.0;
      float hn=sat(h/max(H,1.0));
      vec2 bend=uPlD.xy*H*0.20*hn*hn;
      float rc=uPlB.x+max(h,0.0)*uPlB.y*(1.0+0.9*hn*hn);
      float d=length(q.xz-bend)/rc;
      float base=(1.0-smoothstep(0.42,1.0,d))*smoothstep(-80.0,90.0,h)*(1.0-smoothstep(0.92,1.12,h/max(H,1.0)));
      if(base<=0.0) return 0.0;
      vec3 np=vec3(p.x,p.y-uPlD.z,p.z);                       // the noise rises with the column
      float sc=1000.0+rc*1.2;
      float n1=textureLod(tVol,np/sc,0.0).a, n2=textureLod(tVol,np/(sc*0.29)+0.37,0.0).g;
      return sat((base*1.9-(1.0-n1)*1.25-(1.0-n2)*0.55)*2.4); // hard, billowing "cauliflower" edge
    }
    float umbrellaDens(vec3 p){
      vec3 q=p-uPlA.xyz; float v=(q.y-uPlC.x)/max(uPlC.z,1.0);
      if(abs(v)>1.0||uPlC.y<10.0) return 0.0;
      vec2 c=uPlD.xy*(uPlC.w*0.45+uPlA.w*0.20);
      vec2 r2=q.xz-c; float al=dot(r2,uPlD.xy), cr=dot(r2,vec2(-uPlD.y,uPlD.x));
      float e=length(vec2(al/(uPlC.y+uPlC.w*0.55),cr/uPlC.y));
      float base=(1.0-smoothstep(0.5,1.0,e))*(1.0-v*v);
      if(base<=0.0) return 0.0;
      vec3 np=vec3(p.x,p.y,p.z)-vec3(uPlD.x,0.0,uPlD.y)*uPlD.z*0.25;
      float n1=textureLod(tVol,np/5200.0,0.0).a, n2=textureLod(tVol,np/1500.0+0.21,0.0).g;
      return sat((base*1.8-(1.0-n1)*1.15-(1.0-n2)*0.5)*2.0);
    }
    float plumeDens(vec3 p){ return max(columnDens(p),umbrellaDens(p))*uPlB.z; }
    // march one bounded part of the plume
    void marchPlume(vec3 o,vec3 dir,float ta,float tb,int n,float jit,float cosT,float sh,vec3 albA,float sig,inout vec3 Lp,inout float Tp){
      float ds=(tb-ta)/float(n);
      for(int i=0;i<n;i++){
        if(Tp<0.02) break;
        float t=ta+ds*(float(i)+jit); vec3 pr=o+dir*t; vec3 p=vec3(pr.x,pr.y+sh,pr.z);
        float d=plumeDens(p);
        if(d>0.004){
          float od=0.0, st=150.0; for(int j=0;j<4;j++){ od+=plumeDens(p+uKeyDir*st*(float(j)+0.6))*st; st*=2.0; }
          vec3 key=keyLightAt(p);
          vec3 amb=skyAmbient(vec3(0.0,1.0,0.0))*0.6+skyAmbient(vec3(0.0,-1.0,0.0))*0.3; amb=mix(amb,vec3(lum(amb)),0.55);
          float hv=sat((p.y-uPlA.y)/3500.0);
          // incandescent base: light from the vent, shadowed by the ash between the sample and the vent; lava and lightning from within
          vec3 tv=uPlA.xyz+vec3(0.0,60.0,0.0)-p; float dv=length(tv); tv/=max(dv,1.0);
          float odv=(plumeDens(p+tv*min(dv*0.25,220.0))+plumeDens(p+tv*min(dv*0.6,600.0)))*min(dv,900.0)*0.5;
          vec3 glow=(uPLCol[0]*uPlD.w*exp(-hv*3.0)*exp(-odv*sig*2.0)*0.9+pLights(p,2.0)*0.22)*(albA+0.1);
          vec3 S=albA*(key*(exp(-od*sig*1.6)*(0.95+0.5*hg(cosT,0.4)*12.566)+0.07)+amb)+glow;
          float a2=1.0-exp(-d*sig*ds*2.4);
          Lp+=Tp*a2*S; Tp*=1.0-a2;
        }
      }
    }
    // ray vs. vertical cylinder (radius R around the axis at -oc, between heights ylo..yhi): returns entry / exit distance
    vec2 cylInt(vec2 oc,vec3 dir,float oy,float R,float ylo,float yhi){
      float a=dot(dir.xz,dir.xz), b=dot(oc,dir.xz), c=dot(oc,oc)-R*R; float t0=1e9, t1=-1e9;
      if(a>1e-8){ float h=b*b-a*c; if(h>0.0){ h=sqrt(h); t0=(-b-h)/a; t1=(-b+h)/a; } }
      else if(c<0.0){ t0=0.0; t1=4.0e5; }
      if(abs(dir.y)>1e-5){ float ya=(ylo-oy)/dir.y, yb=(yhi-oy)/dir.y; t0=max(t0,min(ya,yb)); t1=min(t1,max(ya,yb)); }
      else if(oy<ylo||oy>yhi){ t1=-1e9; }
      return vec2(t0,t1);
    }
    void sw(inout float a,inout float b){ float t=min(a,b); b=max(a,b); a=t; }
    vec2 qroots(float a,float b,float c,float tEnd){               // roots in (0,tEnd), else tEnd
      vec2 r=vec2(tEnd);
      if(abs(a)<1e-13){ if(abs(b)>1e-9){ float t=-c/b; if(t>0.0&&t<tEnd) r.x=t; } return r; }
      float h=b*b-4.0*a*c; if(h<0.0) return r; h=sqrt(h);
      float t1=(-b-h)/(2.0*a), t2=(-b+h)/(2.0*a);
      if(t1>0.0&&t1<tEnd) r.x=t1; if(t2>0.0&&t2<tEnd) r.y=t2; return r;
    }
    // march one segment of the cloud layer; accumulates radiance L and transmittance Tr
    void marchClouds(vec3 o,vec3 dir,float ta,float tb,int n,float jit,float cosT,inout vec3 L,inout float Tr,inout float tw,inout float ww){
      float len=tb-ta; if(len<1.0) return; float fn=float(n);
      for(int i=0;i<n;i++){
        if(Tr<0.02) break;
        float f0=float(i)/fn, f1=float(i+1)/fn; float t0=ta+len*pow(f0,1.5), t1=ta+len*pow(f1,1.5); float ds=t1-t0; float t=t0+ds*jit;
        vec3 p=toFlat(o+dir*t); float lod=clamp(log2(ds/160.0),0.0,4.0);
        float d=cloudDens(p,lod,false);
        if(d>0.003){
          float od=0.0, st=170.0; for(int j=0;j<4;j++){ od+=cloudDens(p+uKeyDir*st*(float(j)+0.7),lod+1.0,true)*st; st*=1.9; }
          float hf=sat((p.y/uExag-uCloud.y)/(uCloud.z-uCloud.y));
          float above=max(p.y-heightRaw(p.xz)*uExag,0.0);
          vec3 key=keyLightAt(p)*terrainShadow(p,above)*plumeShadow(p);
          float ph=mix(hg(cosT,0.72),hg(cosT,-0.18),0.36)*12.566;
          vec3 amb=skyAmbient(vec3(0.0,1.0,0.0))*(0.34+0.66*hf)+skyAmbient(vec3(0.0,-1.0,0.0))*(1.0-hf)*0.45;
          float urb=textureLod(tM1,clamp(p.xz/(2.0*uMap.y)+0.5,0.0,1.0),0.0).r;
          amb+=vec3(1.0,0.56,0.26)*uLights*(0.012+0.11*urb)*(1.0-hf);
          vec3 S=key*(exp(-od*SIG)*ph*0.55*(1.0-exp(-od*SIG*2.0-d*1.2)+0.25)+exp(-od*SIG*0.2)*0.17)+amb*0.95+pLights(p,2.2)*0.6;
          float a=1.0-exp(-d*SIG*ds);
          L+=Tr*a*S; tw+=Tr*a*t; ww+=Tr*a; Tr*=1.0-a;
        }
      }
    }
    void main(){
      vec3 dir=normalize(uCamF+(vUv.x*2.0-1.0)*uCamR+(vUv.y*2.0-1.0)*uCamU);
      float dz=texture2D(tDepth,vUv).r;
      float tScene=dz>=0.99999 ? 4.0e5 : (exp2(dz/uLogF)-1.0)/max(dot(dir,normalize(uCamF)),1e-3);
      vec3 o=uCamP; float jit=hash2(gl_FragCoord.xy);
      vec3 L=vec3(0.0); float Tr=1.0; float tw=0.0, ww=0.0;
      float cosT=dot(dir,uKeyDir);
      // ----- 1. eruption plume (bounded: column cylinder, umbrella slab) -----
      vec3 Lp=vec3(0.0); float Tp=1.0; float tPl=1e9;
      if(uVq.y>0.5){
        float cd=length(uPlA.xz-uCamPos.xz); float sh=cd*cd*uCurv;                      // rigid curvature shift of the whole plume
        vec3 vc=uPlA.xyz-vec3(0.0,sh,0.0); float H=uPlA.w;
        // bounds: lower column, upper column, umbrella — three vertical cylinders, each marched with its own step size
        vec2 oc=o.xz-vc.xz; float Hh=H*0.42;
        vec2 iA=cylInt(oc,dir,o.y,uPlB.x+Hh*uPlB.y*1.2+H*0.04,vc.y-80.0,vc.y+Hh);
        vec2 iB=cylInt(oc,dir,o.y,uPlB.x+H*uPlB.y*1.9+H*0.22,vc.y+Hh,vc.y+H*1.12);
        vec2 iC=vec2(1e9,-1e9);
        if(uPlC.y>10.0) iC=cylInt(oc-uPlD.xy*(uPlC.w*0.45+H*0.2),dir,o.y,uPlC.y+uPlC.w*1.1+H*0.3,vc.y+uPlC.x-uPlC.z,vc.y+uPlC.x+uPlC.z);
        iA=vec2(max(iA.x,0.0),min(iA.y,tScene)); iB=vec2(max(iB.x,0.0),min(iB.y,tScene)); iC=vec2(max(iC.x,0.0),min(iC.y,tScene));
        // order front to back
        vec3 st=vec3(iA.y>iA.x?iA.x:1e9, iB.y>iB.x?iB.x:1e9, iC.y>iC.x?iC.x:1e9);
        if(min(st.x,min(st.y,st.z))<9e8){
          int n=int(uVq.y);
          vec3 albA=mix(vec3(0.86,0.87,0.9),${glv(CONFIG.colors.plume)},uPlB.w);
          float sig=mix(0.006,0.016,uPlB.w);
          tPl=min(st.x,min(st.y,st.z));
          for(int k=0;k<3;k++){
            float m=min(st.x,min(st.y,st.z)); if(m>9e8) break;
            if(m==st.x){ marchPlume(o,dir,iA.x,iA.y,n,jit,cosT,sh,albA,sig,Lp,Tp); st.x=1e9; }
            else if(m==st.y){ marchPlume(o,dir,iB.x,iB.y,n,fract(jit+0.37),cosT,sh,albA,sig,Lp,Tp); st.y=1e9; }
            else { marchPlume(o,dir,iC.x,iC.y,(n*2)/3,fract(jit+0.71),cosT,sh,albA,sig,Lp,Tp); st.z=1e9; }
          }
          // aerial perspective on the plume as a whole
          vec3 ins; vec3 Tf=fogTrans(toFlat(o+dir*min(tPl+1500.0,tScene)),ins); Lp=Lp*Tf+ins*(1.0-Tf)*(1.0-Tp);
        }
      }
      // ----- 2. lens clouds: cap cloud on the summit and the stacked lenticulars down-wind -----
      vec3 Ll=vec3(0.0); float Tl=1.0; float tLe=1e9;
      if(uVq.z>0.5){
        for(int k=0;k<4;k++){
          if(uLensR[k].w<0.01) continue;
          vec3 c=uLens[k].xyz; float cd=length(c.xz-uCamPos.xz); c.y-=cd*cd*uCurv;
          vec3 rad=uLensR[k].xyz; float ca=uWind.x, sa=uWind.y;
          vec3 oc=o-c; vec3 ol=vec3(ca*oc.x+sa*oc.z,oc.y,-sa*oc.x+ca*oc.z)/rad; vec3 dl=vec3(ca*dir.x+sa*dir.z,dir.y,-sa*dir.x+ca*dir.z)/rad;
          float a=dot(dl,dl), b=dot(ol,dl), cc=dot(ol,ol)-1.0; float h=b*b-a*cc; if(h<=0.0) continue; h=sqrt(h);
          float t0=max((-b-h)/a,0.0), t1=min((-b+h)/a,tScene); if(t1<=t0) continue;
          tLe=min(tLe,t0); float ds=(t1-t0)/10.0;
          for(int i=0;i<10;i++){
            float t=t0+ds*(float(i)+jit); vec3 q=ol+dl*t; float r2=dot(q,q);
            vec3 pw=o+dir*t; vec3 pf=toFlat(pw);
            float nz=textureLod(tVol,pf/vec3(5200.0,1400.0,5200.0)+uTime*0.002,1.0).b;
            float d=pow(sat(1.0-r2),1.4)*smoothstep(0.05,0.5,nz+0.35)*uLensR[k].w;
            d*=smoothstep(-0.25,0.25,q.y+0.55+(nz-0.5)*0.3);                                      // flat, sharp underside
            if(d>0.002){
              vec3 key=keyLightAt(pf)*terrainShadow(pf,max(pf.y-heightRaw(pf.xz)*uExag,0.0));
              float lz=sqrt(max(1.0-(r2-q.y*q.y),0.0)); float odl=max(lz-q.y,0.0)*rad.y*d;              // depth of cloud toward the (roughly overhead) light
              vec3 amb=skyAmbient(vec3(0.0,1.0,0.0))*(0.6+0.4*q.y)+skyAmbient(vec3(0.0,-1.0,0.0))*0.35;
              vec3 S=key*(exp(-odl*0.006)*(0.5+0.7*pow(max(cosT,0.0),4.0))+0.14)+amb*0.9+pLights(pf,2.0)*0.5;
              float a2=1.0-exp(-d*0.0075*ds); Ll+=Tl*a2*S; Tl*=1.0-a2;
            }
          }
        }
        if(Tl<0.999){ vec3 ins; vec3 Tf=fogTrans(toFlat(o+dir*min(tLe+800.0,tScene)),ins); Ll=Ll*Tf+ins*(1.0-Tf)*(1.0-Tl); }
      }
      // ----- 3. weather cloud layer -----
      float tCl=1e9;
      if(uVq.x>0.5 && uCloud.x>0.015){
        float tEnd=min(tScene,230000.0);
        float hv2=dot(dir.xz,dir.xz); float a=uCurv*hv2, b=dir.y;
        vec2 rb=qroots(a,b,o.y-uCloud.y*uExag,tEnd), rt=qroots(a,b,o.y-uCloud.z*uExag,tEnd);
        float r0=rb.x, r1=rb.y, r2=rt.x, r3=rt.y;
        sw(r0,r1); sw(r2,r3); sw(r0,r2); sw(r1,r3); sw(r1,r2);
        float e0=0.0; int used=0; int n=int(uVq.x);
        for(int s=0;s<5;s++){
          float e1=s==0?r0:(s==1?r1:(s==2?r2:(s==3?r3:tEnd)));
          if(e1-e0>2.0){ float tm=0.5*(e0+e1); float y=(o.y+b*tm+a*tm*tm)/uExag;
            if(y>uCloud.y&&y<uCloud.z){ if(used==0) tCl=e0; marchClouds(o,dir,e0,e1,used==0?n:n/2,jit,cosT,L,Tr,tw,ww); used++; if(used>=2) break; } }
          e0=e1;
        }
        if(ww>1e-4){ vec3 ins; vec3 Tf=fogTrans(toFlat(o+dir*(tw/ww)),ins); L=L*Tf+ins*(1.0-Tf)*(1.0-Tr); }
      }
      // ----- composite the three volumes front to back by entry distance -----
      vec3 Lo=vec3(0.0); float To=1.0;
      for(int pass=0;pass<3;pass++){
        float m=min(tPl,min(tLe,tCl)); if(m>9e8) break;
        if(m==tPl){ Lo+=To*Lp; To*=Tp; tPl=1e9; }
        else if(m==tLe){ Lo+=To*Ll; To*=Tl; tLe=1e9; }
        else { Lo+=To*L; To*=Tr; tCl=1e9; }
      }
      gl_FragColor=vec4(Lo,To);
    }`, mkU(Clouds.volU));
}

/** fill the low-res volumetric buffer. Returns false when there is nothing to draw (pass skipped). */
function renderVolumetrics(target, depthTex, cam, Q, quality) {
  const E = Eruption.env, u = Clouds.volMat.uniforms;
  const cloudsOn = Q.volClouds && S.toggles.clouds && U.uCloud.value.x > 0.015 && quality > 0.9;
  const plumeOn = U.uPlB.value.z > 0.01;
  const lensOn = Clouds.lensOn > 0;
  if (!cloudsOn && !plumeOn && !lensOn) return false;
  const e = cam.matrixWorld.elements, ty = 1 / cam.projectionMatrix.elements[5], tx = 1 / cam.projectionMatrix.elements[0];
  Post.camU.uCamR.value.set(e[0], e[1], e[2]).multiplyScalar(tx); Post.camU.uCamU.value.set(e[4], e[5], e[6]).multiplyScalar(ty);
  Post.camU.uCamF.value.set(-e[8], -e[9], -e[10]); Post.camU.uCamP.value.set(e[12], e[13], e[14]);
  u.tDepth.value = depthTex;
  u.uVq.value.set(cloudsOn ? Q.cloudSteps : 0, plumeOn ? Math.round(Q.plumeSteps * quality) : 0, lensOn ? 1 : 0, quality);
  fsPass(Clouds.volMat, target);
  return true;
}

function updateClouds(dt) {
  // cloud-type profile blends between the table rows as the weather cross-fades
  const t = clamp(S.W.type, 0, 3), i = Math.min(Math.floor(t), 2), f = t - i, a = CLOUD_PROF[i], b = CLOUD_PROF[i + 1];
  Clouds.prof.set(lerp(a[0], b[0], f), lerp(a[1], b[1], f), 1, lerp(a[3], b[3], f));
}
function updateCloudsForView(cam, E) {
  const refl = cam === Water.vcam, v = E.v, ex = U.uExag.value;
  // impostor sheets: used on Low / Medium, and for every quality level inside the lake mirror
  const sheets = S.toggles.clouds && v.cov > 0.02 && (!Q.volClouds || refl);
  const below = cam.position.y < 0.5 * (S.W.base + S.W.top) * ex;
  Clouds.layers.forEach((m, i) => { m.visible = sheets; m.renderOrder = 10 + (below ? Clouds.layers.length - i : i); });
  // cap cloud on the summit + stacked lenticulars down-wind
  const pk = World.peak, w = S.wind, cap = v.cap, len = v.lent;
  Clouds.lens[0].set(pk.x + w.x * 250, (pk.h + 150) * ex, pk.z + w.z * 250, 0); Clouds.lensR[0].set(2500, 360 * ex, 2300, cap * 1.0);
  const stack = [[8600, 4250, 2700, 250, 2000], [9300, 4850, 2200, 215, 1600], [9900, 5380, 1600, 180, 1150]];
  stack.forEach((s, k) => { Clouds.lens[k + 1].set(pk.x + w.x * s[0], s[1] * ex, pk.z + w.z * s[0], 0); Clouds.lensR[k + 1].set(s[4], s[3] * ex, s[2], len * (1 - k * 0.12)); });
  Clouds.lensOn = (cap > 0.01 || len > 0.01) ? 1 : 0;
}
