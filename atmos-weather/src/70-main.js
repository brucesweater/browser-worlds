// ---------- wiring and the frame loop ----------
const Main = { last: 0, slowN: 0, uiT: 0, tour: false, tourT: 0, TOUR_S: 12, muted: false, ok: false };
const app = $('#app'), calmMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

Main.resize = () => { const r = app.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return; A.W = r.width; A.H = r.height; if (Main.ok) World.resize(); };

const soundOn = on => {
  Sound.set(on); const live = Sound.on;
  $('#btnSound').setAttribute('aria-pressed', String(live)); $('#sndWave').style.opacity = live ? 1 : .25; $('#soundCta').hidden = true;
};
const firstTouch = () => { if (!Sound.ctx && !Main.muted) soundOn(true); };
const step = d => { const i = PRESETS.indexOf(current); UI.select(PRESETS[(i + d + PRESETS.length) % PRESETS.length]); Sound.tick(); Main.tourT = 0; };
const setTour = on => { Main.tour = on; Main.tourT = 0; $('#btnTour').setAttribute('aria-pressed', String(on)); if (!on) $('#tourBar').style.width = '0'; };
const fullscreen = () => { const p = document.fullscreenElement ? document.exitFullscreen() : app.requestFullscreen && app.requestFullscreen(); if (p && p.catch) p.catch(() => {}); };
const setPanel = on => { $('#panel').classList.toggle('off', !on); $('#btnPanel').setAttribute('aria-pressed', String(on)); };
const setUnits = m => { UI.metric = m; $('#unitLab').textContent = m ? '°C' : '°F'; try { localStorage.setItem('atmos-metric', m ? '1' : '0'); } catch (e) {} UI.readouts(); };

Main.bind = () => {
  $('#dock').addEventListener('click', e => { const c = e.target.closest('.chip'); if (!c) return;
    firstTouch(); UI.select(PRESETS.find(p => p.id === c.dataset.id)); Sound.tick(); Main.tourT = 0; });
  $('#soundCta').addEventListener('click', () => { Main.muted = false; soundOn(true); Sound.tick(); });
  $('#btnSound').addEventListener('click', () => { Main.muted = Sound.on; soundOn(!Sound.on); });
  $('#btnTour').addEventListener('click', () => { firstTouch(); setTour(!Main.tour); });
  $('#btnUnits').addEventListener('click', () => setUnits(!UI.metric));
  $('#btnPanel').addEventListener('click', () => setPanel($('#panel').classList.contains('off')));
  $('#btnFull').addEventListener('click', fullscreen);
  $('#gl').addEventListener('pointerdown', firstTouch);
  World.bind($('#gl'), (nx, ny) => { if (app.classList.contains('bare')) app.classList.remove('bare'); else if (Main.ok) Fx.poke(nx, ny); });
  for (const id in SL) $('#' + id).addEventListener('input', e => {
    const k = SL[id], v = +e.target.value; T[k] = v; firstTouch();
    // precipitation needs cloud to fall from, and lightning needs a thunderhead
    if (k === 'rain' || k === 'snow' || k === 'hail') { T.cloud = Math.max(T.cloud, clamp(.7 + v * .4)); T.dark = Math.max(T.dark, v * .75); }
    if (k === 'thunder' && v > .05) { T.cloud = Math.max(T.cloud, .95); T.dark = Math.max(T.dark, .6 + v * .35); Fx.strikeT = Math.min(Fx.strikeT, 1); }
    if (k === 'cloud') T.dark = Math.min(T.dark, v);
    if (k === 'temp') T.heat = smooth(36, 44, v) * (1 - T.cloud);
    UI.custom = true; setTour(false); const c = UI.classify(); UI.title(c.name, c.group, c.desc, c.accent); UI.syncSliders();
  });
  $('#sVol').addEventListener('input', e => { Sound.volume(+e.target.value); firstTouch(); UI.sliderLabels(); });
  addEventListener('keydown', e => {
    if (e.target.matches('input') && e.key.startsWith('Arrow')) return; if (e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === 'arrowright') step(1); else if (k === 'arrowleft') step(-1); else if (k === 'm') $('#btnSound').click(); else if (k === 't') $('#btnTour').click();
    else if (k === 'f') fullscreen(); else if (k === 'u') setUnits(!UI.metric); else if (k === 'i') $('#btnPanel').click();
    else if (k === 'h') app.classList.toggle('bare'); else if (k === ' ') { e.preventDefault(); if (Main.ok) Fx.poke(rand(-.6, .6), rand(-.1, .35)); } else return;
    firstTouch();
  });
  addEventListener('resize', Main.resize);
  if (window.ResizeObserver) new ResizeObserver(Main.resize).observe(app);
};

Main.frame = now => {
  requestAnimationFrame(Main.frame);
  const raw = (now - Main.last) / 1000 || .016, dt = Math.min(.05, raw); Main.last = now;
  // if the machine can't keep up: lower the resolution first, then drop shadows and the mirrored lake
  if (raw > .034 && raw < .25) { if (++Main.slowN > 80) { Main.slowN = 0; if (World.lowQ < 2) { World.lowQ++; World.resize(); } } }
  else Main.slowN = Math.max(0, Main.slowN - 2);
  Main.tick(dt);
};

Main.tick = dt => {
  stepState(dt); stepAtmos(dt);
  if (Main.ok) {
    World.stepCam(dt); World.stepLight(dt); Sky.update(); Terrain.update(dt); Water.update(); Fx.step(dt);
    Sky.mesh.position.copy(World.cam.position); Water.reflect(); Post.render();
  }
  $('#flash').style.opacity = calmMotion ? 0 : (A.flash * .16).toFixed(3);
  Sound.update(dt);
  if ((Main.uiT -= dt) < 0) { Main.uiT = .2; UI.readouts(); }
  if (Main.tour) { Main.tourT += dt; $('#tourBar').style.width = Main.tourT / Main.TOUR_S * 100 + '%';
    if (Main.tourT > Main.TOUR_S) { Main.tourT = 0; const i = PRESETS.indexOf(current); UI.select(PRESETS[(i + 1) % PRESETS.length]); } }
};

Main.start = (data = {}) => {
  let metric = false; try { metric = localStorage.getItem('atmos-metric') === '1'; } catch (e) {}
  UI.metric = metric; $('#unitLab').textContent = metric ? '°C' : '°F';
  UI.buildDock(); Main.resize();
  try { World.init(); Sky.init(); Terrain.init(); Water.init(); Post.init(); Fx.init(); Main.ok = true; World.resize(); }
  catch (e) { console.error(e); $('#hint').textContent = 'This browser could not start 3D graphics, so the scene is hidden. Sound and instruments still work.'; }
  Main.bind();
  const want = data.id || location.hash.slice(1), p = PRESETS.find(x => x.id === want) || PRESETS[1];
  applyPreset(p, true); UI.select(p, true);
  if (World.fly) { World.az = World.tAz = World.fly.az; World.v = World.tV = World.fly.v; World.fly = null; }
  if (innerWidth < 860) setPanel(false);
  stepAtmos(.016); UI.readouts(); requestAnimationFrame(Main.frame);
};
window.ATMOS = { S, T, A, Fx, Sound, Sky, World, Water, Terrain, PRESETS, UI, Main, run: (n = 60) => { for (let i = 0; i < n; i++) Main.tick(1 / 30); },
  select: id => UI.select(PRESETS.find(p => p.id === id)), now: id => { const p = PRESETS.find(x => x.id === id); UI.select(p, true); Object.assign(S, T); } };
const hot = window.claude && window.claude.hot;
if (hot && hot.snapshot) hot.snapshot(() => ({ id: current.id }));
if (hot && hot.ready) hot.ready(Main.start); else Main.start((hot && hot.data) || {});
