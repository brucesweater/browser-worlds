/* ============================== 6. SKY & ATMOSPHERE ==============================
   A small sky look-up texture (azimuth × elevation) is ray-marched every frame with Rayleigh + Mie +
   ozone single scattering for BOTH sun and moon, including the planet's shadow (twilight, Belt of Venus).
   That one texture then drives the sky dome, the ambient light and the fog colour of every material. */
const Sky = { lutMat: null, dome: null, stars: null };

function buildSky(Q) {
  const L = CONFIG.light;
  Sky.lutMat = fsMat(GLSL.common + GLSL.skyMap + /* glsl */`
    varying vec2 vUv;
    uniform vec3 uSunD, uMoonD, uSunE, uMoonE, uFloor, uBetaM; uniform float uCamAlt, uHazeH; uniform vec4 uAtm; uniform int uSteps;
    const float Re=6371000.0, Ra=6441000.0;
    const vec3 bR=vec3(5.8e-6,13.5e-6,33.1e-6), bO=vec3(0.65e-6,1.88e-6,0.085e-6);
    vec3 dens(float h){ h=max(h,0.0); return vec3(exp(-h/8000.0), exp(-h/uHazeH), max(0.0,1.0-abs(h-25000.0)/15000.0)); }
    // optical depth from a point (radius rp, cos zenith mu of the light) to the top of the atmosphere
    vec3 lightOD(float rp,float mu){
      float s1=-rp*mu+sqrt(max(rp*rp*mu*mu-(rp-Ra)*(rp+Ra),0.0)); float ds=s1/6.0; vec3 od=vec3(0.0);
      for(int j=0;j<6;j++){ float s=(float(j)+0.5)*ds; od+=dens(sqrt(rp*rp+2.0*rp*mu*s+s*s)-Re)*ds; }
      return od;
    }
    vec3 inscat(vec3 up,float rp,vec3 Ld,vec3 E,vec3 dir,vec3 odc,vec3 dn){
      float mu=dot(up,Ld);
      if(mu<0.0 && rp*sqrt(max(1.0-mu*mu,0.0))<Re) return vec3(0.0);             // in the planet's shadow
      vec3 odl=lightOD(rp,mu);
      vec3 T=exp(-(bR*(odc.x+odl.x)+uBetaM*1.1*(odc.y+odl.y)+bO*(odc.z+odl.z)));
      float c=dot(dir,Ld); float g=0.76;
      float pR=0.0596831*(1.0+c*c);
      float pM=0.0795775*(1.0-g*g)/pow(max(1.0+g*g-2.0*g*c,1e-4),1.5);
      return T*(bR*dn.x*pR+uBetaM*dn.y*pM)*E;
    }
    vec3 scatter(vec3 dir){
      float r0=Re+max(uCamAlt,2.0); vec3 o=vec3(0.0,r0,0.0);
      float b=r0*dir.y, cg=(r0-Re)*(r0+Re), ca=(r0-Ra)*(r0+Ra);
      float hg=b*b-cg; bool ground=dir.y<0.0 && hg>0.0;
      float tmax=ground ? -b-sqrt(hg) : -b+sqrt(max(b*b-ca,0.0));
      vec3 Lc=vec3(0.0), odc=vec3(0.0); float n=float(uSteps);
      float sunUp=smoothstep(-0.14,0.10,uSunD.y);
      vec3 Ems=(uSunE*sunUp*exp(-(bR*8000.0+uBetaM*uHazeH)*0.6/max(uSunD.y+0.08,0.08))+uMoonE*smoothstep(-0.1,0.1,uMoonD.y)*0.6)*0.0796*uAtm.w;
      for(int i=0;i<uSteps;i++){
        float a0=float(i)/n, a1=float(i+1)/n; float t0=tmax*a0*a0, t1=tmax*a1*a1; float ds=t1-t0; float t=0.5*(t0+t1);
        vec3 p=o+dir*t; float rp=length(p); vec3 up=p/rp; vec3 dn=dens(rp-Re);
        vec3 odm=odc+dn*ds*0.5;
        Lc+=(inscat(up,rp,uSunD,uSunE,dir,odm,dn)+inscat(up,rp,uMoonD,uMoonE,dir,odm,dn))*ds;
        Lc+=exp(-(bR*odm.x+uBetaM*1.1*odm.y+bO*odm.z))*(bR*dn.x+uBetaM*dn.y)*Ems*ds;      // multiple-scattering fill
        odc+=dn*ds;
      }
      if(ground){
        vec3 T=exp(-(bR*odc.x+uBetaM*1.1*odc.y+bO*odc.z));
        vec3 gp=o+dir*tmax; vec3 up=normalize(gp);
        float ms=dot(up,uSunD), mm=dot(up,uMoonD);
        vec3 E=uSunE*exp(-(bR*8000.0+uBetaM*uHazeH)/max(ms,0.04))*max(ms,0.0)+uMoonE*max(mm,0.0)*0.7;
        Lc+=T*0.10*(E*0.3183+Ems*40000.0*(bR+uBetaM));
      }
      return Lc;
    }
    void main(){
      vec3 dir=skyDir(vUv);
      vec3 Lc=scatter(dir)*uAtm.w;
      Lc+=uFloor*(1.0+1.6*exp(-max(dir.y,0.0)*5.0));                 // airglow / starlight floor: night is dark, never black
      if(uAtm.y>0.001){                                               // overcast: grey, nearly uniform sky
        vec3 Lu=scatter(vec3(0.0,1.0,0.0))*uAtm.w+uFloor;
        vec3 oc=vec3(lum(Lu))*2.1*(0.62+0.38*max(dir.y,0.0))*vec3(0.93,0.97,1.0);
        Lc=mix(Lc,oc,uAtm.y);
      }
      Lc=mix(Lc, vec3(lum(Lc))*vec3(0.66,0.47,0.30)*0.6, uAtm.z);    // ash fall: dim brown-orange sky
      gl_FragColor=vec4(max(Lc,vec3(0.0)),1.0);
    }`, {
    uSunD: { value: V3(0, 1, 0) }, uMoonD: { value: V3(0, -1, 0) }, uSunE: { value: V3(1, 1, 1) }, uMoonE: { value: V3(0, 0, 0) },
    uFloor: { value: V3(0, 0, 0) }, uBetaM: { value: V3(1e-5, 1e-5, 1e-5) }, uCamAlt: { value: 1000 }, uHazeH: { value: CONFIG.fog.hazeH },
    uAtm: { value: V4(0, 0, 0, L.msBoost) }, uSteps: { value: Q.lutSteps }
  });

  // ---- sky dome (full-screen), sun & moon disks, Milky Way, cirrus, light pollution ----
  const gl4 = CONFIG.geo.glow.map(g => V2(g[0] * DEG, g[1]));
  const domeMat = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false,
    uniforms: mkU({ uCamR: { value: V3(1, 0, 0) }, uCamU: { value: V3(0, 1, 0) }, uCamF: { value: V3(0, 0, -1) }, uSunCol: { value: V3(1, 1, 1) }, uMoonCol: { value: V3(1, 1, 1) },
      uDisk: { value: V4(L.sunDisk, L.moonDisk, 150, 2.2) }, uGal: { value: new THREE.Matrix3() }, uStar: { value: 0 }, uCirrus: { value: 0 }, uGlow: { value: gl4 } }),
    vertexShader: `varying vec2 vUv; void main(){ vUv=position.xy*0.5+0.5; gl_Position=vec4(position.xy,1.0,1.0); }`,
    fragmentShader: FHEAD() + /* glsl */`
      varying vec2 vUv; uniform vec3 uCamR,uCamU,uCamF,uSunCol,uMoonCol; uniform vec4 uDisk; uniform mat3 uGal; uniform float uStar,uCirrus; uniform vec2 uGlow[4];
      void main(){
        vec3 dir=normalize(uCamF+(vUv.x*2.0-1.0)*uCamR+(vUv.y*2.0-1.0)*uCamU);
        vec3 col=skyColor(dir,0.0);
        float hz=exp(-0.10/max(dir.y,0.012));                              // extinction of celestial objects near the horizon
        // Milky Way: procedural band in galactic coordinates, bright core toward Sagittarius
        if(uStar>0.002 && dir.y>-0.05){
          vec3 g=uGal*dir; float bb=asin(clamp(g.z,-1.0,1.0)); float ll=atan(g.y,g.x);
          float n=texture2D(tDetail,vec2(ll*1.90986,bb*1.9)).b*0.6+texture2D(tDetail,vec2(ll*4.4563+0.4,bb*4.4)).b*0.4, n2=texture2D(tDetail,vec2(ll*3.18310+0.3,bb*3.2)).a, n3=texture2D(tCloud2D,vec2(ll*0.63662,bb*0.64)).r*0.6+texture2D(tCloud2D,vec2(ll*1.59155,bb*1.6)+0.3).g*0.4;
          float band=exp(-bb*bb/0.030)*(0.22+0.78*exp(-ll*ll/0.9))+exp(-bb*bb/0.2)*0.16*(0.4+0.6*exp(-ll*ll/2.5));
          float bulge=exp(-(ll*ll+bb*bb*3.0)/0.07);
          float lanes=smoothstep(0.45,0.72,n3)*exp(-bb*bb/0.010)*(0.5+0.5*exp(-ll*ll/1.6));
          float mw=(band*(0.30+1.25*n*n)+bulge*0.9)*(1.0-0.8*lanes)+pow(n2,5.0)*band*0.5;
          col+=mix(vec3(0.62,0.74,1.0),vec3(1.0,0.84,0.66),sat(bulge*1.5+exp(-ll*ll/0.5)*0.5))*mw*uStar*0.085*hz;
        }
        // moon with the correct phase (lit by the real sun direction)
        float mr=0.0045*uDisk.y; float cm=dot(dir,uMoonDir);
        if(cm>cos(mr*1.3)){
          vec3 mx=normalize(cross(vec3(0.0,1.0,0.0),uMoonDir)), my=cross(uMoonDir,mx);
          vec2 q=vec2(dot(dir,mx),dot(dir,my))/sin(mr); float r2=dot(q,q);
          if(r2<1.0){ vec3 nn=normalize(q.x*mx+q.y*my-sqrt(1.0-r2)*uMoonDir);
            float lit=pow(max(dot(nn,uSunDir),0.0),0.65);
            float maria=0.62+0.38*smoothstep(0.35,0.7,texture2D(tDetail,q*0.11+0.37).b*0.7+texture2D(tDetail,q*0.31).b*0.3);
            vec3 mc=uMoonCol*(lit*maria+0.012)*uDisk.w*hz;
            col=mix(col,col*(1.0-0.75*uNight)+mc,smoothstep(1.0,0.9,r2)); }
        }
        // sun disk (limb darkened), dimmed and reddened by the same extinction as the direct light
        float sr=0.00465*uDisk.x; float cs=dot(dir,uSunDir);
        if(cs>cos(sr*1.6)){ float a=acos(clamp(cs,-1.0,1.0)); float d=1.0-smoothstep(sr*0.93,sr*1.04,a);
          col+=uSunCol*uDisk.z*d*(0.55+0.45*sqrt(max(1.0-a*a/(sr*sr),0.0))); }
        col+=uSunCol*0.35*pow(max(cs,0.0),900.0);
        // high cirrus: catches sunlight long after the ground is dark
        if(uCirrus>0.01 && dir.y>0.012){
          float alt=9500.0*uExag; float t=(alt-uCamPos.y)/dir.y;
          if(t>0.0){ vec2 p=uCamPos.xz+dir.xz*t+uCloud2.zw*1.8; vec2 q=mat2(uWind.x,uWind.y,-uWind.y,uWind.x)*p;
            float n=texture2D(tCloud2D,q/vec2(140000.0,46000.0)).r*0.55+texture2D(tCloud2D,q/vec2(47000.0,13000.0)+0.2).g*0.3+texture2D(tCloud2D,q/vec2(9000.0,2600.0)).a*0.15;
            float ci=smoothstep(1.0-uCirrus*0.75,1.25-uCirrus*0.5,n)*smoothstep(0.012,0.16,dir.y);
            vec3 pc=vec3(p.x,alt,p.y); vec3 kl=keyLightAt(pc);
            vec3 cc=kl*(0.16+0.9*pow(max(dot(dir,uKeyDir),0.0),6.0))+skyAmbient(vec3(0.0,1.0,0.0))*0.55;
            col=mix(col,cc,ci*0.7); }
        }
        // light pollution: orange glow on the horizon toward the cities
        float az=atan(dir.x,-dir.z); float gsum=0.0;
        for(int i=0;i<4;i++) gsum+=uGlow[i].y*pow(0.5+0.5*cos(az-uGlow[i].x),7.0);
        col+=vec3(1.0,0.52,0.22)*gsum*exp(-max(dir.y,0.0)*8.0)*uNight*0.035*(1.0-uFog2.z);
        gl_FragColor=vec4(col,1.0);
        gl_FragDepth=1.0;
      }`
  });
  const dome = new THREE.Mesh(fsGeo, domeMat); dome.frustumCulled = false; dome.renderOrder = -1000;
  const _v = new THREE.Vector3();
  dome.onBeforeRender = function (rdr, sc, cam) {
    const u = domeMat.uniforms, e = cam.matrixWorld.elements;
    const ty = 1 / cam.projectionMatrix.elements[5], tx = 1 / cam.projectionMatrix.elements[0];
    u.uCamR.value.set(e[0], e[1], e[2]).multiplyScalar(tx); u.uCamU.value.set(e[4], e[5], e[6]).multiplyScalar(ty); u.uCamF.value.set(-e[8], -e[9], -e[10]);
  };
  Sky.dome = dome; Sky.domeMat = domeMat; World.gSky.add(dome);

  // ---- stars: real bright stars (recognisable constellations) + a seeded faint field denser along the galactic plane ----
  const BR = [ // RA h, Dec °, magnitude, colour index (0 blue … 1 red)
    [5.919,7.41,0.5,0.95],[5.242,-8.20,0.13,0.1],[5.419,6.35,1.64,0.1],[5.796,-9.67,2.09,0.1],[5.679,-1.94,1.77,0.1],[5.604,-1.20,1.69,0.1],[5.533,-0.30,2.23,0.1],[5.585,9.93,3.4,0.1],
    [6.752,-16.72,-1.46,0.2],[7.655,5.22,0.34,0.4],[4.599,16.51,0.85,0.85],[5.278,46.0,0.08,0.55],[7.755,28.03,1.14,0.7],[7.577,31.89,1.58,0.25],[6.399,-52.70,-0.74,0.35],
    [18.616,38.78,0.03,0.2],[19.846,8.87,0.77,0.3],[20.690,45.28,1.25,0.25],[14.261,19.18,-0.05,0.8],[13.420,-11.16,0.97,0.1],[16.490,-26.43,0.96,1.0],[10.140,11.97,1.35,0.15],
    [22.961,-29.62,1.16,0.25],[2.530,89.26,1.98,0.5],[11.062,61.75,1.79,0.75],[11.031,56.38,2.37,0.25],[11.897,53.69,2.44,0.25],[12.257,57.03,3.31,0.25],[12.900,55.96,1.77,0.25],
    [13.399,54.93,2.27,0.25],[13.792,49.31,1.86,0.1],[0.675,56.54,2.23,0.8],[0.153,59.15,2.27,0.4],[0.945,60.72,2.47,0.1],[1.430,60.24,2.68,0.25],[1.907,63.67,3.37,0.1],
    [17.560,-37.10,1.63,0.1],[17.622,-43.00,1.87,0.45],[16.006,-22.62,2.32,0.1],[16.091,-19.81,2.62,0.1],[18.403,-34.38,1.85,0.15],[18.921,-26.30,2.02,0.1],[20.370,40.26,2.2,0.5],
    [19.512,27.96,3.08,0.8],[20.770,33.97,2.46,0.75],[11.818,14.57,2.14,0.25],[10.333,19.84,2.0,0.8],[0.140,29.09,2.06,0.15],[23.079,15.21,2.49,0.2],[23.063,28.08,2.42,0.95],
    [0.221,15.18,2.83,0.1],[5.438,28.61,1.65,0.15],[6.628,16.40,1.93,0.25],[6.977,-28.97,1.5,0.1],[7.140,-26.39,1.84,0.5],[6.378,-17.96,1.98,0.1],[3.405,49.86,1.79,0.5],
    [3.136,40.96,2.1,0.2],[5.992,44.95,1.9,0.25],[19.771,10.61,2.72,0.85],[3.79,24.11,2.87,0.15],[3.75,24.05,3.7,0.15],[3.82,24.05,3.6,0.15],[3.77,24.37,3.9,0.15],[3.76,23.95,4.1,0.15],
    [14.845,74.16,2.08,0.85],[15.345,71.83,3.05,0.3],[17.582,12.56,2.08,0.3],[16.503,21.49,2.77,0.6],[15.578,26.71,2.23,0.2],[12.264,-17.54,2.59,0.1],[12.498,-16.52,2.65,0.6]
  ];
  const N = Q.stars, pos = new Float32Array(N * 3), dat = new Float32Array(N * 4), rs = mulberry32(CONFIG.seed + 11);
  // galactic frame in equatorial coordinates
  const eqv = (ra, dec) => V3(Math.cos(dec) * Math.cos(ra), Math.cos(dec) * Math.sin(ra), Math.sin(dec));
  const gz = eqv(192.85948 * DEG, 27.12825 * DEG), gx = eqv(266.405 * DEG, -28.936 * DEG), gy = new THREE.Vector3().crossVectors(gz, gx).normalize();
  Sky.gal = [gx, gy, gz];
  for (let i = 0; i < N; i++) {
    let v, mag, ci;
    if (i < BR.length) { const b = BR[i]; v = eqv(b[0] * 15 * DEG, b[1] * DEG); mag = b[2]; ci = b[3]; }
    else {
      for (let k = 0; k < 8; k++) { const z = rs() * 2 - 1, a = rs() * Math.PI * 2, r = Math.sqrt(1 - z * z); v = V3(r * Math.cos(a), r * Math.sin(a), z);
        const b = Math.asin(clamp(v.dot(gz), -1, 1)); if (rs() < 0.3 + 0.7 * Math.exp(-b * b / 0.06)) break; }
      mag = 2.2 + 4.3 * Math.pow(rs(), 0.42); ci = Math.pow(rs(), 1.3);
    }
    pos[i * 3] = v.x; pos[i * 3 + 1] = v.y; pos[i * 3 + 2] = v.z;
    dat[i * 4] = Math.pow(2.512, -mag) * 1.0; dat[i * 4 + 1] = ci; dat[i * 4 + 2] = rs() * 6.283; dat[i * 4 + 3] = 2 + rs() * 5;
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); sg.setAttribute('aDat', new THREE.BufferAttribute(dat, 4));
  const starMat = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending,
    uniforms: mkU({ uEq: { value: new THREE.Matrix3() }, uStar: { value: 0 }, uPx: { value: 1 } }),
    vertexShader: GLSL.common + GLSL.uniforms + /* glsl */`
      attribute vec4 aDat; uniform mat3 uEq; uniform float uStar,uPx; varying vec3 vCol;
      void main(){
        vec3 d=uEq*position;
        float hz=exp(-0.13/max(d.y,0.012))*step(-0.06,d.y);
        float tw=1.0+(0.10+0.35*(1.0-sat(d.y*2.2)))*sin(uTime*aDat.w+aDat.z)*sin(uTime*aDat.w*0.37+aDat.z*3.0);
        float b=aDat.x*uStar*hz*tw;
        vec3 tint=mix(vec3(0.62,0.76,1.0),mix(vec3(1.0,0.96,0.88),vec3(1.0,0.62,0.36),sat(aDat.y*2.0-1.0)),sat(aDat.y*2.0));
        float sz=clamp(1.1+2.4*sqrt(aDat.x),1.2,4.2)*uPx;
        vCol=tint*b*(26.0/(sz*sz)+0.5)*7.0;
        gl_Position=projectionMatrix*viewMatrix*vec4(uCamPos+d*50000.0,1.0);
        gl_PointSize=sz;
      }`,
    fragmentShader: `varying vec3 vCol; void main(){ vec2 q=gl_PointCoord-0.5; float a=smoothstep(0.5,0.05,length(q)); gl_FragColor=vec4(vCol*a,1.0); gl_FragDepth=1.0; }`
  });
  const stars = new THREE.Points(sg, starMat); stars.frustumCulled = false; stars.renderOrder = -999;
  Sky.stars = stars; Sky.starMat = starMat; World.gSky.add(stars);
}

/** JS twin of GLSL keyLightAt(): transmittance of direct light for a light at sin-elevation dirY seen from altitude alt */
function keyTrans(dirY, alt, ext, out) {
  const e = dirY + Math.sqrt(Math.max(alt, 0) * 3.139e-7), vis = smooth(-0.010, 0.012, e), ep = Math.max(e, 0);
  const am = 1 / (Math.sin(ep) + 0.50572 * Math.pow(ep * 57.2958 + 6.07995, -1.6364)), dens = lerp(1, Math.exp(-alt / 8000), smooth(0.02, 0.25, dirY));
  out[0] = Math.exp(-ext.x * am * dens) * vis; out[1] = Math.exp(-ext.y * am * dens) * vis; out[2] = Math.exp(-ext.z * am * dens) * vis; return out;
}
