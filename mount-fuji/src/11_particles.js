/* ============================== 12. PARTICLES ==============================
   · Precipitation, petals, leaves, ash: stateless GPU particles wrapped in a box around the camera.
   · Smoke / steam / fire / dust: a small CPU-simulated pool of lit, soft billboards (sorted back to front).
   · Lava fountains, fireworks: stateless ballistic GPU sparks.
   · Lightning: jagged branching bolts rebuilt on every strike, with a point light and a delayed thunder cue.
   Everything is driven by the one global wind and lit by the shared key / sky / lava light. */
const Particles = { weather: [], sprites: null, pool: null, n: 0, cap: 3600, bolts: null, boltLife: 0, fw: null, fwShells: [], fountain: null, strikeT: 2, list: [] };

function buildParticles(Q) {
  Particles.list.forEach(m => { m.parent.remove(m); m.geometry.dispose(); m.material.dispose(); }); Particles.list = []; Particles.weather = [];
  const add = (m, order, hide) => { m.frustumCulled = false; m.renderOrder = order; World.gFx.add(m); Particles.list.push(m); if (hide) World.reflHide.push(m); return m; };
  const C = CONFIG.colors;
  /* ---- A. camera-box weather particles ---- */
  const wVS = (line) => GLSL.defs + GLSL.common + GLSL.uniforms + GLSL.terrain + GLSL.sky + GLSL.light + GLSL.season + GLSL.logV + /* glsl */`
    attribute vec4 aSeed; ${line ? 'attribute float aEnd;' : ''}
    uniform vec4 uPp;      // box size, fall speed, size (m), intensity
    uniform vec4 uPq;      // wind drift factor, wobble, kind, pixel factor
    varying vec4 vCol; varying vec2 vRot;
    void main(){
      float B=uPp.x; float t=uTime;
      if(aSeed.w>uPp.w){ gl_Position=vec4(2.0,2.0,2.0,1.0); gl_PointSize=0.0; vLogZ=1.0; return; }
      vec3 vel=vec3(uWind.x*uWind.z*uPq.x, -uPp.y*(0.75+0.5*fract(aSeed.w*7.0)), uWind.y*uWind.z*uPq.x);
      vec3 p0=aSeed.xyz*B+vel*t;
      p0.xz+=vec2(sin(t*(0.7+aSeed.x)+aSeed.y*20.0),cos(t*(0.9+aSeed.z)+aSeed.x*20.0))*uPq.y;
      vec3 rel=mod(p0-uCamPos+0.5*B,B)-0.5*B;
      ${line ? 'rel+=normalize(vel)*aEnd*uPp.z;' : ''}
      vec3 wp=uCamPos+rel;
      float gy=heightRaw(wp.xz)*uExag; float kill=step(gy,wp.y);
      float d=length(rel);
      float kind=uPq.z;
      vec3 light=skyAmbient(vec3(0.0,1.0,0.0))+keyLightAt(wp)*0.45*cloudShadow(wp)+pointLights(wp,vec3(0.0,1.0,0.0));
      vec3 c=kind<0.5 ? vec3(0.62,0.68,0.75) : (kind<1.5 ? vec3(0.95,0.96,1.0) : (kind<2.5 ? vec3(0.95,0.66,0.74) : (kind<3.5 ? mix(vec3(0.62,0.1,0.04),vec3(0.66,0.46,0.07),fract(aSeed.w*13.0)) : ${glv(C.ash)})));
      float fade=smoothstep(B*0.5,B*0.36,d)*smoothstep(0.3,1.2,d)*kill;
      vCol=vec4(c*light,fade*(kind<0.5?0.32:0.9));
      vRot=vec2(cos(t*(1.0+aSeed.x*3.0)+aSeed.y*9.0),sin(t*(1.0+aSeed.x*3.0)+aSeed.y*9.0));
      gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.0);
      gl_PointSize=clamp(uPp.z*uPq.w/max(d,0.5),1.3,26.0);
      ${GLSL.logVmain}
    }`;
  const wFS = (line) => GLSL.common + GLSL.uniforms + GLSL.logF + `varying vec4 vCol; varying vec2 vRot; uniform vec4 uPq;
    void main(){ float a=vCol.a;
      ${line ? '' : `vec2 q=gl_PointCoord-0.5; if(uPq.z>1.5&&uPq.z<3.5){ q=vec2(vRot.x*q.x-vRot.y*q.y,vRot.y*q.x+vRot.x*q.y); q.y*=1.0+1.6*abs(vRot.x); } a*=smoothstep(0.5,0.3,length(q));`}
      if(a<0.01) discard; gl_FragColor=vec4(vCol.rgb,a); ${GLSL.logFmain} }`;
  const mkW = (count, line, pp, pq) => {
    const rs = mulberry32(CONFIG.seed + 31 + Particles.weather.length), n = Math.round(count * Q.part), g = new THREE.BufferGeometry();
    const k = line ? 2 : 1, sd = new Float32Array(n * k * 4), ps = new Float32Array(n * k * 3), en = new Float32Array(n * k);
    for (let i = 0; i < n; i++) { const a = rs(), b = rs(), c = rs(), d = (i + 0.5) / n; for (let j = 0; j < k; j++) { sd.set([a, b, c, d], (i * k + j) * 4); en[i * k + j] = j; } }
    g.setAttribute('position', new THREE.BufferAttribute(ps, 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(sd, 4)); if (line) g.setAttribute('aEnd', new THREE.BufferAttribute(en, 1));
    const mat = new THREE.ShaderMaterial({ vertexShader: wVS(line), fragmentShader: wFS(line), transparent: true, depthWrite: false, uniforms: mkU({ uPp: { value: pp }, uPq: { value: pq } }) });
    const m = add(line ? new THREE.LineSegments(g, mat) : new THREE.Points(g, mat), 22, true); Particles.weather.push(m); return m;
  };
  //                 count  line   box  fall  size  int        wind  wobble kind px
  Particles.rain = mkW(7000, true, V4(70, 26, 0.9, 0), V4(14, 0.0, 0, 1));
  Particles.snowP = mkW(7000, false, V4(80, 1.4, 0.09, 0), V4(9, 0.7, 1, 1));
  Particles.petals = mkW(1300, false, V4(60, 0.7, 0.045, 0), V4(6, 0.9, 2, 1));
  Particles.leaves = mkW(1100, false, V4(60, 1.3, 0.07, 0), V4(7, 0.9, 3, 1));
  Particles.ash = mkW(5000, false, V4(80, 2.2, 0.045, 0), V4(8, 0.4, 4, 1));

  /* ---- B. soft lit billboards (CPU pool) ---- */
  const cap = Particles.cap, sg = new THREE.InstancedBufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3));
  Particles.iA = new Float32Array(cap * 4); Particles.iB = new Float32Array(cap * 4);
  const ia = new THREE.InstancedBufferAttribute(Particles.iA, 4), ib = new THREE.InstancedBufferAttribute(Particles.iB, 4); ia.setUsage(THREE.DynamicDrawUsage); ib.setUsage(THREE.DynamicDrawUsage);
  sg.setAttribute('aA', ia); sg.setAttribute('aB', ib); sg.instanceCount = 0;
  Particles.spriteU = { uCr: { value: V3(1, 0, 0) }, uCu: { value: V3(0, 1, 0) } };
  Particles.sprites = add(new THREE.Mesh(sg, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    uniforms: mkU(Particles.spriteU),
    vertexShader: GLSL.defs + GLSL.common + GLSL.uniforms + GLSL.terrain + GLSL.sky + GLSL.light + GLSL.fog + GLSL.logV + /* glsl */`
      attribute vec4 aA; attribute vec4 aB;        // aA: xyz, size · aB: rotation, alpha, kind, heat
      uniform vec3 uCr,uCu; varying vec2 vQ; varying vec4 vDat; varying vec3 vKey; varying vec3 vAmb; varying vec3 vT; varying vec3 vIns; varying vec3 vPl;
      void main(){
        vec3 c=aA.xyz; float cr=cos(aB.x), sr=sin(aB.x); vec2 q=position.xy;
        vec2 rq=vec2(cr*q.x-sr*q.y,sr*q.x+cr*q.y);
        vec3 wp=c+(uCr*rq.x+uCu*rq.y)*aA.w;
        vQ=q; vDat=aB;
        float above=max(c.y-heightRaw(c.xz)*uExag,0.0);
        vKey=keyLightAt(c)*terrainShadow(c,above)*plumeShadow(c);
        vAmb=skyAmbient(vec3(0.0,1.0,0.0))*0.75+skyAmbient(vec3(0.0,-1.0,0.0))*0.25;
        vPl=pointLights(c,vec3(0.0,1.0,0.0));
        vec3 ins; vT=fogTrans(c,ins); vIns=ins;
        gl_Position=projectionMatrix*viewMatrix*vec4(curved(wp),1.0);
        ${GLSL.logVmain}
      }`,
    fragmentShader: GLSL.common + GLSL.uniforms + GLSL.logF + /* glsl */`
      varying vec2 vQ; varying vec4 vDat; varying vec3 vKey; varying vec3 vAmb; varying vec3 vT; varying vec3 vIns; varying vec3 vPl; uniform vec3 uCr,uCu;
      void main(){
        float r=length(vQ)*2.0; if(r>1.0) discard;
        float kind=vDat.z; vec2 nuv=vQ*0.42+vDat.x*0.37;
        float n=texture2D(tCloud2D,nuv).b*0.6+texture2D(tCloud2D,nuv*2.7+0.3).a*0.4;
        float a=smoothstep(1.0,0.25,r+(1.0-n)*0.75)*vDat.y;
        if(a<0.004) discard;
        vec3 col; float outA=a;
        if(kind>1.5&&kind<2.5){                                   // flame / incandescent: additive, coloured by heat
          float h=vDat.w*(1.0-r*0.6)*n*1.6; col=mix(vec3(1.0,0.10,0.0),vec3(1.0,0.72,0.25),sat(h))*h*h*7.0*a; outA=0.0;
        } else {
          vec3 N=normalize(uCr*vQ.x*1.6+uCu*(vQ.y*1.6+0.35)+cross(uCr,uCu)*sqrt(max(1.0-r*r,0.0)));
          vec3 alb=kind<0.5 ? ${glv(C.steam)} : (kind<1.5 ? ${glv(C.plume)}*1.1 : ${glv(C.sand)}*1.4);
          float nl=max(dot(N,uKeyDir)*0.5+0.5,0.0);
          col=alb*(vKey*nl*(0.55+0.45*n)+vAmb+vPl*0.9)+vec3(1.0,0.35,0.06)*vDat.w*vDat.w*2.2*n;
          col=col*vT+vIns*(1.0-vT);
          col*=a;
        }
        gl_FragColor=vec4(col,outA);
        ${GLSL.logFmain}
      }` })), 20, false);
  // pool (structure of arrays)
  const P = Particles.pool = { x: new Float32Array(cap), y: new Float32Array(cap), z: new Float32Array(cap), vx: new Float32Array(cap), vy: new Float32Array(cap), vz: new Float32Array(cap),
    life: new Float32Array(cap), max: new Float32Array(cap), size: new Float32Array(cap), grow: new Float32Array(cap), rot: new Float32Array(cap), spin: new Float32Array(cap),
    kind: new Float32Array(cap), alpha: new Float32Array(cap), heat: new Float32Array(cap), drag: new Float32Array(cap), key: new Float32Array(cap), idx: new Uint16Array(cap) };
  Particles.n = 0;

  /* ---- C. lava fountains: ballistic incandescent sparks from up to 8 vents ---- */
  const NF = Math.round(3600 * Q.part), fs = new Float32Array(NF * 4), fp = new Float32Array(NF * 3), rs = mulberry32(CONFIG.seed + 77);
  for (let i = 0; i < NF; i++) fs.set([rs(), rs(), rs(), i], i * 4);
  const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(fp, 3)); fg.setAttribute('aSeed', new THREE.BufferAttribute(fs, 4));
  Particles.fountainU = { uVent: { value: [0, 1, 2, 3, 4, 5, 6, 7].map(() => V4(0, 0, 0, 0)) }, uFn: { value: V4(1, CONFIG.eruption.gravity, 1000, 1) } };
  Particles.fountain = add(new THREE.Points(fg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: mkU(Particles.fountainU),
    vertexShader: GLSL.defs + GLSL.common + GLSL.uniforms + GLSL.terrain + GLSL.logV + /* glsl */`
      attribute vec4 aSeed; uniform vec4 uVent[8]; uniform vec4 uFn;       // uFn: vent count, gravity, px factor, time
      varying vec3 vCol;
      void main(){
        int vi=int(mod(aSeed.w,max(uFn.x,1.0))); vec4 v=uVent[vi]; float str=v.w;
        if(str<0.01){ gl_Position=vec4(2.0,2.0,2.0,1.0); gl_PointSize=0.0; vLogZ=1.0; return; }
        float life=3.0+5.0*aSeed.x; float tt=uFn.w/life+aSeed.y; float cyc=floor(tt); float tau=fract(tt)*life;
        float h1=hash2(vec2(aSeed.w,cyc)), h2=hash2(vec2(cyc,aSeed.w+31.0)), h3=hash2(vec2(aSeed.w+7.0,cyc+3.0));
        float sp=(38.0+92.0*h1*h1)*sqrt(str); float ang=h2*6.2831; float spread=0.10+0.42*h3*h3;
        vec3 v0=vec3(cos(ang)*spread,1.0,sin(ang)*spread)*sp+vec3(uWind.x,0.0,uWind.y)*uWind.z*6.0;
        vec3 wp=v.xyz+v0*tau-vec3(0.0,0.5*uFn.y*tau*tau,0.0);
        float gy=heightRaw(wp.xz)*uExag; float alive=step(gy-3.0,wp.y)*step(h1,str+0.25);
        float heat=1.0-tau/life;
        vCol=mix(mix(vec3(0.5,0.02,0.0),vec3(1.0,0.26,0.02),smoothstep(0.1,0.55,heat)),vec3(1.0,0.82,0.42),smoothstep(0.55,1.0,heat))*heat*heat*9.0*alive;
        float d=distance(wp,uCamPos);
        gl_Position=projectionMatrix*viewMatrix*vec4(curved(wp),1.0);
        float px=(3.0+5.0*aSeed.z)*uFn.z/max(d,1.0); float sz=clamp(px,1.5,20.0); vCol*=min(px*px/(sz*sz),1.0);
        gl_PointSize=sz*alive;
        ${GLSL.logVmain}
      }`,
    fragmentShader: GLSL.common + GLSL.uniforms + GLSL.logF + `varying vec3 vCol; void main(){ vec2 q=gl_PointCoord-0.5; float a=smoothstep(0.5,0.1,length(q)); gl_FragColor=vec4(vCol*a,1.0); ${GLSL.logFmain} }` })), 24, false);
  Particles.fountain.visible = false;

  /* ---- D. fireworks over Lake Kawaguchi: 6 shell slots × sparks ---- */
  const NS = 6, PER = Math.round(170 * Math.min(Q.part, 1.5)), ws = new Float32Array(NS * PER * 4), wp = new Float32Array(NS * PER * 3);
  for (let s = 0; s < NS; s++) for (let i = 0; i < PER; i++) { const z = rs() * 2 - 1, a = rs() * 6.2832, r = Math.sqrt(1 - z * z); ws.set([r * Math.cos(a), z, r * Math.sin(a), s + rs() * 0.99], (s * PER + i) * 4); }
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.BufferAttribute(wp, 3)); wg.setAttribute('aSeed', new THREE.BufferAttribute(ws, 4));
  Particles.fwU = { uSh: { value: [0, 1, 2, 3, 4, 5].map(() => V4(0, 0, 0, -99)) }, uShC: { value: [0, 1, 2, 3, 4, 5].map(() => V4(1, 1, 1, 0)) }, uFw: { value: V4(0, 1000, 0, 0) } };
  Particles.fw = add(new THREE.Points(wg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: mkU(Particles.fwU),
    vertexShader: GLSL.common + GLSL.uniforms + GLSL.logV + /* glsl */`
      attribute vec4 aSeed; uniform vec4 uSh[6]; uniform vec4 uShC[6]; uniform vec4 uFw;      // uSh: burst position + launch time · uShC: colour + style · uFw: time, px factor
      varying vec3 vCol;
      void main(){
        int si=int(aSeed.w); float fr=fract(aSeed.w); vec4 sh=uSh[si]; vec4 sc=uShC[si];
        float age=uFw.x-sh.w; float rise=1.25;
        vec3 wp; float b=0.0; float sz=3.5;
        if(age<0.0||age>4.6){ gl_Position=vec4(2.0,2.0,2.0,1.0); gl_PointSize=0.0; vLogZ=1.0; return; }
        if(age<rise){                                                        // the shell climbing: a short streak of sparks
          float k=age/rise-fr*0.08; wp=sh.xyz-vec3(0.0,(1.0-k*(2.0-k))*230.0,0.0)+vec3(sin(fr*40.0),0.0,cos(fr*40.0))*0.6; b=step(fr,0.12)*0.5; sz=2.0;
        } else {
          float s=age-rise; float v=(48.0+34.0*fract(fr*7.3))*(sc.w>0.5 ? 0.55+0.45*step(0.5,fract(fr*3.1)) : 1.0); float kd=1.5;
          wp=sh.xyz+aSeed.xyz*v*(1.0-exp(-kd*s))/kd-vec3(0.0,2.6*s*s,0.0);
          float life=2.2+0.9*fract(fr*5.7);
          b=smoothstep(life,life*0.45,s)*(0.65+0.35*sin(s*34.0+fr*50.0))*step(s,life);
        }
        vec3 c=mix(sc.rgb,vec3(1.0,0.95,0.85),smoothstep(0.35,0.0,age-rise)*step(rise,age));
        vCol=c*b*9.0;
        float d=distance(wp,uCamPos);
        gl_Position=projectionMatrix*viewMatrix*vec4(wp-vec3(0.0,dot(wp.xz-uCamPos.xz,wp.xz-uCamPos.xz)*uCurv,0.0),1.0);
        float px=sz*uFw.y/max(d,1.0); float ps=clamp(px,1.6,9.0); vCol*=min(px*px/(ps*ps),1.0)*0.7+0.3;
        gl_PointSize=ps*step(0.001,b);
        ${GLSL.logVmain}
      }`,
    fragmentShader: GLSL.common + GLSL.uniforms + GLSL.logF + `varying vec3 vCol; void main(){ vec2 q=gl_PointCoord-0.5; float a=smoothstep(0.5,0.0,length(q)); gl_FragColor=vec4(vCol*a*a,1.0); ${GLSL.logFmain} }` })), 25, false);
  Particles.fw.visible = false; Particles.fwShells = [0, 1, 2, 3, 4, 5].map(() => ({ t: -99, pos: V3(), col: [1, 1, 1] })); Particles.fwNext = 0; Particles.fwI = 0;

  /* ---- E. lightning bolts ---- */
  const bg = new THREE.BufferGeometry(); Particles.boltPos = new Float32Array(900 * 18); Particles.boltW = new Float32Array(900 * 6);
  const bpa = new THREE.BufferAttribute(Particles.boltPos, 3), bwa = new THREE.BufferAttribute(Particles.boltW, 1); bpa.setUsage(THREE.DynamicDrawUsage); bwa.setUsage(THREE.DynamicDrawUsage);
  bg.setAttribute('position', bpa); bg.setAttribute('aW', bwa); bg.setDrawRange(0, 0);
  Particles.boltU = { uBolt: { value: 0 } };
  Particles.bolts = add(new THREE.Mesh(bg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: mkU(Particles.boltU),
    vertexShader: GLSL.common + GLSL.uniforms + GLSL.logV + `attribute float aW; uniform float uBolt; varying float vB; void main(){ vB=aW*uBolt; vec3 wp=position; vec2 d=wp.xz-uCamPos.xz; wp.y-=dot(d,d)*uCurv; gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.0); ${GLSL.logVmain} }`,
    fragmentShader: GLSL.common + GLSL.uniforms + GLSL.logF + `varying float vB; void main(){ gl_FragColor=vec4(vec3(0.72,0.78,1.0)*vB*60.0,1.0); ${GLSL.logFmain} }` })), 26, false);
  Particles.bolts.visible = false;
}

/* ---- sprite pool API ---- */
function spawnPuff(x, y, z, vx, vy, vz, life, size, grow, kind, alpha, heat, drag) {
  const P = Particles.pool; if (!P) return;
  let i = Particles.n; if (i >= Particles.cap) { i = (Math.random() * Particles.cap) | 0; } else Particles.n++;
  P.x[i] = x; P.y[i] = y; P.z[i] = z; P.vx[i] = vx; P.vy[i] = vy; P.vz[i] = vz; P.life[i] = 0; P.max[i] = life; P.size[i] = size; P.grow[i] = grow;
  P.rot[i] = Math.random() * 6.28; P.spin[i] = (Math.random() - 0.5) * 0.5; P.kind[i] = kind; P.alpha[i] = alpha; P.heat[i] = heat || 0; P.drag[i] = drag === undefined ? 0.25 : drag;
}
function clearPuffs() { Particles.n = 0; }

const _bv = new THREE.Vector3(), _bn = new THREE.Vector3(), _bd = new THREE.Vector3();
/** build a jagged, branching bolt from a to b as camera-facing ribbons; returns nothing, lights the scene via U.uPLPos[4] */
function strikeLightning(a, b, power, bolt) {
  const cam = Cam.cam, pos = Particles.boltPos, wa = Particles.boltW; let n = 0;
  if (bolt) {
    const seg = (p0, p1, w, bright) => { if (n >= 900) return; _bd.subVectors(p1, p0); _bv.subVectors(cam.position, p0); _bn.crossVectors(_bd, _bv).normalize().multiplyScalar(w);
      const o = n * 18, q = [p0.x + _bn.x, p0.y + _bn.y, p0.z + _bn.z, p0.x - _bn.x, p0.y - _bn.y, p0.z - _bn.z, p1.x + _bn.x, p1.y + _bn.y, p1.z + _bn.z, p1.x + _bn.x, p1.y + _bn.y, p1.z + _bn.z, p0.x - _bn.x, p0.y - _bn.y, p0.z - _bn.z, p1.x - _bn.x, p1.y - _bn.y, p1.z - _bn.z];
      pos.set(q, o); for (let k = 0; k < 6; k++) wa[n * 6 + k] = bright; n++; };
    const dist = cam.position.distanceTo(a), wBase = clamp(dist * 0.0011, 1.5, 60);
    const path = (p0, p1, depth, w, bright) => { const len = p0.distanceTo(p1), steps = Math.max(4, Math.min(26, Math.round(len / 160))); let prev = p0.clone();
      for (let i = 1; i <= steps; i++) { const t = i / steps, p = new THREE.Vector3().lerpVectors(p0, p1, t); const j = len * 0.055 * (i < steps ? 1 : 0);
        p.x += (Math.random() - 0.5) * j * 2; p.y += (Math.random() - 0.5) * j; p.z += (Math.random() - 0.5) * j * 2; seg(prev, p, w, bright);
        if (depth < 2 && Math.random() < 0.22) { const q = p.clone().add(new THREE.Vector3((Math.random() - 0.5), -(0.2 + Math.random() * 0.6), (Math.random() - 0.5)).multiplyScalar(len * (0.18 + Math.random() * 0.25))); path(p, q, depth + 1, w * 0.55, bright * 0.5); }
        prev = p; } };
    path(a, b, 0, wBase, 1);
    const g = Particles.bolts.geometry; g.attributes.position.needsUpdate = true; g.attributes.aW.needsUpdate = true; g.setDrawRange(0, n * 6);
    Particles.boltLife = 0.22 + Math.random() * 0.12; Particles.bolts.visible = true;
  }
  Particles.flashLife = 0.26; Particles.flashPow = power; Particles.flashPos = new THREE.Vector3().lerpVectors(a, b, 0.4);
  S.flash = Math.max(S.flash, clamp(power * 2500 / Math.max(cam.position.distanceTo(Particles.flashPos), 800), 0, 1));
  Snd.thunder(cam.position.distanceTo(Particles.flashPos), power);
}

function updateParticles(dt) {
  const P = Particles.pool; if (!P) return;
  const cam = Cam.cam, wx = S.wind.x * S.wind.s, wz = S.wind.z * S.wind.s;
  /* --- spawners that belong to weather / season --- */
  const E0 = Envs[0];
  if (E0 && E0.v) {
    // snow banner streaming off the summit rim in strong winter wind
    const wintery = sat((monthTable(CONFIG.snow.line, E0.month) < 3000 ? 1 : 0) * (S.wind.s - 0.38) * 3);
    if (wintery > 0.02) { Particles.acc1 = (Particles.acc1 || 0) + dt * 70 * wintery; while (Particles.acc1 > 1) { Particles.acc1--;
        const a = Math.random() * 6.283, r = 380 + Math.random() * 60, x = Math.cos(a) * r, z = Math.sin(a) * r, y = groundY(x, z) + 6;
        spawnPuff(x, y, z, S.wind.x * (16 + 22 * S.wind.s) + (Math.random() - 0.5) * 5, 2 + Math.random() * 4, S.wind.z * (16 + 22 * S.wind.s) + (Math.random() - 0.5) * 5, 5 + Math.random() * 4, 50, 34, 0, 0.16 * wintery, 0, 0.02); } }
    // mist rising off the lake nearest to the camera
    const mist = E0.v.mist + S.W.fog * 0.6;
    if (mist > 0.05) { let best = -1, bd = 3500; CONFIG.geo.lakes.forEach((l, i) => { const d = lakeCapsuleDist(l, cam.position.x, cam.position.z); if (d < bd) { bd = d; best = i; } });
      if (best >= 0) { const l = CONFIG.geo.lakes[best]; Particles.acc2 = (Particles.acc2 || 0) + dt * 16 * Math.min(mist, 1.2);
        while (Particles.acc2 > 1) { Particles.acc2--; const a = Math.random() * 6.283, r = 60 + Math.random() * 1300, x = cam.position.x + Math.cos(a) * r, z = cam.position.z + Math.sin(a) * r;
          if (groundRaw(x, z) < l.level - 0.2) spawnPuff(x, l.level * U.uExag.value + 4, z, wx * 3 + (Math.random() - 0.5), 0.5 + Math.random() * 0.9, wz * 3 + (Math.random() - 0.5), 10 + Math.random() * 6, 60, 14, 0, 0.22 * Math.min(mist, 1), 0, 0.1); } } }
    // thunderstorm lightning
    if (S.W.light > 0.4 && S.toggles.clouds) { Particles.strikeT -= dt; if (Particles.strikeT <= 0) { Particles.strikeT = 1.2 + Math.random() * 5;
        const a = Math.random() * 6.283, r = 2500 + Math.random() * 16000, x = cam.position.x + Math.cos(a) * r, z = cam.position.z + Math.sin(a) * r, ex = U.uExag.value;
        const top = new THREE.Vector3(x, (S.W.base + 400 + Math.random() * 1500) * ex, z), ground = Math.random() < 0.4;
        const end = ground ? new THREE.Vector3(x + (Math.random() - 0.5) * 900, groundY(x, z), z + (Math.random() - 0.5) * 900) : new THREE.Vector3(x + (Math.random() - 0.5) * 3000, top.y + (Math.random() - 0.3) * 900, z + (Math.random() - 0.5) * 3000);
        strikeLightning(top, end, 0.7 + Math.random() * 0.6, ground); } }
  }
  /* --- integrate the sprite pool --- */
  let n = Particles.n; const iA = Particles.iA, iB = Particles.iB, cx = cam.position.x, cy = cam.position.y, cz = cam.position.z;
  for (let i = 0; i < n; i++) {
    P.life[i] += dt;
    if (P.life[i] >= P.max[i]) { n--; for (const k in P) if (k !== 'key' && k !== 'idx') P[k][i] = P[k][n]; i--; continue; }
    const dr = Math.exp(-P.drag[i] * dt); P.vx[i] = (P.vx[i] - wx * 9) * dr + wx * 9; P.vz[i] = (P.vz[i] - wz * 9) * dr + wz * 9; P.vy[i] *= dr;
    P.x[i] += P.vx[i] * dt; P.y[i] += P.vy[i] * dt; P.z[i] += P.vz[i] * dt; P.size[i] += P.grow[i] * dt; P.rot[i] += P.spin[i] * dt;
    const dx = P.x[i] - cx, dy = P.y[i] - cy, dz = P.z[i] - cz; P.key[i] = dx * dx + dy * dy + dz * dz;
  }
  Particles.n = n;
  const idx = Particles.sortIdx || (Particles.sortIdx = []); idx.length = n; for (let i = 0; i < n; i++) idx[i] = i;
  const key = P.key; idx.sort((a, b) => key[b] - key[a]);
  for (let j = 0; j < n; j++) { const i = idx[j], o = j * 4, f = P.life[i] / P.max[i], fade = Math.min(f * 6, 1) * (1 - f) * (1 - f) * 1.6;
    iA[o] = P.x[i]; iA[o + 1] = P.y[i]; iA[o + 2] = P.z[i]; iA[o + 3] = P.size[i];
    iB[o] = P.rot[i]; iB[o + 1] = Math.min(P.alpha[i] * fade, 1); iB[o + 2] = P.kind[i]; iB[o + 3] = P.heat[i] * (1 - f); }
  const g = Particles.sprites.geometry; g.instanceCount = n; g.attributes.aA.needsUpdate = true; g.attributes.aB.needsUpdate = true; Particles.sprites.visible = n > 0;
  /* --- lightning light & bolt lifetime --- */
  const pl = U.uPLPos.value[4], pc = U.uPLCol.value[4];
  if (Particles.flashLife > 0) { Particles.flashLife -= dt; const f = Math.max(Particles.flashLife / 0.26, 0), fl = f * (0.55 + 0.45 * Math.sin(S.t * 90)) * Particles.flashPow;
    pl.set(Particles.flashPos.x, Particles.flashPos.y, Particles.flashPos.z, 2600); pc.set(190 * fl, 205 * fl, 255 * fl); } else pc.set(0, 0, 0);
  if (Particles.boltLife > 0) { Particles.boltLife -= dt; Particles.boltU.uBolt.value = Particles.boltLife > 0 ? (0.5 + 0.5 * Math.sin(S.t * 110)) : 0; if (Particles.boltLife <= 0) Particles.bolts.visible = false; }
  /* --- fireworks scheduling --- */
  const fwOn = S.toggles.fireworks, fl = U.uPLPos.value[5], fc = U.uPLCol.value[5];
  Particles.fw.visible = fwOn || Particles.fwShells.some(s => S.t - s.t < 5);
  if (fwOn) { Particles.fwNext -= dt; if (Particles.fwNext <= 0) { Particles.fwNext = 0.5 + Math.random() * 1.5;
      const l = CONFIG.geo.lakes[1], u = 0.2 + Math.random() * 0.6, pal = [[1, 0.25, 0.2], [1, 0.75, 0.3], [0.3, 1, 0.45], [0.35, 0.55, 1], [0.85, 0.4, 1], [1, 0.95, 0.85], [1, 0.45, 0.7]], col = pal[(Math.random() * pal.length) | 0];
      const i = Particles.fwI = (Particles.fwI + 1) % 6, s = Particles.fwShells[i];
      s.t = S.t; s.pos.set(lerp(l.a[0], l.b[0], u) * 1e3 + (Math.random() - 0.5) * 300, (l.level + 210 + Math.random() * 130) * U.uExag.value, lerp(l.a[1], l.b[1], u) * 1e3 + (Math.random() - 0.5) * 500); s.col = col;
      Particles.fwU.uSh.value[i].set(s.pos.x, s.pos.y, s.pos.z, s.t); Particles.fwU.uShC.value[i].set(col[0], col[1], col[2], Math.random() < 0.4 ? 1 : 0);
      Snd.firework(cam.position.distanceTo(s.pos)); } }
  // the youngest burst lights water, clouds and shore
  let bi = -1, ba = 9; Particles.fwShells.forEach((s, i) => { const age = S.t - s.t - 1.25; if (age > 0 && age < ba) { ba = age; bi = i; } });
  if (bi >= 0 && ba < 2.2) { const s = Particles.fwShells[bi], k = Math.pow(1 - ba / 2.2, 2) * 420; fl.set(s.pos.x, s.pos.y, s.pos.z, 900); fc.set(s.col[0] * k, s.col[1] * k, s.col[2] * k); } else fc.set(0, 0, 0);
  Particles.fwU.uFw.value.x = S.t; Particles.fountainU.uFn.value.w = S.t;
}

function updateParticlesForView(cam, E) {
  if (!Particles.sprites) return;
  const e = cam.matrixWorld.elements; Particles.spriteU.uCr.value.set(e[0], e[1], e[2]); Particles.spriteU.uCu.value.set(e[4], e[5], e[6]);
  const px = Post.h / (2 * Math.tan(cam.fov * DEG / 2)), m = E.month, W = S.W, refl = cam === Water.vcam;
  const camAlt = cam.position.y / U.uExag.value;
  const set = (o, intensity) => { o.material.uniforms.uPp.value.w = intensity; o.material.uniforms.uPq.value.w = px; o.visible = intensity > 0.01 && !refl; };
  set(Particles.rain, W.rain * (camAlt < W.top ? 1 : 0));
  set(Particles.snowP, Math.max(W.snow, W.rain * smooth(2600, 3200, camAlt)) * (camAlt < W.top ? 1 : 0));
  const low = smooth(1900, 1300, camAlt);
  set(Particles.petals, smooth(2.95, 3.25, m) * smooth(4.25, 3.9, m) * low * (0.35 + 0.65 * S.wind.s) * (1 - W.rain));
  set(Particles.leaves, smooth(9.7, 10.1, m) * smooth(11.2, 10.9, m) * low * (0.35 + 0.65 * S.wind.s));
  set(Particles.ash, E.ash);
  Particles.fwU.uFw.value.y = px; Particles.fountainU.uFn.value.z = px;
}
