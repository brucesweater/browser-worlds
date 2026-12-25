/* ============================== 10. BUILDINGS, LANDMARKS, LIGHTS & LIFE ==============================
   Towns: GPU-placed instanced houses near the camera (lit windows at dusk) + thousands of light points
   that read as towns and street-lit roads from far away.  Landmarks: Chūreitō pagoda, thatched village,
   mountain huts, boats.  Climbing season: headlamp chains on the trails.  Morning: circling birds. */
const Objects = { list: [], lights: null, lamps: null, boats: null, birds: null };

/* ---- tiny mesh builder with vertex colours. colour.a is a material flag: 0 plain, 1 window (emissive at night), 2 roof ---- */
function PB() { this.P = []; this.N = []; this.C = []; }
PB.prototype.quad = function (a, b, c, d, col, flag) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
  let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
  [a, b, c, a, c, d].forEach(p => { this.P.push(p[0], p[1], p[2]); this.N.push(nx, ny, nz); this.C.push(col[0], col[1], col[2], flag || 0); });
};
PB.prototype.tri = function (a, b, c, col, flag) { this.quad(a, b, c, c, col, flag); };
PB.prototype.box = function (cx, cy, cz, sx, sy, sz, col, flag) {
  const x0 = cx - sx / 2, x1 = cx + sx / 2, y0 = cy, y1 = cy + sy, z0 = cz - sz / 2, z1 = cz + sz / 2;
  this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], col, flag); this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], col, flag);
  this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], col, flag); this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], col, flag);
  this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], col, flag === 1 ? 0 : flag);
};
/** hipped roof: rectangle w×d at height y rising h to a ridge of length max(w-d,0)·k */
PB.prototype.hip = function (cx, y, cz, w, d, h, col, ridge) {
  const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2, r = (ridge === undefined ? Math.max(w - d, 0) * 0.5 : ridge * 0.5);
  const a = [cx - r, y + h, cz], b = [cx + r, y + h, cz];
  this.quad([x0, y, z1], [x1, y, z1], b, a, col, 2); this.quad([x1, y, z0], [x0, y, z0], a, b, col, 2);
  this.tri([x1, y, z1], [x1, y, z0], b, col, 2); this.tri([x0, y, z0], [x0, y, z1], a, col, 2);
  this.quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [col[0] * 0.5, col[1] * 0.5, col[2] * 0.5], 0);       // soffit
};
PB.prototype.cyl = function (cx, y0, cz, r0, r1, h, n, col) {
  for (let i = 0; i < n; i++) { const a0 = i / n * 6.2832, a1 = (i + 1) / n * 6.2832;
    this.quad([cx + Math.cos(a0) * r0, y0, cz + Math.sin(a0) * r0], [cx + Math.cos(a1) * r0, y0, cz + Math.sin(a1) * r0], [cx + Math.cos(a1) * r1, y0 + h, cz + Math.sin(a1) * r1], [cx + Math.cos(a0) * r1, y0 + h, cz + Math.sin(a0) * r1], col, 0); }
};
PB.prototype.geo = function () {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.P), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.N), 3));
  g.setAttribute('aColor', new THREE.BufferAttribute(new Float32Array(this.C), 4)); return g;
};

function pagodaGeo() {                                    // five-storied vermilion pagoda, ~19.5 m
  const b = new PB(), red = CONFIG.colors.pagodaRed, roof = [0.075, 0.08, 0.085], white = [0.62, 0.6, 0.55], stone = [0.3, 0.29, 0.27];
  b.box(0, -1.2, 0, 9.5, 1.9, 9.5, stone, 0);
  let y = 0.7;
  for (let i = 0; i < 5; i++) {
    const w = 5.0 - i * 0.52, h = 2.25 - i * 0.06;
    b.box(0, y, 0, w, h, w, red, 0);
    b.box(0, y + 0.55, 0, w + 0.06, h * 0.42, w * 0.5, white, 1); b.box(0, y + 0.55, 0, w * 0.5, h * 0.42, w + 0.06, white, 1);
    b.box(0, y + h - 0.2, 0, w + 0.9, 0.22, w + 0.9, red, 0);                                  // bracket band
    const rw = w + 3.6 - i * 0.18;
    b.hip(0, y + h, 0, rw, rw, 0.42, roof, 0); b.hip(0, y + h + 0.2, 0, rw * 0.72, rw * 0.72, 0.95, roof, 0);       // flared double-pitch eave
    y += h + 0.95;
  }
  b.cyl(0, y - 0.3, 0, 0.16, 0.05, 4.4, 6, [0.32, 0.25, 0.1]);
  for (let k = 0; k < 5; k++) b.cyl(0, y + 0.5 + k * 0.55, 0, 0.42 - k * 0.05, 0.42 - k * 0.05, 0.1, 8, [0.35, 0.28, 0.1]);
  return b.geo();
}
function thatchGeo() {                                    // kabuto-zukuri thatched farmhouse
  const b = new PB(), wall = [0.42, 0.38, 0.32], wood = [0.12, 0.09, 0.07], th = CONFIG.colors.thatch;
  b.box(0, 0, 0, 11, 2.7, 7, wall, 0); b.box(0, 0, 0, 11.1, 0.5, 7.1, wood, 0);
  b.box(-2.4, 0.9, 3.52, 2.2, 1.3, 0.1, [0.75, 0.7, 0.6], 1); b.box(2.4, 0.9, 3.52, 2.2, 1.3, 0.1, [0.75, 0.7, 0.6], 1); b.box(0, 0.5, -3.52, 3, 1.5, 0.1, [0.75, 0.7, 0.6], 1);
  b.hip(0, 2.5, 0, 13.4, 9.6, 5.4, th, 5.2); b.box(0, 7.75, 0, 5.6, 0.35, 0.9, [th[0] * 0.7, th[1] * 0.7, th[2] * 0.7], 2);
  return b.geo();
}
function hutGeo() {                                       // mountain hut: long low building weighted with stones
  const b = new PB(), wall = [0.2, 0.15, 0.11], roof = [0.16, 0.12, 0.1];
  b.box(0, -0.6, 0, 17, 0.9, 7.5, [0.2, 0.19, 0.18], 0);
  b.box(0, 0.3, 0, 16, 2.6, 6.5, wall, 0);
  for (let i = -3; i <= 3; i++) b.box(i * 2.1, 1.2, 3.3, 1.1, 0.9, 0.12, [0.8, 0.7, 0.5], 1);
  b.hip(0, 2.9, 0, 17, 7.6, 1.5, roof, 13);
  return b.geo();
}
function boatGeo() {
  const b = new PB(), hull = [0.72, 0.72, 0.7], cab = [0.55, 0.57, 0.6];
  b.box(0, -0.2, 0, 2.6, 0.9, 7.5, hull, 0); b.tri([-1.3, -0.2, 3.75], [1.3, -0.2, 3.75], [0, -0.2, 5.6], hull, 0); b.quad([-1.3, -0.2, 3.75], [0, -0.2, 5.6], [0, 0.7, 5.6], [-1.3, 0.7, 3.75], hull, 0); b.quad([0, -0.2, 5.6], [1.3, -0.2, 3.75], [1.3, 0.7, 3.75], [0, 0.7, 5.6], hull, 0);
  b.tri([-1.3, 0.7, 3.75], [0, 0.7, 5.6], [1.3, 0.7, 3.75], hull, 0);
  b.box(0, 0.7, -0.6, 2.0, 1.2, 3.2, cab, 0); b.box(0, 1.1, -0.6, 2.05, 0.5, 2.6, [0.8, 0.75, 0.6], 1); b.box(0, 1.9, -0.6, 2.3, 0.12, 3.6, [0.3, 0.3, 0.32], 2);
  return b.geo();
}
function houseGeo() {                                     // unit house for towns: walls with uv (flag 3 → procedural windows), gable roof
  const P = [], N = [], C = [], Uv = [];
  const q = (a, b, c, d, n, flag, uvs) => { [0, 1, 2, 0, 2, 3].forEach(i => { const p = [a, b, c, d][i]; P.push(p[0], p[1], p[2]); N.push(n[0], n[1], n[2]); C.push(1, 1, 1, flag); const u = uvs[i]; Uv.push(u[0], u[1]); }); };
  const U4 = [[0, 0], [1, 0], [1, 1], [0, 1]];
  q([-.5, 0, .5], [.5, 0, .5], [.5, 1, .5], [-.5, 1, .5], [0, 0, 1], 3, U4); q([.5, 0, -.5], [-.5, 0, -.5], [-.5, 1, -.5], [.5, 1, -.5], [0, 0, -1], 3, U4);
  q([.5, 0, .5], [.5, 0, -.5], [.5, 1, -.5], [.5, 1, .5], [1, 0, 0], 4, U4); q([-.5, 0, -.5], [-.5, 0, .5], [-.5, 1, .5], [-.5, 1, -.5], [-1, 0, 0], 4, U4);
  const e = 0.58, rh = 1.38;
  q([-e, 1, e], [e, 1, e], [e, rh, 0], [-e, rh, 0], [0, 0.78, 0.62], 2, U4); q([e, 1, -e], [-e, 1, -e], [-e, rh, 0], [e, rh, 0], [0, 0.78, -0.62], 2, U4);
  q([.5, 1, .5], [.5, 1, -.5], [.5, rh, 0], [.5, rh, 0], [1, 0, 0], 0, U4); q([-.5, 1, -.5], [-.5, 1, .5], [-.5, rh, 0], [-.5, rh, 0], [-1, 0, 0], 0, U4);
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N), 3));
  g.setAttribute('aColor', new THREE.BufferAttribute(new Float32Array(C), 4)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(Uv), 2));
  return g;
}

function buildObjects(Q) {
  Objects.list.forEach(m => { m.parent.remove(m); m.geometry.dispose(); m.material.dispose(); }); Objects.list = [];
  const C = CONFIG.colors, G = CONFIG.geo;
  const add = (m, grp, order) => { m.frustumCulled = false; if (order) m.renderOrder = order; grp.add(m); Objects.list.push(m); return m; };
  /* ---- shared surface shader for man-made things ---- */
  const propFS = FHEAD() + /* glsl */`
    varying vec3 vW; varying vec3 vN; varying vec4 vC; varying vec4 vI; varying vec2 vUv;      // vI: snow, hash, glow gate, wall length scale
    void main(){
      if(uOrtho>0.5){ gl_FragColor=vec4(1.0); gl_FragDepth=gl_FragCoord.z; return; }
      if(vW.y<uClipY) discard;
      vec3 N=normalize(vN); vec3 V=normalize(uCamPos-vW); float flag=vC.a; vec3 alb=vC.rgb; vec3 em=vec3(0.0);
      float tex=texture2D(tDetail,vW.xz*0.31+vW.y*0.23).b; float spec=0.03;
      if(flag>2.5){                                                              // town house wall: rows of windows
        vec2 wuv=vUv*vec2(flag>3.5?vI.w*0.72:vI.w, 1.0); vec2 cell=floor(wuv/vec2(2.7,2.9)); vec2 f=fract(wuv/vec2(2.7,2.9));
        float win=step(0.24,f.x)*step(f.x,0.76)*step(0.30,f.y)*step(f.y,0.78);
        float h=hash2(cell+floor(vI.y*977.0)); float on=step(0.42,h)*smoothstep(0.0,0.05,uLights-(0.22+0.7*fract(h*7.7)));
        alb=mix(alb*(0.85+0.3*tex),vec3(0.04,0.05,0.06),win); spec=mix(0.03,0.5,win);
        em=${glv(C.townLight)}*mix(0.7,1.25,fract(h*3.3))*win*on*0.8;
      } else if(flag>0.5 && flag<1.5){                                           // window panel on a landmark
        float h=hash2(floor(vW.xz*0.4)+floor(vW.y*0.5)); float on=smoothstep(0.0,0.06,uLights-(0.2+0.5*h))*vI.z;
        em=${glv(C.lampLight)}*on*0.55; alb*=0.6;
      } else alb*=0.8+0.4*tex;
      float sn=sat(vI.x+uSnow.z)*smoothstep(0.25,0.75,N.y);
      alb=mix(alb,${glv(CONFIG.snow.color)},sn);
      alb=mix(alb,${glv(C.ash)},ashAt(vW.xz)*smoothstep(0.2,0.7,N.y));
      alb*=1.0-0.3*uSeason.y;
      float above=max(vW.y-heightRaw(vW.xz)*uExag,0.0);
      float sh=sceneShadow(vW,above,ign(gl_FragCoord.xy));
      vec3 col=shade(vW,N,V,alb,0.9,sh,spec+uSeason.y*0.2,40.0,0.0,0.0)+em;
      col=applyFog(col,vW);
      gl_FragColor=vec4(col,1.0);
      ${GLSL.logFmain}
    }`;
  const propVS = VHEAD() + GLSL.season + /* glsl */`
    attribute vec4 aColor; attribute vec4 aInst; attribute vec4 aInst2;      // aInst: x, z, yaw, scale · aInst2: fixed level (or -1e4), hash, glow kind, y offset
    uniform float uHutGlow;
    varying vec3 vW; varying vec3 vN; varying vec4 vC; varying vec4 vI; varying vec2 vUv;
    void main(){
      vec2 p=aInst.xy; float elev=aInst2.x>-9000.0 ? aInst2.x : heightRaw(p)+lavaThick(p);
      float ca=cos(aInst.z), sa=sin(aInst.z);
      vec3 l=vec3(ca*position.x+sa*position.z, position.y, -sa*position.x+ca*position.z)*aInst.w;
      if(aInst2.x>-9000.0) l.y+=sin(uTime*1.3+aInst2.y*20.0)*0.07+sin(uTime*23.0)*uWind.w*0.2;
      vec3 wp=vec3(p.x,elev*uExag+aInst2.w,p.y)+l; vW=wp;
      vN=vec3(ca*normal.x+sa*normal.z, normal.y, -sa*normal.x+ca*normal.z); vC=aColor; vUv=vec2(0.0);
      vec4 nt=normTexL(p);
      vI=vec4(aInst2.x>-9000.0 ? 0.0 : snowCover(p,elev,vec3(0.0,1.0,0.0),nt.a,0.5), aInst2.y, aInst2.z>0.5 ? uHutGlow : 1.0, 1.0);
      gl_Position=projectionMatrix*viewMatrix*vec4(curved(wp),1.0);
      ${GLSL.logVmain}
    }`;
  Objects.propU = { uHutGlow: { value: 0 } };
  const prop = (geo, inst) => {
    const n = inst.length, a = new Float32Array(n * 4), b = new Float32Array(n * 4);
    inst.forEach((it, i) => { a.set([it.x, it.z, it.yaw || 0, it.s || 1], i * 4); b.set([it.level === undefined ? -1e4 : it.level, it.h === undefined ? rnd() : it.h, it.glow || 0, it.yo || 0], i * 4); });
    const ia = new THREE.InstancedBufferAttribute(a, 4); ia.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aInst', ia); geo.setAttribute('aInst2', new THREE.InstancedBufferAttribute(b, 4)); geo.instanceCount = n;
    return add(new THREE.Mesh(geo, new THREE.ShaderMaterial({ vertexShader: propVS, fragmentShader: propFS, uniforms: mkU(Objects.propU) })), World.gObj);
  };
  const rs = mulberry32(CONFIG.seed + 21), rr = (a, b) => a + rs() * (b - a);

  // Chūreitō pagoda, facing the summit
  const pg = km(G.pagoda); prop(pagodaGeo(), [{ x: pg[0], z: pg[1], yaw: Math.atan2(pg[0], pg[1]), s: 1, h: 0.37, yo: 0.3 }]);
  Objects.pagoda = pg;
  // thatched-roof village (Saiko Iyashi-no-Sato)
  const vg = km(G.village), vil = [];
  for (let i = 0; i < 22; i++) { const r = Math.floor(i / 6), c = i % 6; vil.push({ x: vg[0] + (c - 2.5) * 34 + rr(-6, 6) + r * 9, z: vg[1] + (r - 1.5) * 38 + rr(-6, 6), yaw: rr(-0.25, 0.25) + (i % 3 === 0 ? 1.57 : 0), s: rr(0.85, 1.15) }); }
  prop(thatchGeo(), vil);
  // mountain huts along the trails
  const huts = []; Objects.hutPos = [];
  World.trails.forEach((tr, ti) => { const n = tr.def.huts, p = [0, 0];
    for (let i = 0; i < n; i++) { const s = tr.total * (0.04 + 0.93 * (i + 0.5) / n); trailPoint(tr, s, p); const az = Math.atan2(p[0], -p[1]);
      const ox = Math.cos(az) * 16 * (i % 2 ? 1 : -1), oz = Math.sin(az) * 16 * (i % 2 ? 1 : -1);
      huts.push({ x: p[0] + ox, z: p[1] + oz, yaw: -az, s: rr(0.75, 1.05), glow: 1, yo: 0.4 }); Objects.hutPos.push([p[0] + ox, p[1] + oz, ti]); } });
  prop(hutGeo(), huts);
  // boats on Lake Kawaguchi (and a couple on Yamanaka)
  Objects.boatDef = [];
  [[1, 5], [0, 2]].forEach(lk => { const l = G.lakes[lk[0]]; for (let i = 0; i < lk[1]; i++) Objects.boatDef.push({ lake: l, t: rs(), ph: rs() * 6.28, rad: rr(0.25, 0.7), speed: rr(1.2, 3.2) * (rs() < 0.5 ? -1 : 1) }); });
  Objects.boats = prop(boatGeo(), Objects.boatDef.map(b => ({ x: 0, z: 0, level: b.lake.level, s: 1.25 })));

  /* ---- town houses: GPU-placed on a camera-centred grid wherever the urban mask says so ---- */
  const hg = houseGeo(), n = Q.bld; hg.setAttribute('aCell', gridAttr(n)); hg.instanceCount = n * n;
  const cell = 27, hr = n * cell / 2;
  add(new THREE.Mesh(hg, new THREE.ShaderMaterial({ fragmentShader: propFS, uniforms: mkU({ uGrid: { value: V4(cell, 0, hr, 3) } }),
    vertexShader: VHEAD() + GLSL.season + GLSL.grid + /* glsl */`
      attribute vec4 aColor;
      varying vec3 vW; varying vec3 vN; varying vec4 vC; varying vec4 vI; varying vec2 vUv;
      void main(){
        vec4 rnd; vec2 p=cellPos(rnd);
        vec4 m1=textureLod(tM1,clamp(p/(2.0*uMap.y)+0.5,0.0,1.0),0.0);
        float elev=heightRaw(p); vec3 base=vec3(p.x,(elev+lavaThick(p))*uExag,p.y);
        float d=distance(base,uCamPos); float fade=smoothstep(uGrid.z,uGrid.z*0.88,d);
        float road=textureLod(tRoad,p/(2.0*${World.roadHalf.toFixed(1)})+0.5,0.0).r;
        vec4 lv=textureLod(tLava,p/40960.0+0.5,0.0)*uDamage;
        if(rnd.z>smoothstep(0.2,0.7,m1.r)*0.9 || fade<=0.0 || road>0.4 || elev<1.0 || lv.g>0.03){ gl_Position=vec4(2.0,2.0,2.0,1.0); vLogZ=1.0; return; }
        float big=step(0.9,rnd.w)*smoothstep(0.6,0.95,m1.r);
        vec3 sz=vec3(7.0+7.0*rnd.x+10.0*big, 3.0+3.2*fract(rnd.w*9.0)+9.0*big, 6.0+5.0*rnd.y+6.0*big);
        float a=floor(rnd.x*4.0)*1.5708+textureLod(tDetail,p/2900.0,0.0).b*3.0; float ca=cos(a), sa=sin(a);
        vec3 lp=position*sz; if(position.y>1.01) lp.y=sz.y+(position.y-1.0)*min(sz.z,sz.x)*0.9*(1.0-big*0.8);
        vec3 l=vec3(ca*lp.x+sa*lp.z, lp.y*fade, -sa*lp.x+ca*lp.z);
        vec3 wp=base+l; vW=wp; vN=vec3(ca*normal.x+sa*normal.z, normal.y, -sa*normal.x+ca*normal.z);
        float hh=fract(rnd.y*13.3);
        vec3 wall=mix(mix(vec3(0.55,0.53,0.48),vec3(0.36,0.30,0.24),step(0.5,hh)),vec3(0.42,0.44,0.46),step(0.8,hh));
        vec3 roof=mix(mix(vec3(0.10,0.105,0.12),vec3(0.16,0.10,0.08),step(0.55,fract(hh*3.7))),vec3(0.10,0.14,0.2),step(0.85,fract(hh*5.1)));
        vC=vec4(aColor.a>1.5&&aColor.a<2.5 ? roof : wall, aColor.a);
        vUv=uv*vec2(sz.x,sz.y);
        vec4 nt=normTexL(p);
        vI=vec4(snowCover(p,elev,vec3(0.0,1.0,0.0),nt.a,0.5), rnd.x, 1.0, sz.z/sz.x);
        if(aColor.a>3.5) vUv.x=uv.x*sz.z, vI.w=1.0/0.72;
        else if(aColor.a>2.5) vI.w=1.0;
        gl_Position=projectionMatrix*viewMatrix*vec4(curved(wp),1.0);
        ${GLSL.logVmain}
      }` })), World.gObj);

  /* ---- light points: towns, street-lit roads, huts, pagoda, village ---- */
  const LP = [], LD = [];                                 // position (x, yOff, z), data (threshold, kind, size, phase)
  const budget = Math.round(15000 * Math.min(Q.part, 1.4)), tot = G.towns.reduce((s, t) => s + t.d * t.r * t.r, 0);
  G.towns.forEach(t => { const cnt = Math.round(budget * t.d * t.r * t.r / tot * (t.r > 10 ? 0.35 : 1)); let made = 0, tries = 0;
    while (made < cnt && tries < cnt * 12) { tries++; const a = rs() * 6.2832, r = Math.sqrt(-2 * Math.log(1 - rs() * 0.999)) * t.r * 700, x = t.p[0] * 1e3 + Math.cos(a) * r, z = t.p[1] * 1e3 + Math.sin(a) * r;
      if (Math.abs(x) > 81000 || Math.abs(z) > 81000 || maskAt(x, z, 0) < 0.25 + rs() * 0.5 || groundRaw(x, z) < 1) continue;
      LP.push(x, 4 + rs() * 8, z); LD.push(0.12 + 0.8 * rs(), rs() < 0.12 ? 4 : 0, 5 + rs() * 7, rs() * 6.28); made++; } });
  World.roads.forEach(rd => { if (!rd.major) return; let acc = 0; for (let i = 1; i < rd.pts.length; i++) { const a = rd.pts[i - 1], b = rd.pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); acc += l;
      while (acc > 85) { acc -= 85; const f = 1 - acc / l, x = lerp(a[0], b[0], sat(f)), z = lerp(a[1], b[1], sat(f)); if (groundRaw(x, z) > 1 && maskAt(x, z, 0) + 0.25 > rs() * 0.9) { LP.push(x, 7, z); LD.push(0.1 + 0.25 * rs(), 1, 6, rs() * 6.28); } } } });
  Objects.hutPos.forEach(h => { for (let k = 0; k < 3; k++) { LP.push(h[0] + rr(-6, 6), 2.2, h[1] + rr(-6, 6)); LD.push(0.05, 2, 5, rs() * 6.28); } });
  for (let k = 0; k < 10; k++) { LP.push(pg[0] + rr(-22, 22), 1.5 + (k < 4 ? k * 4.2 : 0), pg[1] + rr(-22, 22)); LD.push(0.3, 0, 4, rs() * 6.28); }
  vil.forEach(v => { LP.push(v.x + 3, 1.6, v.z + 4); LD.push(0.25, 0, 3.5, rs() * 6.28); });
  const lightVS = GLSL.defs + GLSL.common + GLSL.uniforms + GLSL.terrain + GLSL.sky + GLSL.light + GLSL.fog + GLSL.logV + /* glsl */`
    attribute vec4 aDat; uniform vec4 uLp;              // x: px per radian·metre factor, y: climbing-season glow, z: headlamp on, w: pixel ratio
    varying vec4 vCol;
    void main(){
      vec3 wp=vec3(position.x,(heightRaw(position.xz)+lavaThick(position.xz))*uExag+position.y,position.z);
      float kind=aDat.y;
      float on=kind<1.5||kind>3.5 ? smoothstep(0.0,0.05,uLights-aDat.x) : (kind<2.5 ? uLp.y : uLp.z);
      float d=distance(wp,uCamPos);
      float px=aDat.z*uLp.x/max(d,1.0); float sz=clamp(px,1.6*uLp.w,7.0*uLp.w);
      float flux=min(px*px/(sz*sz),1.0);
      vec3 c=kind<0.5 ? mix(${glv(C.townLight)},vec3(1.0,0.9,0.75),fract(aDat.w*3.1)) : (kind<1.5 ? ${glv(C.roadLight)} : (kind<2.5 ? ${glv(C.lampLight)} : (kind<3.5 ? vec3(0.85,0.93,1.0) : vec3(0.75,0.9,1.0))));
      float tw=0.85+0.15*sin(uTime*(2.0+fract(aDat.w)*3.0)+aDat.w*10.0);
      vec3 ins; vec3 T=fogTrans(wp,ins);
      vCol=vec4(c*T*on*tw*mix(1.0,flux,0.82)*(kind>2.5&&kind<3.5 ? 1.5 : 0.9),on);
      vec4 lv=textureLod(tLava,position.xz/40960.0+0.5,0.0)*uDamage; if(lv.g>0.03) vCol=vec4(0.0);
      gl_Position=projectionMatrix*viewMatrix*vec4(curved(wp),1.0);
      gl_PointSize=sz*(on>0.01?1.0:0.0);
      ${GLSL.logVmain}
    }`;
  const lightFS = GLSL.common + GLSL.uniforms + GLSL.logF + `varying vec4 vCol;
    void main(){ if(vCol.a<0.01) discard; vec2 q=gl_PointCoord-0.5; float r=length(q)*2.0; float a=smoothstep(1.0,0.0,r); a=a*a*0.6+smoothstep(0.45,0.0,r)*0.9; gl_FragColor=vec4(vCol.rgb*a,1.0); ${GLSL.logFmain} }`;
  Objects.lightU = { uLp: { value: V4(1000, 0, 0, 1) } };
  const mkPoints = (pos, dat, dyn) => { const g = new THREE.BufferGeometry(); const pa = new THREE.BufferAttribute(pos, 3); if (dyn) pa.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', pa); g.setAttribute('aDat', new THREE.BufferAttribute(dat, 4));
    return add(new THREE.Points(g, new THREE.ShaderMaterial({ vertexShader: lightVS, fragmentShader: lightFS, uniforms: mkU(Objects.lightU), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })), World.gLights, 5); };
  Objects.lights = mkPoints(new Float32Array(LP), new Float32Array(LD), false);
  // climbers' headlamps: a slow chain zig-zagging up the Yoshida and Fujinomiya trails toward the summit for sunrise
  const NL = Math.round(300 * Math.min(Q.part, 1.5)), hp = new Float32Array(NL * 3), hd = new Float32Array(NL * 4); Objects.lampDef = [];
  for (let i = 0; i < NL; i++) { const ti = rs() < 0.68 ? 0 : (rs() < 0.6 ? 1 : 2), grp = Math.floor(rs() * 26) / 26; Objects.lampDef.push({ tr: ti, s: (grp + rs() * 0.03) % 1, sp: rr(0.5, 0.72), off: rr(-2.5, 2.5) }); hd.set([0, 3, 2.6, rs() * 6.28], i * 4); }
  Objects.lamps = mkPoints(hp, hd, true);

  /* ---- birds: three small flocks circling in the morning ---- */
  const bg = new THREE.InstancedBufferGeometry();
  bg.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0.35, -1, 0, -0.1, 0, 0, -0.25, 0, 0, 0.35, 0, 0, -0.25, 1, 0, -0.1]), 3));
  const NB = 42, bd = new Float32Array(NB * 4); for (let i = 0; i < NB; i++) bd.set([i % 3, rr(40, 190), rr(25, 150), rs() * 6.28], i * 4);
  bg.setAttribute('aBird', new THREE.InstancedBufferAttribute(bd, 4)); bg.instanceCount = NB;
  const sh = PRESETS[0].get().pos, sj = PRESETS[2].get().pos;
  Objects.birdU = { uFlock: { value: [V3(sh.x - 260, sh.y + 30, sh.z + 620), V3(pg[0] - 260, groundRaw(pg[0], pg[1]) + 40, pg[1] + 420), V3(sj.x + 380, sj.y + 30, sj.z + 420)] }, uBird: { value: 0 } };
  Objects.birds = add(new THREE.Mesh(bg, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: mkU(Objects.birdU),
    vertexShader: VHEAD() + /* glsl */`
      attribute vec4 aBird; uniform vec3 uFlock[3]; uniform float uBird; varying vec3 vW;
      void main(){
        vec3 c=uFlock[int(aBird.x)]; float w=(0.10+0.06*fract(aBird.w*3.3))*(fract(aBird.w*7.0)>0.5?1.0:-1.0);
        float th=uTime*w*(60.0/aBird.y)+aBird.w;
        vec3 ctr=c+vec3(cos(th)*aBird.y, aBird.z+12.0*sin(uTime*0.21+aBird.w*5.0), sin(th)*aBird.y*0.8);
        vec2 fw=normalize(vec2(-sin(th),cos(th)*0.8))*sign(w);
        float flap=sin(uTime*(7.0+3.0*fract(aBird.w*2.0))+aBird.w*9.0)*step(0.25,fract(uTime*0.13+aBird.w));
        vec3 lp=position*1.5*uBird; lp.y+=abs(position.x)*(0.25+0.55*flap)*1.5*uBird;
        vec3 wp=ctr+vec3(fw.y*lp.x+fw.x*lp.z, lp.y, -fw.x*lp.x+fw.y*lp.z); vW=wp;
        gl_Position=projectionMatrix*viewMatrix*vec4(curved(wp),1.0);
        ${GLSL.logVmain}
      }`,
    fragmentShader: FHEAD() + `varying vec3 vW; void main(){ if(vW.y<uClipY) discard; vec3 col=vec3(0.03,0.03,0.035)*(skyAmbient(vec3(0.0,1.0,0.0))+keyLightAt(vW)*0.4); col=applyFog(col,vW); gl_FragColor=vec4(col,1.0); ${GLSL.logFmain} }` })), World.gDeco);
}

const _lp = [0, 0];
/** per-frame object animation: headlamps climbing, boats cruising */
function updateObjects(dt) {
  if (!Objects.lamps) return;
  const pa = Objects.lamps.geometry.attributes.position, arr = pa.array;
  const speed = 1 + (S.playing ? Math.min(CONFIG.time.speeds[S.speedIdx].h * 3600 / 40, 60) : 0);
  Objects.lampT = (Objects.lampT || 0) + dt * speed;
  Objects.lampDef.forEach((L, i) => { const tr = World.trails[L.tr], s = ((L.s + Objects.lampT * L.sp / tr.total) % 1) * tr.total * 0.985;
    trailPoint(tr, s, _lp); arr[i * 3] = _lp[0] + L.off; arr[i * 3 + 1] = 1.6; arr[i * 3 + 2] = _lp[1] + L.off * 0.6; });
  pa.needsUpdate = true;
  const ba = Objects.boats.geometry.attributes.aInst, b = ba.array;
  Objects.boatDef.forEach((d, i) => { d.t += dt * d.speed / 2600; const l = d.lake, ax = l.a[0] * 1e3, az = l.a[1] * 1e3, bx = l.b[0] * 1e3, bz = l.b[1] * 1e3;
    const u = 0.5 + 0.42 * Math.sin(d.t * 6.2832 + d.ph), v = Math.cos(d.t * 6.2832 + d.ph) * l.r * 1e3 * d.rad * 0.7;
    const dx = bx - ax, dz = bz - az, ln = Math.hypot(dx, dz), nx = -dz / ln, nz = dx / ln;
    const x = ax + dx * u + nx * v, z = az + dz * u + nz * v, px = b[i * 4], pz = b[i * 4 + 1];
    if (px !== 0 || pz !== 0) { const hx = x - px, hz = z - pz; if (hx * hx + hz * hz > 1e-8) b[i * 4 + 2] = Math.atan2(hx, hz); }
    b[i * 4] = x; b[i * 4 + 1] = z; });
  ba.needsUpdate = true;
}
function updateObjectsForView(cam, E) {
  if (!Objects.lights) return;
  const m = E.month, season = smooth(5.95, 6.1, m) * smooth(8.45, 8.3, m);            // climbing season: July – early September
  const lampsOn = S.toggles.climbers ? season * E.v.night * (E.time > 19.5 || E.time < 5.6 ? 1 : 0) : 0;
  const u = Objects.lightU.uLp.value;
  u.set(Post.h / (2 * Math.tan(cam.fov * DEG / 2)), season * E.v.lights, lampsOn, Math.max(1, (R.pxScale || 1) * 0.85));
  Objects.lamps.visible = lampsOn > 0.01; Objects.lights.visible = E.v.lights > 0.02;
  Objects.propU.uHutGlow.value = season;
  const t = E.time; Objects.birdU.uBird.value = smooth(4.8, 5.6, t) * smooth(10.5, 9.0, t) * (1 - S.W.rain) * (1 - Eruption.env.ashFall);
  Objects.birds.visible = Objects.birdU.uBird.value > 0.01;
}
