// ---------- sound: everything is synthesised live from noise and oscillators, mixed from the same state the picture uses ----------
const Sound = { on: false, vol: .8, ctx: null, L: {}, buf: {}, hailAcc: 0, dripAcc: 0, birdT: 1, cricketT: 0 };
Sound.live = () => Sound.on && Sound.ctx && Sound.ctx.state === 'running';

Sound.build = () => {
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
  const ac = Sound.ctx = new AC(), sr = ac.sampleRate, len = sr * 5 | 0;
  const gain = Sound.gain = (v = 0) => { const g = ac.createGain(); g.gain.value = v; return g; };
  const filt = Sound.filt = (type, f, q = .7) => { const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
  // stereo noise beds with independent channels, so rain and wind have width
  for (const kind of ['white', 'pink', 'brown']) {
    const b = Sound.buf[kind] = ac.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch); let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        if (kind === 'white') d[i] = w;
        else if (kind === 'pink') { b0 = .99886 * b0 + w * .0555179; b1 = .99332 * b1 + w * .0750759; b2 = .969 * b2 + w * .153852; b3 = .8665 * b3 + w * .3104856;
          b4 = .55 * b4 + w * .5329522; b5 = -.7616 * b5 - w * .016898; d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * .5362) * .11; b6 = w * .115926; }
        else { last = (last + .02 * w) / 1.02; d[i] = last * 3.5; }
      }
    }
  }
  const master = Sound.master = gain(0), muffle = Sound.muffle = filt('lowpass', 18000, .3), comp = ac.createDynamicsCompressor();
  comp.threshold.value = -14; comp.ratio.value = 5; comp.attack.value = .004; comp.release.value = .3;
  master.connect(muffle); muffle.connect(comp); comp.connect(ac.destination);
  const ir = ac.createBuffer(2, sr * 3.4 | 0, sr);
  for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2.8); }
  const verb = ac.createConvolver(); verb.buffer = ir; const wet = gain(.5); verb.connect(wet); wet.connect(master);
  Sound.send = gain(1); Sound.send.connect(verb);
  Sound.thBus = gain(1); Sound.thBus.connect(master); Sound.thBus.connect(Sound.send);

  const layer = (name, kind, filters, rate = 1) => {
    const s = ac.createBufferSource(); s.buffer = Sound.buf[kind]; s.loop = true; s.playbackRate.value = rate; s.start(0, Math.random() * 4);
    let n = s; for (const f of filters) { n.connect(f); n = f; }
    const g = gain(0); n.connect(g); g.connect(master); return Sound.L[name] = { g, f: filters };
  };
  layer('rainHi', 'white', [filt('highpass', 1900), filt('lowpass', 9500)]);
  layer('rainMid', 'pink', [filt('bandpass', 950, .55)], 1.07);
  layer('rainLow', 'brown', [filt('lowpass', 430)], .93);
  layer('windA', 'pink', [filt('bandpass', 300, 1.1)], .8);
  layer('windB', 'pink', [filt('bandpass', 700, 2.6)], 1.21);
  layer('whistle', 'white', [filt('bandpass', 1100, 26)]);
  layer('rumble', 'brown', [filt('lowpass', 120)], .7);
  layer('sand', 'white', [filt('bandpass', 4600, .8)], 1.13);
  const lfo = (freq, depth, target, base) => { const o = ac.createOscillator(), d = gain(depth); o.frequency.value = freq; o.connect(d); d.connect(target); target.value = base; o.start(); };
  const tor = layer('tornado', 'brown', [filt('bandpass', 74, 1.6), gain(1)], .6); lfo(7.3, .45, tor.f[1].gain, .6);   // freight-train throb
  const lap = layer('lap', 'pink', [filt('lowpass', 650), gain(1)], .5); lfo(.23, .5, lap.f[1].gain, .5);              // water on the shore
  // cicadas: two detuned saws, band-limited and chopped at ~95 Hz
  const cic = Sound.L.cicada = { g: gain(0) }, cbp = filt('bandpass', 4500, 3.5), cam = gain(.5);
  for (const f of [4080, 4155, 4420]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(cbp); o.start(); }
  cbp.connect(cam); lfo(96, .5, cam.gain, .5); cam.connect(cic.g); cic.g.connect(master);
  // aurora: a slow open chord, each partial breathing on its own clock
  const pad = Sound.L.pad = { g: gain(0) }, plp = filt('lowpass', 1700, .4); plp.connect(pad.g); pad.g.connect(master); pad.g.connect(Sound.send);
  [110, 164.81, 220, 277.18, 329.63, 493.88, 659.25].forEach((f, i) => { for (const det of [-4, 5]) { const o = ac.createOscillator(), g = gain(.1);
    o.frequency.value = f; o.detune.value = det; o.connect(g); g.connect(plp); lfo(.05 + i * .017 + (det > 0 ? .011 : 0), .09, g.gain, .1); o.start(); } });
  return true;
};

Sound.set = on => {
  if (on && !Sound.ctx && !Sound.build()) return;
  if (!Sound.ctx) { Sound.on = false; return; }
  Sound.on = on; const ac = Sound.ctx, now = ac.currentTime;
  if (on) { ac.resume(); Sound.master.gain.cancelScheduledValues(now); Sound.master.gain.setTargetAtTime(Sound.vol, now, .5); }
  else { Sound.master.gain.cancelScheduledValues(now); Sound.master.gain.setTargetAtTime(0, now, .08); setTimeout(() => !Sound.on && ac.suspend(), 500); }
};
Sound.volume = v => { Sound.vol = v; if (Sound.live()) Sound.master.gain.setTargetAtTime(v, Sound.ctx.currentTime, .05); };

// one-shot voices
Sound.blip = (f0, f1, dur, vol, type = 'sine', when = 0, verb = 0) => {
  if (!Sound.live()) return; const ac = Sound.ctx, t = ac.currentTime + when, o = ac.createOscillator(), g = Sound.gain(0);
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(.008, dur * .3)); g.gain.exponentialRampToValueAtTime(.0005, t + dur);
  o.connect(g); g.connect(Sound.master); if (verb) { const s = Sound.gain(verb); g.connect(s); s.connect(Sound.send); }
  o.start(t); o.stop(t + dur + .02);
};
Sound.click = (freq, q, dur, vol, when = 0) => { // a grain of filtered noise: hailstones, ice pellets
  if (!Sound.live()) return; const ac = Sound.ctx, t = ac.currentTime + when, s = ac.createBufferSource(), f = Sound.filt('bandpass', freq, q), g = Sound.gain(0);
  s.buffer = Sound.buf.white; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0005, t + dur);
  s.connect(f); f.connect(g); g.connect(Sound.master); s.start(t, Math.random() * 4, dur + .02);
};
Sound.tick = () => Sound.blip(620, 930, .07, .05, 'sine', 0, .4);
Sound.chime = () => Sound.blip(rand(1900, 3000), rand(1200, 1700), .9, .016, 'sine', 0, 1);
Sound.gust = () => {};

Sound.thunder = close => {
  if (!Sound.live()) return;
  const ac = Sound.ctx, gain = Sound.gain, filt = Sound.filt, out = Sound.thBus;
  const t0 = ac.currentTime + .04 + (1 - close) * 2.8, dur = 3.6 + (1 - close) * 3 + rand(2.5), peak = .5 + close * .8; // light first, sound after
  const s = ac.createBufferSource(), lp = filt('lowpass', 260 + close * 1500, .5), g = gain(0);
  s.buffer = Sound.buf.brown; s.loop = true;
  lp.frequency.setValueAtTime(260 + close * 1500, t0); lp.frequency.exponentialRampToValueAtTime(58, t0 + dur);
  g.gain.setValueAtTime(0, t0); let t = t0 + .05 + (1 - close) * .5; g.gain.linearRampToValueAtTime(peak, t);
  for (let i = 0, n = 5 + (Math.random() * 5 | 0); i < n; i++) { t += rand(.2, .62); if (t > t0 + dur - .6) break;
    g.gain.linearRampToValueAtTime(Math.max(.02, (.22 + rand(.62)) * peak * (1 - (t - t0) / dur)), t); } // the rolls
  g.gain.exponentialRampToValueAtTime(.0008, t0 + dur);
  s.connect(lp); lp.connect(g); g.connect(out); s.start(t0, rand(3)); s.stop(t0 + dur + .1);
  if (close > .4) { // the crack: a torn-paper burst, only when the strike is near
    const c = ac.createBufferSource(), hp = filt('highpass', 650), cg = gain(0); c.buffer = Sound.buf.white; c.loop = true;
    cg.gain.setValueAtTime(0, t0); cg.gain.linearRampToValueAtTime(close * .75, t0 + .004); let tt = t0 + .004;
    for (let i = 0; i < 5; i++) { const a = rand(.02, .05); cg.gain.exponentialRampToValueAtTime(.03, tt + a); tt += a + rand(.02, .06); cg.gain.linearRampToValueAtTime(close * rand(.15, .6), tt); }
    cg.gain.exponentialRampToValueAtTime(.0008, tt + .5); c.connect(hp); hp.connect(cg); cg.connect(out); c.start(t0, rand(3)); c.stop(tt + .6);
  }
  const o = ac.createOscillator(), og = gain(0);
  o.frequency.setValueAtTime(60, t0); o.frequency.exponentialRampToValueAtTime(30, t0 + 1.7);
  og.gain.setValueAtTime(0, t0); og.gain.linearRampToValueAtTime(.12 + .5 * close, t0 + .03); og.gain.exponentialRampToValueAtTime(.0008, t0 + 2);
  o.connect(og); og.connect(out); o.start(t0); o.stop(t0 + 2.1);
};

Sound.update = dt => {
  if (!Sound.live()) return;
  const ac = Sound.ctx, now = ac.currentTime, L = Sound.L, w = A.windNow;
  const g = (name, v, tc = .2) => L[name].g.gain.setTargetAtTime(Math.max(0, v), now, tc);
  const fq = (name, v, i = 0) => L[name].f[i].frequency.setTargetAtTime(v, now, .25);
  const rain = clamp(S.rain + S.sleet * .4 + S.hail * .15);
  g('rainHi', Math.pow(rain, .8) * .13); g('rainMid', Math.pow(rain, 1.1) * .34); g('rainLow', rain * rain * .5);
  g('windA', Math.pow(w, 1.25) * .62, .12); fq('windA', 210 + w * 520 + A.gust * 110);
  g('windB', Math.pow(w, 1.7) * .34, .12); fq('windB', 460 + w * 900 + Math.sin(A.t * .37) * 150);
  const howl = smooth(.5, 1, w) * (.35 + .65 * noise1(A.t * .5));
  g('whistle', howl * (.05 + S.snow * .05), .3); fq('whistle', 820 + w * 620 + noise1(A.t * .43 + 9) * 520);
  g('rumble', smooth(.5, 1.15, w) * .55 + S.tornado * .5);
  g('tornado', S.tornado * .8); g('sand', S.sand * .12 * (.6 + .5 * w));
  g('lap', (1 - clamp(w * 2.2)) * (1 - clamp(rain * 3)) * (1 - A.ice) * .05, .6);
  g('cicada', S.heat * A.day * .03 * (.55 + .45 * Math.sin(A.t * .45)), .4);
  g('pad', S.aurora * A.night * .16, .8);
  // snow and fog swallow the high end
  Sound.muffle.frequency.setTargetAtTime(lerp(18000, 3200, clamp(S.snow * .55 + A.snowCover * .35 + S.fog * .4)), now, .5);

  // grains: hail and ice pellets rattling, single drops when the rain is thin
  Sound.hailAcc += dt * (S.hail * 46 + S.sleet * 30);
  while (Sound.hailAcc > 1) { Sound.hailAcc--; const big = Math.random() < S.hail;
    Sound.click(big ? rand(1400, 3200) : rand(3800, 7000), big ? 5 : 3, big ? .05 : .025, (big ? .2 : .07) * rand(.4, 1), rand(dt)); }
  Sound.dripAcc += dt * (S.rain > .02 && S.rain < .5 ? 3 + S.rain * 22 : 0) * (1 - A.ice);
  while (Sound.dripAcc > 1) { Sound.dripAcc--; const f = rand(900, 2600); Sound.blip(f, f * .45, .05, rand(.006, .02), 'sine', rand(dt), .3); }

  // dawn chorus when it is fair, crickets after dark, each chirping at the rate the temperature allows
  const still = (1 - clamp(rain * 4)) * (1 - clamp(w * 1.9)) * (1 - S.snow) * (1 - S.sand) * (1 - S.hail) * (1 - S.tornado);
  Sound.birdT -= dt;
  if (Sound.birdT < 0) {
    const amt = A.day * still * (1 - S.fog * .7) * (1 - S.heat * .9) * (S.temp > 3 ? 1 : 0);
    Sound.birdT = rand(.5, 2.6) / Math.max(.15, amt);
    if (amt > .2) { const f = rand(2300, 4700), trill = Math.random() < .3, n = trill ? 6 + (Math.random() * 6 | 0) : 2 + (Math.random() * 4 | 0); let at = 0;
      for (let i = 0; i < n; i++) { const d = trill ? .035 : rand(.05, .13), a = trill ? f : f * rand(.8, 1.25);
        Sound.blip(a, a * (trill ? 1.12 : rand(.72, 1.4)), d, .028 * amt * rand(.5, 1), 'sine', at, .6); at += d + (trill ? .012 : rand(.02, .09)); } }
  }
  Sound.cricketT -= dt;
  if (Sound.cricketT < 0) {
    const amt = A.night * still * (1 - S.aurora) * (S.temp > 8 ? 1 : 0), F = S.temp * 1.8 + 32;
    Sound.cricketT = 14 / Math.max(5, F - 40) * rand(.9, 1.1); // Dolbear's law
    if (amt > .2) { const f = rand(4100, 4600); for (let i = 0; i < 3; i++) Sound.blip(f, f * .98, .022, .014 * amt, 'sine', i * .034); }
  }
};
