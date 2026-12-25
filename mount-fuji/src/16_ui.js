/* ============================== 17. UI: panel, HUD, shortcuts, compare & photo modes ============================== */
const UI = {
  el: {}, hudT: 0, toastT: 0,
  $(id) { return this.el[id] || (this.el[id] = document.getElementById(id)); },
  init() {
    const $ = id => this.$(id), T = CONFIG.time, self = this;
    const hm = h => { h = ((h % 24) + 24) % 24; let hh = Math.floor(h), mm = Math.round((h - hh) * 60); if (mm === 60) { mm = 0; hh = (hh + 1) % 24; } return fmt2(hh) + ':' + fmt2(mm); };
    this.hm = hm; this.MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    this.monLabel = m => { const d = Astro.dateMs(m, 12); return this.MON[d.month] + ' ' + d.day; };
    // --- time
    T.speeds.forEach((s, i) => { const o = document.createElement('option'); o.value = i; o.textContent = s.label === 'real' ? 'Real time' : s.label; $('speed').appendChild(o); }); $('speed').value = S.speedIdx;
    $('time').addEventListener('input', e => { setTime(parseFloat(e.target.value)); S.snapExposure = false; });
    $('play').addEventListener('click', () => this.togglePlay());
    $('speed').addEventListener('change', e => { S.speedIdx = parseInt(e.target.value, 10); });
    // --- season
    $('month').addEventListener('input', e => { setMonth(parseFloat(e.target.value)); this.sync(); });
    $('seasons').querySelectorAll('button').forEach(b => b.addEventListener('click', () => this.season(b.dataset.s)));
    // --- weather & wind
    Object.keys(CONFIG.weather).forEach(id => { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn'; b.dataset.w = id; const lab = CONFIG.weather[id].label, sp = lab.lastIndexOf(' ');
      b.innerHTML = lab.slice(sp + 1) + '<br>' + lab.slice(0, sp); b.addEventListener('click', () => { setWeather(id); this.sync(); }); $('weathers').appendChild(b); });
    $('windDir').addEventListener('input', e => { S.windDir = parseFloat(e.target.value); this.sync(); });
    $('windStr').addEventListener('input', e => { S.windStr = parseFloat(e.target.value); this.sync(); });
    // --- eruption
    const ES = CONFIG.eruption;
    Object.keys(ES.styles).forEach(k => { const o = document.createElement('option'); o.value = k; o.textContent = ES.styles[k].label; $('erStyle').appendChild(o); });
    ES.speeds.forEach(s => { const o = document.createElement('option'); o.value = s; o.textContent = s === 1 ? 'Real time' : s + '× fast-forward'; $('erSpeed').appendChild(o); }); $('erSpeed').value = 2; Eruption.speed = 2;
    $('erTime').max = ES.duration;
    ES.stages.forEach(s => { const i = document.createElement('i'); i.style.left = (s.t / ES.duration * 100) + '%'; i.title = s.label; $('erTicks').appendChild(i); });
    $('erStyle').addEventListener('change', e => { Eruption.style = e.target.value; if (Eruption.everStarted) { Eruption.start(e.target.value); } this.sync(); });
    $('erStart').addEventListener('click', () => this.toggleEruption());
    $('erReset').addEventListener('click', () => { Eruption.reset(); this.sync(); });
    $('erTime').addEventListener('input', e => { if (!Eruption.everStarted) Eruption.start(); Eruption.setTime(parseFloat(e.target.value)); this.sync(); });
    $('erSpeed').addEventListener('change', e => { Eruption.speed = parseFloat(e.target.value); });
    $('erInt').addEventListener('input', e => { Eruption.intensity = parseFloat(e.target.value); this.sync(); });
    $('erKeep').addEventListener('change', e => { Eruption.keep = e.target.checked; });
    // --- camera
    PRESETS.forEach(p => { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn' + (p.id === 'diamond' ? ' wide' : ''); const sp = p.label.split(' · ');
      b.innerHTML = sp[0] + (sp[1] ? '<br><span style="opacity:.7">' + sp[1] + '</span>' : ''); b.addEventListener('click', () => { goPreset(p.id); this.sync(); }); $('presets').appendChild(b); });
    $('mFly').addEventListener('click', () => this.toggleFly());
    $('mTour').addEventListener('click', () => this.toggleTour());
    $('mCmp').addEventListener('click', () => this.toggleCompare());
    $('mPhoto').addEventListener('click', () => this.togglePhoto());
    // --- display
    Object.keys(CONFIG.quality).forEach(k => { const o = document.createElement('option'); o.value = k; o.textContent = CONFIG.quality[k].label; $('quality').appendChild(o); }); $('quality').value = S.quality;
    $('quality').addEventListener('change', e => { this.toast('Rebuilding for ' + CONFIG.quality[e.target.value].label + ' quality…'); setTimeout(() => { setQuality(e.target.value); this.sync(); }, 30); });
    const tg = (id, key, fn) => $(id).addEventListener('change', e => { S.toggles[key] = e.target.checked; if (fn) fn(e.target.checked); });
    tg('tgClouds', 'clouds'); tg('tgStars', 'stars'); tg('tgClimbers', 'climbers'); tg('tgFireworks', 'fireworks', on => { if (on && Envs[0] && Envs[0].v.night < 0.5) this.toast('Fireworks launch over Lake Kawaguchi — best after dark'); });
    tg('tgSound', 'sound', on => Snd.enable(on)); tg('tgFlare', 'flare');
    $('exag').addEventListener('input', e => { S.exagT = parseFloat(e.target.value); this.sync(); });
    $('pToggle').addEventListener('click', () => { const c = $('panel').classList.toggle('collapsed'); $('pToggle').textContent = c ? '▸' : '▾'; $('pToggle').setAttribute('aria-label', c ? 'Expand panel' : 'Collapse panel'); });
    // --- compare bar
    $('cmpMode').addEventListener('change', e => { Compare.mode = parseInt(e.target.value, 10); Post.w = 0; this.sync(); });
    $('cmpTime').addEventListener('input', e => { Compare.timeB = parseFloat(e.target.value); this.sync(); });
    $('cmpMonth').addEventListener('input', e => { Compare.monthB = parseFloat(e.target.value); this.sync(); });
    $('cmpExit').addEventListener('click', () => this.toggleCompare(false));
    const dv = $('divider');
    dv.addEventListener('pointerdown', e => { dv.setPointerCapture(e.pointerId); Compare.drag = true; e.preventDefault(); });
    dv.addEventListener('pointermove', e => { if (Compare.drag) Compare.pointerMove(e); });
    dv.addEventListener('pointerup', () => { Compare.drag = false; }); dv.addEventListener('pointercancel', () => { Compare.drag = false; });
    // --- photo bar
    $('phEv').addEventListener('input', e => { S.photo.ev = parseFloat(e.target.value); this.sync(); });
    $('phFov').addEventListener('input', e => { S.photo.fov = parseFloat(e.target.value); this.sync(); });
    $('phDof').addEventListener('input', e => { S.photo.dof = parseFloat(e.target.value); this.sync(); });
    $('phFocus').addEventListener('input', e => { S.photo.focus = 3 * Math.pow(40000 / 3, parseFloat(e.target.value)); this.sync(); });
    $('phExit').addEventListener('click', () => this.togglePhoto(false));
    // --- keyboard
    addEventListener('keydown', e => {
      if (e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) && e.key !== 'Escape') return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (k >= '1' && k <= '4') this.season(['spring', 'summer', 'autumn', 'winter'][parseInt(k, 10) - 1]);
      else if (k === 't') this.togglePlay();
      else if (k === '[') { setTime(S.time - 1); }
      else if (k === ']') { setTime(S.time + 1); }
      else if (k === 'e') this.toggleEruption();
      else if (k === 'c') this.toggleTour();
      else if (k === 'v') this.toggleCompare();
      else if (k === 'f') this.toggleFly();
      else if (k === 'p') this.togglePhoto();
      else if (k === 'h') this.toggleHide();
      else if (k === 'escape') this.escape();
      else return;
      if (k !== 'escape') e.preventDefault();
      this.sync();
    });
    this.sync();
  },
  season(s) { setMonth(CONFIG.time.seasonMonths[s]); this.sync(); },
  togglePlay() { S.playing = !S.playing; this.sync(); },
  toggleEruption() { if (Eruption.active) Eruption.stop(); else if (Eruption.everStarted && Eruption.t < CONFIG.eruption.duration && !Eruption.resetting) Eruption.active = true; else Eruption.start(this.$('erStyle').value);
    const d = this.$('erStart').closest('details'); if (d) d.open = true; this.sync(); },
  toggleFly() { setFlyMode(Cam.mode !== 'fly'); if (Cam.mode === 'fly') this.toast('Free-fly: W A S D to move · drag to look · Space / Shift up & down · wheel = speed'); this.sync(); },
  toggleTour() { if (Cam.tour) stopTour(); else { startTour(); this.toast('Cinematic tour — touch the view or press Esc to stop'); } this.sync(); },
  toggleCompare(on) { const want = on === undefined ? Compare.mode === 0 : on; Compare.mode = want ? parseInt(this.$('cmpMode').value, 10) : 0; Post.w = 0; this.sync(); },
  togglePhoto(on) { S.photo.on = on === undefined ? !S.photo.on : on; if (S.photo.on) { S.photo.fov = Math.round(Cam.fov); this.toast('Photo mode — the UI is hidden; hover the bar below for exposure, lens and focus'); } else { S.photo.ev = 0; S.photo.dof = 0; } this.sync(); },
  toggleHide() { S.uiHidden = !S.uiHidden; this.sync(); },
  escape() { if (S.photo.on) this.togglePhoto(false); else if (Compare.mode) this.toggleCompare(false); else if (Cam.tour) stopTour(); else if (Cam.mode === 'fly') setFlyMode(false); else if (S.uiHidden) S.uiHidden = false; this.sync(); },
  toast(msg) { const t = this.$('toast'); t.textContent = msg; t.classList.add('show'); this.toastT = 4.2; },

  /** push state → controls */
  sync() {
    const $ = id => this.$(id), hm = this.hm; if (!hm) return;
    $('play').textContent = S.playing ? '❚❚ Pause' : '▶ Play'; $('play').classList.toggle('on', S.playing);
    $('month').value = S.monthT; $('monthOut').textContent = this.monLabel(S.monthT);
    const sm = CONFIG.time.seasonMonths; $('seasons').querySelectorAll('button').forEach(b => b.classList.toggle('on', Math.abs(sm[b.dataset.s] - S.monthT) < 0.02));
    $('weathers').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.w === S.weather));
    const dirs = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
    $('windDirOut').textContent = dirs[Math.round(S.windDir / 22.5) % 16]; $('windStrOut').textContent = Math.round(S.windStr * 100) + '%';
    $('erStart').textContent = Eruption.active ? 'Pause eruption' : (Eruption.everStarted && Eruption.t > 0 && Eruption.t < CONFIG.eruption.duration ? 'Resume eruption' : 'Start eruption'); $('erStart').classList.toggle('on', Eruption.active);
    $('erIntOut').textContent = Math.round(Eruption.intensity * 100) + '%'; $('erStyle').value = Eruption.style;
    $('exagOut').textContent = S.exagT.toFixed(1) + '×';
    $('mFly').classList.toggle('on', Cam.mode === 'fly'); $('mTour').classList.toggle('on', !!Cam.tour); $('mCmp').classList.toggle('on', Compare.mode > 0); $('mPhoto').classList.toggle('on', S.photo.on);
    const hide = S.uiHidden || S.photo.on;
    $('panel').classList.toggle('hidden', hide); $('hud').classList.toggle('hidden', hide);
    $('hypo').hidden = !Eruption.everStarted; $('hypo').classList.toggle('hidden', S.uiHidden);
    $('photoBar').hidden = !S.photo.on || S.uiHidden;
    $('phEvOut').textContent = (S.photo.ev >= 0 ? '+' : '') + S.photo.ev.toFixed(1) + ' EV'; $('phFovOut').textContent = Math.round(S.photo.fov) + '°'; $('phFov').value = S.photo.fov;
    $('phDofOut').textContent = S.photo.dof < 0.01 ? 'off' : 'f/' + (1.2 + (1 - S.photo.dof) * 14).toFixed(1); $('phFocusOut').textContent = S.photo.focus < 1000 ? Math.round(S.photo.focus) + ' m' : (S.photo.focus / 1000).toFixed(1) + ' km';
    this.syncCompare();
  },
  syncCompare() {
    const $ = id => this.$(id), m = Compare.mode, show = m > 0 && !S.uiHidden && !S.photo.on;
    $('compareBar').hidden = !show; $('divider').hidden = !(m === 1 || m === 2) || S.photo.on; $('divider').style.left = (Compare.split * 100) + '%';
    $('cmpTimeRow').hidden = m !== 1; $('cmpMonthRow').hidden = m !== 2; if (m > 0) $('cmpMode').value = m;
    $('cmpTimeOut').textContent = this.hm(Compare.timeB); $('cmpMonthOut').textContent = this.monLabel(Compare.monthB);
    const L = ['vlA', 'vlB', 'vlC', 'vlD'].map(id => $(id)); L.forEach(l => { l.hidden = true; });
    if (m > 0 && !S.photo.on && !S.uiHidden) {
      const top = 'calc(96px + env(safe-area-inset-top, 0px))';
      if (m === 3) { const names = ['Spring 春', 'Summer 夏', 'Autumn 秋', 'Winter 冬'], pos = [['16px', '92px'], ['calc(50% + 12px)', '92px'], ['16px', 'calc(50% + 12px)'], ['calc(50% + 12px)', 'calc(50% + 12px)']];
        L.forEach((l, i) => { l.hidden = false; l.textContent = names[i]; l.style.left = pos[i][0]; l.style.top = pos[i][1]; l.style.right = 'auto'; }); }
      else { L[0].hidden = L[1].hidden = false; L[0].textContent = m === 1 ? this.hm(S.time) : this.monLabel(S.month); L[1].textContent = m === 1 ? this.hm(Compare.timeB) : this.monLabel(Compare.monthB);
        L[0].style.left = '16px'; L[0].style.top = top; L[0].style.right = 'auto'; L[1].style.left = 'calc(' + (Compare.split * 100) + '% + 16px)'; L[1].style.top = top; L[1].style.right = 'auto'; }
    }
  },
  /** per-frame: sliders that follow the simulation, HUD text */
  frame(dt, E) {
    const $ = id => this.$(id); if (!this.hm || !E) return;
    if (this.toastT > 0) { this.toastT -= dt; if (this.toastT <= 0) $('toast').classList.remove('show'); }
    if (document.activeElement !== $('time')) $('time').value = S.time;
    if (Eruption.everStarted && document.activeElement !== $('erTime')) $('erTime').value = Eruption.t;
    this.hudT -= dt; if (this.hudT > 0) return; this.hudT = 0.2;
    const a = Compare.mode === 3 ? Astro.compute(S.month, S.time, this._ao || (this._ao = { sun: {}, moon: {} })) : E.astro, deg = v => Math.asin(clamp(v, -1, 1)) / DEG;
    $('tBig').textContent = this.hm(S.time);
    $('hTime').textContent = this.hm(S.time); $('hDate').textContent = a.day + ' ' + this.MON[a.month] + ' ' + CONFIG.year;
    $('hSeason').textContent = CONFIG.season.names[a.month];
    const sa = deg(a.sun.y); $('hSun').textContent = (sa >= 0 ? '+' : '') + sa.toFixed(1) + '°';
    const ma = deg(a.moon.y), ph = a.moonPhase, pn = ['new', 'waxing crescent', 'first quarter', 'waxing gibbous', 'full', 'waning gibbous', 'last quarter', 'waning crescent'][Math.round(ph * 8) % 8];
    $('hMoon').textContent = Math.round(a.moonFrac * 100) + '% ' + pn + (ma > 0 ? '' : ' (set)');
    $('hWeather').textContent = CONFIG.weather[S.weather].label;
    $('hErupt').textContent = Eruption.everStarted ? Eruption.stageLabel() + ' · ' + Eruption.t.toFixed(0) + ' s' : 'dormant';
    $('erStage').textContent = Eruption.stageLabel();
    const c = Cam.cam.position; $('hAlt').textContent = Math.round(c.y / U.uExag.value).toLocaleString('en-US') + ' m';
    $('hFps').textContent = Math.round(S.fps) + (S.dyn < 0.99 ? ' · ' + Math.round(S.dyn * 100) + '% res' : '');
    // sunrise / sunset of the day (scan once per month change)
    const key = Math.round(S.month * 20); if (key !== this.srKey) { this.srKey = key; const o = { sun: {}, moon: {} }; let rise = null, set = null, prev = null;
      for (let h = 0; h <= 24; h += 1 / 12) { Astro.compute(S.month, h, o); const y = o.sun.y; if (prev !== null) { if (prev < 0 && y >= 0) rise = h; if (prev >= 0 && y < 0) set = h; } prev = y; }
      $('tSub').textContent = '日の出 ' + (rise === null ? '—' : this.hm(rise)) + ' · 日の入 ' + (set === null ? '—' : this.hm(set)); }
    if (Compare.mode) this.syncCompare();
  }
};
