// ───────────────────────────────────────────────────────────────────────────
// 33 · Destructible buildings
//
// A cut is a plane. Each building keeps up to two settled planes and one live one
// in a small float texture (5 texels per building):
//   0, 1  settled cuts   — everything above either plane is gone
//   2     the live cut   — above it is the piece now sliding away
//   3     xyz slide offset of that piece, w heat of the fresh edge
//   4     x how far the fallen piece has crumbled
// The façade shader draws every building twice (stump + sliding top) and discards
// by these planes; props and signs read the same texels and share their building's
// fate. Nothing is re-meshed, so a cut costs one texture upload.
// ───────────────────────────────────────────────────────────────────────────
const NB = facades.length, BD = new Float32Array(NB * 5 * 4);
const BT = new THREE.DataTexture(BD, 5, NB, THREE.RGBAFormat, THREE.FloatType);
BT.minFilter = BT.magFilter = THREE.NearestFilter; BT.generateMipmaps = false; U.tB.value = BT;
function bSet(i, k, x, y, z, w) { const o = (i * 5 + k) * 4; BD[o] = x; BD[o + 1] = y; BD[o + 2] = z; BD[o + 3] = w; BT.needsUpdate = true; }
const bPlane = (i, k, p) => p ? bSet(i, k, p[0], p[1], p[2], p[3]) : bSet(i, k, 0, 1, 0, 1e6);
const CUTS = [], RUIN = { n: 0 };
function restoreAll() {                                    // ZERO puts every building back and sweeps the street
  CUTS.length = 0; RUIN.n = 0; DEBRIS.clear(); DUST.clear();
  for (const f of facades) { f.p1 = f.p2 = f.cut = null; for (let k = 0; k < 3; k++) bPlane(f.i, k, null); bSet(f.i, 3, 0, 0, 0, 0); bSet(f.i, 4, 0, 0, 0, 0); }
}

// ── rubble (instanced boxes on ballistic arcs, solved in the vertex shader) and dust ──
const debMat = mat(GLSL_NOISE + /* glsl */`
in vec4 aO; in vec4 aV;            // origin + birth time · velocity + size
out vec3 vCol; out float vId; out float vAge;
mat3 rot(vec3 a,float t){float c=cos(t),s=sin(t),o=1.-c;
  return mat3(o*a.x*a.x+c,o*a.x*a.y+a.z*s,o*a.z*a.x-a.y*s,o*a.x*a.y-a.z*s,o*a.y*a.y+c,o*a.y*a.z+a.x*s,o*a.z*a.x+a.y*s,o*a.y*a.z-a.x*s,o*a.z*a.z+c);}
void main(){
  float sd=float(gl_InstanceID),t=uTime-aO.w,life=5.+2.5*h11(sd*.37);
  if(t<0.||t>life||aV.w<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}
  const float g=22.;float sz=aV.w,hy=sz*.3;
  float tb=(aV.y+sqrt(max(aV.y*aV.y+2.*g*max(aO.y-hy,0.),0.)))/g,ts=t;        // first time it meets the road
  vec3 p;
  if(t<tb)p=aO.xyz+aV.xyz*t-vec3(0.,.5*g*t*t,0.);
  else{                                                   // one dead bounce, then it lies there
    vec3 pb=vec3(aO.x+aV.x*tb,hy,aO.z+aV.z*tb),v2=vec3(aV.x*.4,(g*tb-aV.y)*.28,aV.z*.4);
    float t2=min(t-tb,2.*v2.y/g);ts=tb+t2;
    p=pb+v2*t2-vec3(0.,.5*g*t2*t2,0.);
  }
  vec3 ax=normalize(vec3(h11(sd*1.3)-.5,h11(sd*2.1)-.5,h11(sd*3.7)-.5)+1e-3);
  mat3 R=rot(ax,ts*(2.+7.*h11(sd*.71)));
  vec3 lp=R*(position*vec3(1.,.6,.8))*sz*(1.-smoothstep(life-.9,life,t));
  vW=p+lp;vN=R*normal;vAge=t;vId=h11(sd*.913+.2);
  vCol=vec3(.05,.048,.046)*(.5+h11(sd*5.1));
  gl_Position=proj(vW);vCw=gl_Position.w;
}`, /* glsl */`
in vec3 vCol; in float vId; in float vAge;
void main(){
  vec3 N=normalize(vN),V=normalize(uEye-vW);
  vec3 col=lights(vW,N,V,vCol,.75,0.,1.);
  col+=(.5+.5*cos(6.28318*(vId+vAge*.7+vec3(0.,.33,.67))))*exp(-vAge*4.)*1.1;      // still hot from the cut
  oC=vec4(fog(col,vW),0.);oA=aux(N,.3+.5*cel(N),vId);
}`);
const dustMat = mat(GLSL_NOISE + RAIN_COMMON + /* glsl */`
in vec4 aO; in vec4 aV; out vec2 vQ; out vec4 vCol;
void main(){
  float sd=float(gl_InstanceID),t=uTime-aO.w,life=2.4+1.*h11(sd*.57);
  if(t<0.||t>life||aV.w<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}
  vec3 c=aO.xyz+aV.xyz*(1.-exp(-t*1.4))/1.4+vec3(0.,.35*t,0.);
  float sz=aV.w*(.5+.9*sqrt(t));
  vec3 rt=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),up=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
  vW=c+(rt*(uv.x-.5)+up*(uv.y-.5))*sz*2.;vN=vec3(0.,1.,0.);vQ=uv;
  float k=smoothstep(0.,.25,t)*(1.-smoothstep(life*.45,life,t));
  vCol=vec4((min(gather(c)*.006,vec3(.22))+vec3(.004,.005,.006))*k*(1.-inkAt(c)),k);       // dust is lit by whatever neon it drifts through
  gl_Position=proj(vW);vCw=gl_Position.w;
}`, /* glsl */`
in vec2 vQ; in vec4 vCol;
void main(){
  float r=length(vQ-.5)*2.,n=fbm(vQ*3.+vCol.a*2.+vW.xz*.3);
  float a=(1.-smoothstep(.15,1.,r))*n*1.6;
  float st=step(.74,h21(floor(gl_FragCoord.xy*.5)))*a*vCol.a;             // on paper: a stipple of pencil dust
  oC=vec4(vCol.rgb*a*fogTr(vW),st*.3);oA=vec4(0.);
}`, {}, { ...BLEND_ADD, side: THREE.DoubleSide });
function spawner(count, geo, material, order) {            // a ring buffer of particles, written a few at a time
  const o = new Float32Array(count * 4), v = new Float32Array(count * 4);
  const ao = new THREE.InstancedBufferAttribute(o, 4), av = new THREE.InstancedBufferAttribute(v, 4);
  ao.setUsage(THREE.DynamicDrawUsage); av.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('aO', ao); geo.setAttribute('aV', av);
  const mesh = new THREE.InstancedMesh(geo, material, count); mesh.frustumCulled = false; mesh.renderOrder = order; scene.add(mesh);
  let i = 0;
  return { mesh, clear() { v.fill(0); av.needsUpdate = true; }, emit(x, y, z, vx, vy, vz, size) {
    const k = i * 4; o[k] = x; o[k + 1] = y; o[k + 2] = z; o[k + 3] = U.uTime.value; v[k] = vx; v[k + 1] = vy; v[k + 2] = vz; v[k + 3] = size;
    i = (i + 1) % count; ao.needsUpdate = av.needsUpdate = true;
  } };
}
const DEBRIS = spawner(640, new THREE.BoxGeometry(1, 1, 1), debMat, 0), DUST = spawner(140, new THREE.PlaneGeometry(1, 1), dustMat, 7);
DUST.mesh.layers.set(L_NOREFL);
function rubble(x, y, z, n, spread, power, size) {
  for (let k = 0; k < n; k++) {
    const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * spread, sp = (0.35 + Math.random()) * power;
    DEBRIS.emit(x + Math.cos(a) * r, y + Math.random() * 2.5, z + Math.sin(a) * r, Math.cos(a) * sp * 0.55, sp * (0.5 + Math.random() * 0.8), Math.sin(a) * sp * 0.55, size * (0.35 + Math.random() * 1.3));
  }
}
function dustCloud(x, y, z, n, spread, size) {
  for (let k = 0; k < n; k++) {
    const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * spread;
    DUST.emit(x + Math.cos(a) * r, y + Math.random() * 2, z + Math.sin(a) * r, Math.cos(a) * (2 + Math.random() * 4), 0.4 + Math.random() * 1.6, Math.sin(a) * (2 + Math.random() * 4), size * (0.6 + Math.random()));
  }
}

// ── cutting ──
const planeY = (p, x, z) => p ? (p[3] - p[0] * x - p[2] * z) / p[1] : 1e6;       // height of a cut plane above a ground point
const _ca = new THREE.Vector3(), _cb = new THREE.Vector3(), _cc = new THREE.Vector3(), _cn = new THREE.Vector3();
// The wound drawn on screen is a line; seen from the lens that line is a plane edge-on.
// The nearest buildings the plane passes through, in front of the lens, are cut along it,
// and their tops slide off along the line itself, toward its low end — the picture's two
// halves sliding apart, but in the world.
const CORNERS = f => [[f.x0, f.zb], [f.x1, f.zb], [f.x0, f.zf], [f.x1, f.zf]];
function severWorld(ux, uy, ang, sgn = 1) {
  const nx = ux * 2 - 1, ny = uy * 2 - 1;
  _ca.set(nx, ny, -0.5).unproject(camera); _cb.set(nx, ny, 0.9).unproject(camera);
  _cc.set(nx + Math.cos(ang) / camera.aspect * 0.6, ny + Math.sin(ang) * 0.6, -0.5).unproject(camera);
  const lx = _cc.x - _ca.x, ly = _cc.y - _ca.y, lz = _cc.z - _ca.z, ll = Math.hypot(lx, ly, lz) || 1;
  const s = ly / ll < -0.04 ? 1 : ly / ll > 0.04 ? -1 : sgn, dir = [lx / ll * s, ly / ll * s, lz / ll * s];
  _cn.subVectors(_cb, _ca).cross(_cc.sub(_ca)).normalize(); if (_cn.y < 0) _cn.negate();
  if (_cn.y < 0.25) return 0;                              // too steep: nothing would be left standing on it
  const P = [_cn.x, _cn.y, _cn.z, _cn.dot(_ca)], cand = [];
  for (const f of facades) {
    const dist = Math.hypot(f.x - HS.x, f.z - HS.z);
    if (f.cut || dist > 115) continue;
    _cb.set(f.x, Math.min(f.h * 0.5, 12), f.z).project(camera);
    if (Math.abs(_cb.x) > 1.35 || _cb.z > 1 || _cb.z < -1) continue;          // off to the side, behind, or clipped away
    const cy = planeY(P, f.x, f.z);
    if (cy < 2.2) continue;                                // the blade passes under it, or would raze it at the kerb
    let takes = false, u1 = true, u2 = true;
    for (const [x, z] of CORNERS(f)) {
      const y = planeY(P, x, z), y1 = planeY(f.p1, x, z), y2 = planeY(f.p2, x, z);
      if (y < Math.min(f.h, y1, y2) - 0.6) takes = true; if (y > y1 + 0.01) u1 = false; if (y > y2 + 0.01) u2 = false;
    }
    if (!takes || (f.p1 && f.p2 && !u1 && !u2)) continue;  // passes over what is left — or it already carries two cuts and would need a third
    cand.push({ f, dist, cy });
  }
  cand.sort((a, b) => a.dist - b.dist);
  const n = Math.min(cand.length, 7);                      // one stroke takes the seven nearest
  for (let k = 0; k < n; k++) startCut(cand[k].f, P, cand[k].cy, dir);
  return n;
}
function startCut(f, P, cy, dir) {
  const hl = Math.hypot(dir[0], dir[2]) || 1;
  f.cut = { P, t: 0, d: dir, v: 1.6, acc: 9.8 * Math.max(Math.abs(dir[1]), 0.26) * 1.3, off: [0, 0, 0], vy: 0, phase: 0, cy, dis: 0,
    reach: 0.5 * (Math.abs(dir[0] / hl) * f.sx + Math.abs(dir[2] / hl) * f.sz) + 1.5 };
  CUTS.push(f); bPlane(f.i, 2, P); bSet(f.i, 3, 0, 0, 0, 1); bSet(f.i, 4, 0, 0, 0, 0);
  for (let k = 0; k < 7; k++) {                            // chips fly off the cut line
    const u = Math.random(), e = Math.floor(Math.random() * 4);
    const x = e < 2 ? lerp(f.x0, f.x1, u) : (e === 2 ? f.x0 : f.x1), z = e < 2 ? (e ? f.zf : f.zb) : lerp(f.zb, f.zf, u), y = planeY(P, x, z);
    if (y > 0.2 && y < f.h) rubble(x, y, z, 2, 0.3, 5, 0.14);
  }
}
function crash(f, c) {                                     // the sliced top reaches the street
  const x = f.x + c.off[0], z = f.z + c.off[2], big = clamp(Math.sqrt(f.sx * f.sz) / 16, 0.6, 1.6);
  rubble(x, 0.3, z, Math.round(40 * big), Math.min(f.sx, f.sz) * 0.5, 12 * big, 0.34);
  dustCloud(x, 0.4, z, Math.round(6 * big), Math.min(f.sx, f.sz) * 0.4, 1.7 * big);
  const near = clamp(1.5 - Math.hypot(x - HS.x, z - HS.z) / 55, 0.15, 1);
  FX.shake = Math.max(FX.shake, near * big); S.kick.v += 2.2 * near; MS.glitch = Math.max(MS.glitch, 0.6 * near); RUIN.n++;
  AUDIO.fx('crash', near);
}
function destroyTick(dt) {                                 // dt is world time: it stops with the rain
  for (let i = CUTS.length - 1; i >= 0; i--) {
    const f = CUTS[i], c = f.cut, o = c.off;
    c.t += dt;
    if (c.phase === 0) {                                   // slide along the cut until it clears its base
      c.v += c.acc * dt; o[0] += c.d[0] * c.v * dt; o[1] += c.d[1] * c.v * dt; o[2] += c.d[2] * c.v * dt;
      if (Math.hypot(o[0], o[2]) > c.reach || c.t > 2.6) { c.phase = 1; c.vy = c.d[1] * c.v; }
    } else {                                               // then fall; once down, crumble
      const k = c.phase === 1 ? 1 : 0.2;
      if (c.phase === 1) c.vy -= 24 * dt; else c.vy = -3.5;
      o[0] += c.d[0] * c.v * dt * k; o[2] += c.d[2] * c.v * dt * k; o[1] += c.vy * dt;
      if (c.phase === 1 && -o[1] > c.cy * 0.85) { c.phase = 2; crash(f, c); }
      if (c.phase === 2) c.dis = Math.min(1, c.dis + dt * 0.85);
    }
    bSet(f.i, 3, o[0], o[1], o[2], Math.exp(-c.t * 0.8)); bSet(f.i, 4, c.dis, 0, 0, 0);
    if (c.dis >= 1) {                                      // settle. A stump keeps two planes: the new one replaces any it lies wholly under
      const P = c.P, cs = CORNERS(f), under = q => !!q && cs.every(([x, z]) => planeY(P, x, z) <= planeY(q, x, z) + 0.01);
      const u1 = under(f.p1), u2 = under(f.p2);
      if (u1 && u2) { f.p1 = P; f.p2 = null; } else if (u1 || !f.p1) f.p1 = P; else f.p2 = P;
      bPlane(f.i, 0, f.p1); bPlane(f.i, 1, f.p2); bPlane(f.i, 2, null); bSet(f.i, 3, 0, 0, 0, 0); bSet(f.i, 4, 0, 0, 0, 0);
      f.cut = null; CUTS.splice(i, 1);
    }
  }
}
restoreAll();
