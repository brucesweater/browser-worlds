// ───────────────────────────────────────────────────────────────────────────
// 60 · Procedural audio (Web Audio API, nothing sampled)
//
//   pencil ─ BP ─┐                         ┌─ dry ───────────────┐
//   rain L/R ─ HP ─ LP(380→9k) ────────────┤                     │
//   umbrella patter ─ BP ──────────────────┤                     ├─ master ─ comp ─ out
//   5×3 detuned saws ─ LP(Q5, 60→2.6k) ─ pad ─┬───────────────────┤
//   sub drone (bullet-time) ────────────────│───────────────────┤
//   whoosh L/R ─ BP(∝ |dθ/dt|) ─────────────│───────────────────┤
//   thunder / release boom ─────────────────┴─ convolver (generated IR) ┘
// ───────────────────────────────────────────────────────────────────────────
const AUDIO = (() => {
  let ctx = null, N = null, muted = false, strokeAt = 0, chordAt = 0, chordI = 0, force = false;
  const CHORDS = [[73.42, 110, 174.61, 261.63, 329.63], [58.27, 87.31, 146.83, 220, 261.63], [49, 73.42, 116.54, 174.61, 220], [55, 82.41, 146.83, 196, 246.94]];
  const tgt = (param, v, tc = 0.08) => param.setTargetAtTime(v, ctx.currentTime, tc);
  function noise(sec, pink) {
    const n = Math.floor(ctx.sampleRate * sec), b = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c); let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < n; i++) {
        const w = Math.random() * 2 - 1;
        if (pink) { b0 = 0.99765 * b0 + w * 0.099046; b1 = 0.963 * b1 + w * 0.2965164; b2 = 0.57 * b2 + w * 1.0526913; d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.11; }
        else d[i] = w;
      }
    }
    return b;
  }
  function loop(buf, rate = 1) { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.playbackRate.value = rate; s.start(0, Math.random() * buf.duration); return s; }
  const gain = v => { const g = ctx.createGain(); g.gain.value = v; return g; };
  const biq = (type, f, q = 0.7) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
  const pan = v => { const p = ctx.createStereoPanner(); p.pan.value = v; return p; };
  const chain = (...n) => { for (let i = 0; i < n.length - 1; i++) n[i].connect(n[i + 1]); return n[n.length - 1]; };

  function build() {
    const master = gain(0), comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.ratio.value = 3.5; comp.attack.value = 0.01; comp.release.value = 0.3;
    chain(master, comp, ctx.destination);
    // algorithmic reverb: exponentially decaying noise with a few early reflections, darker with time
    const ir = ctx.createBuffer(2, Math.floor(ctx.sampleRate * 4.2), ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c); let lp = 0;
      for (let i = 0; i < d.length; i++) { const t = i / d.length, w = (Math.random() * 2 - 1) * Math.pow(1 - t, 3.2); const k = 0.25 + 0.7 * t; lp = lp * k + w * (1 - k); d[i] = lp * 2.2; }
      for (const ms of [11, 23, 37, 59, 83]) d[Math.floor(ctx.sampleRate * (ms + c * 3) / 1000)] += 0.5 * Math.random();
    }
    const verb = ctx.createConvolver(); verb.buffer = ir; const wet = gain(0.55); chain(verb, wet, master);
    const pinkB = noise(6, true), whiteB = noise(3, false);
    // rain bed, decorrelated left / right
    const rainLP = [], rainSrc = [], rainG = gain(0.05);
    for (const s of [-1, 1]) { const src = loop(pinkB), lp = biq('lowpass', 380, 0.5); chain(src, biq('highpass', 160), lp, pan(s * 0.65), rainG); rainLP.push(lp); rainSrc.push(src); }
    rainG.connect(master);
    // patter on vinyl: a pre-rendered buffer of thousands of tiny decaying clicks
    const pb = ctx.createBuffer(2, ctx.sampleRate * 4, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = pb.getChannelData(c); for (let k = 0; k < 520; k++) { const at = Math.floor(Math.random() * (d.length - 2000)), a = Math.pow(Math.random(), 2.2), len = 200 + Math.random() * 900; for (let i = 0; i < len; i++) d[at + i] += (Math.random() * 2 - 1) * a * Math.exp(-i / (len * 0.22)); } }
    const patSrc = loop(pb), patG = gain(0); chain(patSrc, biq('bandpass', 2600, 0.7), patG, master); patG.connect(verb);
    // pencil on paper
    const penBP = biq('bandpass', 3400, 1.4), penG = gain(0), penPan = pan(0);
    chain(loop(whiteB), biq('highpass', 1400), penBP, penG, penPan, master);
    // pad
    const padLP = biq('lowpass', 60, 5), padG = gain(0), oscs = [];
    for (let v = 0; v < 5; v++) for (const [det, oct, g] of [[-9, 1, 0.5], [8, 1, 0.5], [0, 0.5, 0.3]]) {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = CHORDS[0][v] * oct; o.detune.value = det + (Math.random() - 0.5) * 4;
      chain(o, gain(g * (v < 2 ? 0.2 : 0.13)), padLP); o.start(); oscs.push({ o, v, oct, det: o.detune.value });
    }
    chain(padLP, padG, master); padG.connect(verb);
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07; const lfoG = gain(260); chain(lfo, lfoG, padLP.detune); lfo.start();
    // sub-harmonic drone for bullet-time
    const subG = gain(0);
    for (const f of [36.71, 55.1]) { const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f; chain(o, gain(f < 40 ? 0.9 : 0.35), subG); o.start(); }
    subG.connect(master);
    // whoosh
    const whBP = [], whG = [];
    for (const s of [-1, 1]) { const bp = biq('bandpass', 300, 1.6), g = gain(0); chain(loop(whiteB, 0.8 + 0.1 * s), bp, g, pan(s * 0.75), master); g.connect(verb); whBP.push(bp); whG.push(g); }
    N = { master, verb, rainLP, rainSrc, rainG, patSrc, patG, penBP, penG, penPan, padLP, padG, oscs, subG, whBP, whG, pinkB, whiteB };
    tgt(master.gain, 0.9, 0.6);
  }
  function burst(buf, { f0, f1, dur, peak, type = 'lowpass', send = 0.8, delay = 0 }) {
    const t = ctx.currentTime + delay, s = ctx.createBufferSource(); s.buffer = buf;
    const f = biq(type, f0, 0.8), g = gain(0);
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur * 0.7);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + 0.04); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    chain(s, f, g, N.master); const sg = gain(send); g.connect(sg); sg.connect(N.verb);
    s.start(t, Math.random() * 2); s.stop(t + dur + 0.1);
  }
  function tone({ f0, f1, dur, peak, type = 'sine', delay = 0, send = 0.4 }) {       // a gliding oscillator blip
    const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = gain(0);
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + Math.min(0.02, dur * 0.2)); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    chain(o, g, N.master); const sg = gain(send); g.connect(sg); sg.connect(N.verb); o.start(t); o.stop(t + dur + 0.05);
  }
  return {
    get running() { return force || (!!ctx && ctx.state === 'running' && !muted); },
    wake() {                                              // call from a user gesture
      if (SILENT) return;
      if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;   // browsers only start audio after a real gesture
      try {
        if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)(); build(); }
        if (ctx.state !== 'running') ctx.resume().catch(() => {});
      } catch (e) { ctx = null; }
    },
    toggle() {
      if (SILENT) return false;
      if (!ctx) { this.wake(); muted = false; return true; }
      if (ctx.state !== 'running') { ctx.resume().catch(() => {}); muted = false; }
      else muted = !muted;
      if (N) tgt(N.master.gain, muted ? 0 : 0.9, 0.12);
      return !muted;
    },
    // p: phase, vel: |dθ/dt| (rad/s), hold: bullet-time 0..1
    update(p, vel, hold, dt) {
      if (!ctx || !N || (ctx.state !== 'running' && !force)) return;
      const open = sstep(0.06, 1, p), now = ctx.currentTime;
      tgt(N.rainG.gain, lerp(0.05, 0.5, open) * (1 - 0.55 * hold));
      for (const lp of N.rainLP) tgt(lp.frequency, 380 * Math.pow(9000 / 380, open) * (1 - 0.8 * hold));
      for (const s of N.rainSrc) tgt(s.playbackRate, 1 - 0.68 * hold, 0.25);
      tgt(N.patSrc.playbackRate, 1 - 0.75 * hold, 0.25);
      tgt(N.patG.gain, 0.5 * open * open * (1 - 0.7 * hold));
      tgt(N.padLP.frequency, 60 * Math.pow(2600 / 60, open) * (1 - 0.72 * hold));
      tgt(N.padG.gain, 0.42 * sstep(0.04, 0.5, p));
      tgt(N.subG.gain, 0.5 * hold, 0.15);
      for (const k of N.oscs) tgt(k.o.detune, k.det - 1200 * hold, 0.35);           // the pad sinks an octave as time dilates
      const w = clamp(vel * 1.1, 0, 1);
      N.whBP.forEach((bp, i) => { tgt(bp.frequency, (240 + 3400 * w) * (i ? 1.5 : 1), 0.05); tgt(N.whG[i].gain, 0.3 * w * w, 0.06); });
      if (now > chordAt) {                                // slow Vangelis-ish progression with glides
        chordAt = now + 15; chordI = (chordI + 1) % CHORDS.length;
        for (const k of N.oscs) k.o.frequency.setTargetAtTime(CHORDS[chordI][k.v] * k.oct, now, 0.9);
      }
      if (now > strokeAt) {                               // pencil: irregular strokes, each with its own pitch glide
        const a = (1 - sstep(0, 0.22, p)) * 0.05, dur = 0.07 + Math.random() * 0.4;
        strokeAt = now + dur + (Math.random() < 0.25 ? 0.5 + Math.random() * 1.2 : Math.random() * 0.14);
        if (a > 0.001) {
          const f0 = 2400 + Math.random() * 2600;
          N.penBP.frequency.setValueAtTime(f0, now); N.penBP.frequency.linearRampToValueAtTime(f0 * (0.7 + Math.random() * 0.7), now + dur);
          N.penG.gain.cancelScheduledValues(now); N.penG.gain.setValueAtTime(0.0001, now);
          N.penG.gain.linearRampToValueAtTime(a * (0.4 + Math.random() * 0.6), now + 0.02); N.penG.gain.linearRampToValueAtTime(0.0001, now + dur);
          N.penPan.pan.setValueAtTime(Math.random() * 0.8 - 0.4, now);
        } else N.penG.gain.setTargetAtTime(0, now, 0.05);
      }
    },
    // Builds the whole graph on a throw-away, disconnected context and runs every code path. Makes no sound.
    selftest() {
      const keep = [ctx, N]; let out;
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)(); ctx.suspend(); build(); N.master.disconnect(); force = true;
        strokeAt = chordAt = 0; this.update(0.0, 0, 0, 1 / 60); strokeAt = 0; this.update(0.7, 0.5, 0.6, 1 / 60); this.thunder(1); this.boom();
        for (const k of ['step', 'sever', 'upfall', 'downfall', 'flat', 'zeroIn', 'zeroOut', 'crash']) this.fx(k);
        out = 'ok';
      } catch (e) { out = 'ERR ' + e.message; }
      force = false; try { ctx.close(); } catch (e) {} [ctx, N] = keep; strokeAt = chordAt = 0; return out;
    },
    // The moves. step: a zip through folded space · sever: steel on glass · upfall: everything lifts ·
    // flat: a page slapped shut · zeroIn: the world drains away · zeroOut: it comes back all at once
    fx(kind, amt = 1) {
      if (!this.running) return;
      const W = N.whiteB, K = N.pinkB;
      if (kind === 'crash') {                               // a sliced building top meets the street
        burst(K, { f0: 2400, f1: 60, dur: 2.4, peak: 0.9 * amt, send: 0.9 }); tone({ f0: 72, f1: 26, dur: 1.5, peak: 0.8 * amt });
        burst(W, { f0: 7000, f1: 900, dur: 0.7, peak: 0.22 * amt, type: 'bandpass', send: 0.6 }); return;
      }
      if (kind === 'step') { burst(W, { f0: 600, f1: 9000, dur: 0.22, peak: 0.3, type: 'bandpass', send: 0.6 }); tone({ f0: 95, f1: 44, dur: 0.26, peak: 0.5 }); }
      else if (kind === 'sever') {
        burst(W, { f0: 11000, f1: 1800, dur: 0.5, peak: 0.4, type: 'highpass', send: 1 });
        tone({ f0: 2640, f1: 1760, dur: 0.7, peak: 0.11, type: 'triangle', send: 1 }); tone({ f0: 3960, f1: 2630, dur: 0.5, peak: 0.05, send: 1 });
        tone({ f0: 140, f1: 38, dur: 0.5, peak: 0.6, delay: 0.05 });
      } else if (kind === 'upfall') {
        tone({ f0: 48, f1: 190, dur: 1.5, peak: 0.45, send: 0.7 }); tone({ f0: 196, f1: 784, dur: 1.4, peak: 0.07, type: 'triangle', send: 1 });
        burst(K, { f0: 200, f1: 4200, dur: 1.5, peak: 0.5, send: 1 });
      } else if (kind === 'downfall') tone({ f0: 190, f1: 42, dur: 0.9, peak: 0.45 });
      else if (kind === 'flat') {
        burst(W, { f0: 5200, f1: 240, dur: 0.7, peak: 0.4, type: 'bandpass', send: 0.5 }); tone({ f0: 330, f1: 55, dur: 0.6, peak: 0.4 });
        tone({ f0: 1320, f1: 1300, dur: 0.9, peak: 0.05, type: 'triangle', send: 1, delay: 0.1 });
      } else if (kind === 'zeroIn') { tone({ f0: 880, f1: 30, dur: 0.95, peak: 0.3, type: 'sawtooth', send: 0.8 }); burst(K, { f0: 6000, f1: 80, dur: 0.95, peak: 0.6 }); }
      else if (kind === 'zeroOut') { this.boom(); tone({ f0: 55, f1: 24, dur: 2.6, peak: 0.9 }); burst(K, { f0: 120, f1: 9000, dur: 2.2, peak: 0.8, send: 1 }); this.thunder(1); }
    },
    thunder(amount) { if (this.running) burst(N.pinkB, { f0: 900, f1: 70, dur: 4.5 + Math.random() * 2, peak: 1.6 * amount, delay: 0.12 + Math.random() * 0.25 }); },
    boom() {
      if (!this.running) return;
      const t = ctx.currentTime, o = ctx.createOscillator(), g = gain(0);
      o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(27, t + 0.9);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.85, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0008, t + 1.5);
      chain(o, g, N.master); o.start(t); o.stop(t + 1.6);
      burst(N.whiteB, { f0: 9000, f1: 300, dur: 1.2, peak: 0.28, send: 1 });
    },
  };
})();
