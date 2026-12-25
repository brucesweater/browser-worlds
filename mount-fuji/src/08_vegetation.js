/* ============================== 9. VEGETATION ==============================
   Every plant is placed on the GPU: instances sit on a camera-centred grid and derive position, species,
   size and existence from a hash of their world cell + the baked land-use masks. The forest is therefore
   endless, deterministic and costs nothing on the CPU.  Three rings: meshes → billboards → far clumps;
   beyond that the terrain shader paints the canopy. Seasonal colour / leaf loss comes from the shared table. */
const Veg = { meshes: [] };
const SPECIES_GLSL = () => {
  const sp = CONFIG.species;
  return `const vec2 SPH[7]=vec2[7](${sp.map(s => 'vec2(' + s.h[0].toFixed(1) + ',' + s.h[1].toFixed(1) + ')').join(',')});
          const float SPS[7]=float[7](${sp.map(s => s.shape.toFixed(1)).join(',')});`;
};
GLSL.gridFn = /* glsl */`
uniform vec4 uGrid;     // x cell size, y inner fade radius, z outer radius, w seed
// world position of the plant inside a grid cell (given relative to the camera's cell) + four random numbers tied to the world cell
vec2 cellPosOf(vec2 cell,out vec4 rnd){ vec2 id=floor(uCamPos.xz/uGrid.x)+cell; id+=uGrid.w*131.0;
  rnd=vec4(hash2(id),hash2(id+vec2(17.0,5.0)),hash2(id+vec2(3.0,41.0)),hash2(id+vec2(29.0,13.0)));
  return (id-uGrid.w*131.0+0.15+0.7*rnd.xy)*uGrid.x; }
float ringFade(float d){ return smoothstep(uGrid.z,uGrid.z*0.86,d)*smoothstep(uGrid.y*0.82,uGrid.y+0.01,d)*smoothstep(7.0,24.0,d); }
`;
GLSL.grid = 'attribute vec2 aCell;\n' + GLSL.gridFn + 'vec2 cellPos(out vec4 rnd){ return cellPosOf(aCell,rnd); }\n';
/* Trees are evaluated once per frame per grid cell into two small float textures (the "tree cache");
   vertex shaders then just fetch their instance's record instead of redoing ~20 lookups per vertex. */
GLSL.treeCached = () => SPECIES_GLSL() + /* glsl */`
struct Tree { float exists; float sp; float shape; float h; vec4 col; float snow; float stunt; vec3 base; };
uniform sampler2D tCA, tCB; uniform float uCN;
Tree treeAt(vec2 p,vec4 rnd){
  ivec2 tc=ivec2(aCell+uCN*0.5); vec4 A=texelFetch(tCA,tc,0), B=texelFetch(tCB,tc,0);
  Tree t; t.exists=step(0.001,A.y); t.h=A.y; t.sp=floor(A.z+0.001); t.stunt=fract(A.z+0.001)/0.9; t.shape=step(1.5,t.sp);
  t.col=B; t.snow=A.w; t.base=vec3(p.x,A.x,p.y); return t;
}
vec2 sway(vec3 base,float hfrac,float phase){
  float g=texture2D(tCloud2D,(base.xz+uWind.xy*uTime*14.0)/900.0).r;
  float a=uWind.z*(0.35+0.65*g);
  return uWind.xy*hfrac*hfrac*(a*0.055+a*0.035*sin(uTime*(1.4+a)+phase)+0.012*a*sin(uTime*3.7+phase*2.0))+vec2(sin(uTime*47.0+phase),cos(uTime*41.0+phase))*uWind.w*0.004*hfrac;
}
`;
GLSL.tree = () => SPECIES_GLSL() + /* glsl */`
struct Tree { float exists; float sp; float shape; float h; vec4 col; float elev; float snow; float stunt; vec3 base; };
Tree treeAt(vec2 p,vec4 rnd){
  Tree t; vec2 uv=clamp(p/(2.0*uMap.y)+0.5,0.0,1.0);
  vec4 m1=textureLod(tM1,uv,0.0), m2=textureLod(tM2,uv,0.0);
  float elev=heightRaw(p); t.elev=elev;
  vec4 nt=normTexL(p); vec3 N=decodeN(nt); float slope=1.0-N.y;
  float nz=textureLod(tDetail,p/830.0,0.0).b, nz2=textureLod(tDetail,p/5300.0+0.31,0.0).b;
  float tl=${CONFIG.veg.treeLine.toFixed(1)}+(nz2-0.5)*${CONFIG.veg.treeLineNoise.toFixed(1)}+N.z*130.0;
  float dens=m1.b*(1.0-smoothstep(tl-230.0,tl+50.0,elev))*(1.0-smoothstep(0.5,0.8,slope))*${CONFIG.veg.density.toFixed(2)};
  dens=max(dens,max(m2.r,m2.g)*0.5*step(1.5,elev));                      // cherry / maple avenues inside towns and along shores
  vec4 lv=textureLod(tLava,p/40960.0+0.5,0.0)*uDamage*step(max(abs(p.x),abs(p.y)),20470.0);
  dens*=(1.0-smoothstep(0.01,0.06,lv.g))*(1.0-smoothstep(0.35,0.8,lv.b));   // lava and fire remove the forest
  dens*=step(lakeDepth(p,elev),0.0);                                        // no trees standing in the lakes
  t.exists=step(rnd.z,dens);
  vec4 wA; vec3 wB; speciesW(elev+(nz-0.5)*300.0,m1.a,m2.r,m2.g,wA,wB);
  t.sp=pickSpecies(wA,wB,rnd.w);
  int si=int(t.sp); t.shape=step(1.5,t.sp);
  t.stunt=mix(1.0,0.32,smoothstep(tl-450.0,tl+30.0,elev));               // stunted growth toward the tree line
  t.h=mix(SPH[si].x,SPH[si].y,fract(rnd.x*7.31))*t.stunt;
  t.col=seasonRow(t.sp); t.col.rgb*=0.78+0.44*fract(rnd.y*5.17);
  t.snow=snowCover(p,elev,N,nt.a,nz);
  t.base=vec3(p.x,(elev+lv.g*25.0)*uExag,p.y);
  return t;
}
`;

function gridAttr(n) { const a = new Float32Array(n * n * 2); let k = 0; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { a[k++] = i - n / 2; a[k++] = j - n / 2; } return new THREE.InstancedBufferAttribute(a, 2); }
function pushTri(P, N, A, a, b, c, na, nb, nc, extra) { [[a, na], [b, nb], [c, nc]].forEach(v => { P.push(v[0][0], v[0][1], v[0][2]); N.push(v[1][0], v[1][1], v[1][2]); A.push(extra[0], extra[1], extra[2], extra[3], extra[4]); }); }

/* unit-height tree meshes. aInfo: part (0 wood, 1 foliage), ao; aCen: point the foliage shrinks toward when leaves fall */
function coniferGeo(tiers, sides) {
  const P = [], N = [], A = [], T = [];
  for (let k = 0; k < 5; k++) {                                            // trunk
    const a0 = k / 5 * Math.PI * 2, a1 = (k + 1) / 5 * Math.PI * 2, r0 = 0.03, r1 = 0.012, y1 = 0.62;
    const p0 = [Math.cos(a0) * r0, 0, Math.sin(a0) * r0], p1 = [Math.cos(a1) * r0, 0, Math.sin(a1) * r0], p2 = [Math.cos(a0) * r1, y1, Math.sin(a0) * r1], p3 = [Math.cos(a1) * r1, y1, Math.sin(a1) * r1];
    const n0 = [Math.cos(a0), 0, Math.sin(a0)], n1 = [Math.cos(a1), 0, Math.sin(a1)];
    pushTri(P, N, A, p0, p2, p1, n0, n0, n1, [0, 0.6, 0, 0, 0]); pushTri(P, N, A, p1, p2, p3, n1, n0, n1, [0, 0.6, 0, 0, 0]);
    for (let q = 0; q < 6; q++) T.push(0.5, 1);
  }
  for (let t = 0; t < tiers; t++) {                                        // drooping skirts of foliage; uv.y = 0 at the ragged hem, 1 at the stem
    const f = t / (tiers - 1), yb = 0.12 + f * 0.70, r = 0.31 * (1 - f * 0.82), yt = Math.min(yb + 0.24 - f * 0.06, 1.0), off = t * 0.45;
    for (let k = 0; k < sides; k++) {
      const a0 = (k + off) / sides * Math.PI * 2, a1 = (k + 1 + off) / sides * Math.PI * 2, rr0 = r * (0.86 + 0.28 * ((k * 7 + t * 3) % 5) / 4), rr1 = r * (0.86 + 0.28 * (((k + 1) % sides * 7 + t * 3) % 5) / 4);
      const dr = 0.045 * (1 - f * 0.5), b0 = [Math.cos(a0) * rr0, yb - dr, Math.sin(a0) * rr0], b1 = [Math.cos(a1) * rr1, yb - dr, Math.sin(a1) * rr1], tip = [0, yt, 0];
      const n0 = [Math.cos(a0) * 0.8, 0.6, Math.sin(a0) * 0.8], n1 = [Math.cos(a1) * 0.8, 0.6, Math.sin(a1) * 0.8], nt = [Math.cos((a0 + a1) / 2) * 0.5, 0.86, Math.sin((a0 + a1) / 2) * 0.5];
      const ca = [0, yb + 0.05, 0];
      [[b0, n0, 1.0, k, 0], [tip, nt, 0.6, k + 0.5, 1], [b1, n1, 1.0, k + 1, 0]].forEach(v => { P.push(v[0][0], v[0][1], v[0][2]); N.push(v[1][0], v[1][1], v[1][2]); A.push(1, v[2] * (0.55 + 0.45 * f), ca[0], ca[1], ca[2]); T.push(v[3] + t * 3.7, v[4]); });
      // underside, darker
      [[b1, [0, -1, 0], 0.35, k + 1, 0], [[0, yb + 0.05, 0], [0, -1, 0], 0.2, k + 0.5, 1], [b0, [0, -1, 0], 0.35, k, 0]].forEach(v => { P.push(v[0][0], v[0][1], v[0][2]); N.push(v[1][0], v[1][1], v[1][2]); A.push(1, v[2], ca[0], ca[1], ca[2]); T.push(v[3] + t * 3.7, v[4]); });
    }
  }
  return treeGeo(P, N, A, T);
}
function crownGeo(detail) {
  const P = [], N = [], A = [], rs = mulberry32(CONFIG.seed + 5);
  for (let k = 0; k < 5; k++) {                                            // trunk
    const a0 = k / 5 * Math.PI * 2, a1 = (k + 1) / 5 * Math.PI * 2, r0 = 0.04, r1 = 0.022, y1 = 0.5;
    const p0 = [Math.cos(a0) * r0, 0, Math.sin(a0) * r0], p1 = [Math.cos(a1) * r0, 0, Math.sin(a1) * r0], p2 = [Math.cos(a0) * r1, y1, Math.sin(a0) * r1], p3 = [Math.cos(a1) * r1, y1, Math.sin(a1) * r1];
    const n0 = [Math.cos(a0), 0, Math.sin(a0)], n1 = [Math.cos(a1), 0, Math.sin(a1)];
    pushTri(P, N, A, p0, p2, p1, n0, n0, n1, [0, 0.6, 0, 0, 0]); pushTri(P, N, A, p1, p2, p3, n1, n0, n1, [0, 0.6, 0, 0, 0]);
  }
  const blobs = [[0, 0.74, 0, 0.27], [0.19, 0.62, 0.05, 0.21], [-0.17, 0.64, 0.10, 0.20], [0.02, 0.60, -0.20, 0.20], [-0.06, 0.86, -0.03, 0.17], [0.10, 0.80, 0.14, 0.15]];
  const ico = new THREE.IcosahedronGeometry(1, detail), ip = ico.attributes.position;
  blobs.forEach((b, bi) => {
    // branch from the trunk to the blob centre (thin triangle pair)
    const s = [0, 0.36 + bi * 0.02, 0], e = [b[0], b[1], b[2]], w = 0.012;
    pushTri(P, N, A, [s[0] - w, s[1], s[2]], [e[0], e[1], e[2]], [s[0] + w, s[1], s[2]], [0, 0, 1], [0, 0, 1], [0, 0, 1], [0, 0.5, 0, 0, 0]);
    pushTri(P, N, A, [s[0], s[1], s[2] - w], [e[0], e[1], e[2]], [s[0], s[1], s[2] + w], [1, 0, 0], [1, 0, 0], [1, 0, 0], [0, 0.5, 0, 0, 0]);
    // twigs that remain when the leaves have fallen
    for (let t = 0; t < 4; t++) { const a = rs() * 6.283, el = rs() * 1.2 - 0.2, r = b[3] * 0.95; const q = [e[0] + Math.cos(a) * Math.cos(el) * r, e[1] + Math.sin(el) * r, e[2] + Math.sin(a) * Math.cos(el) * r];
      pushTri(P, N, A, [e[0] - w * 0.6, e[1], e[2]], q, [e[0] + w * 0.6, e[1], e[2]], [0, 0, 1], [0, 0, 1], [0, 0, 1], [0, 0.6, 0, 0, 0]); }
    for (let i = 0; i < ip.count; i++) {
      let x = ip.getX(i), y = ip.getY(i), z = ip.getZ(i);
      const hsh = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719 + bi * 3.1) * 43758.5453, jit = 0.82 + 0.36 * (hsh - Math.floor(hsh));
      P.push(b[0] + x * b[3] * jit, b[1] + y * b[3] * jit * 0.82, b[2] + z * b[3] * jit);
      const nx = x * 0.7 + b[0] * 1.2, ny = y * 0.7 + (b[1] - 0.62) * 1.6 + 0.25, nz = z * 0.7 + b[2] * 1.2, nl = Math.hypot(nx, ny, nz) || 1;
      N.push(nx / nl, ny / nl, nz / nl);
      A.push(1, clamp(0.45 + 0.4 * y + (b[1] + y * b[3] - 0.5) * 0.9, 0.25, 1), b[0], b[1], b[2]);
    }
  });
  ico.dispose();
  return treeGeo(P, N, A);
}
function treeGeo(P, N, A, T) {
  const g = new THREE.InstancedBufferGeometry();
  if (!T) { T = []; for (let i = 0; i < P.length / 3; i++) T.push(0.5, 1); }
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(T), 2));
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N), 3));
  const ia = new THREE.InterleavedBuffer(new Float32Array(A), 5);
  g.setAttribute('aInfo', new THREE.InterleavedBufferAttribute(ia, 2, 0)); g.setAttribute('aCen', new THREE.InterleavedBufferAttribute(ia, 3, 2));
  return g;
}

function buildVegetation(Q) {
  Veg.meshes.forEach(m => { m.parent.remove(m); m.geometry.dispose(); m.material.dispose(); }); Veg.meshes = [];
  World.reflHide = World.reflHide || []; World.reflHide.length = 0;
  const V = CONFIG.veg, C = CONFIG.colors;
  const add = (mesh, group, hideInRefl) => { mesh.frustumCulled = false; group.add(mesh); Veg.meshes.push(mesh); if (hideInRefl) World.reflHide.push(mesh); return mesh; };
  const meshR = Q.treeMesh * V.meshCell / 2, bbR = Q.treeBB * V.bbCell / 2, farR = Q.treeFar * V.farCell / 2;
  // tree cache: one float texel per grid cell, refreshed every frame by a tiny full-screen pass
  (Veg.caches || []).forEach(c => { c.a.dispose(); c.b.dispose(); }); Veg.caches = [];
  const mkCache = (n, grid) => { const o = { type: THREE.FloatType, min: THREE.NearestFilter, mag: THREE.NearestFilter }, c = { n: n, grid: grid, a: makeRT(n, n, o), b: makeRT(n, n, o) }; Veg.caches.push(c); return c; };
  if (!Veg.cacheMat) Veg.cacheMat = fsMat(GLSL.defs + GLSL.common + GLSL.uniforms + GLSL.terrain + GLSL.season + GLSL.species + GLSL.gridFn + GLSL.tree() + `
    varying vec2 vUv; uniform float uN, uOut;
    void main(){ vec4 rnd; vec2 p=cellPosOf(floor(vUv*uN)-uN*0.5,rnd); Tree t=treeAt(p,rnd);
      gl_FragColor=uOut<0.5 ? vec4(t.base.y, t.exists>0.5 ? t.h : 0.0, t.sp+t.stunt*0.9, t.snow) : t.col; }`,
    mkU({ uGrid: { value: V4(1, 0, 1, 0) }, uN: { value: 1 }, uOut: { value: 0 } }));

  /* ---- ring 0: real geometry ---- */
  if (Q.treeMesh > 0) {
    const treeVS = VHEAD() + GLSL.grid + GLSL.treeCached() + /* glsl */`
      attribute vec2 aInfo; attribute vec3 aCen; uniform float uShape;
      varying vec3 vW; varying vec3 vN; varying vec4 vCol; varying vec4 vInfo; varying vec3 vT;
      void main(){
        vec4 rnd; vec2 p=cellPos(rnd); Tree t=treeAt(p,rnd); vT=vec3(uv,rnd.x);
        float d=distance(t.base,uCamPos); float fade=smoothstep(uGrid.z,uGrid.z*0.84,d)*smoothstep(7.0,24.0,distance(t.base.xz,uCamPos.xz));   // nothing grows through the camera
        if(t.exists<0.5 || abs(t.shape-uShape)>0.5 || fade<=0.0 || (uOrtho>0.5 && d>uCsm.z)){ gl_Position=vec4(2.0,2.0,2.0,1.0); vLogZ=1.0; return; }
        vec3 lp=position; float leaf=t.col.a;
        if(aInfo.x>0.5){ float ls=uShape<0.5 ? mix(0.34,1.0,leaf) : mix(0.0,1.0,sqrt(leaf)); lp=aCen+(lp-aCen)*ls; }
        float a=rnd.x*6.2831; float ca=cos(a), sa=sin(a);
        float wdt=t.h*(uShape<0.5 ? 1.0 : mix(1.05,1.5,fract(rnd.y*3.3)))*mix(1.0,1.5,1.0-t.stunt);
        vec3 l=vec3(ca*lp.x-sa*lp.z, lp.y, sa*lp.x+ca*lp.z)*vec3(wdt,t.h,wdt)*fade;
        l.xz+=sway(t.base,lp.y,rnd.x*40.0)*t.h;
        vec3 wp=t.base+l; vW=wp;
        vN=vec3(ca*normal.x-sa*normal.z, normal.y, sa*normal.x+ca*normal.z);
        vCol=t.col; vInfo=vec4(aInfo.x,aInfo.y,t.snow,t.sp);
        gl_Position=projectionMatrix*viewMatrix*vec4(curved(wp),1.0);
        ${GLSL.logVmain}
      }`;
    const treeFS = FHEAD() + /* glsl */`
      varying vec3 vW; varying vec3 vN; varying vec4 vCol; varying vec4 vInfo; varying vec3 vT; uniform float uShape;
      void main(){
        // ragged, needle-like hem on every conifer skirt
        float hem=1.0;
        if(vInfo.x>0.5 && uShape<0.5){ float nz=texture2D(tDetail,vec2(vT.x*0.37+vT.z*3.0,vT.y*0.11)).b*0.6+texture2D(tDetail,vec2(vT.x*1.3+vT.z,vT.y*0.3)).a*0.4;
          if(vT.y<nz*0.62-0.08) discard; hem=smoothstep(0.0,0.5,vT.y); }
        if(vInfo.x>0.5 && uShape>0.5){                                   // broadleaf crowns: lacy edges and gaps between leaf clusters
          vec3 Ng=normalize(vN); vec3 Vg=normalize(uCamPos-vW);
          float lf=texture2D(tDetail,vW.xz*0.83+vW.y*0.61).a*0.6+texture2D(tDetail,vW.zy*2.1+vW.x*1.3).b*0.4;
          if(lf<0.20+0.42*(1.0-abs(dot(Ng,Vg)))*(1.0-uOrtho)) discard; hem=lf; }
        if(uOrtho>0.5){ gl_FragColor=vec4(1.0); gl_FragDepth=gl_FragCoord.z; return; }
        if(vW.y<uClipY) discard;
        vec3 N=normalize(vN); vec3 V=normalize(uCamPos-vW);
        float sp=vInfo.w; float leaf=vCol.a;
        vec3 wood=sp>1.5&&sp<2.5 ? vec3(0.62,0.60,0.56) : (sp>3.5&&sp<4.5 ? vec3(0.22,0.10,0.07) : vec3(0.11,0.085,0.07));
        float tex=texture2D(tDetail,vW.xz*0.37+vW.y*0.21).b;
        vec3 alb=vInfo.x>0.5 ? mix(vec3(0.13,0.10,0.085),vCol.rgb,sat(leaf*1.6))*(0.7+0.6*tex) : wood*(0.7+0.6*tex);
        float sn=vInfo.z*smoothstep(0.15,0.75,N.y)*mix(0.9,0.6,vInfo.x*leaf)+uSnow.z*smoothstep(0.3,0.8,N.y)*0.7;
        alb=mix(alb,${glv(CONFIG.snow.color)},sat(sn));
        alb=mix(alb,${glv(C.ash)},ashAt(vW.xz)*smoothstep(0.1,0.7,N.y));
        alb*=1.0-0.3*uSeason.y;
        float above=max(vW.y-heightRaw(vW.xz)*uExag,0.0);
        float sh=sceneShadow(vW,above,ign(gl_FragCoord.xy));
        vec3 col=shade(vW,N,V,alb*mix(1.0,0.55+0.9*hem,vInfo.x*uShape),vInfo.y*mix(1.0,0.62,hem*vInfo.x*(1.0-uShape)),sh,0.03,16.0,0.35*vInfo.x,0.5*vInfo.x);
        col=applyFog(col,vW);
        gl_FragColor=vec4(col,1.0);
        ${GLSL.logFmain}
      }`;
    const c0 = mkCache(Q.treeMesh, V4(V.meshCell, 0, meshR, 0));
    [coniferGeo(Q.treeDetail ? 9 : 7, Q.treeDetail ? 9 : 7), crownGeo(Q.treeDetail)].forEach((g, shape) => {
      g.setAttribute('aCell', gridAttr(Q.treeMesh)); g.instanceCount = Q.treeMesh * Q.treeMesh;
      add(new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: treeVS, fragmentShader: treeFS, side: THREE.DoubleSide,
        uniforms: mkU({ uGrid: { value: c0.grid }, uShape: { value: shape }, tCA: { value: c0.a.texture }, tCB: { value: c0.b.texture }, uCN: { value: c0.n } }) })), World.gVeg, false);
    });
  }

  /* ---- rings 1 & 2: billboards (single trees, then clumps) ---- */
  const bbVS = VHEAD() + GLSL.grid + GLSL.treeCached() + /* glsl */`
    uniform float uClump;
    varying vec3 vW; varying vec2 vUv; varying vec4 vCol; varying vec4 vInfo; varying vec3 vR; varying vec3 vUp; varying vec3 vF; varying float vTop;
    void main(){
      vec4 rnd; vec2 p=cellPos(rnd); Tree t=treeAt(p,rnd);
      vec3 tc=uCamPos-t.base; float d=length(tc); float fade=ringFade(d);
      if(t.exists<0.5 || fade<=0.0 || (uOrtho>0.5 && d>uCsm.z)){ gl_Position=vec4(2.0,2.0,2.0,1.0); vLogZ=1.0; return; }
      vec3 f=uOrtho>0.5 ? uKeyDir : tc/max(d,1.0);
      vec3 r=normalize(cross(vec3(0.0,1.0,0.0),f)+vec3(1e-4,0.0,0.0));
      vec3 up=normalize(mix(vec3(0.0,1.0,0.0),cross(f,r),smoothstep(0.5,0.92,abs(f.y))*(1.0-uOrtho)));
      float topv=smoothstep(0.5,0.92,abs(f.y))*(1.0-uOrtho);               // seen from above: a round crown instead of a tall card
      float hgt=t.h*mix(1.0,1.25,uClump)*fade;
      float wdt=hgt*mix(mix(0.46,0.95,t.shape),2.3,uClump);
      vec2 q=position.xy;
      vec3 wp=t.base+r*q.x*wdt+up*mix(q.y*hgt,(q.y-0.5)*wdt,topv)+vec3(0.0,hgt*0.6*topv,0.0);
      wp.xz+=sway(t.base,q.y,rnd.x*40.0)*hgt;
      vW=wp; vUv=vec2(q.x+0.5,q.y); vCol=t.col; vInfo=vec4(t.shape,rnd.x,t.snow,t.sp); vR=r; vUp=up; vF=f; vTop=topv;
      gl_Position=projectionMatrix*viewMatrix*vec4(curved(wp),1.0);
      ${GLSL.logVmain}
    }`;
  const bbFS = FHEAD() + /* glsl */`
    uniform float uClump;
    varying vec3 vW; varying vec2 vUv; varying vec4 vCol; varying vec4 vInfo; varying vec3 vR; varying vec3 vUp; varying vec3 vF; varying float vTop;
    // silhouette of one tree in the unit quad; returns alpha, writes a fake normal offset
    float treeMask(vec2 uv,float shape,float leaf,float seed,out vec2 bulge,out float wood){
      float x=uv.x-0.5, y=uv.y; wood=0.0; bulge=vec2(x*2.0,y-0.5);
      float nz=texture2D(tDetail,uv*vec2(0.9,0.6)+seed).b, cl=texture2D(tDetail,uv*vec2(1.7,1.3)+seed*3.0).a;
      if(shape<0.5){                                                     // conifer: stacked drooping tiers
        float tier=fract(y*6.5+seed);
        float w=0.47*pow(max(1.0-y,0.0),0.85)*(0.62+0.38*(1.0-tier))+(nz-0.5)*0.07;
        w*=mix(0.36,1.0,leaf);
        float a=step(abs(x),w)*step(0.10,y);
        if(abs(x)<0.022 && y<0.3){ a=1.0; wood=1.0; }
        if(leaf<0.5){ float tw=smoothstep(0.10,0.0,abs(cl-0.33)); a*=mix(tw,1.0,leaf*2.0); if(abs(x)<0.02) { a=1.0; wood=1.0; } }
        bulge=vec2(x/max(w,0.05),tier-0.4);
        return a;
      }
      vec2 c=(uv-vec2(0.5,0.64))/vec2(0.47,0.35);
      float dd=length(c)+(nz-0.5)*0.45+(cl-0.5)*0.2;
      float a=step(dd,1.0);
      if(leaf<0.6){ float tw=smoothstep(0.09,0.0,abs(cl-0.33))+smoothstep(0.05,0.0,abs(nz-0.5)); a*=mix(sat(tw),1.0,sat(leaf*1.7)); }
      if(abs(x)<0.03+0.02*(0.4-y) && y<0.42){ a=1.0; wood=1.0; }
      bulge=c;
      return a;
    }
    void main(){
      vec2 uv=vUv; float seed=vInfo.y; float shape=vInfo.x;
      if(uClump>0.5){ float k=uv.x*2.6-0.3+seed*0.3; float id=floor(k); uv.x=fract(k); seed+=id*0.37; uv.y*=1.0+0.25*fract(seed*5.3); if(uv.y>1.0) discard; }
      vec2 bulge; float wood; float a=treeMask(uv,shape,vCol.a,seed,bulge,wood);
      if(vTop>0.5){ vec2 c=(vUv-0.5)*2.0; float nz=texture2D(tDetail,vUv*0.9+seed).b; a=step(length(c)+(nz-0.5)*0.5,mix(0.55,0.95,shape)*mix(0.4,1.0,sqrt(vCol.a))); bulge=c; wood=0.0; }
      if(a<0.5) discard;
      if(uOrtho>0.5){ gl_FragColor=vec4(1.0); gl_FragDepth=gl_FragCoord.z; return; }
      if(vW.y<uClipY) discard;
      vec3 N=normalize(vF*0.75+vR*bulge.x*0.9+vUp*(bulge.y*0.9+0.25));
      vec3 V=normalize(uCamPos-vW); float sp=vInfo.w, leaf=vCol.a;
      float tex=texture2D(tDetail,uv*vec2(2.3,3.1)+seed*7.0).b;
      vec3 woodC=sp>1.5&&sp<2.5 ? vec3(0.6,0.58,0.54) : (sp>3.5&&sp<4.5 ? vec3(0.22,0.10,0.07) : vec3(0.12,0.09,0.075));
      vec3 alb=wood>0.5 ? woodC : mix(vec3(0.15,0.115,0.10),vCol.rgb,sat(leaf*1.6))*(0.62+0.76*tex);
      float sn=vInfo.z*smoothstep(-0.2,0.6,bulge.y)*mix(0.85,0.55,leaf)+uSnow.z*smoothstep(0.0,0.6,bulge.y)*0.7;
      alb=mix(alb,${glv(CONFIG.snow.color)},sat(sn)*(1.0-wood*0.6));
      alb=mix(alb,${glv(C.ash)},ashAt(vW.xz)*0.8);
      alb*=1.0-0.3*uSeason.y;
      float ao=mix(0.42,1.0,smoothstep(0.0,0.75,uv.y))*(0.75+0.25*tex);
      float above=max(vW.y-heightRaw(vW.xz)*uExag,0.0);
      float sh=sceneShadow(vW,above,ign(gl_FragCoord.xy));
      vec3 col=shade(vW,N,V,alb,ao,sh,0.02,12.0,0.45,0.5*(1.0-wood));
      col=applyFog(col,vW);
      gl_FragColor=vec4(col,1.0);
      ${GLSL.logFmain}
    }`;
  const quad = () => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0]), 3)); return g; };
  const ring = (n, cell, rin, rout, clump, seed) => { const g = quad(); g.setAttribute('aCell', gridAttr(n)); g.instanceCount = n * n; const c = mkCache(n, V4(cell, rin, rout, seed));
    return add(new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: bbVS, fragmentShader: bbFS, side: THREE.DoubleSide,
      uniforms: mkU({ uGrid: { value: c.grid }, uClump: { value: clump }, tCA: { value: c.a.texture }, tCB: { value: c.b.texture }, uCN: { value: c.n } }) })), World.gVeg, false); };
  ring(Q.treeBB, V.bbCell, Q.treeMesh > 0 ? meshR : 0, bbR, 0, 1);
  ring(Q.treeFar, V.farCell, bbR, farR, 1, 2);

  /* ---- grass, pampas grass, reeds, shrubs, flowers (near the camera only) ---- */
  if (Q.grass > 0) {
    const g = new THREE.InstancedBufferGeometry(), P = [], Uv = [];
    for (let k = 0; k < 3; k++) { const a = k / 3 * Math.PI, c = Math.cos(a) * 0.5, s = Math.sin(a) * 0.5;
      P.push(-c, 0, -s, c, 0, s, c, 1, s, -c, 0, -s, c, 1, s, -c, 1, -s); Uv.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1); }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(Uv), 2));
    g.setAttribute('aCell', gridAttr(Q.grass)); g.instanceCount = Q.grass * Q.grass;
    const gr = Q.grass * V.grassCell / 2;
    add(new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: mkU({ uGrid: { value: V4(V.grassCell, 0, gr, 5) } }),
      vertexShader: VHEAD() + GLSL.season + GLSL.grid + /* glsl */`
        varying vec3 vW; varying vec2 vUv; varying vec4 vCol; varying vec4 vInfo;
        float bell(float m,float c,float w){ return 1.0-smoothstep(w*0.45,w,abs(m-c)); }
        void main(){
          vec4 rnd; vec2 p=cellPos(rnd);
          vec2 muv=clamp(p/(2.0*uMap.y)+0.5,0.0,1.0); vec4 m1=textureLod(tM1,muv,0.0), m2=textureLod(tM2,muv,0.0);
          float elev=heightRaw(p); vec4 nt=normTexL(p); vec3 N=decodeN(nt);
          vec3 base=vec3(p.x,(elev+lavaThick(p))*uExag,p.y);
          float d=distance(base,uCamPos); float fade=smoothstep(uGrid.z,uGrid.z*0.6,d)*smoothstep(1.6,4.5,d);
          float nz2=textureLod(tDetail,p/5300.0+0.31,0.0).b, nz=textureLod(tDetail,p/61.0,0.0).b;
          float open=(1.0-m1.r)*(1.0-smoothstep(0.55,0.8,1.0-N.y))*(1.0-smoothstep(2500.0,2900.0,elev))*step(0.6,elev);
          float sn=snowCover(p,elev,N,nt.a,nz);
          vec4 lv=textureLod(tLava,p/40960.0+0.5,0.0)*uDamage;
          float wdep=lakeDepth(p,elev);
          float dens=open*mix(1.0,0.45,m1.b)*(1.0-m1.g*0.85)*(1.0-sn)*(1.0-smoothstep(0.0,0.05,lv.g+lv.b))*step(wdep,0.0);
          dens=max(dens,m2.b*step(0.6,elev));
          float road=textureLod(tRoad,p/(2.0*${World.roadHalf.toFixed(1)})+0.5,0.0).r; dens*=1.0-sat(road*2.0);
          // kind: 0 grass, 1 pampas (susuki), 2 reed, 3 shrub, 4 flower
          float kind=0.0; float h=0.32+0.4*rnd.w; float wd=0.5; vec4 c=seasonRow(7.0);
          float grassland=(1.0-m1.b)*(1.0-m1.g);
          if(wdep>0.0 && wdep<0.7 && rnd.w<0.22+0.5*m2.a){ dens=1.0; }
          if(rnd.z>dens || fade<=0.0){ gl_Position=vec4(2.0,2.0,2.0,1.0); vLogZ=1.0; return; }
          if((m2.a>0.35 && rnd.w<m2.a) || wdep>0.0){ kind=2.0; h=1.5+0.9*rnd.x; wd=0.5; c=seasonRow(11.0); }
          else if(m2.b>0.3){ kind=4.0; h=0.22+0.12*rnd.x; wd=0.55; }
          else if(grassland>0.5 && nz2>0.4 && rnd.w<0.55){ kind=1.0; h=1.1+0.8*rnd.x; wd=0.75; c=seasonRow(10.0); }
          else if(rnd.w>0.93){ kind=3.0; h=0.9+0.9*rnd.x; wd=1.4; c=seasonRow(11.0)*0.75; }
          c.rgb*=0.8+0.4*rnd.y;
          if(kind>0.5 && kind<2.5) fade*=smoothstep(5.0,11.0,d);                 // tall reeds and pampas never block the lens
          if(kind>3.5){ float bl=p.x<-8000.0 ? bell(uSeason.x,4.35,1.0) : bell(uSeason.x,6.75,0.95);
            vec3 fc=p.x<-8000.0 ? mix(${glv(CONFIG.flowers.shibazakura)},vec3(0.92,0.80,0.88),step(0.7,rnd.y)) : ${glv(CONFIG.flowers.lavender)};
            c.rgb=mix(seasonRow(7.0).rgb,fc,bl); h*=p.x<-8000.0 ? 1.0 : 2.4; }
          float a=rnd.x*6.2831, ca=cos(a), sa=sin(a);
          vec3 l=vec3(ca*position.x-sa*position.z, position.y, sa*position.x+ca*position.z)*vec3(wd,h,wd)*fade;
          float g=texture2D(tCloud2D,(p+uWind.xy*uTime*14.0)/260.0).r;
          l.xz+=uWind.xy*position.y*position.y*h*(uWind.z*(0.25+0.9*g)+0.06*sin(uTime*2.3+rnd.x*30.0)*uWind.z)+vec2(sin(uTime*45.0+rnd.x*9.0))*uWind.w*0.02*position.y;
          vec3 wp=base+l; vW=wp; vUv=uv; vCol=vec4(c.rgb,kind); vInfo=vec4(rnd.x,rnd.y,uSnow.w,h);
          gl_Position=projectionMatrix*viewMatrix*vec4(curved(wp),1.0);
          ${GLSL.logVmain}
        }`,
      fragmentShader: FHEAD() + /* glsl */`
        varying vec3 vW; varying vec2 vUv; varying vec4 vCol; varying vec4 vInfo;
        void main(){
          float kind=vCol.a; vec2 uv=vUv;
          float blades=kind>2.5&&kind<3.5 ? texture2D(tDetail,vec2(uv.x*0.5+vInfo.x*7.0,uv.y*0.05+vInfo.y)).b : texture2D(tDetail,vec2(uv.x*4.7+vInfo.x*7.0,uv.y*0.03+vInfo.y)).b*0.5+texture2D(tDetail,vec2(uv.x*12.3+vInfo.y*5.0,uv.y*0.05)).b*0.5;
          float a=kind>2.5&&kind<3.5 ? step(length((uv-vec2(0.5,0.45))/vec2(0.5,0.48))+(blades-0.5)*0.6,1.0) : step(uv.y*0.9+0.08,blades*1.5-0.12);
          float plume=0.0;
          if(kind>0.5&&kind<1.5){ float px=abs(fract(uv.x*3.0+vInfo.x)-0.5); plume=step(0.62,uv.y)*step(px,0.16*(1.0-smoothstep(0.62,1.0,uv.y))+0.03)*step(0.55,blades+0.25); a=max(a*step(uv.y,0.7),plume); }
          if(a<0.5) discard;
          if(vW.y<uClipY) discard;
          vec3 V=normalize(uCamPos-vW);
          vec3 alb=vCol.rgb*mix(0.55,1.15,uv.y);
          if(plume>0.5) alb=mix(alb,vec3(0.78,0.74,0.64),0.75);
          if(kind>3.5) alb=mix(seasonRow(7.0).rgb*0.7,vCol.rgb,smoothstep(0.35,0.7,uv.y));
          alb=mix(alb,vec3(0.78,0.83,0.9),vInfo.z*0.55*uv.y);                       // frost
          alb=mix(alb,${glv(C.ash)},ashAt(vW.xz)*0.8);
          vec3 N=normalize(vec3(0.0,1.0,0.0)+V*0.35);
          float sh=sceneShadow(vW,0.3,ign(gl_FragCoord.xy));
          vec3 col=shade(vW,N,V,alb,mix(0.5,1.0,uv.y),sh,0.04+vInfo.z*0.5,30.0,0.5,mix(0.9,2.2,plume));
          col=applyFog(col,vW);
          gl_FragColor=vec4(col,1.0);
          ${GLSL.logFmain}
        }` })), World.gDeco, true);
  }

  /* ---- boulders on the bare upper slopes ---- */
  if (Q.rocks > 0) {
    const ico = new THREE.IcosahedronGeometry(1, 1), ip = ico.attributes.position, P = [];
    for (let i = 0; i < ip.count; i++) { const x = ip.getX(i), y = ip.getY(i), z = ip.getZ(i); const h = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453, j = 0.72 + 0.5 * (h - Math.floor(h)); P.push(x * j, y * j * 0.62 + 0.2, z * j); }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.computeVertexNormals();
    g.setAttribute('aCell', gridAttr(Q.rocks)); g.instanceCount = Q.rocks * Q.rocks; ico.dispose();
    const rr = Q.rocks * V.rockCell / 2;
    add(new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: mkU({ uGrid: { value: V4(V.rockCell, 0, rr, 9) } }),
      vertexShader: VHEAD() + GLSL.micro + GLSL.season + GLSL.grid + /* glsl */`
        varying vec3 vW; varying vec3 vN; varying vec4 vInfo;
        void main(){
          vec4 rnd; vec2 p=cellPos(rnd); float elev=heightRaw(p); vec4 nt=normTexL(p); vec3 Ng=decodeN(nt);
          vec3 base=vec3(p.x,(elev+microDisp(p,elev))*uExag,p.y); float d=distance(base,uCamPos); float fade=smoothstep(uGrid.z,uGrid.z*0.7,d);
          float dens=smoothstep(2150.0,2500.0,elev)*0.42*(1.0-smoothstep(0.55,0.85,1.0-Ng.y));
          if(rnd.z>dens || fade<=0.0){ gl_Position=vec4(2.0,2.0,2.0,1.0); vLogZ=1.0; return; }
          float s=(0.35+3.2*rnd.w*rnd.w*rnd.w)*fade; float a=rnd.x*6.2831, ca=cos(a), sa=sin(a);
          vec3 l=vec3(ca*position.x-sa*position.z,position.y,sa*position.x+ca*position.z)*s*vec3(1.0,0.75+0.5*rnd.y,1.0);
          vec3 wp=base+l; vW=wp; vN=vec3(ca*normal.x-sa*normal.z,normal.y,sa*normal.x+ca*normal.z);
          vInfo=vec4(snowCover(p,elev,Ng,nt.a,0.5),rnd.y,position.y,elev);
          gl_Position=projectionMatrix*viewMatrix*vec4(curved(wp),1.0);
          ${GLSL.logVmain}
        }`,
      fragmentShader: FHEAD() + /* glsl */`
        varying vec3 vW; varying vec3 vN; varying vec4 vInfo;
        void main(){
          if(uOrtho>0.5){ gl_FragColor=vec4(1.0); gl_FragDepth=gl_FragCoord.z; return; }
          if(vW.y<uClipY) discard;
          vec3 N=normalize(vN); vec3 V=normalize(uCamPos-vW);
          vec4 d=texture2D(tDetail,vW.xz*0.23+vW.y*0.17);
          N=normalize(N+vec3(d.r-0.5,0.0,d.g-0.5)*0.9);
          vec3 alb=mix(${glv(C.lavaGrey)},mix(${glv(C.scoriaBlack)},${glv(C.scoriaRed)},vInfo.y),0.55)*(0.6+0.8*d.b);
          alb=mix(alb,${glv(CONFIG.snow.color)},sat(vInfo.x*smoothstep(0.1,0.6,N.y)*1.2+uSnow.z*smoothstep(0.4,0.8,N.y)));
          alb=mix(alb,${glv(C.ash)},ashAt(vW.xz)*smoothstep(0.2,0.7,N.y));
          float sh=sceneShadow(vW,1.0,ign(gl_FragCoord.xy));
          vec3 col=shade(vW,N,V,alb,mix(0.45,1.0,sat(vInfo.z+0.2)),sh,0.05,20.0,0.0,0.0);
          col=applyFog(col,vW);
          gl_FragColor=vec4(col,1.0);
          ${GLSL.logFmain}
        }` })), World.gVeg, true);
  }
}

/** refresh the per-cell tree records for the current camera, date and landscape state */
function updateVegCache() {
  if (!Veg.cacheMat) return; const u = Veg.cacheMat.uniforms;
  Veg.caches.forEach(c => { u.uGrid.value = c.grid; u.uN.value = c.n; u.uOut.value = 0; fsPass(Veg.cacheMat, c.a); u.uOut.value = 1; fsPass(Veg.cacheMat, c.b); });
}
