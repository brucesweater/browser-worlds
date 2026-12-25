/* ============================== 7. SHADOWS ==============================
   Terrain: the heightfield is ray-marched toward the sun / moon into two shadow textures (cone + region),
   including earth curvature, so Fuji throws its enormous shadow across lakes, foothills and cloud tops.
   Stored per texel: soft shadow at ground level + the height above ground where light returns.
   Objects (trees, huts, buildings, boats): cascaded shadow maps around the camera. */
const Shadows = { mat: null, csm: null, cams: [], radii: [70, 300, 1250], size: 0 };

function buildShadows(Q) {
  if (!Shadows.mat) {
    Shadows.mat = fsMat(GLSL.defs + GLSL.common + GLSL.uniforms + GLSL.terrain + /* glsl */`
      varying vec2 vUv; uniform float uExt,uT0,uGrow; uniform vec3 uL; uniform int uN;
      void main(){
        vec2 xz=(vUv-0.5)*2.0*uExt;
        float h0=heightRaw(xz)*uExag;
        float hl=max(length(uL.xz),1e-4); vec2 dh=uL.xz/hl; float tanA=uL.y/hl;
        float res=1.0, hc=0.0, t=uT0, c=abs(uCurv), top=${(CONFIG.world.summit + 50).toFixed(1)}*uExag;
        for(int i=0;i<uN;i++){
          float ray=h0+t*tanA;
          if(ray+t*t*c>top) break;                               // above everything: lit
          float hp=heightRaw(xz+dh*t)*uExag-t*t*c;                 // distant terrain sinks with earth curvature
          res=min(res,0.5+55.0*(ray-hp)/t);                        // soft penumbra from angular clearance
          hc=max(hc,hp-ray);
          t*=uGrow;
        }
        gl_FragColor=vec4(sat(res),max(hc,0.0),0.0,1.0);
      }`, mkU({ uExt: { value: 1 }, uT0: { value: 20 }, uGrow: { value: 1.2 }, uL: { value: V3(0, 1, 0) }, uN: { value: 40 } }));
  }
  // cascaded shadow map atlas (3 slots side by side)
  if (Shadows.csm) { Shadows.csm.depthTexture.dispose(); Shadows.csm.dispose(); Shadows.csm = null; }
  Shadows.size = Q.csm > 0 ? Q.csmSize : 0;
  if (Q.csm > 0) {
    const rt = makeRT(Q.csmSize * 3, Q.csmSize, { depth: true, min: THREE.NearestFilter, mag: THREE.NearestFilter });
    const dt = new THREE.DepthTexture(Q.csmSize * 3, Q.csmSize); dt.type = THREE.UnsignedIntType; dt.minFilter = dt.magFilter = THREE.NearestFilter; rt.depthTexture = dt;
    Shadows.csm = rt; U.tCsm.value = dt; U.uCsm.value.y = 1 / Q.csmSize;
    if (!Shadows.cams.length) for (let i = 0; i < 3; i++) Shadows.cams.push(new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1));
  } else { U.tCsm.value = World.white; U.uCsm.value.x = 0; }
}
function envShadowTargets(E, Q) {
  if (E.shN && E.shSize === Q.shTex) return;
  if (E.shN) { E.shN.dispose(); E.shF.dispose(); }
  E.shN = makeRT(Q.shTex, Q.shTex, HF()); E.shF = makeRT(Q.shTex, Q.shTex, HF()); E.shSize = Q.shTex;
  E.shDirN.set(0, 0, 0); E.shDirF.set(0, 0, 0);
}
/** re-bake the terrain shadow textures of an environment when its key light has moved (at most one map per call) */
function bakeTerrainShadow(E, Q, force) {
  envShadowTargets(E, Q);
  const W = CONFIG.world, u = Shadows.mat.uniforms, L = E.key, ex = U.uExag.value;
  if (E.shExag !== ex) { E.shDirN.set(0, 0, 0); E.shDirF.set(0, 0, 0); E.shExag = ex; }
  const dN = 1 - E.shDirN.dot(L), dF = 1 - E.shDirF.dot(L), thr = 2.5e-6;       // ≈0.13°
  const savedCurv = U.uCurv.value; U.uCurv.value = Math.abs(savedCurv);
  u.uL.value.copy(L);
  const doN = () => { u.uExt.value = W.nearHalf; u.uT0.value = 2 * W.nearHalf / Q.shTex * 1.5; u.uGrow.value = 1.23; u.uN.value = 40; fsPass(Shadows.mat, E.shN); E.shDirN.copy(L); };
  const doF = () => { u.uExt.value = W.farHalf; u.uT0.value = 2 * W.farHalf / Q.shTex * 1.2; u.uGrow.value = 1.17; u.uN.value = 40; fsPass(Shadows.mat, E.shF); E.shDirF.copy(L); };
  if (force) { doN(); doF(); }
  else if (dN > thr || dF > thr) { if (dN >= dF) doN(); else doF(); }
  U.uCurv.value = savedCurv;
}
const _sv = new THREE.Vector3(), _sm = new THREE.Matrix4();
/** render tree / building depth from the key light into the cascade atlas */
function renderCSM(cam, E, Q) {
  const n = Q.csm;
  if (!n || !Shadows.csm || E.keyPower < 1e-4 || E.key.y < 0.02 || Terrain.hAGL > 3000) { U.uCsm.value.x = 0; return; }
  const rdr = R.renderer, rt = Shadows.csm, size = Shadows.size, sc = World.scene;
  const hide = ['gSky', 'gTerrain', 'gWater', 'gDeco', 'gClouds', 'gFx', 'gLights'], vis = hide.map(n => World[n].visible);
  hide.forEach(n => { World[n].visible = false; });
  const curv = U.uCurv.value; U.uCurv.value = 0; U.uOrtho.value = 1;
  U.tCsm.value = World.white;                                  // never sample the atlas while rendering into it
  rt.scissorTest = false; rt.viewport.set(0, 0, size * 3, size); rdr.setRenderTarget(rt); rdr.clear(true, true, false);
  const fw = cam.getWorldDirection(_sv).clone();
  for (let i = 0; i < n; i++) {
    const r = Shadows.radii[i], lc = Shadows.cams[i], D = r * 3 + 700;
    const cx = cam.position.x + fw.x * r * 0.75, cz = cam.position.z + fw.z * r * 0.75, cy = groundY(cx, cz);
    lc.left = -r; lc.right = r; lc.top = r; lc.bottom = -r; lc.near = 0; lc.far = 2 * D; lc.updateProjectionMatrix();
    lc.up.set(0, 1, 0); if (Math.abs(E.key.y) > 0.97) lc.up.set(1, 0, 0);
    lc.position.set(cx + E.key.x * D, cy + E.key.y * D, cz + E.key.z * D); lc.lookAt(cx, cy, cz); lc.updateMatrixWorld(true);
    // snap to shadow-map texels so shadows do not shimmer when the camera moves
    const tex = 2 * r / size; _sv.set(cx, cy, cz).applyMatrix4(lc.matrixWorldInverse);
    const ox = _sv.x - Math.round(_sv.x / tex) * tex, oy = _sv.y - Math.round(_sv.y / tex) * tex;
    lc.translateX(ox); lc.translateY(oy); lc.updateMatrixWorld(true);
    U.uCsmMat.value[i].multiplyMatrices(lc.projectionMatrix, lc.matrixWorldInverse);
    rt.viewport.set(i * size, 0, size, size); rt.scissor.set(i * size, 0, size, size); rt.scissorTest = true;
    rdr.setRenderTarget(rt); rdr.render(sc, lc);
  }
  rt.scissorTest = false; U.uCurv.value = curv; U.uOrtho.value = 0; U.uCsm.value.x = n; U.uCsm.value.z = Shadows.radii[n - 1] * 1.3; U.tCsm.value = rt.depthTexture;
  hide.forEach((n, i) => { World[n].visible = vis[i]; });
}
