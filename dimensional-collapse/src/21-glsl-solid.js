// ───────────────────────────────────────────────────────────────────────────
// 21 · Solid materials — façade (interior-mapped windows) and generic props
// ───────────────────────────────────────────────────────────────────────────
// Two variants of one shader: intact buildings take the plain path (no discard, so the GPU can still
// reject hidden fragments before shading them); a building moves to the CUT variant the moment it is sliced.
const mkFacade = cut => mat(/* glsl */`
in vec3 aSize; in vec4 aStyle; in vec3 aTint; in float aSeed; in float aB; in float aPart;
uniform sampler2D tB; uniform float uCeil;
out vec3 vL; out vec4 vSt; out vec3 vTint; out float vSeed; out vec3 vSz; out vec3 vR;
flat out vec4 vP1; flat out vec4 vP2; flat out vec4 vPc; flat out vec3 vCut;      // two settled cuts, the live cut, (part, heat, dissolve)
void main(){
  ivec2 bi=ivec2(0,int(aB));
  vP1=texelFetch(tB,bi,0);vP2=texelFetch(tB,bi+ivec2(1,0),0);vPc=texelFetch(tB,bi+ivec2(2,0),0);
  vec4 sl=texelFetch(tB,bi+ivec2(3,0),0);
  vCut=vec3(aPart,sl.w,texelFetch(tB,bi+ivec2(4,0),0).x);
  vec4 wp=modelMatrix*instanceMatrix*vec4(position,1.);
  wp.y=min(wp.y,uCeil);                                 // bird view: every building is cut away above the ground floor
  vR=wp.xyz;                                            // rest position: cut planes are tested here
  bool isCut=vP1.w<1e5||vPc.w<1e5;
#ifdef CUT
  if(!isCut||(aPart>.5&&vPc.w>1e5)){gl_Position=vec4(2.,2.,2.,1.);return;}
  if(aPart>.5)wp.xyz+=sl.xyz;                           // copy 2 of a cut building is its sliced-off top
#else
  if(isCut){gl_Position=vec4(2.,2.,2.,1.);return;}
#endif
  vW=wp.xyz; vN=normal;
  vL=vec3(position.x*aSize.x,min((position.y+.5)*aSize.y,uCeil),position.z*aSize.z);
  vSt=aStyle; vTint=aTint; vSeed=aSeed; vSz=aSize;
  gl_Position=proj(vW); vCw=gl_Position.w;
}`, /* glsl */`
in vec3 vL; in vec4 vSt; in vec3 vTint; in float vSeed; in vec3 vSz; in vec3 vR;
flat in vec4 vP1; flat in vec4 vP2; flat in vec4 vPc; flat in vec3 vCut;
uniform float uCeil;
vec3 roomCol(float h){
  return h<.34?vec3(1.,.56,.22):h<.56?vec3(.46,1.,.7):h<.72?vec3(.26,.48,1.):h<.86?vec3(1.,.1,.48):vec3(1.,.8,.55);
}
void main(){
#ifdef CUT
  float d1=dot(vR,vP1.xyz)-vP1.w,d2=dot(vR,vP2.xyz)-vP2.w,dc=dot(vR,vPc.xyz)-vPc.w;
  if(d1>0.||d2>0.)discard;
  if(vCut.x<.5){if(dc>0.)discard;}
  else if(dc<=0.||h21(floor(vR.xy*2.2)+floor(vR.z*2.2)*7.3)<vCut.z)discard;           // the fallen top crumbles away
  // the fresh cut glows like a thin film cooling
  vec3 glow=(.5+.5*cos(6.28318*(dc*.6+uTime*.3+vec3(0.,.33,.67)))+vec3(1.,.7,.45))*vCut.y*exp(-abs(dc)*1.6)*7.;
#else
  vec3 glow=vec3(0.);
#endif
  vec3 N=normalize(vN),V=normalize(uEye-vW);
#ifdef CUT
  if(!gl_FrontFacing){                                  // inside of a sliced shell: bare slabs
    if(vP1.w>1e5&&vPc.w>1e5)discard;
    float sl=step(.9,fract(vL.y/vSt.x));
    vec3 ci=lights(vW,-N,V,vec3(.03,.03,.034)*(1.+2.*sl),.8,0.,.6)+glow;
    oC=vec4(fog(ci,vW),0.);oA=aux(-N,.74+.2*sl,fract(vSeed*3.1+.5+sl*.2));return;
  }
#endif
  vec3 col;float tone,id;
  if(N.y>.5){                                           // roof
    float n=fbm(vL.xz*.5+vSeed*31.);
    col=lights(vW,N,V,vec3(.02+.03*n),.45,0.,1.);
    tone=.06;id=fract(vSeed*7.31+.11);
    if(vL.y>uCeil-.02){                                 // bird view: the cut-away plan, slate with a cold outline
      vec2 ed=vSz.xz*.5-abs(vL.xz);float rim=1.-smoothstep(0.,.45,min(ed.x,ed.y));
      col=vec3(.016,.02,.027)*(.7+.6*n)+rim*vec3(.03,.1,.14);tone=.5;
    }
  }else if(N.y<-.5){col=vec3(0.);tone=1.;id=0.;}
  else{
    bool xf=abs(N.x)>.5;
    vec3 T=xf?vec3(0.,0.,-sign(N.x)):vec3(sign(N.z),0.,0.);
    float fw=xf?vSz.z:vSz.x;
    float u=dot(vL,T)+fw*.5,v=vL.y;
    float fh=vSt.x,nb=max(1.,floor(fw/vSt.y+.5)),bw=fw/nb;
    vec2 g=vec2(u/bw,v/fh),cell=floor(g),f=fract(g);
    float hs=h21(cell+vSeed*91.7+(xf?3.3:0.)),hs2=h21(cell*1.7+vSeed*13.1+5.);
    bool gf=cell.y<.5,par=v>vSz.y-1.;
    float ww=vSt.z;
    vec2 w0=gf?vec2(.07,0.):vec2(.5-ww*.5,.26),w1=gf?vec2(.93,.78):vec2(.5+ww*.5,.86);
    // tangent-space view vector → parallax for the window recess and the room behind it
    vec3 Vt=vec3(dot(V,T),V.y,max(dot(V,N),.04));
    vec2 sh=-Vt.xy/Vt.z;
    float rec=gf?.10:.30;
    vec2 f1=f+sh*rec/vec2(bw,fh);
    bool inW=!par&&f.x>w0.x&&f.x<w1.x&&f.y>w0.y&&f.y<w1.y;
    bool glass=inW&&f1.x>w0.x&&f1.x<w1.x&&f1.y>w0.y&&f1.y<w1.y;
    float streak=fbm(vec2(u*1.9+vSeed*9.,v*.11)),grime=fbm(vec2(u,v)*.8+vSeed*3.);
    vec3 alb=vTint*(.5+.6*grime)*(.62+.38*streak);
    float sill=step(f.y,w0.y)*step(w0.y-.035,f.y)*step(w0.x-.03,f.x)*step(f.x,w1.x+.03)*(gf?0.:1.);
    float slab=step(.955,f.y);
    float ao=(1.-.5*smoothstep(.86,.955,f.y)*(1.-slab))*(.5+.5*smoothstep(0.,2.5,v));
    alb*=1.+.5*slab+.35*sill;
    float wet=uWet*(.35+.65*streak);
    if(!inW){
      col=lights(vW,N,V,alb*(1.-.35*wet),mix(.7,.26,wet),0.,ao);
      tone=.03+.46*cel(N);
      id=fract(vSeed*3.7+cell.y*.137+(fract(vSeed*5.3)>.5&&!gf?cell.x*.071:0.)+slab*.31+sill*.17+(par?.53:0.));
    }else{
      bool lit=gf?hs2<.6:hs2<vSt.w*.7;
      vec3 rc=gf?mix(roomCol(hs),vec3(1.,.8,.55),.62)*2.5:roomCol(hs)*mix(.5,2.,fract(hs2*7.7));
      if(hs>.56&&hs<.72)rc*=.5+.5*vn(vec2(uTime*7.+hs*90.,hs*7.));       // television flicker
      if(!glass){                                         // jamb of the recessed opening
        col=lights(vW,N,V,alb*.45,.65,0.,.45)+(lit?rc*.035:vec3(0.));
        tone=.64;id=hs*.9+.05;
      }else{                                              // interior mapping: a lit box behind every pane
        float D=gf?5.5:3.6;
        vec3 ro=vec3(f1.x*bw,f1.y*fh,0.),rd=vec3(-Vt.xy,-Vt.z);
        float tx=abs(rd.x)<1e-5?1e9:(rd.x>0.?bw-ro.x:-ro.x)/rd.x;
        float ty=abs(rd.y)<1e-5?1e9:(rd.y>0.?fh-ro.y:-ro.y)/rd.y;
        float tz=-D/rd.z;
        float t=min(tx,min(ty,tz));vec3 hp=ro+rd*t;
        vec3 ic;
        if(t==tz){
          vec2 q=vec2(hp.x/bw,hp.y/fh);
          float blk=step(.55,h21(floor(vec2(q.x*4.,q.y*3.))+hs*17.))*step(q.y,.62);
          ic=rc*(.55-.32*blk)*(.55+.45*q.y);
          if(gf){float it=h21(floor(vec2(q.x*16.,q.y*5.))+hs*31.);ic=rc*(.2+.95*it*step(.14,fract(q.y*5.)))*(.45+.55*q.y);}
        }else if(t==ty){
          ic=rd.y>0.?rc*(.45+1.7*smoothstep(.35,0.,abs(fract(hp.z*.5)-.5))):rc*.2;
        }else ic=rc*.32;
        ic*=exp(hp.z*.22)*(lit?1.:.012);
        float bl=0.,slat=floor(f1.y*fh*6.);
        if(!gf){
          if(hs>.5){float cov=step(w1.y-(w1.y-w0.y)*(.3+.7*h21(cell+9.)),f1.y);bl=cov*step(.36,fract(f1.y*fh*6.))*.86;}
          else if(hs2>.55)bl=step(f1.x,w0.x+(w1.x-w0.x)*.42)*.72;
        }
        ic*=1.-bl;
        if(gf)ic*=1.-.92*step(abs(fract(f1.x*3.+.5)-.5),.022);
        vec3 gl=lights(vW,N,V,vec3(0.),.1,0.,1.);
        float fr=.04+.96*pow(max(1.-Vt.z,0.),5.);
        col=ic*(1.-fr)+gl+fr*hazeEnv(reflect(-V,N))*.5;
        tone=lit?bl*.4:(gf?.66:(hs<.55?1.:.7));
        id=fract(hs*.9+.05+(bl>0.?slat*.0137:0.));
      }
    }
  }
  oC=vec4(fog(col+glow,vW),0.);oA=aux(N,tone,id);
}`, {}, cut ? { side: THREE.DoubleSide, defines: { CUT: 1 } } : {});
const facadeMat = mkFacade(false), facadeCutMat = mkFacade(true);

// Generic lit prop. Instanced (aCol / aPar per instance) or single mesh (uCol / uPar).
//   par = (ink tone, emissive gain (<0 blinks), roughness, metalness)
const PROP_VS = /* glsl */`
#ifdef USE_INSTANCING
in vec3 aCol; in vec4 aPar; in float aB;      // aB: the building this prop hangs on (-1 = free-standing)
uniform sampler2D tB; uniform float uCeil;
#else
uniform vec3 uCol; uniform vec4 uPar; uniform float uId;
#endif
uniform vec4 uFlut;      // cloth flutter: amplitude, y where it starts, y where it is full, phase
uniform vec2 uThin;      // thin wires: (true radius, minimum radius in pixels)
out vec3 vCol; out vec4 vPar; out float vId;
void main(){
  vec3 p=position;
  float fl=clamp((uFlut.y-p.y)/max(uFlut.y-uFlut.z,1e-3),0.,1.);fl=fl*fl*uFlut.x;
  p.x+=fl*sin(uTime*1.7+p.y*3.+uFlut.w);p.z+=fl*.7*sin(uTime*1.3+p.y*2.3+1.7+uFlut.w);
#ifdef USE_INSTANCING
  mat4 m=modelMatrix*instanceMatrix;vCol=aCol;vPar=aPar;vId=h11(float(gl_InstanceID)*1.713+3.1);
#else
  mat4 m=modelMatrix;vCol=uCol;vPar=uPar;vId=uId;
#endif
  vec4 wp=m*vec4(p,1.);
#ifdef USE_INSTANCING
  if(aB>-.5){                                           // share the fate of the building: vanish above a settled cut, ride the sliding top
    ivec2 bi=ivec2(0,int(aB));vec3 o=m[3].xyz;
    vec4 q1=texelFetch(tB,bi,0),q2=texelFetch(tB,bi+ivec2(1,0),0),qc=texelFetch(tB,bi+ivec2(2,0),0);
    if(o.y>uCeil+.6||dot(o,q1.xyz)>q1.w||dot(o,q2.xyz)>q2.w){gl_Position=vec4(2.,2.,2.,1.);return;}
    if(dot(o,qc.xyz)>qc.w){
      if(texelFetch(tB,bi+ivec2(4,0),0).x>.55){gl_Position=vec4(2.,2.,2.,1.);return;}
      wp.xyz+=texelFetch(tB,bi+ivec2(3,0),0).xyz;
    }
  }
#endif
  vN=normalize(mat3(m)*normal);
  vec4 c=proj(wp.xyz);
  if(uThin.y>0.){wp.xyz+=vN*max(0.,uThin.y*pxW(c.w)-uThin.x);c=proj(wp.xyz);}   // never thinner than a pen line
  vW=wp.xyz;gl_Position=c;vCw=c.w;
}`;
const PROP_FS = /* glsl */`
in vec3 vCol; in vec4 vPar; in float vId;
uniform float uRim;
void main(){
  vec3 N=normalize(vN);if(!gl_FrontFacing)N=-N;
  vec3 V=normalize(uEye-vW);
  float n=vn(vW.xz*3.1+vW.y*2.3);
  float wet=uWet*.5;
  vec3 col=lights(vW,N,V,vCol*(.78+.44*n),mix(vPar.z,vPar.z*.55,wet),vPar.w,1.);
  float em=vPar.y<0.?-vPar.y*step(.62,fract(uTime*.45+vId*7.)):vPar.y;
  col+=vCol*em;
  float rim=pow(1.-max(dot(N,V),0.),3.2);
  col+=(gGath*.11+hazeEnv(-V)*.9)*rim*uRim;             // back-lit silhouette edge
  float tone=vPar.x>=.9?1.:vPar.x+.4*cel(N);
  oC=vec4(fog(col,vW),0.);oA=aux(N,tone,vId);
}`;
function propMat(o = {}) {
  return mat(GLSL_NOISE + PROP_VS, PROP_FS, {
    uCol: { value: new THREE.Color(...(o.col || [0.05, 0.05, 0.055])) },
    uPar: { value: new THREE.Vector4(...(o.par || [0.2, 0, 0.5, 0])) },
    uId: { value: o.id ?? Math.random() },
    uFlut: { value: new THREE.Vector4(...(o.flut || [0, 0, -1, 0])) },
    uThin: { value: new THREE.Vector2(...(o.thin || [0, 0])) },
    uRim: { value: o.rim ?? 0 },
  }, { side: o.side ?? THREE.FrontSide });
}
