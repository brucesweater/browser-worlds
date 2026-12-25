// ---------- interface: dock, title, instruments, station report ----------
const ICON = {
  sun: '<circle cx="15" cy="15" r="4.600"/><path d="M15 5.500v2.200M15 22.300v2.200M5.500 15h2.200M22.300 15h2.200M8.300 8.300l1.550 1.550M20.150 20.150l1.550 1.550M8.300 21.700l1.550-1.550M20.150 9.850l1.550-1.550"/>',
  sunS: '<circle cx="22.500" cy="8" r="2.800"/><path d="M22.500 2.400v1.300M27 8h1.300M26.300 4.200l-.9.9M26.300 11.800l-.9-.9" opacity=".8"/>',
  cloud: '<path d="M9 19.500a4.200 4.200 0 0 1 .3-8.400 5.800 5.800 0 0 1 11.200 1.300 3.600 3.600 0 0 1 .5 7.100z"/>',
  cloud2: '<path d="M21.800 9.600a3.200 3.200 0 0 1 2.900 5.800" opacity=".55"/><path d="M6 8.500a3 3 0 0 1 4.300-2.200" opacity=".55"/>',
  drops1: '<path d="M12 23l-.9 2.300M17.500 23l-.9 2.300"/>',
  drops2: '<path d="M10.500 23l-1.100 3M15 23l-1.100 3M19.500 23l-1.100 3"/>',
  drops3: '<path d="M9.500 22.500l-1.700 4.500M13.500 22.500l-1.700 4.500M17.500 22.500l-1.700 4.500M21.500 22.500l-1.700 4.500"/>',
  flakes: '<path d="M11 22.500v3M9.700 23.250l2.600 1.500M12.300 23.250l-2.600 1.500M19 22.500v3M17.700 23.250l2.600 1.500M20.300 23.250l-2.600 1.500M15 25v2.600"/>',
  pellets: '<circle cx="10.500" cy="24" r="1.300"/><circle cx="15.500" cy="26" r="1.300"/><circle cx="20" cy="23.800" r="1.300"/>',
  bolt: '<path d="M16.200 16.500l-3 4.800h3.400l-2.200 4.700" stroke-width="1.700"/>',
  fog: '<path d="M6 10h18M4 14.500h17M9 19h17M6 23.500h14"/>',
  wind: '<path d="M4 11.500h12.500a3 3 0 1 0-3-3M4 16.500h18.500a3 3 0 1 1-3 3M4 21.500h8"/>',
  funnel: '<path d="M5 6.500h20M7.500 10.500h15M10.500 14.500h10M13 18.500h6.500M15 22.500h3.500M16 26h1.500"/>',
  spiral: '<circle cx="15" cy="15" r="2.600"/><path d="M15 9.200c4.800-.6 8.800 2.600 9.300 7.300M15 20.800c-4.800.6-8.800-2.600-9.300-7.300M20.800 15c.6 4.800-2.600 8.800-7.300 9.300M9.200 15c-.6-4.800 2.600-8.800 7.300-9.300" opacity=".85"/>',
  dust: '<circle cx="18" cy="24.500" r=".8" fill="currentColor"/><circle cx="22.500" cy="22.500" r=".8" fill="currentColor"/><circle cx="25" cy="25.500" r=".8" fill="currentColor"/><circle cx="14.500" cy="26" r=".8" fill="currentColor"/>',
  heat: '<path d="M6 27q2.250-2 4.500 0t4.500 0 4.500 0 4.500 0" opacity=".8"/>',
  aurora: '<path d="M6 21c2.500-5 2.800-9.500 1.800-14.500M12.500 23.500c2.800-6 3-11.500 2-17M19.500 21.500c2.500-5 2.800-9.500 1.800-14.500"/><path d="M4 25.500q5.500-3 11 0t11-.5" opacity=".6"/>',
  moon: '<path d="M17.500 6.500a8.300 8.300 0 1 0 6.800 12.300 6.800 6.800 0 0 1-6.800-12.300z"/>',
  stars: '<path d="M6.500 7v3M5 8.500h3M24 22.500v2.600M22.700 23.800h2.600M11 22v1.600M10.200 22.800h1.600" opacity=".85"/>',
};
const icon = parts => `<svg viewBox="0 0 30 30" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${parts.map(p => ICON[p]).join('')}</svg>`;

const UI = { metric: false, custom: false, t: 0 };
UI.buildDock = () => {
  $('#dock').innerHTML = GROUPS.map(g => `<div class="grp"><span>${g}</span>${PRESETS.filter(p => p.group === g).map(p =>
    `<button class="chip" data-id="${p.id}" aria-pressed="false">${icon(p.icon)}<span>${p.name}</span></button>`).join('')}</div>`).join('');
};

// names for hand-mixed skies, including the ones no preset covers
const MIXES = {
  'Thundersnow': 'Lightning inside a snowstorm. The flakes soak up the sound, so the thunder rarely carries more than three miles.',
  'Wintry Mix': 'Rain and snow falling together. Somewhere overhead the air is sitting exactly at the melting point.',
  'Freezing Rain': 'Liquid drops falling into sub-freezing air. They glaze every surface with clear ice the instant they land.',
  'Dry Lightning': 'The rain evaporates on the way down, but the bolts still reach the ground. A leading cause of wildfire.',
  'Squall': 'A sudden wall of wind and rain riding the leading edge of a cold front.',
  'Freezing Fog': 'Supercooled droplets that freeze on contact, coating every branch in feathery white rime.',
  'Flurries': 'Light snow that comes and goes without ever settling into a real fall.',
  'Deep Freeze': 'Arctic air under a clear sky. With no cloud to hold it, the ground radiates its heat straight out to space.',
  'Partly Cloudy': 'Between three and four oktas of cloud: about as much sky as cover.',
  'Clear Night': 'No cloud to trap the day’s warmth, so the temperature drops steadily until dawn.',
};
const byName = n => PRESETS.find(p => p.name === n);
UI.classify = () => {
  const v = T, night = Math.sin((v.time - 6) / 12 * Math.PI) < -.1;
  const n = v.tornado > .5 ? 'Tornado' : v.thunder > .3 && v.snow > .3 ? 'Thundersnow' : v.hail > .4 ? 'Hailstorm' : v.sleet > .5 ? 'Sleet'
    : v.snow > .6 && v.wind > .6 ? 'Blizzard' : v.rain > .2 && v.snow > .2 ? 'Wintry Mix' : v.rain > .2 && v.temp < 0 ? 'Freezing Rain'
    : v.thunder > .3 ? (v.rain > .3 ? 'Thunderstorm' : 'Dry Lightning') : v.rain > .6 && v.wind > .9 ? 'Hurricane' : v.sand > .5 ? 'Sandstorm'
    : v.rain > .75 ? 'Downpour' : v.rain > .3 ? (v.wind > .55 ? 'Squall' : 'Rain') : v.rain > .05 ? (v.rainbow > .5 ? 'Sun Shower' : 'Drizzle')
    : v.snow > .2 ? 'Snowfall' : v.snow > .04 ? 'Flurries' : v.fog > .5 ? (v.temp < 0 ? 'Freezing Fog' : 'Fog') : v.wind > .55 ? 'Gale'
    : v.cloud > .85 ? 'Overcast' : v.aurora > .5 && night ? 'Aurora' : v.cloud > .3 ? (v.cloud > .5 ? 'Fair Weather' : 'Partly Cloudy')
    : v.temp > 38 ? 'Heat Wave' : v.temp < -10 && !night ? 'Deep Freeze' : night ? (v.meteor > .5 ? 'Meteor Night' : 'Clear Night') : 'Clear Sky';
  const p = byName(n);
  return { name: n, desc: p ? p.desc : MIXES[n], accent: p ? p.accent : '#e8dcc0', group: 'Your mix' };
};

UI.title = (name, group, desc, accent) => {
  const h = $('#wxName'); let i = 0;
  if (h.dataset.name !== name) {
    h.dataset.name = name; h.setAttribute('aria-label', name);
    h.innerHTML = name.split(' ').map(w => `<span class="w">${[...w].map(c => `<span class="ch" style="animation-delay:${(i++) * 32}ms">${c}</span>`).join('')}</span>`).join(' ');
  }
  $('#grp').textContent = group; $('#wxDesc').textContent = desc;
  document.documentElement.style.setProperty('--accent', accent);
  document.querySelectorAll('.chip').forEach(c => c.setAttribute('aria-pressed', String(!UI.custom && c.dataset.id === current.id)));
};
UI.select = (p, quiet) => {
  UI.custom = false; applyPreset(p); UI.title(p.name, p.group, p.desc, p.accent); UI.syncSliders();
  const chip = document.querySelector(`.chip[data-id="${p.id}"]`);
  if (chip && !quiet) chip.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  Fx.strikeT = p.v.thunder ? rand(1.2, 2.4) : 3;
  if (p.cam) { World.fly = { az: p.cam[0], v: p.cam[1], t: 6 }; World.hinted = true; }
  else if (World.hinted) { World.fly = { v: .1, t: 5 }; World.hinted = false; }
};

// ---------- instruments ----------
const BFT = [[1, 'calm'], [6, 'light air'], [12, 'light breeze'], [20, 'gentle breeze'], [29, 'moderate breeze'], [39, 'fresh breeze'], [50, 'strong breeze'],
  [62, 'near gale'], [75, 'gale'], [89, 'strong gale'], [103, 'storm'], [118, 'violent storm'], [1e9, 'hurricane force']];
UI.derive = v => {
  const kmh = Math.pow(clamp(v.wind), 1.65) * 150, wet = clamp(v.rain + v.sleet * .5);
  const hum = clamp(42 + v.cloud * 18 + wet * 35 + v.fog * 45 + v.snow * 25 + v.hail * 15 - v.heat * 28 - v.sand * 30 + A.night * 12, 6, 100);
  const hpa = 1021 - v.cloud * v.dark * 14 - v.rain * 8 - v.thunder * 8 - v.tornado * 22 - Math.pow(v.wind, 3) * v.rain * 45 - v.heat * 5 + (1 - v.cloud) * 4;
  const vis = 16 / (1 + Math.pow(v.fog, 2.5) * 165 + v.rain * 3 + v.snow * 14 * (1 + v.wind * 3) + v.sand * 60 + v.hail * 4 + v.sleet * 5 + v.heat * .4);
  const mm = v.rain * v.rain * 60 + v.snow * 4 + v.sleet * 5 + v.hail * 8, t = v.temp;
  const vp = hum / 100 * 6.105 * Math.exp(17.27 * t / (237.7 + t));
  const feel = t <= 10 && kmh > 4.8 ? 13.12 + .6215 * t - 11.37 * Math.pow(kmh, .16) + .3965 * t * Math.pow(kmh, .16) : t + .33 * vp - .7 * kmh / 3.6 - 4;
  return { kmh, hum, hpa, vis, mm, feel, bft: BFT.findIndex(b => kmh < b[0]), dew: t - (100 - hum) / 5 };
};
const pad = (n, w = 2) => String(Math.abs(Math.round(n))).padStart(w, '0');
UI.metar = (v, d) => {
  const kt = d.kmh / 1.852, hh = Math.floor(v.time) % 24, mm = Math.floor(v.time % 1 * 60), out = ['KATM', `${pad(new Date().getUTCDate())}${pad(hh)}${pad(mm)}Z`];
  out.push(kt < 2 ? '00000KT' : `270${pad(kt)}${kt > 15 ? 'G' + pad(kt * 1.4) : ''}KT`);
  const sm = d.vis / 1.609;
  out.push(sm >= 9.5 ? '10SM' : sm >= 3 ? Math.round(sm) + 'SM' : sm >= 1.75 ? '2SM' : sm >= 1.25 ? '1 1/2SM' : sm >= .87 ? '1SM' : sm >= .62 ? '3/4SM' : sm >= .37 ? '1/2SM' : sm >= .2 ? '1/4SM' : 'M1/4SM');
  const wx = [];
  if (v.tornado > .5) wx.push('+FC');
  if (v.hail > .3) wx.push((v.thunder > .15 ? 'TS' : '') + 'GR');
  else if (v.thunder > .3) wx.push(v.snow > .3 ? 'TSSN' : v.rain > .2 ? (v.rain > .7 ? '+' : '') + 'TSRA' : 'VCTS');
  else if (v.rain > .08) wx.push(v.rain < .25 && v.fog > .2 ? '-DZ' : (v.rain > .7 ? '+' : v.rain < .3 ? '-' : '') + (v.temp < 0 ? 'FZRA' : 'RA'));
  if (v.sleet > .3) wx.push('PL');
  if (v.snow > .05 && !(v.thunder > .3)) wx.push((v.snow > .7 ? '+' : v.snow < .25 ? '-' : '') + 'SN');
  if (v.snow > .5 && v.wind > .6) wx.push('BLSN');
  if (v.sand > .5) wx.push((v.sand > .9 ? '+' : '') + 'SS');
  if (v.fog > .6) wx.push(v.temp < 0 ? 'FZFG' : 'FG'); else if (v.fog > .2) wx.push('BR');
  if (v.heat > .5) wx.push('HZ');
  out.push(...wx);
  const base = pad(lerp(65, 8, v.dark) * (1 - v.fog * .6), 3), cb = v.thunder > .2 || v.tornado > .3 || v.hail > .4 ? 'CB' : '';
  out.push(v.fog > .85 ? 'VV002' : v.cloud < .1 ? 'SKC' : (v.cloud < .3 ? 'FEW' : v.cloud < .55 ? 'SCT' : v.cloud < .9 ? 'BKN' : 'OVC') + base + cb);
  const tt = x => (Math.round(x) < 0 ? 'M' : '') + pad(x);
  out.push(`${tt(v.temp)}/${tt(d.dew)}`, 'A' + pad(d.hpa * 2.953, 4));
  return out.join(' ');
};
const fmtT = c => UI.metric ? Math.round(c) : Math.round(c * 1.8 + 32);
const fmtW = k => Math.round(UI.metric ? k : k / 1.609);
UI.readouts = () => {
  const d = UI.derive(S), m = UI.metric, set = (id, val, unit) => { $(id).innerHTML = `${val}<small>${unit}</small>`; };
  set('#oTemp', fmtT(S.temp), m ? '°C' : '°F'); $('#oFeel').textContent = `Feels like ${fmtT(d.feel)}°`;
  set('#oWind', fmtW(d.kmh), m ? 'km/h' : 'mph'); $('#oBft').textContent = `Force ${d.bft} · ${BFT[d.bft][1]}`;
  set('#oHum', Math.round(d.hum), '%'); $('#gHum').style.width = d.hum + '%';
  set('#oPres', m ? Math.round(d.hpa) : (d.hpa * .02953).toFixed(2), m ? 'hPa' : 'inHg');
  const dp = UI.derive(T).hpa - d.hpa; $('#oTrend').textContent = dp < -1 ? 'Falling fast' : dp < -.25 ? 'Falling' : dp > 1 ? 'Rising fast' : dp > .25 ? 'Rising' : 'Steady';
  const vis = m ? d.vis : d.vis / 1.609; set('#oVis', vis >= 9.95 ? Math.round(vis) : vis >= 1 ? vis.toFixed(1) : vis.toFixed(2), m ? 'km' : 'mi');
  $('#gVis').style.width = clamp(d.vis / 16) * 100 + '%';
  set('#oPrec', m ? d.mm.toFixed(1) : (d.mm / 25.4).toFixed(2), m ? 'mm/h' : 'in/h');
  $('#oPType').textContent = S.hail > .3 ? 'Hail' : S.sleet > .3 ? 'Ice pellets' : S.snow > .05 && S.rain > .08 ? 'Rain and snow' : S.snow > .05 ? 'Snow'
    : S.rain > .08 ? (S.temp < 0 ? 'Freezing rain' : S.rain < .25 ? 'Drizzle' : 'Rain') : 'None';
  $('#metar').textContent = UI.metar(S, d);
  const hh = Math.floor(S.time) % 24, mi = Math.floor(S.time % 1 * 60);
  $('#clock').textContent = `${pad(hh)}:${pad(mi)}`;
  $('#sunState').textContent = A.el > .03 ? `Sun ${Math.round(A.el * 62)}° up` : A.el > -.16 ? (S.time < 12 ? 'Dawn' : 'Dusk') : 'Night';
  UI.sliderLabels();
};

const SL = { sTime: 'time', sTemp: 'temp', sWind: 'wind', sCloud: 'cloud', sRain: 'rain', sSnow: 'snow', sHail: 'hail', sFog: 'fog', sThunder: 'thunder' };
UI.syncSliders = () => { for (const id in SL) $('#' + id).value = T[SL[id]]; UI.sliderLabels(); };
UI.sliderLabels = () => {
  const pct = k => Math.round(T[k] * 100) + '%';
  $('#vTime').textContent = `${pad(Math.floor(T.time) % 24)}:${pad(Math.floor(T.time % 1 * 60))}`;
  $('#vTemp').textContent = fmtT(T.temp) + '°'; $('#vWind').textContent = fmtW(Math.pow(T.wind, 1.65) * 150);
  $('#vCloud').textContent = Math.round(T.cloud * 8) + '/8';
  $('#vRain').textContent = pct('rain'); $('#vSnow').textContent = pct('snow'); $('#vHail').textContent = pct('hail');
  $('#vFog').textContent = pct('fog'); $('#vThunder').textContent = pct('thunder'); $('#vVol').textContent = Math.round(Sound.vol * 100) + '%';
};
