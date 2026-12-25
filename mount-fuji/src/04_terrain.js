/* ============================== 5. TERRAIN ==============================
   CDLOD quadtree: nodes are selected on the CPU by distance, drawn as instances of one grid mesh and
   morphed in the vertex shader so neighbouring LODs meet exactly (no cracks, no popping). Skirts
   are a second line of defence.  Surface layers are blended procedurally in the fragment shader. */
const glv = a => 'vec3(' + a.map(v => v.toFixed(4)).join(',') + ')';
const Terrain = { mesh: null, geo: null, mat: null, nodes: null, count: 0, cap: 4096, yCache: new Map(), hAGL: 100 };

GLSL.micro = /* glsl */`
// metre-scale roughness of the bare upper cone (pure function of position → identical in every LOD and for boulders)
float microDisp(vec2 xz,float elev){
  float f=(1.0-smoothstep(250.0,900.0,length(xz-uCamPos.xz)))*smoothstep(2300.0,2600.0,elev);
  if(f<=0.0) return 0.0;
  return ((textureLod(tDetail,xz/57.0,3.0).b-0.5)*5.0+(textureLod(tDetail,xz/9.0,2.0).b-0.5)*1.2)*f;
}`;

function buildTerrain(Q) {
  if (Terrain.mesh) { World.gTerrain.remove(Terrain.mesh); Terrain.geo.dispose(); Terrain.mat.dispose(); if (Terrain.matLite !== Terrain.mat) Terrain.matLite.dispose(); }
  const G = Q.grid, pos = [], idx = [];
  // grid vertices carry integer cell indices (exact parity test for the LOD morph); y = 1 marks skirt vertices
  for (let j = 0; j <= G; j++) for (let i = 0; i <= G; i++) pos.push(i, 0, j);
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const a = j * (G + 1) + i, b = a + 1, c = a + G + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  const edge = (pts) => { const base = pos.length / 3; pts.forEach(p => pos.push(p[0], 1, p[1]));
    for (let i = 0; i < pts.length - 1; i++) { const t0 = pts[i][1] * (G + 1) + pts[i][0], t1 = pts[i + 1][1] * (G + 1) + pts[i + 1][0], s0 = base + i, s1 = base + i + 1; idx.push(t0, t1, s0, t1, s1, s0, t0, s0, t1, t1, s0, s1); } };
  const e1 = [], e2 = [], e3 = [], e4 = [];
  for (let i = 0; i <= G; i++) { e1.push([i, 0]); e2.push([i, G]); e3.push([0, i]); e4.push([G, i]); }
  edge(e1); edge(e2); edge(e3); edge(e4);
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  geo.setIndex(idx.length > 65535 || pos.length / 3 > 65535 ? new THREE.BufferAttribute(new Uint32Array(idx), 1) : new THREE.BufferAttribute(new Uint16Array(idx), 1));
  Terrain.nodes = new Float32Array(Terrain.cap * 4);
  const ia = new THREE.InstancedBufferAttribute(Terrain.nodes, 4); ia.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('aNode', ia);
  Terrain.geo = geo; Terrain.attr = ia;
  const C = CONFIG.colors, V = CONFIG.veg, H1 = World.WU.uHo.value[0];
  const TU = mkU({ uLod: { value: V4(CONFIG.world.leaf * 6, 0.75, G, 100) }, uHoei: { value: V4(H1.x, H1.y, H1.z, H1.w) } });
  // fog, direct-light colour and sky ambient vary slowly, so they are evaluated per vertex and interpolated
  const vsh = GLSL.defs + GLSL.common + GLSL.uniforms + GLSL.terrain + GLSL.sky + GLSL.light + GLSL.fog + GLSL.logV + GLSL.micro + /* glsl */`
      attribute vec4 aNode; uniform vec4 uLod;
      varying vec3 vW; varying float vElev; varying vec3 vKey, vFogT, vFogI, vAmbU, vAmbS;
      void main(){
        vec2 gi=position.xz; float G=uLod.z;
        vec2 xz=aNode.xy+gi/G*aNode.z;
        float range=uLod.x*exp2(aNode.w);
        float d=length(vec3(xz-uCamPos.xz,uLod.w));
        float mk=sat((d-range*uLod.y)/(range*(1.0-uLod.y)));
        xz=aNode.xy+(gi-mod(gi,2.0)*mk)/G*aNode.z;             // morph odd vertices onto the parent grid
        float h=heightRaw(xz); vElev=h;
        h+=lavaThick(xz)+microDisp(xz,h);
        vec3 wp=vec3(xz.x,h*uExag-position.y*(aNode.z*0.06+25.0),xz.y);
        vW=wp;
        vec3 Nv=decodeN(normTexL(xz));
        vKey=keyLightAt(wp);
        vec3 ins; vFogT=fogTrans(wp,ins); vFogI=ins;
        vAmbU=skyAmbient(vec3(0.0,1.0,0.0)); vAmbS=skyAmbient(normalize(vec3(Nv.x,0.12,Nv.z)+vec3(1e-4,0.0,0.0)));
        gl_Position=projectionMatrix*viewMatrix*vec4(curved(wp),1.0);
        ${GLSL.logVmain}
      }`;
  // lite = cheaper variant (no close-up detail, no object shadows): used inside lake reflections and on the Low preset
  const fsh = lite => (lite ? '#define LITE\n' : '') + FHEAD() + /* glsl */`
      varying vec3 vW; varying float vElev; varying vec3 vKey, vFogT, vFogI, vAmbU, vAmbS; uniform vec4 uHoei;
      const vec3 cRed=${glv(C.scoriaRed)}, cBlack=${glv(C.scoriaBlack)}, cGrey=${glv(C.lavaGrey)}, cSand=${glv(C.sand)}, cSoil=${glv(C.soil)},
        cRock=${glv(C.rock)}, cShore=${glv(C.shore)}, cUrban=${glv(C.urban)}, cRoad=${glv(C.road)}, cTrail=${glv(C.trail)}, cOld=${glv(C.oldLava)},
        cNew=${glv(C.newLava)}, cMud=${glv(C.mud)}, cScorch=${glv(C.scorch)}, cSnow=${glv(CONFIG.snow.color)}, cAsh=${glv(C.ash)}, cTown=${glv(C.townLight)},
        cPink=${glv(CONFIG.flowers.shibazakura)}, cLav=${glv(CONFIG.flowers.lavender)};
      // triplanar on steep ground so crater walls never stretch; a single planar lookup where the ground is flat enough
      vec4 tri(vec3 p,vec3 w,float sc){ if(w.y>0.93) return texture2D(tDetail,p.xz/sc); return texture2D(tDetail,p.xz/sc)*w.y+texture2D(tDetail,p.zy/sc)*w.x+texture2D(tDetail,p.xy/sc)*w.z; }
      float bell(float m,float c,float w){ return 1.0-smoothstep(w*0.45,w,abs(m-c)); }
      vec3 blackbody(float t){ return mix(mix(vec3(1.0,0.06,0.0),vec3(1.0,0.36,0.03),smoothstep(0.25,0.6,t)),vec3(1.0,0.88,0.55),smoothstep(0.6,1.0,t))*t*t; }
      void main(){
        if(vW.y<uClipY) discard;
        vec2 xz=vW.xz; float elev=vElev;
        if(elev<-1.5 || lakeDepth(xz,elev)>1.2) discard;            // sea floor and lake beds lie under the opaque water surface
        vec4 nt=normTex(xz); vec3 Ng=decodeN(nt); float ao=nt.b; float curv=nt.a;
        float outside=sat((max(abs(xz.x),abs(xz.y))-uMap.y)/20000.0); Ng=normalize(mix(Ng,vec3(0.0,1.0,0.0),outside));
        vec3 Vv=uCamPos-vW; float dist=length(Vv); vec3 V=Vv/max(dist,1e-3);
        float slope=1.0-Ng.y;
        // --- procedural detail at several scales, each only fetched where it can be seen
        vec3 tw=pow(abs(Ng),vec3(6.0)); tw/=(tw.x+tw.y+tw.z);
        float f0=1.0-smoothstep(6.0,45.0,dist), f1=1.0-smoothstep(90.0,380.0,dist), f2=1.0-smoothstep(500.0,2400.0,dist), f3=1.0-smoothstep(3000.0,11000.0,dist);
        vec4 d0=vec4(0.5), d1=vec4(0.5), d2=vec4(0.5);
        vec4 d3=texture2D(tDetail,xz/830.0), d4=texture2D(tDetail,xz/5300.0+0.31);
        vec4 d2b=texture2D(tDetail,mat2(0.866,0.5,-0.5,0.866)*xz/211.0+0.43);                      // rotated, non-commensurate scale hides tiling at mid range
      #ifndef LITE
        if(f0>0.0) d0=texture2D(tDetail,mat2(0.6,0.8,-0.8,0.6)*xz/1.37);                           // gravel under your feet
        if(f1>0.0) d1=tri(vW,tw,6.7);
        if(f2>0.0) d2=tri(vW,tw,57.0);
      #else
        f0=0.0; f1=0.0; f2=0.0;
      #endif
        d2=mix(vec4(0.5,0.5,d2b.b,d2b.a),d2,f2);
        float nz=d3.b, nz2=d4.b;
        vec2 muv=clamp(xz/(2.0*uMap.y)+0.5,0.0,1.0);
        vec4 m1=texture2D(tM1,muv), m2=texture2D(tM2,muv);
        float month=uSeason.x;
        float r=length(xz), th=atan(xz.x,-xz.y);

        // --- bare volcanic ground: red & black scoria in radial streaks, grey lava outcrops on ridges and walls
        float streak=texture2D(tDetail,vec2(th*(11.0/(2.0*PI)),r*0.00013)).b;
        float redk=smoothstep(0.36,0.62,streak*0.6+nz*0.25+d2.b*0.25);
        vec3 rock=mix(cBlack,cRed,redk);
        rock=mix(rock,cSand,smoothstep(0.55,0.8,nz2)*0.6*(1.0-smoothstep(2300.0,3300.0,elev)));
        float outcrop=sat(smoothstep(0.46,0.30,curv)*0.75+smoothstep(0.42,0.72,slope));
        rock=mix(rock,cGrey*(0.7+0.6*d2.a),outcrop*(0.55+0.45*d2.b));
        // layered strata inside the Hoei and summit craters
        float inHoei=1.0-smoothstep(0.75,1.05,length(xz-uHoei.xy)/uHoei.z), inSummit=1.0-smoothstep(330.0,430.0,r);
        float band=0.5+0.5*sin(elev*0.19+nz*5.0+d2.b*3.0);
        vec3 strata=mix(mix(vec3(0.25,0.10,0.07),vec3(0.30,0.24,0.16),band),vec3(0.13,0.12,0.12),smoothstep(0.55,0.9,fract(elev*0.021+nz)));
        rock=mix(rock,strata,max(inHoei,inSummit)*smoothstep(0.18,0.5,slope)*0.8);
        rock*=0.8+0.4*d1.b*f1+0.25*(d2.b-0.5);
        // pioneer plants near the tree line (summer green only)
        vec4 shrubC=uSp[11];
        float pio=smoothstep(0.62,0.75,d2.a*0.5+d3.a*0.5+nz*0.2)*(1.0-smoothstep(2500.0,3200.0,elev))*smoothstep(0.0,0.1,shrubC.g-shrubC.r);
        rock=mix(rock,shrubC.rgb*0.8,pio*0.7);

        // --- vegetation: canopy colour = species mix for this altitude / zone, in clumps near the camera
        float e2=elev+(nz-0.5)*300.0;
        float tl=${V.treeLine.toFixed(1)}+(nz2-0.5)*${V.treeLineNoise.toFixed(1)}+(d2.b-0.5)*150.0+Ng.z*130.0;
        float forest=m1.b*(1.0-smoothstep(tl-230.0,tl+50.0,elev))*(1.0-smoothstep(0.5,0.8,slope));
        vec4 wA; vec3 wB; float aok=m1.a; speciesW(e2,aok,m2.r,m2.g,wA,wB);
        float cf=1.0-smoothstep(900.0,3200.0,dist);
        vec4 cn=vec4(0.5), cn2=vec4(0.5);
      #ifndef LITE
        if(cf>0.0){ cn=texture2D(tDetail,xz/93.0+0.17); cn2=texture2D(tDetail,xz/37.0); }
      #else
        cf=0.0;
      #endif
        vec4 s0=uSp[0], s1=uSp[1], s2=uSp[2], s3=uSp[3], s4=uSp[4], s5=uSp[5], s6=uSp[6];
        vec3 mean=s0.rgb*s0.a*wA.x+s1.rgb*s1.a*wA.y+s2.rgb*s2.a*wA.z+s3.rgb*s3.a*wA.w+s4.rgb*s4.a*wB.x+s5.rgb*s5.a*wB.y+s6.rgb*s6.a*wB.z;
        float leafM=dot(vec4(s0.a,s1.a,s2.a,s3.a),wA)+dot(vec3(s4.a,s5.a,s6.a),wB);
        vec4 clump=uSp[int(pickSpecies(wA,wB,fract(cn.a*2.7+cn2.b*1.9+cn.b)))];      // organic clumps of one species (no grid)
        vec3 canopy=mix(mean, clump.rgb*clump.a*(0.7+0.6*cn2.a), cf*0.85);
        float leaf=mix(leafM,clump.a,cf*0.85);
        vec3 bare=vec3(0.115,0.095,0.08);
        vec3 grassC=uSp[7].rgb*(0.78+0.44*d2.b);
        vec3 susuki=uSp[10].rgb*(0.85+0.3*d1.b);
        float openG=1.0-smoothstep(tl-80.0,tl+260.0,elev);
        float turf=openG*(1.0-smoothstep(0.45,0.75,slope))*(0.55+0.45*smoothstep(0.3,0.6,d3.b));
        turf*=mix(1.0,smoothstep(0.52,0.72,d3.a*0.5+d2.b*0.3+nz*0.3)*0.8,smoothstep(1500.0,2250.0,elev));      // high scoria fields: only patches of grass
        vec3 ground=mix(rock, mix(grassC,susuki,smoothstep(0.42,0.6,nz2+d2.b*0.2)), turf);
        ground=mix(ground,cOld*(0.8+0.6*d2.a),aok*0.5);
        // fields: irregular parcels with seasonal crops, tea hedge-rows on the southern foothills
        float pat=1.0-smoothstep(7000.0,26000.0,dist);
      #ifdef LITE
        pat=0.0;
      #endif
        vec3 crop=uSp[8].rgb; vec3 fcol=crop; float teaZone=smoothstep(6500.0,9500.0,xz.y)*(1.0-smoothstep(720.0,880.0,elev))*smoothstep(7000.0,1000.0,xz.x);
        float teaZ=teaZone*0.8, rowPh=0.0, rows=0.5, rowF=0.0, fh=0.5, border=1.0;
        if(m1.g>0.01){
          if(pat>0.0){
            vec2 fp=mat2(0.92,0.39,-0.39,0.92)*xz/vec2(150.0,95.0); vec2 fc=floor(fp), ff=fract(fp); fh=hash2(fc);
            border=smoothstep(0.0,0.05,min(min(ff.x,1.0-ff.x),min(ff.y,1.0-ff.y)));
            fcol=mix(crop, mix(crop*(0.62+0.76*fh), cSoil*1.25, step(0.82,fh)*0.75)*mix(0.72,1.0,border), pat);
            teaZ=teaZone*mix(0.8,step(0.2,hash2(fc+3.0)),pat);
          }
          rowPh=dot(xz,vec2(0.39,0.92))*3.3; rows=0.5+0.5*sin(rowPh); rowF=1.0-smoothstep(140.0,700.0,dist);        // hedge rows 1.9 m apart
          vec3 tea=uSp[9].rgb*mix(1.0,0.45+1.0*smoothstep(0.1,0.75,rows),rowF)*mix(0.9,1.1,fh);
          fcol=mix(fcol,tea*mix(1.0,mix(0.8,1.0,border),pat),teaZ);
          ground=mix(ground,fcol,m1.g);
        }
        // flower fields: pink moss phlox near Motosu (Apr–May), lavender by Kawaguchi (Jun–Jul)
        if(m2.b>0.01){
          float fb=xz.x<-8000.0 ? bell(month,4.35,1.0) : bell(month,6.75,0.95);
          vec3 fcl=xz.x<-8000.0 ? mix(cPink,mix(vec3(0.9,0.75,0.85),vec3(0.62,0.12,0.42),hash2(floor(xz/14.0))),step(0.5,hash2(floor(xz/23.0)))) : cLav*(0.7+0.5*(0.5+0.5*sin(dot(xz,vec2(0.39,0.92))*3.3)));
          ground=mix(ground,fcl,m2.b*fb*0.92);
        }
        // towns: roofs & streets, lit windows after dusk
        float uh=0.5; vec2 uf=vec2(0.5);
        if(m1.r>0.01){
          vec2 uc=floor(xz/38.0); uh=hash2(uc); uf=fract(xz/38.0);
          float street=smoothstep(0.0,0.09,min(min(uf.x,1.0-uf.x),min(uf.y,1.0-uf.y)));
          vec3 ucol=mix(cUrban, mix(vec3(0.20,0.21,0.24),mix(vec3(0.34,0.25,0.2),vec3(0.42,0.42,0.42),uh),fract(uh*7.3))*mix(0.55,1.0,street), pat);
          ground=mix(ground,ucol,m1.r);
        }
        // shore gravel / reeds, roads and climbing trails
        ground=mix(ground,mix(cShore,shrubC.rgb,0.45+0.4*d2.b),m2.a*0.85);
        float road=0.0, trail=0.0; float mxz=max(abs(xz.x),abs(xz.y));
        if(mxz<${World.roadHalf.toFixed(1)}) road=texture2D(tRoad,xz/(2.0*${World.roadHalf.toFixed(1)})+0.5).r;
        if(mxz<${World.trailHalf.toFixed(1)}) trail=texture2D(tTrail,xz/(2.0*${World.trailHalf.toFixed(1)})+0.5).r;

        // --- compose albedo: canopy over ground
        float cover=forest*(0.80+0.2*d2.b);
        vec3 canopyC=mix(mix(ground,bare,0.55),canopy/max(leaf,0.05),sat(leaf*1.15));
        vec3 alb=mix(ground,canopyC,cover);
        alb=mix(alb,cRoad,sat(road*1.6)*0.9);
        alb=mix(alb,cTrail,sat(trail*1.3)*0.5);
        float rough=mix(1.0,0.35,m1.g)*mix(1.0,1.7,cover);
        alb*=mix(1.0,0.62+0.76*d0.b,f0*(1.0-cover))*mix(1.0,0.8+0.4*d0.a,f0);

        // --- detail normal
        vec2 dn=(d0.rg-0.5)*1.6*f0+(d1.rg-0.5)*1.3*f1+(d2.rg-0.5)*1.5+(d2b.rg-0.5)*1.1*f3+(d3.rg-0.5)*0.5;
        float teaM=m1.g*teaZ*rowF;
        dn+=vec2(0.39,0.92)*cos(rowPh)*0.9*teaM;
        vec3 N=normalize(Ng-vec3(dn.x,0.0,dn.y)*mix(rough*(0.5+0.8*slope),1.0,teaM));
        float canAO=mix(1.0,0.5+0.5*d2.b,cover*f2)*mix(1.0,0.82,cover);

        // --- snow, frost, ash, wetness
        float sc=snowCover(xz,elev,Ng,curv,nz*0.6+d2.b*0.4);
        float snowVis=sc*mix(1.0,mix(0.9,0.42,leaf),cover);                 // conifers hide part of the snow, bare woods show it
        float glint=pow(d1.a,3.0)*f1+pow(d2.a,4.0)*f2*0.5;
        vec3 snowAlb=cSnow*(0.93+0.07*d2.b);
        alb=mix(alb,snowAlb,snowVis);
        float frost=uSnow.w*(1.0-cover)*(1.0-m1.r)*smoothstep(0.7,0.95,N.y)*(0.5+0.5*d1.b);
        alb=mix(alb,vec3(0.75,0.8,0.86),frost*0.45);
        // new lava, scorched ground, lahar mud (only sampled while an eruption has left its mark)
        float heat=0.0, lcov=0.0, crack=0.0;
        if(uLavaOn>0.5 && mxz<20470.0){
          vec4 lv=texture2D(tLava,xz/40960.0+0.5)*uDamage;
          lcov=smoothstep(0.015,0.07,lv.g+(d2.b-0.5)*0.03);
          crack=smoothstep(0.10,0.0,abs(d1.a-0.33))*f1+smoothstep(0.12,0.0,abs(d2.a-0.33))*(0.5+0.5*f2)+smoothstep(0.2,0.0,abs(d3.a-0.35))*0.6;
          heat=lv.r;
          alb=mix(alb,cScorch,lv.b*0.85);
          alb=mix(alb,cMud*(0.8+0.4*d2.b),lv.a*0.8*(1.0-lcov));
          alb=mix(alb,cNew*(0.7+0.9*d2.a),lcov);
          snowVis*=(1.0-lcov)*(1.0-lv.b)*(1.0-lv.a*0.8);
        }
        if(uSeason.z>0.001){ float ashc=ashAt(xz)*smoothstep(0.25,0.7,N.y+(d2.b-0.5)*0.3)*(1.0-lcov*heat); alb=mix(alb,cAsh*(0.9+0.2*d1.b),ashc); }
        float wet=uSeason.y*(1.0-snowVis);
        alb*=1.0-0.38*wet;

        // --- light
        float sh=terrainShadow(vW,0.0)*cloudShadow(vW)*plumeShadow(vW);
      #ifndef LITE
        sh*=csmShadow(vW,ign(gl_FragCoord.xy));
      #endif
        float specA=mix(0.02+0.25*wet,0.22+1.8*glint,snowVis)+frost*glint*1.5;
        float gloss=mix(mix(18.0,90.0,wet),mix(36.0,220.0,sat(glint*2.0)),snowVis);
        vec3 key=vKey, keyC=vKey*sh; float aoT=ao*canAO;
        float nl=dot(N,uKeyDir), wrap=0.28*snowVis; float dif=max((nl+wrap)/(1.0+wrap),0.0);
        vec3 col=alb*(keyC*dif+mix(vAmbS,vAmbU,sat(N.y*N.y))*aoT);
        col+=alb*keyC*snowVis*0.072*max(-nl,0.0);
        vec3 Hh=normalize(uKeyDir+V); col+=keyC*specA*pow(max(dot(N,Hh),0.0),gloss)*max(nl,0.0)*(gloss+8.0)*0.0398;
        if(uPLOn>0.5) col+=alb*pointLights(vW,N)*mix(1.0,aoT,0.5);
        // snow keeps its colour response in warm low light (Beni-Fuji) and bounces light onto nearby rock
        col+=alb*key*sh*snowVis*0.10*vec3(1.1,0.82,0.86)*smoothstep(0.35,0.0,uKeyDir.y);
        col+=alb*key*(1.0-snowVis)*sc*0.12*ao;
        // --- emission: lava (temperature colour, crust cracks), town lights
        float glow=heat*mix(crack*0.9+0.08,1.0,smoothstep(0.32,0.78,heat));
        col+=blackbody(sat(heat*1.05))*glow*11.0*lcov;
        if(m1.r>0.01 && uLights>0.001){
          float lit=step(0.42+0.5*fract(uh*13.7),uLights)*step(0.55,fract(uh*5.3+0.2));
          col+=cTown*m1.r*mix(0.045*(0.5+d3.b)*uLights, lit*smoothstep(0.25,0.0,length(uf-0.5)-0.12)*0.8, pat)*uLights;
        }
        col=col*vFogT+vFogI*(1.0-vFogT);
        gl_FragColor=vec4(col,1.0);
        ${GLSL.logFmain}
      }`;
  Terrain.mat = new THREE.ShaderMaterial({ uniforms: TU, vertexShader: vsh, fragmentShader: fsh(Q.liteTerrain) });
  Terrain.matLite = Q.liteTerrain ? Terrain.mat : new THREE.ShaderMaterial({ uniforms: TU, vertexShader: vsh, fragmentShader: fsh(true) });
  const mesh = new THREE.Mesh(geo, Terrain.mat); mesh.frustumCulled = false; mesh.matrixAutoUpdate = false;
  Terrain.mesh = mesh; World.gTerrain.add(mesh);
}

/* ---- CPU node selection ---- */
function nodeYRange(x0, z0, size) {
  const key = x0 + ',' + z0 + ',' + size; let r = Terrain.yCache.get(key);
  if (r) return r;
  let mn = 1e9, mx = -1e9; const n = 6;
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const h = groundRaw(x0 + size * i / n, z0 + size * j / n); if (h < mn) mn = h; if (h > mx) mx = h; }
  const pad = size * 0.10 + 60;
  r = [mn - pad, mx + pad + (size > 6000 ? 600 : 0)];
  if (x0 <= 0 && z0 <= 0 && x0 + size >= 0 && z0 + size >= 0) r[1] = Math.max(r[1], CONFIG.world.summit + 40);
  Terrain.yCache.set(key, r); return r;
}
const _planes = [], _fr = new THREE.Frustum(), _pm = new THREE.Matrix4();
function boxVisible(planes, x0, y0, z0, x1, y1, z1) {
  for (let i = 0; i < 6; i++) { const p = planes[i], n = p.normal;
    if (n.x * (n.x > 0 ? x1 : x0) + n.y * (n.y > 0 ? y1 : y0) + n.z * (n.z > 0 ? z1 : z0) + p.constant < 0) return false; }
  return true;
}
/** fill the instance buffer with the nodes visible from `cam`. curvSign = +1 normal view, -1 mirrored reflection view */
function selectTerrain(cam, Q, minLevelBias, curvSign) {
  const W = CONFIG.world, exag = U.uExag.value, c = 1 / (2 * W.earthR);
  _pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); _fr.setFromProjectionMatrix(_pm);
  const planes = _fr.planes, cx = U.uCamPos.value.x, cz = U.uCamPos.value.z, hA = Terrain.hAGL;
  const R0 = W.leaf * 6, minLevel = Q.minLevel + (minLevelBias || 0), nodes = Terrain.nodes; let n = 0; const cap = Terrain.cap;
  function rec(x0, z0, size, level) {
    const dx = Math.max(x0 - cx, 0, cx - (x0 + size)), dz = Math.max(z0 - cz, 0, cz - (z0 + size));
    const d2 = dx * dx + dz * dz, d = Math.sqrt(d2 + hA * hA);
    const yr = nodeYRange(x0, z0, size);
    const fx = Math.max(Math.abs(x0 - cx), Math.abs(x0 + size - cx)), fz = Math.max(Math.abs(z0 - cz), Math.abs(z0 + size - cz)), drop = (fx * fx + fz * fz) * c;
    const y0 = yr[0] * exag - (curvSign > 0 ? drop : 0) - size * 0.07 - 30, y1 = yr[1] * exag + (curvSign < 0 ? drop : 0);
    if (!boxVisible(planes, x0, y0, z0, x0 + size, y1, z0 + size)) return;
    if (level > minLevel && d < R0 * Math.pow(2, level - 1)) {
      const h = size / 2; rec(x0, z0, h, level - 1); rec(x0 + h, z0, h, level - 1); rec(x0, z0 + h, h, level - 1); rec(x0 + h, z0 + h, h, level - 1);
    } else if (n < cap) { const o = n * 4; nodes[o] = x0; nodes[o + 1] = z0; nodes[o + 2] = size; nodes[o + 3] = level; n++; }
  }
  const rootLevel = Math.round(Math.log2(2 * W.rootHalf / W.leaf));
  rec(-W.rootHalf, -W.rootHalf, 2 * W.rootHalf, rootLevel);
  Terrain.count = n; Terrain.geo.instanceCount = n; Terrain.attr.needsUpdate = true;
  Terrain.mat.uniforms.uLod.value.w = hA;
}
