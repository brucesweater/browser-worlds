// ───────────────────────── GPU simulation ─────────────────────────
class ParticleSim {
  constructor(renderer, size){
    this.renderer = renderer; this.size = size; this.count = size * size;
    const T = THREE;
    const rtOpts = { type: T.FloatType, format: T.RGBAFormat, minFilter: T.NearestFilter, magFilter: T.NearestFilter, depthBuffer: false, stencilBuffer: false, generateMipmaps: false };
    this.pos = [new T.WebGLRenderTarget(size, size, rtOpts), new T.WebGLRenderTarget(size, size, rtOpts)];
    this.vel = [new T.WebGLRenderTarget(size, size, rtOpts), new T.WebGLRenderTarget(size, size, rtOpts)];
    this.cur = 0;
    this.targetA = this.makeDataTex(new Float32Array(this.count * 4));
    this.targetB = this.makeDataTex(new Float32Array(this.count * 4));
    this.curTarget = new Float32Array(this.count * 4); // CPU copy of the effective target (for mid-morph switches)
    this.morph = 1;

    this.cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const quad = new T.PlaneGeometry(2, 2);
    this.velMat = new T.ShaderMaterial({
      vertexShader: SIM_VERT, fragmentShader: VEL_FRAG, depthTest: false, depthWrite: false,
      uniforms: {
        uPos: { value: null }, uVel: { value: null }, uTargetA: { value: this.targetA }, uTargetB: { value: this.targetB },
        uMorph: { value: 1 }, uTime: { value: 0 }, uDt: { value: 1 / 60 }, uSpring: { value: 3.0 }, uTurb: { value: 1.4 },
        uNoiseFreq: { value: 0.55 }, uDampBase: { value: 0.93 }, uScale: { value: 1 }, uImpulse: { value: 0 }, uMaxSpeed: { value: 30 },
        uRot: { value: new T.Matrix3() },
        uHandPos: { value: [new T.Vector3(), new T.Vector3()] },
        uHandVel: { value: [new T.Vector3(), new T.Vector3()] },
        uHandParams: { value: [new T.Vector4(), new T.Vector4()] },
      }
    });
    this.posMat = new T.ShaderMaterial({
      vertexShader: SIM_VERT, fragmentShader: POS_FRAG, depthTest: false, depthWrite: false,
      uniforms: { uPos: { value: null }, uVel: { value: null }, uDt: { value: 1 / 60 }, uHeatK: { value: 0.09 } }
    });
    this.velScene = new T.Scene(); this.velScene.add(new T.Mesh(quad, this.velMat));
    this.posScene = new T.Scene(); this.posScene.add(new T.Mesh(quad, this.posMat));
    this.seedMat = new T.ShaderMaterial({ vertexShader: SIM_VERT, fragmentShader: `precision highp float; uniform sampler2D uTex; varying vec2 vUv; void main(){ gl_FragColor = texture2D(uTex, vUv); }`, uniforms: { uTex: { value: null } }, depthTest: false, depthWrite: false });
    this.seedScene = new T.Scene(); this.seedScene.add(new T.Mesh(quad, this.seedMat));
    this.zeroMat = new T.ShaderMaterial({ vertexShader: SIM_VERT, fragmentShader: `precision highp float; void main(){ gl_FragColor = vec4(0.0); }`, depthTest: false, depthWrite: false });
    this.zeroScene = new T.Scene(); this.zeroScene.add(new T.Mesh(quad, this.zeroMat));
  }
  makeDataTex(arr){
    const t = new THREE.DataTexture(arr, this.size, this.size, THREE.RGBAFormat, THREE.FloatType);
    t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; return t;
  }
  // write arr into a render target via a copy pass
  blit(arr, rt){
    const tex = this.makeDataTex(arr); this.seedMat.uniforms.uTex.value = tex;
    this.renderer.setRenderTarget(rt); this.renderer.render(this.seedScene, this.cam); this.renderer.setRenderTarget(null); tex.dispose();
  }
  seed(arr){ // initial positions: scattered far out so they fly in
    const N = this.count, a = new Float32Array(N * 4);
    for (let i = 0; i < N; i++){ const r = 9 + Math.random() * 6; const th = Math.random() * 6.2832, ph = Math.acos(2 * Math.random() - 1);
      a[i * 4] = r * Math.sin(ph) * Math.cos(th); a[i * 4 + 1] = r * Math.sin(ph) * Math.sin(th); a[i * 4 + 2] = r * Math.cos(ph); a[i * 4 + 3] = 1.0; }
    this.blit(a, this.pos[0]); this.blit(a, this.pos[1]);
    this.renderer.setRenderTarget(this.vel[0]); this.renderer.render(this.zeroScene, this.cam);
    this.renderer.setRenderTarget(this.vel[1]); this.renderer.render(this.zeroScene, this.cam);
    this.renderer.setRenderTarget(null);
    this.setTargetImmediate(arr);
  }
  setTargetImmediate(arr){
    this.curTarget.set(arr);
    this.targetA.image.data.set(arr); this.targetA.needsUpdate = true;
    this.targetB.image.data.set(arr); this.targetB.needsUpdate = true;
    this.morph = 1;
  }
  morphTo(arr){
    // freeze the current effective target into A, new into B
    const m = this.morph, s = m * m * (3 - 2 * m);
    const A = this.targetA.image.data, B = this.targetB.image.data, C = this.curTarget;
    if (s < 0.999){ for (let i = 0; i < C.length; i++) C[i] = A[i] + (B[i] - A[i]) * s; } else { C.set(B); }
    A.set(C); this.targetA.needsUpdate = true;
    B.set(arr); this.targetB.needsUpdate = true;
    this.morph = 0;
  }
  step(dt, time){
    const u = this.velMat.uniforms;
    u.uPos.value = this.pos[this.cur].texture; u.uVel.value = this.vel[this.cur].texture; u.uDt.value = dt; u.uTime.value = time; u.uMorph.value = this.morph;
    const nxt = 1 - this.cur;
    this.renderer.setRenderTarget(this.vel[nxt]); this.renderer.render(this.velScene, this.cam);
    const p = this.posMat.uniforms;
    p.uPos.value = this.pos[this.cur].texture; p.uVel.value = this.vel[nxt].texture; p.uDt.value = dt;
    this.renderer.setRenderTarget(this.pos[nxt]); this.renderer.render(this.posScene, this.cam);
    this.renderer.setRenderTarget(null);
    this.cur = nxt;
    u.uImpulse.value = 0;
  }
  get posTexture(){ return this.pos[this.cur].texture; }
}

function makeParticlePoints(sim){
  const N = sim.count, size = sim.size;
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(N * 3), uv = new Float32Array(N * 2), rnd = new Float32Array(N);
  for (let i = 0; i < N; i++){ uv[i * 2] = ((i % size) + 0.5) / size; uv[i * 2 + 1] = (Math.floor(i / size) + 0.5) / size; rnd[i] = Math.random(); }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aUv', new THREE.BufferAttribute(uv, 2));
  geo.setAttribute('aRand', new THREE.BufferAttribute(rnd, 1));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 100);
  const mat = new THREE.ShaderMaterial({
    vertexShader: POINT_VERT, fragmentShader: POINT_FRAG, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uPos: { value: null }, uSize: { value: 1.7 }, uPR: { value: 1 }, uScale: { value: 1 }, uTime: { value: 0 },
      uColA: { value: new THREE.Color('#4f7cff') }, uColB: { value: new THREE.Color('#ff4fd8') }, uColC: { value: new THREE.Color('#ffffff') } }
  });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; return pts;
}

class Sparks {
  constructor(max = 2600){
    this.max = max; this.pos = new Float32Array(max * 3); this.vel = new Float32Array(max * 3); this.life = new Float32Array(max); this.maxLife = new Float32Array(max); this.size = new Float32Array(max); this.head = 0;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.lifeAttr = new THREE.BufferAttribute(new Float32Array(max), 1); geo.setAttribute('aLife', this.lifeAttr);
    geo.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 100);
    this.mat = new THREE.ShaderMaterial({ vertexShader: SPARK_VERT, fragmentShader: SPARK_FRAG, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uPR: { value: 1 }, uColor: { value: new THREE.Color('#ffffff') } } });
    this.points = new THREE.Points(geo, this.mat); this.points.frustumCulled = false;
  }
  emit(x, y, z, vx, vy, vz, n, spread = 1.4){
    for (let k = 0; k < n; k++){
      const i = this.head; this.head = (this.head + 1) % this.max;
      this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z;
      this.vel[i * 3] = vx * 0.35 + gauss() * spread; this.vel[i * 3 + 1] = vy * 0.35 + gauss() * spread; this.vel[i * 3 + 2] = vz * 0.35 + gauss() * spread;
      this.maxLife[i] = this.life[i] = 0.45 + Math.random() * 0.6; this.size[i] = 2.5 + Math.random() * 4;
    }
    this.points.geometry.attributes.aSize.needsUpdate = true;
  }
  update(dt){
    const L = this.lifeAttr.array;
    for (let i = 0; i < this.max; i++){
      if (this.life[i] <= 0){ L[i] = 0; continue; }
      this.life[i] -= dt; const f = Math.pow(0.9, dt * 60);
      this.vel[i * 3] *= f; this.vel[i * 3 + 1] = this.vel[i * 3 + 1] * f + 0.6 * dt; this.vel[i * 3 + 2] *= f;
      this.pos[i * 3] += this.vel[i * 3] * dt; this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt; this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      L[i] = Math.max(0, this.life[i] / this.maxLife[i]);
    }
    this.points.geometry.attributes.position.needsUpdate = true; this.lifeAttr.needsUpdate = true;
  }
}

function makeStarfield(n = 2200){
  const geo = new THREE.BufferGeometry(); const p = new Float32Array(n * 3), s = new Float32Array(n), ph = new Float32Array(n);
  for (let i = 0; i < n; i++){ const r = 40 + Math.random() * 30; const th = Math.random() * 6.2832, phi = Math.acos(2 * Math.random() - 1);
    p[i * 3] = r * Math.sin(phi) * Math.cos(th); p[i * 3 + 1] = r * Math.sin(phi) * Math.sin(th); p[i * 3 + 2] = r * Math.cos(phi); s[i] = 1 + Math.random() * 2.2; ph[i] = Math.random() * 6.2832; }
  geo.setAttribute('position', new THREE.BufferAttribute(p, 3)); geo.setAttribute('aSize', new THREE.BufferAttribute(s, 1)); geo.setAttribute('aPhase', new THREE.BufferAttribute(ph, 1));
  const mat = new THREE.ShaderMaterial({ vertexShader: STAR_VERT, fragmentShader: STAR_FRAG, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uPR: { value: 1 }, uTime: { value: 0 } } });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; return pts;
}

function makeGlowTexture(){
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64); grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.35, 'rgba(255,255,255,.35)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); return t;
}

function makeBackdrop(){
  const geo = new THREE.PlaneGeometry(2, 2);
  const mat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.99999, 1.0); }`,
    fragmentShader: `precision highp float; varying vec2 vUv; uniform float uAspect;
      void main(){ vec2 p = (vUv - vec2(0.5, 0.42)) * vec2(uAspect, 1.0); float r = length(p);
        vec3 c = mix(vec3(0.055, 0.07, 0.165), vec3(0.016, 0.02, 0.05), smoothstep(0.0, 0.8, r));
        gl_FragColor = vec4(c, 1.0); }`,
    uniforms: { uAspect: { value: 1 } } });
  const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = -10; return m;
}
