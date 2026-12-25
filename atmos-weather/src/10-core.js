// ---------- helpers ----------
const $ = s => document.querySelector(s);
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const rand = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const TAU = Math.PI * 2;
const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const css = (c, a = 1) => `rgba(${clamp(c[0]) * 255 | 0},${clamp(c[1]) * 255 | 0},${clamp(c[2]) * 255 | 0},${a})`;

// cheap deterministic value noise, used for terrain, gusts and wandering things
const hash1 = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const noise1 = x => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return lerp(hash1(i), hash1(i + 1), u); };
const hash2 = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const noise2 = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return lerp(lerp(hash2(xi, yi), hash2(xi + 1, yi), u), lerp(hash2(xi, yi + 1), hash2(xi + 1, yi + 1), u), v); };
const fbm2 = (x, y, oct = 5) => { let a = .5, s = 0, n = 0;
  for (let i = 0; i < oct; i++) { s += a * noise2(x, y); n += a; const t = x * .8 - y * .6; y = (x * .6 + y * .8) * 2.03 + 9.2; x = t * 2.03 + 3.1; a *= .5; } return s / n; };
const fbm1 = (x, oct = 4) => { let a = .5, s = 0, n = 0; for (let i = 0; i < oct; i++) { s += a * noise1(x); n += a; x = x * 2.03 + 17.1; a *= .5; } return s / n; };

// ---------- weather state ----------
// Every preset is a point in this space; S eases toward T so any weather can melt into any other.
const KEYS = ['cloud', 'dark', 'rain', 'snow', 'hail', 'sleet', 'fog', 'wind', 'thunder', 'sand', 'tornado',
  'aurora', 'rainbow', 'heat', 'meteor', 'temp', 'time'];
const ZERO = { cloud: 0, dark: 0, rain: 0, snow: 0, hail: 0, sleet: 0, fog: 0, wind: 0, thunder: 0, sand: 0, tornado: 0,
  aurora: 0, rainbow: 0, heat: 0, meteor: 0, temp: 18, time: 12 };
const S = { ...ZERO }, T = { ...ZERO };

const PRESETS = [
  { id: 'clear', name: 'Clear Sky', group: 'Calm', accent: '#ffd27a', icon: ['sun'],
    desc: 'High pressure sinks and dries the air, so nothing can rise far enough to condense. Blue is sunlight scattered by the air itself.',
    v: { cloud: .07, wind: .09, temp: 24, time: 13 } },
  { id: 'fair', name: 'Fair Weather', group: 'Calm', accent: '#ffe2a8', icon: ['sunS', 'cloud'],
    desc: 'Cumulus humilis: flat-based heaps that mark the tops of warm thermals. They rarely grow tall enough to rain.',
    v: { cloud: .44, dark: .05, wind: .16, temp: 21, time: 10.5 } },
  { id: 'overcast', name: 'Overcast', group: 'Calm', accent: '#c9d3e0', icon: ['cloud', 'cloud2'],
    desc: 'A stratus deck covers all eight oktas of sky. Light arrives from everywhere at once, so nothing casts a shadow.',
    v: { cloud: .98, dark: .45, wind: .18, temp: 14, time: 14 } },
  { id: 'fog', name: 'Fog', group: 'Calm', accent: '#dfe6ea', icon: ['fog'],
    desc: 'A cloud resting on the ground. It forms when air cools to its dew point, and it muffles sound as well as sight.',
    v: { cloud: .75, dark: .18, fog: .95, wind: .03, temp: 8, time: 7.3 } },
  { id: 'gale', name: 'Gale', group: 'Calm', accent: '#b8e0d2', icon: ['wind'],
    desc: 'Force 8 on the Beaufort scale. Twigs snap off trees and walking into the wind becomes real work.',
    v: { cloud: .62, dark: .35, wind: .62, temp: 11, time: 11 } },

  { id: 'drizzle', name: 'Drizzle', group: 'Wet', accent: '#a9c8e8', icon: ['cloud', 'drops1'],
    desc: 'Drops finer than half a millimetre that seem to float rather than fall. They come from low, thin stratus.',
    v: { cloud: .93, dark: .35, rain: .16, fog: .28, wind: .1, temp: 12, time: 9 } },
  { id: 'rain', name: 'Rain', group: 'Wet', accent: '#7fb4ec', icon: ['cloud', 'drops2'],
    desc: 'Steady rain from deep nimbostratus. A typical drop falls at about 20 mph and is shaped like a bun, not a tear.',
    v: { cloud: 1, dark: .58, rain: .55, fog: .14, wind: .24, temp: 13, time: 15 } },
  { id: 'downpour', name: 'Downpour', group: 'Wet', accent: '#5b9be0', icon: ['cloud', 'drops3'],
    desc: 'More than two inches an hour. Drops this big break apart in flight, and the ground cannot drain as fast as it fills.',
    v: { cloud: 1, dark: .78, rain: 1, fog: .32, wind: .38, temp: 17, time: 16 } },
  { id: 'rainbow', name: 'Sun Shower', group: 'Wet', accent: '#ffb3c7', icon: ['sunS', 'cloud', 'drops1'],
    desc: 'Rain in front of you, low sun behind. Each drop bends light back at 42°, and the fainter second bow reverses its colours.',
    cam: [2.07, .2], v: { cloud: .5, dark: .22, rain: .2, rainbow: 1, wind: .12, temp: 19, time: 16 } },

  { id: 'snow', name: 'Snowfall', group: 'Frozen', accent: '#e4eefc', icon: ['cloud', 'flakes'],
    desc: 'Six-sided crystals grown from vapour. Fresh snow is mostly trapped air, which is why the world goes quiet.',
    v: { cloud: .96, dark: .3, snow: .5, fog: .2, wind: .08, temp: -3, time: 16.4 } },
  { id: 'sleet', name: 'Sleet', group: 'Frozen', accent: '#bcd4e6', icon: ['cloud', 'pellets', 'drops1'],
    desc: 'Snow that melted on the way down and refroze into ice pellets. They bounce and rattle when they land.',
    v: { cloud: 1, dark: .6, sleet: .85, fog: .2, wind: .3, temp: 0, time: 8.5 } },
  { id: 'hail', name: 'Hailstorm', group: 'Frozen', accent: '#d8f0ff', icon: ['cloud', 'pellets'],
    desc: 'Updrafts hold ice aloft inside a thunderhead, adding a layer on every pass until the stone is too heavy to carry.',
    v: { cloud: 1, dark: .86, hail: .9, rain: .25, thunder: .3, wind: .45, temp: 15, time: 16.5 } },
  { id: 'blizzard', name: 'Blizzard', group: 'Frozen', accent: '#f1f6ff', icon: ['wind', 'flakes'],
    desc: 'Officially: winds over 35 mph and visibility under a quarter mile for three hours. Sky and ground become one white.',
    v: { cloud: 1, dark: .5, snow: 1, wind: .86, fog: .68, temp: -14, time: 15 } },

  { id: 'thunder', name: 'Thunderstorm', group: 'Severe', accent: '#c7b5ff', icon: ['cloud', 'bolt', 'drops1'],
    desc: 'A bolt heats the air to 50,000°F in a few millionths of a second. Thunder is that air exploding outward.',
    v: { cloud: 1, dark: .92, rain: .8, thunder: .8, wind: .5, fog: .15, temp: 22, time: 18.2 } },
  { id: 'tornado', name: 'Tornado', group: 'Severe', accent: '#b9c98c', icon: ['funnel'],
    desc: 'A rotating column reaching from a supercell to the ground. The green cast to the sky is real: deep hail cores scatter it.',
    cam: [.12, .16], v: { cloud: 1, dark: .95, tornado: 1, wind: .74, rain: .2, thunder: .35, temp: 26, time: 17.4 } },
  { id: 'hurricane', name: 'Hurricane', group: 'Severe', accent: '#8fd3d6', icon: ['spiral'],
    desc: 'A heat engine fed by warm ocean water. Sustained winds start at 74 mph, and the rain travels sideways.',
    v: { cloud: 1, dark: .86, rain: 1, wind: 1, thunder: .16, fog: .4, temp: 27, time: 13 } },
  { id: 'sand', name: 'Sandstorm', group: 'Severe', accent: '#f2b36b', icon: ['wind', 'dust'],
    desc: 'A haboob: the collapsing outflow of a distant storm lifts a wall of dust that can stand a mile high.',
    v: { cloud: .3, dark: .2, sand: 1, wind: .8, temp: 38, time: 15.5 } },
  { id: 'heat', name: 'Heat Wave', group: 'Severe', accent: '#ff9d5c', icon: ['sun', 'heat'],
    desc: 'A dome of sinking air traps heat near the ground. The shimmer is light bending through layers of different density.',
    v: { cloud: .03, heat: 1, wind: .04, temp: 43, time: 14.5 } },

  { id: 'aurora', name: 'Aurora', group: 'Night', accent: '#7dffb8', icon: ['aurora'],
    desc: 'Solar wind strikes oxygen sixty miles up, which glows green. The rarer crimson fringe comes from far higher still.',
    cam: [.12, .3], v: { cloud: .05, aurora: 1, wind: .06, temp: -18, time: 23.6 } },
  { id: 'meteor', name: 'Meteor Night', group: 'Night', accent: '#bcd0ff', icon: ['moon', 'stars'],
    desc: 'Dry, still air and no cloud. Each streak is a grain of comet dust burning up at about 37 miles a second.',
    cam: [.12, .36], v: { cloud: .04, meteor: 1, wind: .05, temp: 12, time: 1.4 } },
];
const GROUPS = ['Calm', 'Wet', 'Frozen', 'Severe', 'Night'];
let current = PRESETS[1];

const applyPreset = (p, instant) => {
  current = p;
  for (const k of KEYS) T[k] = k in p.v ? p.v[k] : ZERO[k];
  if (instant) Object.assign(S, T);
};

// time is circular, so 23:30 -> 01:00 must travel forward through midnight
const stepState = dt => {
  for (const k of KEYS) {
    const rate = k === 'time' ? 0.85 : k === 'tornado' ? 0.5 : k === 'fog' || k === 'cloud' ? 0.6 : 0.9;
    const f = 1 - Math.exp(-dt * rate);
    if (k === 'time') {
      let d = ((T.time - S.time) % 24 + 36) % 24 - 12;
      S.time = ((S.time + d * f) % 24 + 24) % 24;
    } else S[k] += (T[k] - S[k]) * f;
  }
};

// ---------- derived atmosphere, shared by sky, land, particles, sound and instruments ----------
const A = { t: 0, dt: 0.016, gust: 0, windNow: 0, windPx: 0, flash: 0, flashX: .5, snowCover: 0, wet: 0, ice: 0,
  el: 1, day: 1, night: 0, amb: 1, sunDir: [0, 1, 0], moonDir: [0, -1, 0], zen: [0, 0, 0], hor: [0, 0, 0], sunCol: [1, 1, 1],
  light: [1, 1, 1], fogCol: [1, 1, 1], W: 1, H: 1, horizon: .36, tornadoX: .6 };

const SKY = [ // sun elevation -> zenith, horizon
  [-1.0, [.010, .016, .045], [.030, .050, .110]],
  [-.24, [.014, .024, .070], [.060, .085, .180]],
  [-.09, [.060, .085, .230], [.560, .300, .330]],
  [.02, [.170, .270, .540], [1.00, .560, .270]],
  [.17, [.200, .400, .740], [.960, .790, .580]],
  [.42, [.130, .370, .780], [.600, .790, .950]],
  [1.0, [.085, .300, .740], [.560, .770, .960]],
];
const skyAt = el => {
  for (let i = 1; i < SKY.length; i++) if (el <= SKY[i][0]) {
    const a = SKY[i - 1], b = SKY[i], t = (el - a[0]) / (b[0] - a[0]);
    return [mix3(a[1], b[1], t), mix3(a[2], b[2], t)];
  }
  return [SKY[SKY.length - 1][1], SKY[SKY.length - 1][2]];
};

const stepAtmos = dt => {
  A.t += dt; A.dt = dt;
  // gusts: slow swell plus fast flutter, stronger and rougher as wind rises
  const g = fbm1(A.t * .23, 3) * .7 + fbm1(A.t * 1.3 + 40, 2) * .3;
  A.gust = lerp(A.gust, (g - .45) * 2.2, .08); A.kick = (A.kick || 0) * Math.exp(-dt * 1.6);
  A.windNow = clamp(S.wind * (1 + A.gust * .55) + S.tornado * .1 + A.kick, 0, 1.4);
  A.windPx = A.windNow * A.W * .95;

  const ang = (S.time - 6) / 12 * Math.PI;
  A.el = Math.sin(ang);
  const nrm = v => { const l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l]; };
  // the sun arcs left to right across the northern sky, so the lake catches its light from the default view
  A.sunDir = nrm([-Math.cos(ang) * .9, A.el * .82, -.42]);
  A.moonDir = nrm([Math.cos(ang) * .75, -A.el * .8, -.5]);
  A.day = smooth(-.14, .22, A.el); A.night = 1 - smooth(-.3, -.04, A.el);

  let [zen, hor] = skyAt(A.el);
  const ovc = S.cloud * S.dark, grey = (zen[0] + zen[1] + zen[2]) / 3 + .12 * A.day;
  const tint = mix3([.50, .54, .60], [.42, .50, .38], S.tornado * .8); // supercell green
  zen = mix3(zen, tint.map(c => c * grey * .9), clamp(ovc * 1.05));
  hor = mix3(hor, tint.map(c => c * (grey * 1.25 + .05)), clamp(ovc * .95));
  const sand = [.80, .52, .26].map(c => c * (.25 + .75 * A.day));
  zen = mix3(zen, sand.map(c => c * .7), S.sand * .85); hor = mix3(hor, sand, S.sand * .92);
  if (S.heat > 0) { hor = mix3(hor, [1, .88, .66].map(c => c * (.3 + .7 * A.day)), S.heat * .62); zen = mix3(zen, [.46, .6, .8], S.heat * .5 * A.day); }
  A.zen = zen; A.hor = hor;

  const low = 1 - smooth(0, .4, A.el);
  A.sunCol = mix3([1, .97, .88], [1, .5, .2], low);
  const dayLight = mix3([1, 1, 1], A.sunCol, low * .6);
  A.amb = lerp(.2, 1, A.day) * (1 - .6 * ovc) * (1 - .25 * S.sand);
  A.light = mix3([.30, .40, .72], dayLight, A.day).map(c => c * A.amb);
  const fb = (hor[0] + hor[1] + hor[2]) / 3;
  A.fogCol = mix3(mix3(hor, [fb, fb, fb * 1.04], .7), [.88, .9, .93].map(c => c * (.1 + .9 * A.amb)), .5);

  // ground memory: snow settles and melts, rain leaves things wet, the lake freezes over
  const cold = S.temp < 1;
  A.snowCover = clamp(A.snowCover + dt * ((S.snow * .16 + S.sleet * .03) * (cold ? 1 : .15) - (cold ? 0 : .035 + S.rain * .05 + Math.max(0, S.temp) * .004)));
  A.wet = clamp(A.wet + dt * ((S.rain + S.sleet * .5) * .5 - .05));
  A.ice = clamp(A.ice + dt * (S.temp < -4 ? .06 : -.08));
  A.flash *= Math.exp(-dt * 7);
};
