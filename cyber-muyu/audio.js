/* Cyber wooden fish — sound engine. Everything is synthesized with Web Audio; no samples.
   Three bands share one clock: 0 chant, 1 cyberpunk, 2 metal. */
(() => {
'use strict';
const AU = window.AU = { ctx: null, ready: false, muted: false, mode: 0, vis: [], tempo: [52, 124, 184], tempoTarget: [52, 124, 184] };
const D2 = 73.416;
const st = n => Math.pow(2, n / 12);
let c, master, out, rev, dly, bus, tapBus, noiseBuf, duck, monks, guitars, bassG, lead, an;

function biq(type, f, q, gain) { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; if (q != null) b.Q.value = q; if (gain != null) b.gain.value = gain; return b; }
function gainN(v) { const g = c.createGain(); g.gain.value = v; return g; }
function panN(v) { if (!c.createStereoPanner) return gainN(1); const p = c.createStereoPanner(); p.pan.value = v; return p; }
function chain() { for (let i = 0; i < arguments.length - 1; i++) arguments[i].connect(arguments[i + 1]); return arguments[arguments.length - 1]; }
function makeNoise() { const b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; }
function makeIR(sec, pw) {
  const n = (c.sampleRate * sec) | 0, b = c.createBuffer(2, n, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); let lp = 0; for (let i = 0; i < n; i++) { const x = (Math.random() * 2 - 1) * Math.pow(1 - i / n, pw); lp += (x - lp) * 0.32; d[i] = lp * 1.7; } }
  return b;
}
function distCurve(k) { const n = 2048, a = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; a[i] = Math.tanh(k * x); } return a; }
function oscN(type, f, t) { const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); return o; }
function envN(t, a, peak, d) { const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); return g; }
function noiseN(t, dur) { const s = c.createBufferSource(); s.buffer = noiseBuf; s.loop = true; s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05); return s; }
function play(o, t, dur) { o.start(t); o.stop(t + dur + 0.05); }
const vis = (t, k, v) => AU.vis.push({ t, k, v });

/* ---------- drums ---------- */
function kick(t, dest, vol, metal) {
  const o = oscN('sine', metal ? 190 : 150, t); o.frequency.exponentialRampToValueAtTime(metal ? 52 : 44, t + (metal ? 0.045 : 0.09));
  const g = envN(t, 0.002, vol, metal ? 0.13 : 0.3); chain(o, g, dest); play(o, t, 0.4);
  if (metal) { const n = noiseN(t, 0.03), f = biq('highpass', 3200), ng = envN(t, 0.001, vol * 0.5, 0.018); chain(n, f, ng, dest); }
}
function snare(t, dest, vol) {
  const n = noiseN(t, 0.25), f = biq('bandpass', 2100, 0.7), h = biq('highpass', 600), g = envN(t, 0.001, vol, 0.17); chain(n, f, h, g, dest);
  const o = oscN('triangle', 230, t); o.frequency.exponentialRampToValueAtTime(165, t + 0.07); const og = envN(t, 0.001, vol * 0.7, 0.09); chain(o, og, dest); play(o, t, 0.15);
}
function clap(t, dest, vol) {
  for (let i = 0; i < 3; i++) { const tt = t + i * 0.012, n = noiseN(tt, 0.2), f = biq('bandpass', 1500, 1.1), g = envN(tt, 0.001, vol * (i === 2 ? 1 : 0.6), i === 2 ? 0.16 : 0.02); chain(n, f, g, dest); g.connect(rev); }
}
function hat(t, dest, vol, dur) { const n = noiseN(t, dur + 0.05), f = biq('highpass', 7800), g = envN(t, 0.001, vol, dur); chain(n, f, g, dest); }
function crash(t, dest, vol, dur) { const n = noiseN(t, dur), f = biq('highpass', 4200), p = biq('peaking', 8500, 1, 6), g = envN(t, 0.002, vol, dur); chain(n, f, p, g, dest); g.connect(rev); }
function tom(t, dest, vol, f0) { const o = oscN('sine', f0 * 1.5, t); o.frequency.exponentialRampToValueAtTime(f0, t + 0.08); const g = envN(t, 0.002, vol, 0.2); chain(o, g, dest); play(o, t, 0.3); }

/* ---------- chant ---------- */
const VOW = { o: [[430, 800, 2700], [1, 0.5, 0.08]], m: [[250, 1050, 2300], [0.75, 0.05, 0.02]], a: [[720, 1100, 2600], [1, 0.6, 0.1]], i: [[300, 2150, 2900], [1, 0.22, 0.1]], e: [[420, 1850, 2500], [1, 0.3, 0.1]], u: [[330, 760, 2400], [1, 0.3, 0.05]] };
const SYL = [['o', 'm'], ['a'], ['i'], ['a'], ['e'], ['u', 'm'], null, null];
const ZNOTES = [[0, 0, 3, 0, -2, 0], [0, 3, 5, 3, 0, 0], [0, 0, -2, -5, -2, 0], [7, 5, 3, 0, 0, 0]];
function makeMonk(pan, det, oct, vol) {
  const o = c.createOscillator(), o2 = c.createOscillator(); o.type = o2.type = 'sawtooth'; o.frequency.value = D2 * oct; o2.frequency.value = D2 * oct * 1.006; o.detune.value = det; o2.detune.value = det;
  const lfo = c.createOscillator(); lfo.frequency.value = 4.3 + Math.random() * 1.2; const lg = gainN(0.5 * oct); lfo.connect(lg); lg.connect(o.frequency); lg.connect(o2.frequency);
  const src = biq('lowpass', 2600, 0.5); o.connect(src); o2.connect(src);
  const amp = gainN(0), sum = gainN(1);
  const F = [], G = [];
  for (let i = 0; i < 3; i++) { const f = biq('bandpass', VOW.o[0][i], 5 + i * 2), g = gainN(VOW.o[1][i]); chain(src, f, g, sum); F.push(f); G.push(g); }
  const p = panN(pan); chain(sum, amp, p, bus[0]); const sendG = gainN(0.7); p.connect(sendG); sendG.connect(rev);
  o.start(); o2.start(); lfo.start();
  return { o, o2, F, G, amp, oct, vol };
}
function setVowel(m, v, t, tc) { const V = VOW[v]; for (let i = 0; i < 3; i++) { m.F[i].frequency.setTargetAtTime(V[0][i], t, tc); m.G[i].gain.setTargetAtTime(V[1][i], t, tc); } }
function bowl(t, f, vol) {
  const o = gainN(vol); o.connect(bus[0]); const s = gainN(0.9); o.connect(s); s.connect(rev);
  [[1, 1, 7], [2.76, 0.4, 4.5], [5.42, 0.16, 2.6]].forEach(([m, a, d]) => { [0, 1.3].forEach(det => { const os = oscN('sine', f * m + det, t), g = envN(t, 0.012, a * 0.4, d); chain(os, g, o); play(os, t, d + 0.1); }); });
}
function makeDrone() {
  const lp = biq('lowpass', 240, 0.7), g = gainN(0.16); chain(lp, g, bus[0]); const s = gainN(0.5); g.connect(s); s.connect(rev);
  [D2, D2 * 1.4983, D2 * 2].forEach((f, i) => { [-5, 6].forEach(d => { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = d; const og = gainN([0.5, 0.25, 0.3][i]); chain(o, og, lp); o.start(); }); });
  const lfo = c.createOscillator(); lfo.frequency.value = 0.07; const lg = gainN(90); lfo.connect(lg); lg.connect(lp.frequency); lfo.start();
  // breath of air
  const n = c.createBufferSource(); n.buffer = noiseBuf; n.loop = true; const bp = biq('bandpass', 900, 0.6), ng = gainN(0.012); chain(n, bp, ng, bus[0]); ng.connect(rev); n.start();
  const l2 = c.createOscillator(); l2.frequency.value = 0.05; const l2g = gainN(500); l2.connect(l2g); l2g.connect(bp.frequency); l2.start();
}
function zenStep(n, t, dur) {
  const s = n % 8, ph = Math.floor(n / 8) % 4, syl = SYL[s];
  monks.forEach((m, i) => {
    if (!syl) { m.amp.gain.setTargetAtTime(0, t, 0.3); return; }
    const f = D2 * st(ZNOTES[ph][s]) * m.oct;
    m.o.frequency.setTargetAtTime(f, t, 0.07); m.o2.frequency.setTargetAtTime(f * 1.006, t, 0.07);
    setVowel(m, syl[0], t, 0.09); if (syl[1]) setVowel(m, syl[1], t + dur * 0.55, 0.12);
    m.amp.gain.setTargetAtTime(m.vol, t + i * 0.03, 0.1); m.amp.gain.setTargetAtTime(m.vol * 0.35, t + dur - 0.16, 0.06);
  });
  if (s === 0) { bowl(t, [293.66, 220, 349.23, 196][ph], 0.5); vis(t, 'bowl', 1); }
  if (s === 4 && ph % 2 === 1) { bowl(t, 587.33, 0.22); vis(t, 'bowl', 0.5); }
  if (syl) vis(t, 'om', 1);
}

/* ---------- cyberpunk ---------- */
const CROOT = [0, 0, -4, -2], CCH = [[0, 3, 7, 12], [0, 3, 7, 10], [-4, 0, 3, 8], [-2, 2, 5, 10]];
const BASSP = [0, 0, 12, 0, 0, 12, 0, 0, 0, 0, 12, 0, 0, 12, 7, 12];
const PENT = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22];
const ARP = [[0, 2, 4, 2, 5, 4, 2, 4, 0, 2, 4, 5, 7, 5, 4, 2], [4, -1, 4, 5, -1, 4, 2, -1, 4, 5, 7, -1, 5, 4, 2, 0], [2, 4, 5, 4, 2, 4, 5, 7, 2, 4, 5, 4, 7, 5, 4, 2], [3, -1, 5, 6, -1, 5, 3, -1, 6, 5, 3, 5, 6, 8, 6, 5]];
function cyberBass(t, f, dur) {
  const o = oscN('sawtooth', f, t), o2 = oscN('square', f * 0.5, t), lp = biq('lowpass', 250, 9);
  lp.frequency.setValueAtTime(260, t); lp.frequency.exponentialRampToValueAtTime(1500, t + 0.015); lp.frequency.exponentialRampToValueAtTime(280, t + dur * 0.9);
  const g = envN(t, 0.004, 0.34, dur * 0.95), g2 = gainN(0.6); o.connect(lp); chain(o2, g2, lp); chain(lp, g, duck); play(o, t, dur); play(o2, t, dur);
}
function cyberPad(t, notes, dur) {
  const lp = biq('lowpass', 700, 1); lp.frequency.setValueAtTime(600, t); lp.frequency.linearRampToValueAtTime(1900, t + dur * 0.6); lp.frequency.linearRampToValueAtTime(700, t + dur);
  const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.085, t + 0.12); g.gain.setValueAtTime(0.085, t + dur - 0.2); g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.25);
  chain(lp, g, duck); const s = gainN(0.6); g.connect(s); s.connect(rev);
  notes.forEach(n => { [-8, 8].forEach(d => { const o = oscN('sawtooth', D2 * 2 * st(n), t); o.detune.value = d; o.connect(lp); play(o, t, dur + 0.3); }); });
}
function cyberLead(t, f, dur, vol) {
  const o = oscN('square', f, t), o2 = oscN('sawtooth', f * 1.004, t), lp = biq('lowpass', 3200, 2); lp.frequency.setValueAtTime(4200, t); lp.frequency.exponentialRampToValueAtTime(900, t + dur);
  const g = envN(t, 0.003, vol, dur); o.connect(lp); o2.connect(lp); chain(lp, g, bus[1]); const s = gainN(0.55); g.connect(s); s.connect(dly); play(o, t, dur); play(o2, t, dur);
}
function cyberStep(n, t, dur) {
  const s = n % 16, bar = Math.floor(n / 16), b4 = bar % 4, root = CROOT[b4];
  if (s % 4 === 0) { kick(t, bus[1], 0.95, false); duck.gain.cancelScheduledValues(t); duck.gain.setValueAtTime(0.22, t); duck.gain.linearRampToValueAtTime(1, t + Math.min(0.24, dur * 3.4)); vis(t, 'kick', 1); }
  if (s === 4 || s === 12) { clap(t, bus[1], 0.5); vis(t, 'snare', 0.6); }
  hat(t, bus[1], s % 4 === 2 ? 0.2 : 0.07, s % 4 === 2 ? 0.07 : 0.03);
  if (s === 14 && b4 === 3) hat(t, bus[1], 0.2, 0.25);
  cyberBass(t, D2 * st(root + BASSP[s]), dur);
  if (s === 0) { cyberPad(t, CCH[b4], dur * 16); vis(t, 'bar', b4); }
  const a = ARP[bar % 4][s]; if (a >= 0) cyberLead(t, 293.66 * st(PENT[a]), dur * 1.6, 0.085);
  if (s === 0 && b4 === 0 && bar > 0) crash(t, bus[1], 0.12, 1.2);
}

/* ---------- metal ---------- */
const parseRiff = s => s.split(' ').map(x => x === '-' ? null : { type: x[0], n: +x.slice(1) });
const RIFF = {
  A: parseRiff('c0 c0 c0 c0 o3 - c0 c0 c0 c0 c0 c0 o5 - o6 -'),
  B: parseRiff('c0 - c0 c0 c0 - c0 c0 c3 - c3 c3 c1 - c1 c1'),
  C: parseRiff('o0 - - c0 c0 c0 o8 - - c0 c0 c0 o10 - o7 -'),
  D: parseRiff('c0 c0 o12 c0 c0 o10 c0 c0 o8 c0 c0 o7 c0 o5 o3 o1')
};
const SONG = 'AAADBBBDCCADBBCD';
const LEADSEQ = [4, 5, 7, 5, 4, 2, 4, 5, 7, 8, 7, 5, 4, 5, 2, 0, 4, 4, 7, 7, 9, 7, 5, 4, 9, 8, 7, 5, 7, 5, 4, 2];
function makeGuitar(pan, det, vol) {
  const pre = gainN(0);
  const oscs = [1, 1.4983, 2].map((m, i) => { const o = c.createOscillator(); o.type = 'sawtooth'; o.detune.value = det + (i - 1) * 4; const g = gainN([0.5, 0.42, 0.28][i]); chain(o, g, pre); o.start(); return { o, m }; });
  const sh = c.createWaveShaper(); sh.curve = distCurve(26); sh.oversample = '2x';
  const mute = biq('lowpass', 6500, 0.7);
  const o = chain(pre, biq('highpass', 120, 0.7), sh, mute, biq('lowpass', 4300, 0.8), biq('peaking', 700, 1, -6), biq('peaking', 2700, 1.2, 4), biq('peaking', 130, 1, 4), gainN(vol), panN(pan));
  o.connect(bus[2]);
  return {
    note(t, f, type, dur) {
      oscs.forEach(x => x.o.frequency.setValueAtTime(f * x.m, t));
      pre.gain.cancelScheduledValues(t); mute.frequency.cancelScheduledValues(t); pre.gain.setValueAtTime(1, t);
      if (type === 'c') { pre.gain.setTargetAtTime(0, t + dur * 0.5, 0.018); mute.frequency.setValueAtTime(2600, t); mute.frequency.exponentialRampToValueAtTime(520, t + 0.08); }
      else { pre.gain.setTargetAtTime(0, t + dur - 0.03, 0.02); mute.frequency.setValueAtTime(7000, t); }
    }
  };
}
function makeBass() {
  const o = c.createOscillator(); o.type = 'sawtooth'; const pre = gainN(0), sh = c.createWaveShaper(); sh.curve = distCurve(4);
  chain(o, pre, biq('lowpass', 420, 1), sh, gainN(0.32), bus[2]); o.start();
  return { note(t, f, type, dur) { o.frequency.setValueAtTime(f, t); pre.gain.cancelScheduledValues(t); pre.gain.setValueAtTime(1, t); pre.gain.setTargetAtTime(0, t + (type === 'c' ? dur * 0.6 : dur - 0.03), 0.02); } };
}
function makeLead() {
  const o = c.createOscillator(), o2 = c.createOscillator(); o.type = 'sawtooth'; o2.type = 'square'; o2.detune.value = 7;
  const lfo = c.createOscillator(); lfo.frequency.value = 6; const lg = gainN(7); lfo.connect(lg); lg.connect(o.frequency); lg.connect(o2.frequency); lfo.start();
  const pre = gainN(0), sh = c.createWaveShaper(); sh.curve = distCurve(12); sh.oversample = '2x';
  o.connect(pre); o2.connect(pre); const end = chain(pre, sh, biq('lowpass', 3800, 1.5), biq('peaking', 1400, 1, 5), gainN(0.13)); end.connect(bus[2]); const s = gainN(0.5); end.connect(s); s.connect(dly); o.start(); o2.start();
  return {
    note(t, f, dur) { [o, o2].forEach(x => { x.frequency.cancelScheduledValues(t); x.frequency.setValueAtTime(f * 0.944, t); x.frequency.exponentialRampToValueAtTime(f, t + 0.05); }); pre.gain.cancelScheduledValues(t); pre.gain.setTargetAtTime(0.8, t, 0.004); pre.gain.setTargetAtTime(0, t + dur, 0.02); },
    off(t) { pre.gain.cancelScheduledValues(t); pre.gain.setTargetAtTime(0, t, 0.02); }
  };
}
function metalStep(n, t, dur) {
  const s = n % 16, bar = Math.floor(n / 16), b16 = bar % 16, rk = SONG[b16], riff = RIFF[rk], tok = riff[s];
  const fill = bar % 4 === 3 && s >= 12;
  if (tok) {
    let len = 1; while (s + len < 16 && riff[s + len] === null) len++;
    const f = D2 * st(tok.n), d = dur * (tok.type === 'c' ? 1 : len);
    guitars.forEach(g => g.note(t, f, tok.type, d)); bassG.note(t, f > 120 ? f / 2 : f, tok.type, d);
    if (!fill) { kick(t, bus[2], 0.85, true); vis(t, 'kick', tok.type === 'o' ? 1 : 0.6); }
  } else if (!fill && s % 2 === 0 && rk !== 'B') kick(t, bus[2], 0.7, true);
  if (fill) { snare(t, bus[2], 0.35 + (s - 12) * 0.09); tom(t, bus[2], 0.5, [180, 150, 120, 95][s - 12]); vis(t, 'snare', 0.7); }
  else if (s === 4 || s === 12) { snare(t, bus[2], 0.62); vis(t, 'snare', 1); }
  if (s % 2 === 0) hat(t, bus[2], 0.11, 0.06);
  if (s === 0 && bar % 4 === 0) { crash(t, bus[2], 0.3, 1.5); vis(t, 'crash', 1); }
  else if (s === 0) crash(t, bus[2], 0.12, 0.5);
  if (s === 8 && bar % 2 === 1) crash(t, bus[2], 0.14, 0.35);
  if (b16 >= 8) { if (s % 2 === 0) { const i = LEADSEQ[((b16 - 8) * 8 + s / 2) % LEADSEQ.length]; lead.note(t, 293.66 * st(PENT[i]), dur * 1.9); } }
  else if (s === 0) lead.off(t);
}

/* ---------- the knock itself ---------- */
AU.tapSound = function (mode) {
  if (!AU.ready) return;
  const t = c.currentTime + 0.003, f0 = [500, 560, 470][mode] * (1 + (Math.random() - 0.5) * 0.03);
  const o = gainN([0.95, 0.75, 0.8][mode]); o.connect(tapBus); const s = gainN(mode === 0 ? 0.55 : 0.15); o.connect(s); s.connect(rev);
  const o1 = oscN('sine', f0 * 1.12, t); o1.frequency.exponentialRampToValueAtTime(f0, t + 0.03); chain(o1, envN(t, 0.002, 0.9, 0.2), o); play(o1, t, 0.3);
  const o2 = oscN('sine', f0 * 2.51, t); chain(o2, envN(t, 0.001, 0.32, 0.06), o); play(o2, t, 0.1);
  const o3 = oscN('triangle', f0 * 0.5, t); chain(o3, envN(t, 0.002, 0.3, 0.12), o); play(o3, t, 0.2);
  chain(noiseN(t, 0.04), biq('bandpass', f0 * 2.2, 1.2), envN(t, 0.001, 0.5, 0.022), o);
  if (mode === 1) { const z = oscN('square', f0 * 4, t); z.frequency.exponentialRampToValueAtTime(f0, t + 0.06); const zg = envN(t, 0.001, 0.1, 0.07); chain(z, zg, o); zg.connect(dly); play(z, t, 0.1); }
  if (mode === 2) { const z = oscN('sine', 140, t); z.frequency.exponentialRampToValueAtTime(50, t + 0.08); chain(z, envN(t, 0.002, 0.6, 0.13), o); play(z, t, 0.2); }
};
function stinger(m, t) {
  if (m === 0) { bowl(t, 146.83, 0.9); const n = noiseN(t, 1.6), f = biq('bandpass', 1200, 0.5), g = envN(t, 0.3, 0.04, 1.2); chain(n, f, g, rev); }
  if (m === 1) { const o = oscN('sawtooth', 2400, t); o.frequency.exponentialRampToValueAtTime(150, t + 0.22); const g = envN(t, 0.002, 0.16, 0.24); chain(o, biq('lowpass', 5000, 4), g, tapBus); g.connect(dly); play(o, t, 0.3); }
  if (m === 2) { crash(t, tapBus, 0.32, 1.6); const o = oscN('sine', 95, t); o.frequency.exponentialRampToValueAtTime(30, t + 0.7); chain(o, envN(t, 0.003, 0.8, 0.8), tapBus); play(o, t, 0.9); }
}
AU.gong = function () { if (!AU.ready) return; const t = c.currentTime + 0.01; const o = gainN(0.8); o.connect(tapBus); o.connect(rev); [[1, 1, 6], [1.48, 0.5, 5], [2.41, 0.4, 4], [3.3, 0.25, 3], [4.6, 0.15, 2]].forEach(([m, a, d]) => { const os = oscN('sine', 98 * m, t); chain(os, envN(t, 0.01, a * 0.35, d), o); play(os, t, d + 0.1); }); };

/* ---------- clock ---------- */
const SEQ = { step: 0, next: 0 };
const LEVEL = [1.0, 0.78, 0.62];
function tick() {
  if (!AU.ready || c.state !== 'running') return;
  const now = c.currentTime; if (SEQ.next < now - 0.3) SEQ.next = now + 0.03;
  while (SEQ.next < now + 0.14) {
    const m = AU.mode; AU.tempo[m] += (AU.tempoTarget[m] - AU.tempo[m]) * 0.12;
    const dur = m === 0 ? 60 / AU.tempo[0] : 60 / AU.tempo[m] / 4;
    (m === 0 ? zenStep : m === 1 ? cyberStep : metalStep)(SEQ.step, SEQ.next, dur);
    SEQ.next += dur; SEQ.step++;
  }
}
AU.setMode = function (m) {
  if (m === AU.mode && AU.ready) return; const prev = AU.mode; AU.mode = m; if (!AU.ready) return;
  const now = c.currentTime;
  bus.forEach((b, i) => { b.gain.cancelScheduledValues(now); if (i === m) b.gain.setTargetAtTime(LEVEL[i], now, m === 0 ? 0.22 : 0.012); else b.gain.setTargetAtTime(0, now, i === 0 ? 0.03 : (m === 0 ? 0.09 : 0.02)); });
  if (prev === 2) lead.off(now);
  SEQ.step = 0; SEQ.next = now + 0.025; stinger(m, now + 0.01);
};
AU.setMuted = function (v) { AU.muted = v; if (out) out.gain.setTargetAtTime(v ? 0 : 1, c.currentTime, 0.02); };
AU.level = function () { if (!an) return 0; const d = new Float32Array(an.fftSize); an.getFloatTimeDomainData(d); let s = 0; for (let i = 0; i < d.length; i++) s += d[i] * d[i]; return Math.sqrt(s / d.length); };
AU.now = () => (AU.ready ? c.currentTime : 0);
AU.resume = function () { if (c && c.state === 'suspended' && !document.hidden) c.resume().catch(() => {}); };
AU.init = function () {
  if (AU.ctx) { AU.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  try { c = AU.ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { return; }
  master = gainN(0.8); const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.knee.value = 10; comp.ratio.value = 6; comp.attack.value = 0.003; comp.release.value = 0.2;
  out = gainN(AU.muted ? 0 : 1); an = c.createAnalyser(); an.fftSize = 2048;
  chain(master, comp, out, c.destination); comp.connect(an);
  noiseBuf = makeNoise();
  rev = c.createConvolver(); rev.buffer = makeIR(3.8, 2.4); chain(rev, gainN(0.55), master);
  dly = c.createDelay(1.5); dly.delayTime.value = 0.36; const fb = gainN(0.36); chain(dly, biq('lowpass', 3400, 0.5), fb, dly); chain(dly, gainN(0.5), master);
  bus = [0, 1, 2].map(i => { const g = gainN(i === AU.mode ? LEVEL[i] : 0); g.connect(master); return g; });
  tapBus = gainN(1); tapBus.connect(master);
  duck = gainN(1); duck.connect(bus[1]);
  makeDrone(); monks = [makeMonk(-0.35, -4, 1, 2.3), makeMonk(0.35, 5, 1, 2.3), makeMonk(0, 0, 2, 1.1), makeMonk(-0.1, 8, 1.4983, 0.6)];
  guitars = [makeGuitar(-0.7, -6, 0.2), makeGuitar(0.7, 7, 0.2)]; bassG = makeBass(); lead = makeLead();
  AU.ready = true; SEQ.next = c.currentTime + 0.05; AU.resume();
  setInterval(tick, 25);
  document.addEventListener('visibilitychange', () => { if (document.hidden) c.suspend().catch(() => {}); else AU.resume(); });
};
})();
