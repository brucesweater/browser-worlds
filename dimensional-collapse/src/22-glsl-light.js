// ───────────────────────────────────────────────────────────────────────────
// 22 · Emissive / translucent materials — neon signs, holograms, sky,
//      vinyl umbrella canopy, volumetric light shafts
// ───────────────────────────────────────────────────────────────────────────
const SIGN_VS = /* glsl */`
in vec4 aUV; in vec3 aCol; in vec4 aFx; in float aB;   // aFx = (phase, style, intensity, ink invert) · aB = host building
uniform sampler2D tB; uniform float uCeil;
out vec2 vUv; out vec2 vQ; out vec2 vS; out vec3 vCol; out vec4 vFx; out float vId;
void main(){
  mat4 m=modelMatrix*instanceMatrix;
  vec4 wp=m*vec4(position,1.);
  if(aB>-.5){
    ivec2 bi=ivec2(0,int(aB));vec3 o=m[3].xyz;
    vec4 q1=texelFetch(tB,bi,0),q2=texelFetch(tB,bi+ivec2(1,0),0),qc=texelFetch(tB,bi+ivec2(2,0),0);
    if(o.y>uCeil+.6||dot(o,q1.xyz)>q1.w||dot(o,q2.xyz)>q2.w){gl_Position=vec4(2.,2.,2.,1.);return;}
    if(dot(o,qc.xyz)>qc.w){
      if(texelFetch(tB,bi+ivec2(4,0),0).x>.55){gl_Position=vec4(2.,2.,2.,1.);return;}
      wp.xyz+=texelFetch(tB,bi+ivec2(3,0),0).xyz;
    }
  }
  vW=wp.xyz;vN=normalize(mat3(m)*normal);
  vQ=uv;vUv=aUV.xy+uv*aUV.zw;vS=aUV.zw;vCol=aCol;vFx=aFx;vId=h11(float(gl_InstanceID)*2.31+.7);
  gl_Position=proj(vW);vCw=gl_Position.w;
}`;
const signMat = mat(GLSL_NOISE + SIGN_VS, /* glsl */`
in vec2 vUv; in vec2 vQ; in vec2 vS; in vec3 vCol; in vec4 vFx; in float vId;
uniform sampler2D tAtlas;
void main(){
  vec3 N=normalize(vN),V=normalize(uEye-vW);
  vec4 a=texture(tAtlas,vUv);float gl=a.r,bd=a.g;
  float halo=texture(tAtlas,vUv,3.5).r;
  float ph=vFx.x;
  float fl=1.-.82*step(.78,ph)*step(h11(floor(uTime*24.)+ph*91.),.3);      // one sign in five has a dying tube
  fl*=.92+.08*sin(uTime*(50.+ph*20.));
  fl*=1.-uGlitch*step(.45,h11(floor(uTime*40.)+ph*13.));
  float I=vFx.z*fl;vec3 col;float tone;
  if(vFx.y<.5){                                           // glass tubes on a dark board
    vec3 tube=mix(vCol,vec3(1.),.4*gl*gl);
    col=tube*gl*I*2.4+vCol*(halo*.55+bd*.9)*I+lights(vW,N,V,vec3(.012),.3,0.,1.)*(1.-gl);
    tone=vFx.w>.5?1.-max(gl,bd):max(gl,bd);
  }else{                                                  // back-lit acrylic box
    float un=.72+.28*vn(vQ*vec2(3.,9.)+ph*40.);
    col=vCol*I*(1.-.94*gl)*un*(1.-.5*bd);
    tone=vFx.w>.5?1.-gl:max(gl,bd);
  }
  oC=vec4(fog(col,vW),0.);oA=aux(N,tone,vId);
}`);

const holoMat = mat(GLSL_NOISE + SIGN_VS, /* glsl */`
in vec2 vUv; in vec2 vQ; in vec2 vS; in vec3 vCol; in vec4 vFx; in float vId;
uniform sampler2D tAtlas;
void main(){
  float ph=vFx.x;
  float sc=.55+.45*sin(vQ.y*260.-uTime*7.);
  float gx=(h11(floor(vQ.y*40.)+floor(uTime*9.))-.5)*.05*step(.84,h11(floor(uTime*5.)+ph*7.))
          +uGlitch*.08*(h11(floor(vQ.y*23.)+floor(uTime*30.))-.5);
  float r=texture(tAtlas,vUv+vec2(gx+.022,0.)*vS).r;
  float g=texture(tAtlas,vUv+vec2(gx,0.)*vS).r;
  float b=texture(tAtlas,vUv+vec2(gx-.022,0.)*vS).r;
  vec3 c=vec3(r,g,b)*vCol*vFx.z*sc*(.8+.2*sin(uTime*3.+ph*9.));
  c+=vCol*texture(tAtlas,vUv,4.).r*.3*vFx.z;
  c*=smoothstep(0.,.05,vQ.y)*smoothstep(1.,.95,vQ.y)*(1.-uGlitch*.6)*fogTr(vW);
  oC=vec4(c,g*.45);oA=vec4(0.);
}`, {}, { ...BLEND_ADD, side: THREE.DoubleSide });

const skyMat = mat(/* glsl */`
void main(){vW=position;vN=normal;gl_Position=proj(vW);vCw=gl_Position.w;}`, /* glsl */`
void main(){
  vec3 rd=normalize(vW-uEye);
  vec3 c=hazeEnv(rd);
  vec2 cu=rd.xz/max(rd.y+.22,.05);
  float cl=fbm(cu*1.3+uTime*.008);
  c+=(uHazeB*.03+vec3(.16,.015,.09)*.06)*cl*cl*smoothstep(-.05,.35,rd.y);     // clouds lit from below by the city
  c+=vec3(.55,.7,1.)*uFlash*3.*smoothstep(.3,.75,fbm(cu*.6+3.))*smoothstep(0.,.25,rd.y);
  oC=vec4(c,0.);oA=vec4(.5,.5,0.,0.);
}`, {}, { side: THREE.BackSide, depthWrite: false });

// Translucent vinyl: premultiplied "over" for colour, hard overwrite for the ink buffer,
// so the canopy is a drawn white shape on paper and a light-catching film in 3D.
const canopyMat = mat(/* glsl */`
out vec2 vQ;
void main(){
  vec4 wp=modelMatrix*vec4(position,1.);vW=wp.xyz;vN=normalize(mat3(modelMatrix)*normal);vQ=uv;
  gl_Position=proj(vW);vCw=gl_Position.w;
}`, /* glsl */`
in vec2 vQ;
void main(){
  vec3 N=normalize(vN);if(!gl_FrontFacing)N=-N;
  vec3 V=normalize(uEye-vW);float nv=max(dot(N,V),0.);
  float rib=1.-smoothstep(.006,.02,abs(fract(vQ.x*8.+.5)-.5));
  float hem=smoothstep(.95,.985,vQ.y);
  vec2 bp=vec2(vQ.x*70.,vQ.y*30.),bi=floor(bp);
  float bead=smoothstep(.2,.06,length(fract(bp)-.5-(h22(bi)-.5)*.5))*step(.5,h21(bi+3.));   // beaded rain
  vec3 spec=lights(vW,N,V,vec3(0.),.13,0.,1.);
  float fr=pow(1.-nv,2.4);
  vec3 c=spec*(1.+2.5*bead)+gGath*.011*(.55+.45*nv)*vec3(.92,.97,1.)+hazeEnv(reflect(-V,N))*fr*.55;
  c+=gGath*.02*rib;
  c*=fogTr(vW);
  float a=clamp(.08+.5*fr+rib*.6+hem*.5+bead*.22,0.,.92);
  oC=vec4(c,a);
  oA=vec4(aux(N,max(rib,hem)*.95,.37).rgb,1.);
}`, {}, { ...BLEND_OVER, side: THREE.DoubleSide });

// God rays: soft-edged cones, brightest where the view grazes the axis.
const rayMat = mat(/* glsl */`
in vec4 aCol; out vec4 vCol; out float vT;
void main(){
  mat4 m=modelMatrix*instanceMatrix;
  vec4 wp=m*vec4(position,1.);vW=wp.xyz;
  vN=normalize(transpose(inverse(mat3(m)))*normal);
  vCol=aCol;vT=.5-position.y;
  gl_Position=proj(vW);vCw=gl_Position.w;
}`, /* glsl */`
in vec4 vCol; in float vT;
void main(){
  vec3 N=normalize(vN),V=normalize(uEye-vW);
  float soft=pow(abs(dot(N,V)),2.4);
  float fall=pow(max(1.-vT,0.),1.5)*smoothstep(0.,.05,vT);
  float n=.55+.45*fbm(vec2(vW.x*.7+vW.z*.5,vW.y*.45-uTime*.22));
  float st=.8+.2*vn(vec2((vW.x+vW.z)*13.,vW.y*1.4+uTime*5.));               // rain crossing the beam
  vec3 c=vCol.rgb*vCol.a*soft*fall*n*st*fogTr(vW);
  oC=vec4(c,0.);oA=vec4(0.);
}`, {}, { ...BLEND_ADD, side: THREE.DoubleSide });
