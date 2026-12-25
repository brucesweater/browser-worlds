/* ============================== 8. WATER ==============================
   Five lakes + Lake Ashi + the sea.  Fresnel reflection of sky and mountain: a true planar reflection
   for the lake nearest the camera (Medium and up), and everywhere else a cheap fallback that reflects
   the sky look-up and ray-marches the heightfield for the mountain's mirror image.  Wind ripples,
   gust patches, rain rings, quake rings, winter shore ice, ash film, sun / moon glitter. */
const Water = { meshes: [], reflRT: null, vcam: null, active: -1, blitMat: null, volRT: null };

function buildWater(Q) {
  Water.meshes.forEach(m => { World.gWater.remove(m); m.geometry.dispose(); m.material.dispose(); }); Water.meshes = [];
  const C = CONFIG.colors;
  const vsh = VHEAD() + `uniform float uLevel; varying vec3 vW;
    void main(){ vec3 wp=vec3(position.x,uLevel*uExag,position.z); vW=wp; gl_Position=projectionMatrix*viewMatrix*vec4(curved(wp),1.0); ${GLSL.logVmain} }`;
  const fsh = FHEAD() + /* glsl */`
    varying vec3 vW; uniform float uLevel,uPlanar,uSea; uniform sampler2D tRefl; uniform mat4 uReflVP; uniform vec4 uWx;   // uWx: rain, winter ice, calm factor, unused
    const vec3 cDeep=${glv(C.waterDeep)}, cShal=${glv(C.waterShallow)}, cShore=${glv(C.shore)}, cSnow=${glv(CONFIG.snow.color)}, cAsh=${glv(C.ash)};
    // cheap mirror image: sky from the look-up + a heightfield march for mountains (used when no planar reflection is bound)
    vec3 fallbackRefl(vec3 p,vec3 rd){
      vec3 col=skyColor(rd,1.0);
      float t=60.0, tp=0.0; bool hit=false; float c=abs(uCurv);
      for(int i=0;i<22;i++){ vec3 q=p+rd*t; if(q.y+t*t*c<heightRaw(q.xz)*uExag){ hit=true; break; } tp=t; t*=1.40; }
      if(hit){
        for(int i=0;i<5;i++){ float tm=0.5*(tp+t); vec3 q=p+rd*tm; if(q.y+tm*tm*c<heightRaw(q.xz)*uExag) t=tm; else tp=tm; }
        vec3 q=p+rd*t; float elev=heightRaw(q.xz); q.y=elev*uExag;
        vec4 nt=normTexL(q.xz); vec3 N=decodeN(nt);
        float sn=snowCover(q.xz,elev,N,nt.a,0.5);
        vec3 alb=mix(mix(vec3(0.05,0.085,0.04),vec3(0.11,0.07,0.055),smoothstep(2300.0,2700.0,elev)),cSnow,sn);
        vec3 lc=alb*(keyLightAt(q)*max(dot(N,uKeyDir),0.0)*terrainShadow(q,0.0)*cloudShadow(q)+skyAmbient(N)*nt.b);
        col=applyFog(lc,q);
      }
      return col;
    }
    void main(){
      vec2 xz=vW.xz;
      float depth=uLevel-heightRaw(xz);
      if(depth<-0.6) discard;
      vec3 Vv=uCamPos-vW; float dist=length(Vv); vec3 V=Vv/max(dist,1e-3);
      float tm=uTime;
      // --- surface normal: three scrolling ripple octaves, strength from wind with gust patches (cat's paws)
      vec2 wd=uWind.xy; float ws=uWind.z;
      float gust=texture2D(tCloud2D,(xz+wd*tm*9.0)/2600.0).r*0.65+texture2D(tCloud2D,(xz+wd*tm*5.0)/740.0).g*0.35;
      float calm=mix(1.0,0.12,uWx.z);
      float amp=(0.012+ws*(0.10+0.42*smoothstep(0.32,0.72,gust)))*calm*mix(1.0,2.2,uSea)+uWx.x*0.06;
      vec2 n=(texture2D(tDetail,(xz+wd*tm*1.6)/5.3).rg-0.5)*0.8;
      n+=(texture2D(tDetail,(mat2(0.8,0.6,-0.6,0.8)*xz+wd*tm*1.1)/14.7).rg-0.5)*1.3;
      n+=(texture2D(tDetail,(xz-wd.yx*tm*0.5)/47.0).rg-0.5)*1.6;
      n+=(texture2D(tDetail,(xz+wd*tm*2.6)/211.0).rg-0.5)*1.2*uSea;
      n*=amp;
      // rain rings (near the camera), earthquake rings
      float nearF=1.0-smoothstep(60.0,220.0,dist);
      if(uWx.x>0.01 && nearF>0.0){ vec2 cp=xz/1.7; vec2 ci=floor(cp); vec2 cf=fract(cp)-0.5; float h=hash2(ci);
        float ph=fract(tm*(0.9+h*0.6)+h*7.0); vec2 o=cf-(vec2(hash2(ci+3.0),hash2(ci+9.0))-0.5)*0.5; float d=length(o);
        float ring=sin((d-ph*0.5)*60.0)*smoothstep(0.08,0.0,abs(d-ph*0.5))*(1.0-ph);
        n+=normalize(o+1e-4)*ring*0.5*uWx.x*nearF; }
      if(uWind.w>0.001){ n+=vec2(sin(xz.x*0.9+tm*23.0)+sin(xz.y*1.7-tm*19.0), sin(xz.y*1.1+tm*21.0)+sin(xz.x*1.3+tm*17.0))*0.05*uWind.w; }
      vec3 N=normalize(vec3(-n.x,1.0,-n.y));
      float ndv=max(dot(N,V),0.0);
      float F=0.02+0.98*pow(1.0-ndv,5.0);
      // --- reflection
      vec3 rd=reflect(-V,N); rd.y=abs(rd.y)+0.002; rd=normalize(rd);
      vec3 refl;
      if(uPlanar>0.5){
        vec2 dd=vW.xz-uCamPos.xz; vec3 pr=vec3(vW.x,vW.y+dot(dd,dd)*abs(uCurv),vW.z);
        vec4 cp=uReflVP*vec4(pr,1.0); vec2 uv=cp.xy/cp.w*0.5+0.5;
        float k=1.0/(1.0+dist*0.004);
        uv+=vec2(n.x*0.35*k+n.x*0.05, n.y*1.3*k+abs(n.y)*0.25);          // ripples smear the mirror image, mostly vertically
        refl=texture2D(tRefl,clamp(uv,0.002,0.998)).rgb;
      } else refl=fallbackRefl(vW,rd);
      // --- water body: depth tint, shallow bed, sub-surface scatter of sky / sun
      float sh=terrainShadow(vW,0.0)*cloudShadow(vW)*plumeShadow(vW)*csmShadow(vW,ign(gl_FragCoord.xy));
      vec3 key=keyLightAt(vW)*sh;
      vec3 lightIn=skyAmbient(vec3(0.0,1.0,0.0))+key*max(uKeyDir.y,0.0)*0.45;
      vec3 body=mix(cShal,cDeep,1.0-exp(-max(depth,0.0)*0.22))*lightIn;
      body=mix(body,cShore*lightIn*0.6,exp(-max(depth,0.0)*0.9)*0.7);
      vec3 col=mix(body,refl,F);
      // glitter path toward the sun / moon
      vec3 H=normalize(uKeyDir+V); float nh=max(dot(N,H),0.0);
      float glt=pow(nh,mix(900.0,220.0,sat(amp*6.0)));
      col+=key*glt*F*mix(26.0,7.0,sat(amp*6.0))*(uPlanar>0.5?0.35:1.0);
      col+=pointLights(vW,N)*0.02+pointLights(vW+vec3(0.0,30.0,0.0),vec3(0.0,1.0,0.0))*F*0.25;
      // winter shore ice, volcanic ash film
      float ice=uWx.y*smoothstep(2.4,0.5,depth+(texture2D(tDetail,xz/37.0).b-0.5)*2.2)*(1.0-uSea);
      vec3 iceC=vec3(0.72,0.78,0.84)*(lightIn+key*max(uKeyDir.y,0.0)*0.5);
      col=mix(col,mix(iceC,refl,0.12),ice*0.85);
      float ashf=ashAt(xz)*0.75;
      col=mix(col,cAsh*lightIn*1.1,ashf);
      col=applyFog(col,vW);
      gl_FragColor=vec4(col,1.0);
      ${GLSL.logFmain}
    }`;
  const mk = (x0, z0, x1, z1, cell, level, sea) => {
    const nx = clamp(Math.ceil((x1 - x0) / cell), 4, 220), nz = clamp(Math.ceil((z1 - z0) / cell), 4, 220);
    const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, nx, nz); g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: vsh, fragmentShader: fsh,
      uniforms: mkU({ uLevel: { value: level }, uPlanar: { value: 0 }, uSea: { value: sea }, tRefl: { value: null }, uReflVP: { value: new THREE.Matrix4() }, uWx: { value: V4(0, 0, 0, 0) } }) }));
    m.frustumCulled = false; m.userData.level = level; World.gWater.add(m); Water.meshes.push(m); return m;
  };
  CONFIG.geo.lakes.forEach((l, i) => {
    const pad = l.r * 1350 + 420, ax = l.a[0] * 1e3, az = l.a[1] * 1e3, bx = l.b[0] * 1e3, bz = l.b[1] * 1e3;
    const m = mk(Math.min(ax, bx) - pad, Math.min(az, bz) - pad, Math.max(ax, bx) + pad, Math.max(az, bz) + pad, 70, l.level, 0); m.userData.lake = i;
  });
  const RH = CONFIG.world.rootHalf; mk(-RH, -RH, RH, RH, 3300, 0, 1).userData.lake = -1;
  // planar reflection target + virtual camera
  if (Water.reflRT) { Water.reflRT.depthTexture.dispose(); Water.reflRT.dispose(); Water.reflRT = null; }
  if (Water.volRT) { Water.volRT.dispose(); Water.volRT = null; }
  if (!Water.vcam) Water.vcam = new THREE.PerspectiveCamera();
  if (!Water.blitMat) Water.blitMat = fsMat(`varying vec2 vUv; uniform sampler2D tSrc; void main(){ gl_FragColor=texture2D(tSrc,vUv); }`, { tSrc: { value: null } },
    { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.SrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
}
function lakeCapsuleDist(l, x, z) {
  const ax = l.a[0] * 1e3, az = l.a[1] * 1e3, bx = l.b[0] * 1e3, bz = l.b[1] * 1e3, dx = bx - ax, dz = bz - az;
  const t = sat(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)); return Math.hypot(x - ax - dx * t, z - az - dz * t) - l.r * 1e3;
}
const _wv = new THREE.Vector3(), _wu = new THREE.Vector3(), _wt = new THREE.Vector3();
/** render the mirrored scene for the lake nearest the camera (if any) */
function renderReflection(cam, E, Q, view) {
  const wx = Water.wx || (Water.wx = V4(0, 0, 0, 0));
  wx.set(S.W.rain, sat(monthTable(CONFIG.season.frost, E.month) * 1.0) * (1 - S.W.gloom * 0.3), sat(1 - S.wind.s * 6) * (1 - S.W.rain), 0);
  Water.meshes.forEach(m => { m.material.uniforms.uPlanar.value = 0; m.material.uniforms.uWx.value.copy(wx); });
  Water.active = -1;
  if (!Q.reflect) return;
  let best = -1, bd = 7000;
  CONFIG.geo.lakes.forEach((l, i) => { const d = lakeCapsuleDist(l, cam.position.x, cam.position.z); if (d < bd) { bd = d; best = i; } });
  if (best < 0) return;
  const lake = CONFIG.geo.lakes[best], Lv = lake.level * U.uExag.value, hAbove = cam.position.y - Lv;
  if (hAbove < 0.2 || hAbove > 6000) return;
  const rw = Math.max(64, Math.floor(Post.w * Q.reflScale)), rh = Math.max(64, Math.floor(Post.h * Q.reflScale));
  if (!Water.reflRT || Water.reflRT.width !== rw || Water.reflRT.height !== rh) {
    if (Water.reflRT) { Water.reflRT.depthTexture.dispose(); Water.reflRT.dispose(); }
    Water.reflRT = makeRT(rw, rh, { type: THREE.HalfFloatType, depth: true });
    const dt = new THREE.DepthTexture(rw, rh); dt.type = THREE.UnsignedIntType; dt.minFilter = dt.magFilter = THREE.NearestFilter; Water.reflRT.depthTexture = dt;
    if (Water.volRT) Water.volRT.dispose(); Water.volRT = makeRT(Math.max(32, rw >> 1), Math.max(32, rh >> 1), HF());
  }
  const vc = Water.vcam, rdr = R.renderer;
  cam.getWorldDirection(_wv); _wu.setFromMatrixColumn(cam.matrixWorld, 1);
  vc.position.set(cam.position.x, 2 * Lv - cam.position.y, cam.position.z);
  vc.up.set(_wu.x, -_wu.y, _wu.z);
  _wt.set(vc.position.x + _wv.x, vc.position.y - _wv.y, vc.position.z + _wv.z); vc.lookAt(_wt);
  vc.projectionMatrix.copy(cam.projectionMatrix); vc.projectionMatrixInverse.copy(cam.projectionMatrixInverse); vc.updateMatrixWorld(true);
  setCamUniforms(vc, -1); U.uClipY.value = Lv - 0.4;
  selectTerrain(vc, Q, Q.reflect > 1 ? 1 : 2, -1);
  frameUpdateForView(vc, E);
  World.gWater.visible = false; (World.reflHide || []).forEach(o => { o.userData.wasVis = o.visible; o.visible = false; });
  Terrain.mesh.material = Terrain.matLite;
  const rt = Water.reflRT; rt.scissorTest = false; rdr.setRenderTarget(rt); rdr.setClearColor(0x000000, 1); rdr.clear(true, true, false);
  rdr.render(World.scene, vc);
  // eruption column / clouds seen in the mirror
  if (typeof renderVolumetrics === 'function' && renderVolumetrics(Water.volRT, rt.depthTexture, vc, Q, 0.55)) { Water.blitMat.uniforms.tSrc.value = Water.volRT.texture; fsPass(Water.blitMat, rt); }
  World.gWater.visible = true; (World.reflHide || []).forEach(o => { o.visible = o.userData.wasVis; });
  Terrain.mesh.material = Terrain.mat;
  const m = Water.meshes[best], mu = m.material.uniforms;
  mu.uPlanar.value = 1; mu.tRefl.value = rt.texture; mu.uReflVP.value.multiplyMatrices(vc.projectionMatrix, vc.matrixWorldInverse);
  Water.active = best;
}
