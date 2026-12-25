// ---------- tornado, debris, chimney smoke, meteors and birds ----------
Fx.initEvents = () => {
  const sc = World.scene, NOISE = `float hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x*p.y); }
    float noise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.-2.*f); return mix(mix(hash(i), hash(i+vec2(1,0)), u.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), u.x), u.y); }`;
  // tornado: a unit tube the vertex shader flares, bends and writhes; streaks crossing it read as rotation
  const tg = new THREE.CylinderGeometry(1, 1, 1, 30, 54, true); tg.translate(0, .5, 0);
  const tu = Fx.tu = { uT: { value: 0 }, uReach: { value: 0 }, uCol: { value: new THREE.Color() }, uRim: { value: new THREE.Color() }, uFogCol: { value: new THREE.Color() }, uFogDen: { value: 0 } };
  Fx.tornado = new THREE.Mesh(tg, new THREE.ShaderMaterial({ uniforms: tu, transparent: true, depthWrite: false, fog: false,
    vertexShader: `uniform float uT; varying float vU, vFace, vDist; varying vec2 vRing;
      void main(){ float u = position.y, r = mix(8., 92., pow(u, 2.5)); vU = u; vRing = position.xz;
        vec2 c = vec2(sin(u*3.2 - uT*.7)*16. + sin(u*7. + uT*1.9)*3.5, cos(u*2.6 - uT*.55)*13.) * (1. - u);
        vec4 mv = modelViewMatrix*vec4(position.x*r + c.x, u*400., position.z*r + c.y, 1.);
        vFace = dot(normalize(normalMatrix*vec3(position.x, .15, position.z)), normalize(-mv.xyz)); vDist = -mv.z; gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `${NOISE} uniform float uT, uReach, uFogDen; uniform vec3 uCol, uRim, uFogCol; varying float vU, vFace, vDist; varying vec2 vRing;
      void main(){ float a = uT*(7. - 4.*vU), c = cos(a), s = sin(a); vec2 rp = mat2(c, s, -s, c)*vRing;
        float st = noise(vec2(rp.x*2.6 + vU*9., vU*26. + rp.y*2.6)) * .7 + noise(vec2(rp.y*6., vU*60. - uT*2.)) * .3;
        vec3 col = mix(uCol, uRim, st*.75 + (1. - abs(vFace))*.2);
        float al = smoothstep(1. - uReach, 1. - uReach + .09, vU) * smoothstep(.02, .42, vFace) * smoothstep(1., .86, vU) * .95;
        gl_FragColor = vec4(mix(col, uFogCol, (1. - exp(-uFogDen*uFogDen*vDist*vDist))*.8), al); }` }));
  Fx.tornado.frustumCulled = false; sc.add(Fx.tornado);
  // debris and the dust skirt orbit the foot of the funnel
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(seeds(520, 1), 3));
  const du = Fx.du = { uT: tu.uT, uCol: { value: new THREE.Color() }, uA: { value: 0 }, uPx: { value: 800 } };
  Fx.debris = new THREE.Points(dg, new THREE.ShaderMaterial({ uniforms: du, transparent: true, depthWrite: false, fog: false,
    vertexShader: `uniform float uT, uPx; varying float vA; void main(){ vec3 s = position; float big = step(.82, s.z), r = 8. + s.y*s.y*(70. + big*40.), a = s.x*6.283 + uT*(46./(r + 9.));
      float y = fract(s.z*7.3 + uT*.12*(1. + s.y))*mix(95., 26., big)*(1.2 - s.y*.6);
      vec4 mv = modelViewMatrix*vec4(cos(a)*r, y, sin(a)*r, 1.); gl_Position = projectionMatrix*mv;
      gl_PointSize = max(1.5, mix(1.1, 30., big)*uPx/(-mv.z)); vA = mix(.95, .16, big); }`,
    fragmentShader: `uniform vec3 uCol; uniform float uA; varying float vA; void main(){ vec2 c = gl_PointCoord - .5; float d = dot(c, c); if(d > .25) discard;
      gl_FragColor = vec4(uCol, vA*uA*smoothstep(.25, vA > .5 ? .2 : 0., d)); }` }));
  Fx.debris.frustumCulled = false; sc.add(Fx.debris);
  // chimney smoke
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(seeds(46, 1), 3));
  const su = Fx.su = { uT: tu.uT, uCol: { value: new THREE.Color() }, uA: { value: 0 }, uPx: du.uPx, uWind: { value: 0 } };
  Fx.smoke = new THREE.Points(sg, new THREE.ShaderMaterial({ uniforms: su, transparent: true, depthWrite: false, fog: false,
    vertexShader: `uniform float uT, uPx, uWind; varying float vA; void main(){ vec3 s = position; float ph = fract(uT*.11 + s.x);
      vec4 mv = modelViewMatrix*vec4(uWind*ph*ph*46. + sin(s.y*40. + uT)*ph*1.6, ph*(24. - uWind*12.), cos(s.z*31. + uT*.7)*ph*1.6, 1.);
      gl_Position = projectionMatrix*mv; gl_PointSize = (1.6 + ph*7.)*uPx/(-mv.z); vA = (1. - ph)*smoothstep(0., .08, ph); }`,
    fragmentShader: 'uniform vec3 uCol; uniform float uA; varying float vA; void main(){ vec2 c = gl_PointCoord - .5; float d = dot(c, c); if(d > .25) discard; gl_FragColor = vec4(uCol, vA*uA*smoothstep(.25, 0., d)); }' }));
  Fx.smoke.position.copy(Terrain.chimney); Fx.smoke.frustumCulled = false; sc.add(Fx.smoke);
  // meteors: additive streaks far out on the sky, all pointing away from one radiant
  const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(8 * 6), 3)); mg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(8 * 6), 3));
  Fx.meteorMesh = new THREE.LineSegments(mg, new THREE.LineBasicMaterial({ vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false }));
  Fx.meteorMesh.frustumCulled = false; Fx.meteors = []; sc.add(Fx.meteorMesh);
  // birds: two flapping triangles each
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9 * 18), 3));
  Fx.birdMesh = new THREE.Mesh(bg, new THREE.MeshBasicMaterial({ color: 0x0c0e12, side: THREE.DoubleSide })); Fx.birdMesh.frustumCulled = false; Fx.birds = null; sc.add(Fx.birdMesh);
};
