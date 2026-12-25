// ───────────────────────────────────────────────────────────────────────────
// 23 · Wet world — asphalt with puddles, normal-mapped ripples and planar
//      reflection; instanced rain streaks; splash rings
// ───────────────────────────────────────────────────────────────────────────
const groundMat = mat(/* glsl */`
out float vK;
void main(){
  vec4 wp=modelMatrix*vec4(position,1.);vW=wp.xyz;vN=vec3(0.,1.,0.);
  gl_Position=proj(vW);vCw=gl_Position.w;vK=projectionMatrix[1][1]/vCw;
}`, /* glsl */`
in float vK;
uniform sampler2D tMirror; uniform float uRainT; uniform vec2 uRes;
// One raindrop ring per grid cell: an expanding, decaying sine wavelet.
// Returns the surface gradient, i.e. the xz tilt of the water normal.
vec2 ripple(vec2 p,float sc,float seed){
  p*=sc;vec2 i=floor(p),f=fract(p)-.5;
  vec2 o=(h22(i+seed)-.5)*.3;
  float ph=fract(uRainT*(.55+.5*h21(i+seed*3.))+h21(i-seed));
  vec2 d=f-o;float r=length(d)+1e-4;
  float w=(r-ph*.42)*30.;
  float env=exp(-w*w*.3)*(1.-ph)*(1.-ph)*smoothstep(.5,.38,r);
  return d/r*cos(w*1.5)*env;
}
float disc(vec2 p,vec2 c,float r){return step(length(p-c),r);}
void main(){
  vec3 V=normalize(uEye-vW);vec2 p=vW.xz;float dV=length(vW-uEye);
  bool ave=abs(p.y)<6.,alley=abs(p.x)<3.2&&p.y<-5.9,sst=abs(p.x)<3.9&&p.y>5.9&&p.y<58.,road=ave||alley||sst;
  bool plz=abs(p.x)<26.&&p.y>=58.&&p.y<104.;
  float n1=fbm(p*.9),n2=vn(p*22.);
  vec3 alb=road?vec3(.014+.012*n1+.010*n2):vec3(.048,.046,.043)*(.65+.55*n1);
  float rough=road?.36:.48,gid=road?.11:.29,metal=0.;
  if(!road){                                              // paving slabs
    vec2 t=p/vec2(.6,.3);t.x+=.5*floor(t.y);vec2 tf=fract(t);
    float jw=max(fwidth(t.x),fwidth(t.y));
    float joint=(1.-smoothstep(.02,.07,min(min(tf.x,1.-tf.x),min(tf.y,1.-tf.y))))*(1.-smoothstep(.12,.35,jw));
    alb*=1.-.6*joint;
    float curb=step(abs(abs(p.y)-6.08),.09);alb=mix(alb,vec3(.09),curb);gid+=curb*.13;
    if(plz){float pr=length(p-vec2(0.,81.)),ring=step(.9,fract(pr*.25))+step(abs(pr-4.2),.12);   // plaza: rings of dark stone around the monument
      alb=mix(alb*1.25,vec3(.012),min(ring,1.));gid+=min(ring,1.)*.19;}
  }
  // paint
  float fz=fwidth(p.y/.9),fx=fwidth(p.x/.9);
  float zr=step(abs(p.x),2.6)*step(abs(p.y),5.3),zr2=step(abs(p.x),2.9)*step(abs(abs(p.y)-7.3),1.05);
  float zf=1.-smoothstep(.3,.5,fz),zf2=1.-smoothstep(.3,.5,fx);
  float zb=zr*step(.5,fract(p.y/.9+.25))*zf,zb2=zr2*step(.5,fract(p.x/.9+.25))*zf2;
  float edg=step(abs(abs(p.y)-5.5),.07)*step(3.5,abs(p.x));
  float ctr=step(abs(p.y),.07)*step(3.7,abs(p.x))*step(.45,fract(p.x/6.));
  float stp=step(abs(p.x-4.15),.2)*step(-5.4,p.y)*step(p.y,-.2)+step(abs(p.x+4.15),.2)*step(.2,p.y)*step(p.y,5.4);
  float mk=road?max(max(zb,zb2),max(edg,max(ctr,stp))):0.;
  float wear=smoothstep(.22,.6,fbm(p*3.)+.15*n2);
  alb=mix(alb,vec3(.5,.51,.5),mk*(.3+.7*wear));
  float mh=road?max(disc(p,vec2(1.75,3.1),.42),max(disc(p,vec2(-1.3,-15.),.42),disc(p,vec2(.9,-31.),.42))):0.;
  alb=mix(alb,vec3(.06,.055,.05),mh);metal=mh*.85;
  // standing water: low-frequency noise mask, pooled away from fresh paint and covers
  float pn=fbm(p*.33+7.)+.33*vn(p*1.3)-.06*mk-(road?0.:.1)-mh;
  float pud=smoothstep(.71,.78,pn);
  // normal: raindrop ripples (strong on water, faint on tarmac) + wet micro-grain
  vec2 rg=ripple(p,1.9,1.)+ripple(p+3.7,1.27,5.)+ripple(p-9.1,.83,9.)+.6*ripple(p+17.3,3.1,13.);
  vec2 mic=vec2(vn(p*33.),vn(p*33.+40.))-.5;
  vec2 mic2=vec2(vn(p*7.+9.),vn(p*7.+70.))-.5;
  float lodf=1./(1.+dV*.035);
  vec2 nxz=(rg*mix(.09,.95,pud)+mic*mix(.3,.004,pud)+mic2*mix(.14,.014,pud))*lodf;
  vec3 N=normalize(vec3(nxz.x,1.,nxz.y));
  rough=mix(rough,.025,pud);alb*=mix(1.,.5,pud);
  vec3 col=lights(vW,N,V,alb,rough,metal,1.);
  // planar reflection, bent by the same normal, blurred by roughness
  vec2 suv=gl_FragCoord.xy/uRes;
  vec2 ruv=vec2(suv.x,1.-suv.y)+nxz*vec2(uRes.y/uRes.x,1.)*1.6*vK;
  vec3 refl=textureLod(tMirror,ruv,mix(4.6,0.,pud)+rough*2.5+mk*2.).rgb;
  float nv=max(dot(N,V),0.),F=.02+.98*pow(1.-nv,5.);
  col+=refl*F*mix(.26,1.,pud)*(1.-.55*mk)*uWet;
  col+=refl*pud*.035;                                       // a little glow even looking straight down into a puddle
  // ink: outlines for paint / water / covers, dashed reflection strokes in the puddles
  float zany=max(zr,zr2);
  gid+=(max(edg,max(ctr,stp))>.3?.23:0.)+(pud>.5&&zany<.5?.41:0.)+mh*.07+zany*.05;
  float sp=p.y/max(fwidth(p.y)*7.,1e-4),band=floor(sp);
  float dash=pud*step(.68,vn(vec2(p.x*1.1+band*7.3,band*.71)))*step(.66,fract(sp))*step(.5,h11(band*.37+3.));
  oC=vec4(fog(col,vW),0.);float zi=step(.5,fract(p.y/1.8+.125));
  float ztone=road?max(zr*mix(.5,1.-zi,1.-smoothstep(.3,.5,fz*.5)),zr2*mix(.5,1.-zb2,zf2))*.97:0.;
  oA=aux(vec3(0.,1.,0.),max(dash*.95*(1.-zany),ztone),gid);
}`);

const RAIN_COMMON = /* glsl */`
uniform float uRainT,uBullet,uWaveR,uFlash,uRainV;
uniform vec3 uHeroW; uniform vec4 uFold; uniform vec2 uRainC;
uniform vec4 uLPos[${NL}]; uniform vec3 uLCol[${NL}];
vec3 gather(vec3 p){vec3 g=vec3(0.);
  for(int i=0;i<${NL};i++){vec3 L=uLPos[i].xyz-p;float d2=dot(L,L),q=d2/(uLPos[i].w*uLPos[i].w);g+=uLCol[i]*clamp(1.-q*q,0.,1.)/(1.+d2);}
  return g;}
float inkAt(vec3 p){float s=(uWaveR-length(p-uHeroW))/(1.2+.1*uWaveR);float i=1.-smoothstep(0.,.6,s);
  float f=smoothstep(0.,.5,uFold.w-length(p-uFold.xyz))*step(.02,uFold.w);return mix(i,1.-i,f);}
`;
// 5200 streaks. On paper: sparse, static, diagonal pen strokes. Behind the wave:
// falling drops stretched by a 1/38 s shutter, lit by whatever neon they pass.
const rainMat = mat(GLSL_NOISE + RAIN_COMMON + /* glsl */`
in vec4 aSeed; out vec2 vQ; out vec3 vCol; out float vInk;
void main(){
  vec3 box=vec3(46.,28.,66.),org=vec3(uRainC.x-23.,0.,uRainC.y-33.);   // the storm travels with the lens; drops stay put in the world
  float sp=mix(8.5,13.5,aSeed.w);
  vec3 vel=vec3(1.7+.6*sin(aSeed.w*40.),-sp,.5);
  vec3 p=mod(aSeed.xyz*box+vel*uRainT-org,box)+org;
  float ink=inkAt(p);
  vec3 dir=normalize(mix(normalize(vel),normalize(vec3(.34,-1.,0.)),ink));
  float lv=sp/38.*uRainV*(1.-uBullet);                                      // negative when gravity is reversed: the tail hangs below
  float len=mix(lv+(lv<0.?-.035:.035),mix(.5,2.4,fract(aSeed.w*17.3)),ink);
  float under=step(length(p.xz-uHeroW.xz-vec2(.1,0.)),.68)*step(p.y,uHeroW.y+1.15);   // dry under the umbrella
  vec3 c0=p-dir*len*uv.y;
  vec4 cc=proj(c0);
  float r0=mix(.0045,.0065,aSeed.w),hw=max(r0,pxW(cc.w)*mix(.5,.62,ink));
  c0+=normalize(cross(dir,uEye-c0))*(uv.x-.5)*2.*hw;
  vW=c0;vN=vec3(0.,1.,0.);vQ=uv;gl_Position=proj(c0);vCw=gl_Position.w;
  vCol=(gather(p)*.055+vec3(.004,.007,.009)+vec3(.5,.6,.85)*uFlash*.7)*(r0/hw)*(1.-under)*(1.-ink)*(1.+3.5*uBullet);
  vInk=step(fract(aSeed.w*7.7),.15)*ink*(1.-under);
  if(vInk+dot(vCol,vec3(1.))<=0.)gl_Position=vec4(2.,2.,2.,1.);
}`, /* glsl */`
in vec2 vQ; in vec3 vCol; in float vInk;
void main(){
  float x=abs(vQ.x-.5)*2.;
  float tail=smoothstep(1.,.12,vQ.y)*smoothstep(0.,.04,vQ.y);
  float e=fogTr(vW);
  oC=vec4(vCol*(1.-x*x)*tail*e*2.4,vInk*smoothstep(1.,.1,x)*smoothstep(0.,.06,vQ.y)*smoothstep(1.,.8,vQ.y));
  oA=vec4(0.);
}`, {}, { ...BLEND_ADD, side: THREE.DoubleSide });

const splashMat = mat(GLSL_NOISE + RAIN_COMMON + /* glsl */`
in vec4 aSeed; out vec2 vQ; out vec3 vCol;
void main(){
  float rate=1.3+aSeed.w,tt=uRainT*rate+aSeed.z,ph=fract(tt),cyc=floor(tt);
  vec2 ar=vec2(42.,54.),cn=uRainC-ar*.5;
  vec2 xz=mod(h22(aSeed.xy*91.+cyc*.37)*ar-cn,ar)+cn;
  float R=.03+.2*ph;
  vec3 p=vec3(xz.x+(uv.x-.5)*2.*R,.012,xz.y+(uv.y-.5)*2.*R);
  vW=p;vN=vec3(0.,1.,0.);vQ=uv;gl_Position=proj(p);vCw=gl_Position.w;
  vec3 c=vec3(xz.x,.05,xz.y);
  vCol=(gather(c)*.05+vec3(.5,.6,.85)*uFlash*.4)*(1.-ph)*(1.-ph)*(1.-inkAt(c))*clamp(uRainV,0.,1.);
}`, /* glsl */`
in vec2 vQ; in vec3 vCol;
void main(){
  float r=length(vQ-.5)*2.;
  float a=smoothstep(.14,0.,abs(r-.8))+.5*smoothstep(.1,0.,abs(r-.45));
  oC=vec4(vCol*a*fogTr(vW),0.);oA=vec4(0.);
}`, {}, { ...BLEND_ADD, side: THREE.DoubleSide });
