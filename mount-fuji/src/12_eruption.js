/* ============================== 13. ERUPTION (hypothetical simulation) ==============================
   A scripted, physically inspired sequence on a scrub-able timeline:
   unrest → opening blast → column & umbrella → volcanic lightning → fountains & bombs → lava flows →
   pyroclastic flows → ash fall → waning → aftermath.
   Stateless parts (column height, ash amount, shock front …) are pure functions of timeline time, so the
   scrubber can jump anywhere; the stateful parts (lava flow, scorch) are re-simulated on demand. */
const Eruption = {
  active: false, t: 0, speed: 1, intensity: 1, style: 'A', keep: true, resetting: false, everStarted: false,
  env: { ashFall: 0, ashCover: 0, quake: 0, stage: -1, glow: 0 },
  vents: [], main: V3(0, 0, 0), bombs: [], pdc: [], fires: [], lava: null, simT: 0, lastT: 0, uploadT: 0, lights: [],

  init() {
    const W = CONFIG.world, N = W.lavaSize;
    this.lava = { N: N, half: W.lavaHalf, cell: 2 * W.lavaHalf / N, base: null, h: new Float32Array(N * N), heat: new Float32Array(N * N), mud: new Float32Array(N * N),
      data: new Uint8Array(N * N * 4), act: new Int32Array(N * N), nAct: 0, inAct: new Uint8Array(N * N), water: null, dirty: false };
    const tex = new THREE.DataTexture(this.lava.data, N, N, THREE.RGBAFormat); tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true;
    this.lava.tex = tex; U.tLava.value = tex;
    this.T = {}; CONFIG.eruption.stages.forEach(s => { this.T[s.id] = s.t; });
  },
  /** terrain heights and lake flags on the lava grid (built the first time an eruption starts) */
  prepareGrid() {
    const L = this.lava; if (L.base) return;
    const N = L.N; L.base = new Float32Array(N * N); L.water = new Uint8Array(N * N);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) L.base[j * N + i] = groundRaw((i + 0.5) * L.cell - L.half, (j + 0.5) * L.cell - L.half);
    CONFIG.geo.lakes.forEach(l => { const pad = l.r * 1400 + 300, x0 = Math.min(l.a[0], l.b[0]) * 1e3 - pad, x1 = Math.max(l.a[0], l.b[0]) * 1e3 + pad, z0 = Math.min(l.a[1], l.b[1]) * 1e3 - pad, z1 = Math.max(l.a[1], l.b[1]) * 1e3 + pad;
      const i0 = clamp(Math.floor((x0 + L.half) / L.cell), 0, N - 1), i1 = clamp(Math.ceil((x1 + L.half) / L.cell), 0, N - 1), j0 = clamp(Math.floor((z0 + L.half) / L.cell), 0, N - 1), j1 = clamp(Math.ceil((z1 + L.half) / L.cell), 0, N - 1);
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (L.base[j * N + i] < l.level - 0.3) L.water[j * N + i] = 1; });
  },
  start(style) {
    if (style) this.style = style;
    this.prepareGrid(); this.clearState();
    const st = CONFIG.eruption.styles[this.style];
    this.vents = st.vents.map(v => { const p = azr(v[0], v[1]); return V3(p[0], groundRaw(p[0], p[1]), p[1]); });
    this.main.set(0, 0, 0); this.vents.forEach(v => this.main.add(v)); this.main.multiplyScalar(1 / this.vents.length);
    // steam cracks that open during the unrest
    this.cracks = [0, 1, 2, 3].map(i => { const a = i * 1.7 + 0.4, r = 120 + i * 110; return [this.main.x + Math.cos(a) * r, this.main.z + Math.sin(a) * r]; });
    this.active = true; this.everStarted = true; this.t = 0; this.lastT = 0; this.simT = 0; this.resetting = false; U.uDamage.value = 1;
    this.planPDC(); this.bombs = [];
    for (let i = 0; i < CONFIG.eruption.bombs; i++) this.bombs.push({ next: this.T.fountain + Math.random() * 6, fly: false, p0: V3(), v0: V3(), t0: 0, tl: 0, trail: 0 });
  },
  stop() { this.active = false; },
  clearState() {
    const L = this.lava; L.h.fill(0); L.heat.fill(0); L.mud.fill(0); L.data.fill(0); L.inAct.fill(0); L.nAct = 0; L.tex.needsUpdate = true;
    this.fires = []; this.simT = 0; clearPuffs(); this.lights = [];
    for (let i = 0; i < 4; i++) { U.uPLCol.value[i].set(0, 0, 0); U.uMelt.value[i].set(0, 0, 0, 0); }
  },
  /** smoothly restore the landscape */
  reset() { if (!this.everStarted) return; this.resetting = true; this.active = false; },
  setTime(t) { t = clamp(t, 0, CONFIG.eruption.duration); if (t < this.simT - 0.01) { const L = this.lava; L.h.fill(0); L.heat.fill(0); L.mud.fill(0); L.data.fill(0); L.inAct.fill(0); L.nAct = 0; L.dirty = true; this.simT = 0; this.fires = []; clearPuffs(); this.bombs.forEach(b => { b.fly = false; b.next = Math.max(t, this.T.fountain) + Math.random() * 5; }); }
    this.t = t; this.lastT = t; },

  /* ---- stateless timeline curves ---- */
  curves(t) {
    const T = this.T, st = CONFIG.eruption.styles[this.style], I = this.intensity, D = CONFIG.eruption.duration, c = {};
    c.unrest = smooth(0, T.blast - 4, t) * (1 - smooth(T.blast, T.blast + 6, t));
    const swarm = Math.max(0, Math.sin(t * 0.9) * Math.sin(t * 2.3 + 1) * Math.sin(t * 5.1)) * 1.6;
    c.quake = c.unrest * (0.25 + swarm) + smooth(T.blast, T.blast + 0.3, t) * Math.exp(-Math.max(t - T.blast, 0) / 5) * 2.2 + smooth(T.column, T.column + 10, t) * (1 - smooth(T.waning, T.after, t)) * 0.12;
    const wane = 1 - smooth(T.waning, T.after, t);
    const rise = t > T.blast ? 1 - Math.exp(-(t - T.blast) / 13) : 0;
    c.height = st.column * (0.55 + 0.45 * I) * rise * (0.13 + 0.87 * wane);
    c.umbR = st.umbrella * (0.6 + 0.4 * I) * smooth(T.column + 8, T.ash + 60, t) * (0.25 + 0.75 * wane);
    c.drift = clamp((t - T.column - 8) * 150, 0, 70000) * (0.4 + 0.6 * S.wind.s * 2);
    c.dens = smooth(T.blast - 0.5, T.blast + 3, t) * (0.35 + 0.65 * wane);
    c.ashy = st.plumeAsh * smooth(T.blast, T.column + 4, t) * (0.12 + 0.88 * wane);
    c.fountain = st.fountain * I * smooth(T.fountain, T.fountain + 8, t) * (1 - smooth(T.waning, T.waning + 30, t));
    c.lava = st.lavaRate * I * smooth(T.lava, T.lava + 10, t) * (1 - smooth(T.waning, T.waning + 22, t));
    c.ashFall = st.ash * Math.min(I, 1.3) * smooth(T.ash - 8, T.ash + 35, t) * (0.12 + 0.88 * (1 - smooth(T.waning, D, t)));
    c.ashCover = st.ash * smooth(T.ash - 6, T.waning + 10, t);
    c.lightning = (t > T.lightning && t < T.waning + 12) ? 0.95 * I * st.plumeAsh : 0;
    c.shockR = t > T.blast ? (t - T.blast) * CONFIG.eruption.soundSpeed : -1;
    c.shockS = t > T.blast ? Math.exp(-(t - T.blast) / 45) : 0;
    let si = -1; CONFIG.eruption.stages.forEach((s, i) => { if (t >= s.t) si = i; }); c.stage = si;
    return c;
  },
  planPDC() {
    const st = CONFIG.eruption.styles[this.style]; this.pdc = [];
    st.pdc.forEach((te, ei) => { const n = 3 + (ei % 2);
      for (let k = 0; k < n; k++) { const a = Math.random() * 6.283; let x = this.main.x + Math.cos(a) * 260, z = this.main.z + Math.sin(a) * 260, dx = Math.cos(a), dz = Math.sin(a); const pts = [[x, z]];
        for (let s = 0; s < 150; s++) { const e = 50, gx = (groundRaw(x + e, z) - groundRaw(x - e, z)) / (2 * e), gz = (groundRaw(x, z + e) - groundRaw(x, z - e)) / (2 * e), gl = Math.hypot(gx, gz);
          if (gl < 0.035 && s > 20) break; dx = dx * 0.55 - gx / (gl + 1e-4) * 0.45; dz = dz * 0.55 - gz / (gl + 1e-4) * 0.45; const dl = Math.hypot(dx, dz) || 1; dx /= dl; dz /= dl;
          x += dx * 60; z += dz * 60; if (groundRaw(x, z) < 1 || Math.abs(x) > 20000 || Math.abs(z) > 20000) break; pts.push([x, z]); }
        this.pdc.push({ t0: te + k * 1.3, v: 62 * (0.8 + Math.random() * 0.5), pts: pts, len: (pts.length - 1) * 60, acc: 0 }); } });
  },

  /* ---- lava: cellular flow on the heightmap (steepest descent, pooling, cooling, crusting) ---- */
  activate(i) { const L = this.lava; if (!L.inAct[i]) { L.inAct[i] = 1; L.act[L.nAct++] = i; } },
  tick(dt, c, snowLine) {
    const L = this.lava, N = L.N, cfg = CONFIG.eruption.lava, h = L.h, heat = L.heat, base = L.base, mud = L.mud, data = L.data;
    // sources
    if (c.lava > 0.001) { const per = cfg.source * 1000 * c.lava / this.vents.length / (L.cell * L.cell) * dt;
      this.vents.forEach(v => { const i = clamp(Math.floor((v.x + L.half) / L.cell), 1, N - 2), j = clamp(Math.floor((v.z + L.half) / L.cell), 1, N - 2), o = j * N + i; h[o] += per; heat[o] = 1; this.activate(o); }); }
    const act = L.act, nb = [1, -1, N, -N]; let n = L.nAct; const rev = (this.simT * 4 | 0) & 1;
    for (let q = 0; q < n; q++) {
      const o = act[rev ? n - 1 - q : q], th = h[o];
      const ht = heat[o], x = o % N, y = (o / N) | 0; if (x < 1 || y < 1 || x > N - 2 || y > N - 2) continue;
      // yield strength: cold lava only moves when it is thick enough → flows slow, crust over and stop
      const crit = 0.35 + 7.0 * (1 - ht) * (1 - ht) * (1 - ht), movable = th - crit;
      if (th > 0 && movable > 0.02 && ht > 0.06) {
        const top = base[o] + th; let tot = 0; const d = [0, 0, 0, 0];
        for (let k = 0; k < 4; k++) { const p = o + nb[k], dh = top - (base[p] + h[p]); if (dh > 0) { d[k] = dh; tot += dh; } }
        if (tot > 0) { const out = Math.min(movable, tot * 0.25) * (0.4 + 0.55 * ht);
          for (let k = 0; k < 4; k++) if (d[k] > 0) { const p = o + nb[k], amt = out * d[k] / tot, was = h[p];
              heat[p] = (heat[p] * was + ht * amt) / (was + amt); h[p] = was + amt;
              if (!L.inAct[p]) { this.activate(p); this.onNewCell(p, snowLine); } }
          h[o] = th - out; }
      }
      // cooling: thin lava cools fast, lake water quenches
      if (th > 0) { let cool = cfg.cool * (1 + 1.2 / (th + 0.4)) * (c.lava > 0.05 ? 1 : 3.2);          // once the supply stops the field crusts over quickly
        if (L.water[o]) { cool += cfg.quench; if (ht > 0.25 && Math.random() < 0.03) this.steamAt(o, 1); }
        heat[o] = Math.max(0, ht - cool * dt); }
      // lahar mud runs ahead, thins and soaks away
      const md = mud[o]; if (md > 0.01) { let low = -1, lowH = base[o]; for (let k = 0; k < 4; k++) { const p = o + nb[k]; if (base[p] < lowH) { lowH = base[p]; low = p; } }
        if (low >= 0 && !L.water[o]) { mud[low] += md * 0.86; this.activate(low); } mud[o] = md * 0.1; }
      const b4 = o * 4; data[b4] = Math.min(255, heat[o] * 255); data[b4 + 1] = Math.min(255, h[o] / cfg.maxThick * 255);
      if (mud[o] > 0.01 || md > 0.01) data[b4 + 3] = Math.max(data[b4 + 3], Math.min(255, md * 400));
    }
    // drop cells that are cold and no longer carrying mud
    let w = 0; n = L.nAct; for (let q = 0; q < n; q++) { const o = act[q]; if (heat[o] > 0.012 || mud[o] > 0.01) act[w++] = o; else L.inAct[o] = 0; } L.nAct = w;
    L.dirty = true;
  },
  onNewCell(o, snowLine) {
    const L = this.lava, N = L.N, data = L.data, x = o % N, y = (o / N) | 0;
    // scorch the surroundings (forest edge fires), melt snow into lahars
    for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) { const p = (y + dj) * N + x + di; if (p < 0 || p >= N * N) continue; const f = 255 * Math.max(0, 1 - Math.hypot(di, dj) / 3); if (data[p * 4 + 2] < f) data[p * 4 + 2] = f; }
    const wx = (x + 0.5) * L.cell - L.half, wz = (y + 0.5) * L.cell - L.half, e = L.base[o];
    if (e > snowLine) { L.mud[o] += 0.6; if (Math.random() < 0.25) this.steamAt(o, 0.7); }
    else if (e < 2400 && maskAt(wx, wz, 2) > 0.4 && Math.random() < 0.10 && this.fires.length < 70) this.fires.push({ x: wx + (Math.random() - 0.5) * 60, z: wz + (Math.random() - 0.5) * 60, life: 10 + Math.random() * 16, acc: 0 });
  },
  steamAt(o, k) { const L = this.lava, x = (o % L.N + 0.5) * L.cell - L.half, z = (((o / L.N) | 0) + 0.5) * L.cell - L.half, y = (L.base[o] + L.h[o]) * U.uExag.value;
    spawnPuff(x, y + 10, z, (Math.random() - 0.5) * 6, 14 + Math.random() * 16, (Math.random() - 0.5) * 6, 5 + Math.random() * 4, 70 * k, 55 * k, 0, 0.5, 0.15, 0.3); },
  paintScorch(x, z, rad, amt) { const L = this.lava, N = L.N, ci = Math.floor((x + L.half) / L.cell), cj = Math.floor((z + L.half) / L.cell), r = Math.ceil(rad / L.cell);
    for (let j = cj - r; j <= cj + r; j++) for (let i = ci - r; i <= ci + r; i++) { if (i < 0 || j < 0 || i >= N || j >= N) continue; const f = 255 * amt * Math.max(0, 1 - Math.hypot(i - ci, j - cj) / (r + 0.5)), p = (j * N + i) * 4 + 2; if (L.data[p] < f) L.data[p] = f; }
    L.dirty = true; },
  /** brightest lava regions become point lights (they light slopes, smoke, clouds and reflect in the lakes) */
  findLights() {
    const L = this.lava, N = L.N, B = 24, bins = new Float32Array(B * B * 3), act = L.act, sz = N / B;
    for (let q = 0; q < L.nAct; q += 2) { const o = act[q], ht = L.heat[o]; if (ht < 0.3) continue; const x = o % N, y = (o / N) | 0, b = (Math.floor(y / sz) * B + Math.floor(x / sz)) * 3; bins[b] += ht; bins[b + 1] += x * ht; bins[b + 2] += y * ht; }
    const top = []; for (let b = 0; b < B * B; b++) if (bins[b * 3] > 0.5) top.push(b); top.sort((a, b) => bins[b * 3] - bins[a * 3]);
    this.lights = top.slice(0, 3).map(b => { const w = bins[b * 3], x = (bins[b * 3 + 1] / w + 0.5) * L.cell - L.half, z = (bins[b * 3 + 2] / w + 0.5) * L.cell - L.half; return { x: x, z: z, w: Math.min(w / 40, 1) }; });
  },

  update(dt) {
    const E = this.env, T = this.T, cfg = CONFIG.eruption;
    if (this.resetting) { U.uDamage.value = damp(U.uDamage.value, 0, 1.6, dt);
      if (U.uDamage.value < 0.02) { this.clearState(); this.t = 0; this.lastT = 0; this.resetting = false; this.everStarted = false; U.uDamage.value = 1; this.c = null; if (typeof UI !== 'undefined') UI.sync(); } }
    if (!this.everStarted) { E.ashFall = E.ashCover = E.quake = E.glow = 0; E.stage = -1; Cam.shakeAmp = damp(Cam.shakeAmp, 0, 6, dt); U.uPlB.value.z = 0; return; }
    const prev = this.lastT;
    if (this.active) { this.t = Math.min(this.t + dt * this.speed, cfg.duration);
      if (this.t >= cfg.duration) { this.active = false; if (!this.keep) this.reset(); if (typeof UI !== 'undefined') UI.sync(); } }
    const t = this.t, c = this.c = this.curves(t), ex = U.uExag.value, sdt = Math.max(t - prev, 0); this.lastT = t;
    const cam = Cam.cam, mainY = (this.main.y + lavaAt(this.main.x, this.main.z)) * ex;
    // --- lava flow simulation catches up with the timeline (also after scrubbing)
    const E0 = Envs[0], snowLine = E0 && E0.v ? E0.v.snowLine + 150 : 9000;
    let ticks = 0; while (this.simT + cfg.lava.tick <= t && ticks < 160) { const cs = this.curves(this.simT); this.tick(cfg.lava.tick, cs, snowLine); this.simT += cfg.lava.tick; ticks++; }
    this.uploadT += dt; if (this.lava.dirty && this.uploadT > 0.11) { this.lava.tex.needsUpdate = true; this.lava.dirty = false; this.uploadT = 0; if (ticks) this.findLights(); }
    // --- environment outputs
    const loc = ashFootprint(cam.position.x, cam.position.z, this.main, S.wind);
    E.ashFall = damp(E.ashFall, c.ashFall * loc, 1.2, dt); E.ashCover = c.ashCover; E.stage = c.stage; E.glow = c.fountain;
    // shock front: ripple, delayed boom and jolt when it reaches the camera
    const dCam = cam.position.distanceTo(_ev.set(this.main.x, mainY, this.main.z));
    let jolt = 0; if (c.shockR >= dCam && this.prevShock < dCam && this.prevShock >= 0 && sdt > 0) { jolt = 1; Snd.boom(dCam, 1); this.jolt = 1; }
    this.prevShock = c.shockR; this.jolt = Math.max(0, (this.jolt || 0) - dt * 0.8);
    const near = Math.exp(-dCam / 14000);
    E.quake = c.quake * (0.25 + 0.75 * near) + this.jolt * 1.2;
    Cam.shakeAmp = damp(Cam.shakeAmp, E.quake * cfg.shake * 0.55, 8, dt);
    if (sdt <= 0) return;                       // paused or scrubbed: no new transient effects
    // --- unrest: steam jets, melting snow, small rockfalls
    if (c.unrest > 0.02 || (t > T.blast && t < T.column + 12)) {
      this.acc1 = (this.acc1 || 0) + sdt * 18 * (c.unrest + 0.5 * c.dens);
      while (this.acc1 > 1) { this.acc1--; const k = this.cracks[(Math.random() * 4) | 0], x = k[0] + (Math.random() - 0.5) * 30, z = k[1] + (Math.random() - 0.5) * 30;
        spawnPuff(x, groundY(x, z) + 4, z, (Math.random() - 0.5) * 5, 22 + Math.random() * 20, (Math.random() - 0.5) * 5, 3.5 + Math.random() * 3, 22, 26, 0, 0.5, 0, 0.5); }
      this.acc2 = (this.acc2 || 0) + sdt * c.quake * 2.2;
      while (this.acc2 > 1) { this.acc2--; const a = Math.random() * 6.283, r = 500 + Math.random() * 2600, x = Math.cos(a) * r, z = Math.sin(a) * r, e = 30;
        const gx = (groundRaw(x + e, z) - groundRaw(x - e, z)) / (2 * e), gz = (groundRaw(x, z + e) - groundRaw(x, z - e)) / (2 * e), gl = Math.hypot(gx, gz);
        if (gl > 0.45) for (let q = 0; q < 3; q++) spawnPuff(x, groundY(x, z) + 6, z, -gx / gl * (18 + q * 6), -6, -gz / gl * (18 + q * 6), 4 + Math.random() * 3, 14, 12, 3, 0.4, 0, 0.3); }
    }
    // --- opening blast: one burst of steam and grey ash
    if (prev < T.blast && t >= T.blast) { for (let i = 0; i < 70; i++) { const a = Math.random() * 6.283, el = 0.35 + Math.random() * 1.15, sp = 60 + Math.random() * 150;
        spawnPuff(this.main.x, mainY + 20, this.main.z, Math.cos(a) * Math.cos(el) * sp, Math.sin(el) * sp, Math.sin(a) * Math.cos(el) * sp, 7 + Math.random() * 7, 90, 85, i % 3 ? 1 : 0, 0.75, 0.3, 0.55); }
      this.prevShock = 0; S.flash = Math.max(S.flash, 0.5); }
    // --- volcanic lightning inside the column
    if (c.lightning > 0 && c.height > 1500) { this.accL = (this.accL || 0) + sdt * c.lightning; if (this.accL > 1) { this.accL = Math.random() * 0.5;
        const hh = c.height, h0 = hh * (0.12 + Math.random() * 0.55), rr = (300 + h0 * 0.12), a = Math.random() * 6.283, a2 = a + 1.5 + Math.random() * 2;
        const p0 = new THREE.Vector3(this.main.x + Math.cos(a) * rr + S.wind.x * hh * 0.2 * Math.pow(h0 / hh, 2), mainY + h0, this.main.z + Math.sin(a) * rr + S.wind.z * hh * 0.2 * Math.pow(h0 / hh, 2));
        const p1 = new THREE.Vector3(p0.x + Math.cos(a2) * rr * 1.6, p0.y + (Math.random() - 0.35) * 2200, p0.z + Math.sin(a2) * rr * 1.6);
        strikeLightning(p0, p1, 1.2, true); } }
    // --- fountains: glowing ballistic bombs on true parabolic arcs, with smoke trails, dust and fires where they land
    if (c.fountain > 0.02 || this.bombs.some(b => b.fly)) {
      const g = cfg.gravity;
      this.bombs.forEach(b => {
        if (!b.fly) { if (c.fountain > 0.05 && t >= b.next) { const v = this.vents[(Math.random() * this.vents.length) | 0], a = Math.random() * 6.283, el = (48 + Math.random() * 36) * DEG, sp = (70 + Math.random() * 150) * Math.sqrt(c.fountain);
            b.p0.set(v.x, (v.y + lavaAt(v.x, v.z)) * ex + 8, v.z); b.v0.set(Math.cos(a) * Math.cos(el) * sp, Math.sin(el) * sp, Math.sin(a) * Math.cos(el) * sp); b.t0 = t; b.fly = true; b.trail = 0;
            let tl = 2; for (; tl < 90; tl += 0.25) { const x = b.p0.x + b.v0.x * tl, z = b.p0.z + b.v0.z * tl, y = b.p0.y + b.v0.y * tl - 0.5 * g * tl * tl; if (y < groundY(x, z)) break; } b.tl = tl; } return; }
        const tau = t - b.t0, x = b.p0.x + b.v0.x * tau, z = b.p0.z + b.v0.z * tau, y = b.p0.y + b.v0.y * tau - 0.5 * g * tau * tau;
        if (tau >= b.tl) { b.fly = false; b.next = t + 0.5 + Math.random() * 5 / Math.max(c.fountain, 0.2); const gy = groundY(x, z);
          for (let q = 0; q < 4; q++) spawnPuff(x, gy + 5, z, (Math.random() - 0.5) * 22, 8 + Math.random() * 12, (Math.random() - 0.5) * 22, 3 + Math.random() * 3, 16, 20, 3, 0.55, 0.25, 0.6);
          this.paintScorch(x, z, 70, 0.8); if (maskAt(x, z, 2) > 0.3 && groundRaw(x, z) < 2500 && this.fires.length < 70) this.fires.push({ x: x, z: z, life: 8 + Math.random() * 12, acc: 0 }); return; }
        spawnPuff(x, y, z, 0, 0, 0, 0.14, 22, 0, 2, 1, 1, 0);
        b.trail += sdt; if (b.trail > 0.07) { b.trail = 0; spawnPuff(x, y, z, b.v0.x * 0.05, 1, b.v0.z * 0.05, 2.2, 9, 9, 1, 0.3, 0.3, 0.4); }
      });
    }
    // --- forest-edge fires
    for (let i = this.fires.length - 1; i >= 0; i--) { const f = this.fires[i]; f.life -= sdt; if (f.life <= 0) { this.fires.splice(i, 1); continue; }
      f.acc += sdt * 7; while (f.acc > 1) { f.acc--; const gy = groundY(f.x, f.z);
        spawnPuff(f.x + (Math.random() - 0.5) * 26, gy + 5, f.z + (Math.random() - 0.5) * 26, (Math.random() - 0.5) * 3, 9 + Math.random() * 9, (Math.random() - 0.5) * 3, 0.9 + Math.random() * 0.8, 20, 6, 2, 0.9, 0.9, 0.2);
        if (Math.random() < 0.4) spawnPuff(f.x, gy + 16, f.z, 0, 10 + Math.random() * 6, 0, 5 + Math.random() * 4, 26, 22, 1, 0.3, 0.1, 0.25); } }
    // --- pyroclastic density currents racing down the gullies
    this.pdc.forEach(p => { const tau = t - p.t0; if (tau < 0 || tau > p.len / p.v + 6) return; const s = Math.min(tau * p.v, p.len);
      p.acc += sdt * 26; while (p.acc > 1) { p.acc--; const sb = Math.max(0, s - Math.random() * Math.random() * 900), i = Math.min(Math.floor(sb / 60), p.pts.length - 1), q = p.pts[i];
        const x = q[0] + (Math.random() - 0.5) * 160, z = q[1] + (Math.random() - 0.5) * 160, front = sb > s - 120;
        spawnPuff(x, groundY(x, z) + 30 + Math.random() * 40, z, (Math.random() - 0.5) * 12, 5 + Math.random() * (front ? 9 : 20), (Math.random() - 0.5) * 12, 6 + Math.random() * 6, front ? 110 : 150, 55, 1, 0.8, front ? 0.25 : 0.05, 0.35); }
      const hi = Math.min(Math.floor(s / 60), p.pts.length - 1); this.paintScorch(p.pts[hi][0], p.pts[hi][1], 200, 0.75); });
    // --- vent glow puffs & lava entering water / snow are handled in tick(); occasional steam over hot fronts
    if (this.lava.nAct > 0 && Math.random() < sdt * 5) { const o = this.lava.act[(Math.random() * this.lava.nAct) | 0]; if (this.lava.heat[o] > 0.5) this.steamAt(o, 0.5); }
  },

  /** write eruption state into the shared uniforms for the view being rendered */
  applyUniforms() {
    const c = this.c, ex = U.uExag.value;
    if (!this.everStarted || !c) { U.uPlB.value.z = 0; U.uPLCol.value[0].set(0, 0, 0); if (Particles.fountain) Particles.fountain.visible = false; if (Post.compMat) { Post.compMat.uniforms.uShockP.value.y = 0; Post.compMat.uniforms.uHeat.value.forEach(h => { h.w = 0; }); } return; }
    const st = CONFIG.eruption.styles[this.style], m = this.main, my = (m.y + lavaAt(m.x, m.z)) * ex, dmg = U.uDamage.value;
    U.uPlA.value.set(m.x, my, m.z, Math.max(c.height * ex, 1));
    U.uPlB.value.set(this.style === 'B' ? 560 : 420, 0.125, c.dens * dmg, c.ashy);
    U.uPlC.value.set(c.height * ex * 0.9, c.umbR, 1300 + c.umbR * 0.045, c.drift);
    U.uPlD.value.set(S.wind.x, S.wind.z, this.t * 95, c.fountain);
    U.uAshA.value.set(m.x, m.z, S.wind.x, S.wind.z);
    const fl = 0.75 + 0.25 * Math.sin(S.t * 13) * Math.sin(S.t * 7.3), g = c.fountain * fl * dmg;
    U.uPLPos.value[0].set(m.x, my + 120, m.z, 1300); U.uPLCol.value[0].set(5 * g, 1.55 * g, 0.28 * g);
    for (let i = 0; i < 3; i++) { const L = this.lights[i];
      if (L) { const k = L.w * (0.8 + 0.2 * Math.sin(S.t * 9 + i * 2)) * dmg; U.uPLPos.value[i + 1].set(L.x, groundY(L.x, L.z) + 40, L.z, 900); U.uPLCol.value[i + 1].set(2.4 * k, 0.7 * k, 0.11 * k); } else U.uPLCol.value[i + 1].set(0, 0, 0); }
    // melting snow around the steam cracks
    const mr = (40 + 260 * smooth(4, this.T.blast, this.t)) * dmg;
    this.cracks.forEach((k, i) => U.uMelt.value[i].set(k[0], k[1], mr, 0));
    // fountain sparks
    const F = Particles.fountainU; F.uFn.value.x = this.vents.length;
    for (let i = 0; i < 8; i++) { const v = this.vents[i]; if (v) F.uVent.value[i].set(v.x, (v.y + lavaAt(v.x, v.z)) * ex + 5, v.z, c.fountain * dmg); else F.uVent.value[i].set(0, 0, 0, 0); }
    Particles.fountain.visible = c.fountain * dmg > 0.01;
    // screen-space effects: shock ripple, heat shimmer above vents and lava
    const cu = Post.compMat.uniforms, cam = Cam.cam;
    cu.uShock.value.set(m.x, my, m.z, c.shockR); cu.uShockP.value.set(380 + c.shockR * 0.03, c.shockR > 0 ? c.shockS * 1.0 : 0);
    for (let i = 0; i < 4; i++) { const p = U.uPLPos.value[i], col = U.uPLCol.value[i], hv = cu.uHeat.value[i];
      if (col.x < 0.05) { hv.w = 0; continue; }
      _ev.set(p.x, p.y, p.z); const d = cam.position.distanceTo(_ev); _ev.project(cam);
      if (_ev.z > 1 || Math.abs(_ev.x) > 1.4 || Math.abs(_ev.y) > 1.4) { hv.w = 0; continue; }
      hv.set(_ev.x * 0.5 + 0.5, _ev.y * 0.5 + 0.5, clamp(700 / d, 0.02, 0.5), Math.min(col.x / 2, 1)); }
  },
  stageLabel() { const i = this.env.stage; return i < 0 ? 'Dormant · 静穏' : CONFIG.eruption.stages[i].label; }
};
const _ev = new THREE.Vector3();
/** thickness of new lava (m) at a point, from the simulation grid */
function lavaAt(x, z) { const L = Eruption.lava; if (!L || !L.base) return 0; const i = Math.floor((x + L.half) / L.cell), j = Math.floor((z + L.half) / L.cell); if (i < 0 || j < 0 || i >= L.N || j >= L.N) return 0; return Math.min(L.h[j * L.N + i], CONFIG.eruption.lava.maxThick) * U.uDamage.value; }
/** CPU twin of GLSL ashAt(): how strongly the plume's fallout reaches a point */
function ashFootprint(x, z, vent, wind) {
  const qx = x - vent.x, qz = z - vent.z, al = qx * wind.x + qz * wind.z, cr = -qx * wind.z + qz * wind.x, w = 7000 + Math.max(al, 0) * 0.42;
  return sat(Math.exp(-cr * cr / (w * w)) * (al > 0 ? Math.exp(-al / 110000) : Math.exp(-al * al / (9000 * 9000))) * 1.15);
}
