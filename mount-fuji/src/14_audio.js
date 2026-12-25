/* ============================== 15. SOUND (Web Audio, fully synthesised, off by default) ==============================
   Wind (rises with altitude and weather), morning birdsong, summer-night insects, rain, lake lapping,
   eruption rumble, and distance-delayed booms / thunder / fireworks.  Levels follow the camera. */
const Snd = {
  ctx: null, on: false, g: {}, birdT: 0,
  init() {},
  enable(on) {
    this.on = on;
    if (on && !this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) { this.on = false; return; }
      let ctx; try { ctx = new AC(); } catch (e) { this.on = false; return; }
      this.ctx = ctx;
      const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0), r = mulberry32(99);
      for (let i = 0; i < len; i++) d[i] = r() * 2 - 1; this.noise = buf;
      this.master = ctx.createGain(); this.master.gain.value = 0; this.master.connect(ctx.destination);
      const loop = (type, freq, q) => { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q || 0.7;
        const g = ctx.createGain(); g.gain.value = 0; s.connect(f); f.connect(g); g.connect(this.master); s.start(0, Math.random() * 1.9); return { f: f, g: g }; };
      this.g.wind = loop('bandpass', 480, 0.6); this.g.windLow = loop('lowpass', 150, 0.5); this.g.rain = loop('highpass', 1900, 0.4);
      this.g.lake = loop('bandpass', 620, 1.1); this.g.rumble = loop('lowpass', 62, 0.8);
      const osc = (f, type) => { const o = ctx.createOscillator(); o.type = type || 'sine'; o.frequency.value = f; const g = ctx.createGain(); g.gain.value = 0; o.connect(g); o.start(); return { o: o, g: g }; };
      // insects: two carriers, amplitude-modulated chirr
      const mk = (cf, mf) => { const c = osc(cf, 'sine'), m = osc(mf, 'square'), out = ctx.createGain(); out.gain.value = 0; m.g.gain.value = 0.5; c.g.gain.value = 0.5; m.g.connect(c.g.gain); c.g.connect(out); out.connect(this.master); return out; };
      this.g.ins1 = mk(4300, 31); this.g.ins2 = mk(5650, 44);
      const sub = osc(33, 'sine'); sub.g.connect(this.master); this.g.sub = sub.g;
    }
    if (this.ctx) { if (on) this.ctx.resume(); this.master.gain.setTargetAtTime(on ? CONFIG.audio.master : 0, this.ctx.currentTime, 0.2); }
  },
  set(node, v, tc) { node.gain.setTargetAtTime(v, this.ctx.currentTime, tc || 0.4); },
  /** short noise burst through a low-pass: thunder, booms, fireworks */
  burst(delay, freq, dur, vol) {
    if (!this.on || !this.ctx) return; const ctx = this.ctx, t0 = ctx.currentTime + Math.min(delay, 60);
    const s = ctx.createBufferSource(); s.buffer = this.noise; s.loop = true; const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(freq, t0); f.frequency.exponentialRampToValueAtTime(Math.max(freq * 0.25, 25), t0 + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol, t0 + 0.03); g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
    s.connect(f); f.connect(g); g.connect(this.master); s.start(t0, Math.random()); s.stop(t0 + dur + 0.1);
  },
  thunder(dist, power) { const v = clamp(power * 5000 / (dist + 2500), 0, 1.3); this.burst(dist / CONFIG.eruption.soundSpeed, 260, 3.5 + Math.random() * 2.5, v); this.burst(dist / CONFIG.eruption.soundSpeed + 0.25, 90, 6, v * 0.8); },
  boom(dist, power) { const v = clamp(power * 26000 / (dist + 9000), 0.15, 1.6); this.burst(0, 150, 5, v); this.burst(0.05, 48, 9, v * 1.2); },   // already delayed by the visible shock front
  firework(dist) { const d = dist / CONFIG.eruption.soundSpeed + 1.25, v = clamp(1500 / (dist + 1200), 0.03, 0.6); this.burst(d, 900, 0.5, v); this.burst(d + 0.02, 140, 1.3, v); },
  chirp() {
    const ctx = this.ctx, t0 = ctx.currentTime + 0.02, n = 2 + ((Math.random() * 4) | 0), base = 2300 + Math.random() * 2400, pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    const g = ctx.createGain(); g.gain.value = 0; if (pan) { pan.pan.value = Math.random() * 1.6 - 0.8; g.connect(pan); pan.connect(this.master); } else g.connect(this.master);
    const o = ctx.createOscillator(); o.type = 'sine'; o.connect(g); o.start(t0);
    for (let i = 0; i < n; i++) { const a = t0 + i * 0.11, f = base * (1 + (Math.random() - 0.3) * 0.25);
      o.frequency.setValueAtTime(f, a); o.frequency.exponentialRampToValueAtTime(f * (1.15 + Math.random() * 0.4), a + 0.06);
      g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime(this.birdVol, a + 0.012); g.gain.exponentialRampToValueAtTime(0.0006, a + 0.085); }
    o.stop(t0 + n * 0.11 + 0.1);
  },
  update(dt) {
    if (!this.on || !this.ctx) return;
    const E = Envs[0]; if (!E || !E.v) return;
    const cam = Cam.cam, ex = U.uExag.value, alt = cam.position.y / ex, agl = Math.max(cam.position.y - groundY(cam.position.x, cam.position.z), 0);
    const W = S.W, ws = S.wind.s, m = E.month, er = Eruption.env, c = Eruption.c;
    const low = smooth(2600, 1500, alt) * smooth(900, 120, agl);                // near the ground, below the tree line
    // wind: stronger and lower-pitched whistle with altitude, gusting
    const gust = 0.75 + 0.25 * Math.sin(S.t * 0.7) * Math.sin(S.t * 0.23 + 1);
    const wind = (0.03 + ws * 0.32 + smooth(1500, 3700, alt) * 0.2 + W.rain * 0.08) * gust;
    this.set(this.g.wind.g, wind * 0.5); this.g.wind.f.frequency.setTargetAtTime(380 + ws * 520 + 120 * gust, this.ctx.currentTime, 0.5);
    this.set(this.g.windLow.g, wind * 0.9);
    this.set(this.g.rain.g, W.rain * 0.33 * smooth(W.top + 400, W.base, alt));
    // lake lapping: only near a shore, gentle swell
    let ld = 1e9; CONFIG.geo.lakes.forEach(l => { ld = Math.min(ld, Math.abs(lakeCapsuleDist(l, cam.position.x, cam.position.z))); });
    const swell = 0.5 + 0.5 * Math.sin(S.t * 1.7) * Math.sin(S.t * 0.61);
    this.set(this.g.lake.g, smooth(260, 20, ld) * smooth(120, 5, agl) * 0.16 * swell * (1 - W.rain * 0.5), 0.15);
    // birdsong in the morning (spring–summer richest), insects on summer nights
    const birds = smooth(4.3, 5.2, E.time) * smooth(10.5, 8.0, E.time) * low * (0.25 + 0.75 * smooth(2.5, 4.5, m) * smooth(10.5, 8.5, m)) * (1 - W.rain) * (1 - er.ashFall);
    this.birdVol = 0.10 * birds; this.birdT -= dt; if (birds > 0.05 && this.birdT <= 0) { this.birdT = 0.25 + Math.random() * (2.2 - 1.6 * birds); this.chirp(); }
    const ins = smooth(5.5, 6.5, m) * smooth(9.4, 8.6, m) * E.v.night * low * (1 - W.rain * 0.7);
    this.set(this.g.ins1, ins * 0.045 * (0.7 + 0.3 * Math.sin(S.t * 0.9))); this.set(this.g.ins2, ins * 0.03 * (0.7 + 0.3 * Math.sin(S.t * 1.3 + 2)));
    // eruption: deep rumble that grows with activity and proximity
    let rum = 0; if (Eruption.everStarted && c) { const d = Math.hypot(cam.position.x - Eruption.main.x, cam.position.z - Eruption.main.z); rum = (c.dens * 0.6 + c.fountain * 0.5 + er.quake * 0.8) * (0.25 + 0.75 * Math.exp(-d / 12000)); }
    this.set(this.g.rumble.g, Math.min(rum, 1.4) * 0.9, 0.3); this.set(this.g.sub, Math.min(rum, 1.4) * 0.22 * (0.8 + 0.2 * Math.sin(S.t * 5)), 0.3);
  }
};
