'use strict';
/* =====================================================================================
   富士山 — Mount Fuji interactive simulation
   Sections: CONFIG · utils/astronomy · GLSL chunks · world bake · terrain · sky · shadows ·
             water · vegetation · objects · clouds · particles · eruption · post · audio ·
             camera · UI · main loop
   Conventions: 1 unit = 1 m. +x = east, +z = south (north is -z), +y = up. Summit axis at (0,0).
   Azimuths are degrees clockwise from north.  Distances in CONFIG.geo are km for readability.
   ===================================================================================== */

/* ============================== 1. CONFIG ============================== */
const CONFIG = {
  seed: 3776,                      // seeded RNG → identical world on every load
  year: 2026,                      // year used for sun / moon ephemeris (moon phase follows the date)
  lat: 35.3606, lon: 138.7274, tz: 9,

  world: {
    nearHalf: 10240,               // half size of the high-res heightmap around the cone (m)
    farHalf: 81920,                // half size of the regional heightmap (m)
    mapSize: 2048,                 // texels per side of both heightmaps
    rootHalf: 327680,              // half size of the terrain quadtree (horizon ring beyond the far map)
    leaf: 160,                     // finest quadtree node size (m)
    earthR: 6371000,               // used for curvature drop d²/2R
    summit: 3776,
    camNear: 0.6, camFar: 900000,
    lavaHalf: 20480, lavaSize: 1024 // lava / scorch simulation grid
  },

  /* ---- quality presets ------------------------------------------------ */
  quality: {
    low:    { label:'Low',    dpr:1.0, scale:0.8, grid:12, minLevel:1, liteTerrain:true,  treeDetail:0, treeMesh:0,  treeBB:144, treeFar:128, grass:0,   rocks:0,  csm:0, csmSize:1024, shTex:512,  reflect:0, reflScale:0.0,  volClouds:false, volScale:0.34, cloudSteps:0,  plumeSteps:26, bloom:4, godrays:false, fxaa:false, part:0.5, stars:3500, bld:56,  layers:3, lutSteps:14 },
    medium: { label:'Medium', dpr:1.0, scale:1.0, grid:16, minLevel:0, liteTerrain:false, treeDetail:0, treeMesh:40, treeBB:184, treeFar:152, grass:88,  rocks:36, csm:2, csmSize:1024, shTex:1024, reflect:1, reflScale:0.4,  volClouds:false, volScale:0.4,  cloudSteps:0,  plumeSteps:36, bloom:5, godrays:true,  fxaa:true,  part:1.0, stars:6500, bld:88,  layers:5, lutSteps:18 },
    high:   { label:'High',   dpr:1.5, scale:1.0, grid:24, minLevel:0, liteTerrain:false, treeDetail:1, treeMesh:56, treeBB:272, treeFar:224, grass:128, rocks:48, csm:3, csmSize:2048, shTex:1024, reflect:2, reflScale:0.55, volClouds:true,  volScale:0.4,  cloudSteps:44, plumeSteps:44, bloom:5, godrays:true,  fxaa:true,  part:1.4, stars:9000, bld:112, layers:5, lutSteps:22 },
    ultra:  { label:'Ultra',  dpr:2.0, scale:1.0, grid:32, minLevel:0, liteTerrain:false, treeDetail:1, treeMesh:72, treeBB:368, treeFar:304, grass:160, rocks:64, csm:3, csmSize:2048, shTex:2048, reflect:2, reflScale:0.8,  volClouds:true,  volScale:0.5,  cloudSteps:64, plumeSteps:60, bloom:6, godrays:true,  fxaa:true,  part:2.0, stars:12000, bld:128, layers:5, lutSteps:28 }
  },
  defaultQuality: 'medium',
  autoRes: { target: 55, min: 0.55, down: 0.9, up: 1.05 },   // dynamic resolution scaling

  /* ---- time ----------------------------------------------------------- */
  time: {
    start: 6.2, startMonth: 3.33,                 // 06:12 on ~10 April
    speeds: [ {label:'real', h:1/3600}, {label:'1 min/s', h:1/60}, {label:'10 min/s', h:1/6}, {label:'1 h/s', h:1}, {label:'4 h/s', h:4} ],
    defaultSpeed: 2,
    blend: 2.4,                                   // seconds for season / weather cross-fades
    seasonMonths: { spring: 3.33, summer: 7.39, autumn: 10.2, winter: 0.65 }      // 10 Apr · 13 Aug (new moon: dark sky for the Milky Way) · 6 Nov · 21 Jan
  },

  /* ---- light ---------------------------------------------------------- */
  light: {
    sunI: 6.0,                                    // radiance of a sun-lit white surface at zenith sun (scene unit)
    sunTint: [1.0, 0.97, 0.92],
    moonI: 0.085, moonTint: [0.72, 0.84, 1.0],    // full-moon lit white surface
    starlight: [0.0022, 0.0030, 0.0052],          // night-sky floor so night is never flat black
    rayleighTau: [0.046, 0.108, 0.265],           // zenith optical depth (R,G,B)
    ozoneTau: [0.006, 0.030, 0.002],
    msBoost: 1.55,                                // multiple-scattering compensation for the single-scatter sky
    ambScale: 1.0,
    sunDisk: 1.7, moonDisk: 2.2                   // disk size multipliers (visual)
  },

  /* ---- snow line by month (mid-month values, metres). streak = how much snow retreats into gullies ---- */
  snow: {
    line:   [2100, 2000, 2150, 2400, 2900, 3350, 5600, 6000, 5000, 3300, 2700, 2300],
    streak: [0.22, 0.18, 0.28, 0.50, 0.85, 1.00, 1.00, 1.00, 1.00, 0.70, 0.45, 0.30],
    stormDrop: 550,                               // snow weather lowers the line by this much
    color: [0.90, 0.925, 0.96], ash: [0.30, 0.295, 0.29]
  },

  /* ---- per-month atmosphere (mid-month) -------------------------------- */
  season: {
    hazeTau: [0.020, 0.022, 0.042, 0.065, 0.070, 0.080, 0.085, 0.080, 0.06, 0.038, 0.027, 0.020], // Mie optical depth: milky spring/summer, crystal winter
    mist:    [0.9, 0.8, 0.7, 0.8, 0.6, 0.5, 0.4, 0.4, 0.6, 0.9, 1.0, 1.0],              // dawn lake-mist tendency
    cumulus: [0.0, 0.0, 0.05, 0.1, 0.2, 0.35, 0.55, 0.6, 0.3, 0.1, 0.0, 0.0],            // afternoon convective build-up
    starClarity: [1.0, 1.0, 0.85, 0.7, 0.65, 0.6, 0.6, 0.65, 0.75, 0.9, 1.0, 1.0],
    frost:   [1, 1, 0.5, 0.1, 0, 0, 0, 0, 0, 0.05, 0.5, 1],
    names: ['Winter 冬','Winter 冬','Spring 春','Spring 春','Spring 春','Summer 夏','Summer 夏','Summer 夏','Autumn 秋','Autumn 秋','Autumn 秋','Winter 冬']
  },

  /* ---- weather modes. cov = cloud coverage, base/top in m, type: 0 cumulus 1 stratus 2 sea-of-clouds 3 storm ---- */
  weather: {
    clear:    { label:'Clear 快晴',        cov:0.05, base:2500, top:3500, dens:0.7, type:0, haze:1.0, fog:0.0,  fogTop:70,  rain:0,   snow:0, wet:0, light:0, cirrus:0.18, cap:0, lent:0, wind:0.0, gloom:0.0 },
    partly:   { label:'Partly cloudy 晴れ', cov:0.30, base:1900, top:3300, dens:1.0, type:0, haze:1.0, fog:0.0,  fogTop:70,  rain:0,   snow:0, wet:0, light:0, cirrus:0.35, cap:0, lent:0, wind:0.1, gloom:0.1 },
    overcast: { label:'Overcast 曇り',      cov:0.95, base:2300, top:3500, dens:1.1, type:1, haze:1.4, fog:0.05, fogTop:90,  rain:0,   snow:0, wet:0, light:0, cirrus:0.0,  cap:0, lent:0, wind:0.1, gloom:0.6 },
    unkai:    { label:'Sea of clouds 雲海', cov:1.00, base:1450, top:2350, dens:1.3, type:2, haze:0.8, fog:0.0,  fogTop:70,  rain:0,   snow:0, wet:0, light:0, cirrus:0.12, cap:0, lent:0, wind:0.0, gloom:0.35 },
    cap:      { label:'Cap cloud 笠雲',     cov:0.10, base:2400, top:3300, dens:0.8, type:0, haze:0.9, fog:0.0,  fogTop:70,  rain:0,   snow:0, wet:0, light:0, cirrus:0.5,  cap:1, lent:1, wind:0.35, gloom:0.05 },
    rain:     { label:'Rain 雨',            cov:1.00, base:1300, top:3900, dens:1.3, type:1, haze:2.4, fog:0.25, fogTop:160, rain:0.8, snow:0, wet:1, light:0, cirrus:0.0,  cap:0, lent:0, wind:0.25, gloom:0.78 },
    storm:    { label:'Thunderstorm 雷雨',  cov:0.96, base:1150, top:7600, dens:1.5, type:3, haze:2.8, fog:0.2,  fogTop:160, rain:1.0, snow:0, wet:1, light:1, cirrus:0.0,  cap:0, lent:0, wind:0.5, gloom:0.88 },
    snow:     { label:'Snow 雪',            cov:1.00, base:1500, top:3600, dens:1.1, type:1, haze:2.2, fog:0.2,  fogTop:200, rain:0,   snow:1, wet:0, light:0, cirrus:0.0,  cap:0, lent:0, wind:0.2, gloom:0.62 },
    fog:      { label:'Fog 霧',             cov:0.45, base:1250, top:1700, dens:0.8, type:1, haze:2.2, fog:1.0,  fogTop:260, rain:0,   snow:0, wet:0.3, light:0, cirrus:0.1, cap:0, lent:0, wind:0.0, gloom:0.3 }
  },
  fog: { density: 0.0042, falloff: 55, mistDensity: 0.00042, hazeH: 1200, rayleigh: 0.8 },   // rayleigh: aerial-perspective strength (1 = physical)   // valley fog (per m) & dawn mist
  wind: { dirDeg: 250, strength: 0.25 },            // direction the wind blows FROM (prevailing westerlies)

  /* ---- vegetation -------------------------------------------------------
     species rows of the seasonal colour table; shape 0 = conifer, 1 = round crown */
  species: [
    { name:'fir/hemlock', shape:0, h:[14,22] }, { name:'larch', shape:0, h:[12,20] }, { name:'birch', shape:1, h:[9,14] },
    { name:'broadleaf', shape:1, h:[10,17] },   { name:'red pine', shape:1, h:[11,17] }, { name:'cherry', shape:1, h:[5,8.5] },
    { name:'maple', shape:1, h:[6,10] }
  ],
  // rows: 0 fir 1 larch 2 birch 3 broadleaf 4 red pine 5 cherry 6 maple 7 grass 8 crops 9 tea 10 susuki 11 reed/shrub
  // each: 12 × [r,g,b,leafAmount] (linear colour, mid-month Jan..Dec)
  seasonLUT: [
    [[.034,.062,.036,1],[.034,.062,.036,1],[.035,.066,.036,1],[.038,.074,.037,1],[.046,.090,.040,1],[.044,.088,.038,1],[.038,.078,.035,1],[.036,.074,.034,1],[.036,.072,.034,1],[.036,.068,.034,1],[.034,.064,.035,1],[.034,.062,.036,1]],
    [[.17,.13,.10,.04],[.17,.13,.10,.04],[.18,.14,.10,.06],[.24,.36,.11,.55],[.20,.38,.09,1],[.11,.23,.06,1],[.09,.19,.05,1],[.09,.19,.05,1],[.14,.21,.06,1],[.52,.37,.055,1],[.56,.33,.05,.65],[.20,.14,.10,.08]],
    [[.30,.27,.24,.04],[.30,.27,.24,.04],[.30,.27,.23,.06],[.28,.40,.12,.4],[.20,.38,.09,1],[.12,.25,.07,1],[.11,.23,.065,1],[.11,.23,.065,1],[.19,.26,.07,1],[.60,.46,.07,1],[.50,.36,.08,.35],[.30,.27,.24,.05]],
    [[.17,.13,.10,.03],[.17,.13,.10,.03],[.18,.14,.10,.05],[.25,.35,.11,.55],[.16,.33,.075,1],[.085,.20,.05,1],[.065,.16,.042,1],[.065,.16,.042,1],[.09,.17,.045,1],[.31,.25,.06,1],[.42,.20,.05,.75],[.20,.13,.08,.12]],
    [[.052,.090,.040,1],[.052,.090,.040,1],[.054,.094,.040,1],[.058,.102,.042,1],[.064,.116,.044,1],[.062,.114,.044,1],[.058,.108,.042,1],[.058,.106,.042,1],[.056,.102,.042,1],[.055,.098,.041,1],[.053,.092,.040,1],[.052,.090,.040,1]],
    [[.20,.14,.13,.03],[.21,.14,.13,.04],[.50,.31,.34,.35],[.93,.60,.70,1],[.20,.36,.10,1],[.10,.21,.055,1],[.085,.19,.05,1],[.085,.18,.05,1],[.14,.20,.05,1],[.50,.25,.06,1],[.50,.16,.05,.55],[.20,.14,.13,.05]],
    [[.19,.13,.11,.03],[.19,.13,.11,.03],[.20,.14,.11,.06],[.33,.37,.12,.6],[.19,.37,.085,1],[.10,.22,.055,1],[.085,.19,.05,1],[.085,.19,.05,1],[.15,.20,.05,1],[.62,.26,.05,1],[.64,.055,.03,1],[.30,.08,.05,.22]],
    [[.21,.185,.105,1],[.21,.185,.105,1],[.20,.19,.10,1],[.15,.22,.07,1],[.11,.24,.055,1],[.08,.20,.045,1],[.07,.185,.04,1],[.07,.18,.04,1],[.11,.19,.05,1],[.21,.20,.08,1],[.25,.21,.11,1],[.23,.195,.11,1]],
    [[.23,.185,.12,1],[.23,.185,.12,1],[.22,.19,.12,1],[.20,.21,.11,1],[.15,.25,.10,1],[.12,.30,.065,1],[.10,.29,.055,1],[.13,.30,.06,1],[.44,.39,.10,1],[.38,.32,.13,1],[.26,.21,.13,1],[.23,.185,.12,1]],
    [[.045,.12,.04,1],[.045,.12,.04,1],[.05,.13,.04,1],[.07,.18,.045,1],[.10,.26,.05,1],[.07,.19,.042,1],[.055,.15,.04,1],[.05,.14,.04,1],[.05,.14,.04,1],[.048,.13,.04,1],[.046,.125,.04,1],[.045,.12,.04,1]],
    [[.40,.34,.22,1],[.40,.34,.22,1],[.36,.32,.19,1],[.24,.30,.11,1],[.16,.29,.08,1],[.14,.27,.07,1],[.13,.26,.07,1],[.16,.27,.08,1],[.30,.32,.14,1],[.60,.58,.48,1],[.55,.50,.38,1],[.44,.37,.25,1]],
    [[.38,.31,.18,1],[.38,.31,.18,1],[.35,.30,.16,1],[.24,.29,.10,1],[.15,.28,.07,1],[.10,.22,.055,1],[.09,.20,.05,1],[.09,.20,.05,1],[.14,.22,.06,1],[.30,.27,.10,1],[.38,.30,.15,1],[.39,.31,.18,1]]
  ],
  flowers: { shibazakura: [0.86,0.26,0.52], lavender: [0.36,0.24,0.70] },      // Apr–May / Jun–Jul
  veg: { treeLine: 2450, treeLineNoise: 520, meshCell: 9, bbCell: 13, farCell: 34, grassCell: 0.9, rockCell: 13, density: 0.92 },

  /* ---- surface colours (linear) ---------------------------------------- */
  colors: {
    scoriaRed: [0.205,0.098,0.066], scoriaBlack: [0.040,0.036,0.038], lavaGrey: [0.19,0.18,0.175], sand: [0.17,0.135,0.11],
    soil: [0.15,0.11,0.075], rock: [0.22,0.20,0.18], shore: [0.33,0.29,0.23], urban: [0.21,0.205,0.20], road: [0.17,0.17,0.175],
    trail: [0.24,0.20,0.16], oldLava: [0.06,0.055,0.055], newLava: [0.035,0.03,0.03], mud: [0.19,0.15,0.11], scorch: [0.03,0.027,0.025],
    waterDeep: [0.012,0.045,0.075], waterShallow: [0.06,0.16,0.17], townLight: [1.0,0.70,0.36], roadLight: [1.0,0.62,0.28],
    lampLight: [1.0,0.92,0.78], pagodaRed: [0.52,0.05,0.035], thatch: [0.26,0.20,0.12], ash: [0.30,0.295,0.29],
    plume: [0.31,0.27,0.235], steam: [0.92,0.93,0.95]
  },

  /* ---- geography (km; elevations m) ------------------------------------ */
  geo: {
    // a→b capsule, r = half width, level = water elevation, depth = basin depth
    lakes: [
      { name:'Yamanaka 山中湖',  a:[11.6,-6.0],   b:[15.2,-6.9],   r:0.95, level:981, depth:13 },
      { name:'Kawaguchi 河口湖', a:[-0.4,-17.25], b:[4.6,-17.45],  r:0.62, level:833, depth:15 },
      { name:'Sai 西湖',         a:[-5.0,-15.25], b:[-2.6,-15.45], r:0.42, level:900, depth:70 },
      { name:'Shōji 精進湖',     a:[-11.0,-14.2], b:[-10.2,-14.0], r:0.33, level:900, depth:15 },
      { name:'Motosu 本栖湖',    a:[-13.4,-11.6], b:[-12.4,-11.1], r:0.95, level:900, depth:120 },
      { name:'Ashi 芦ノ湖',      a:[24.3,14.6],   b:[24.9,19.4],   r:0.50, level:723, depth:40 }
    ],
    // mountain ranges: segment a→b, w = half width (km), h = crest height above regional base (m)
    ranges: [
      { n:'Misaka',        a:[-15,-21.2], b:[12,-22.0],  w:3.4, h:900 },
      { n:'Misaka east',   a:[12,-22.0],  b:[31,-24.5],  w:4.2, h:650 },
      { n:'North of Sai',  a:[-14.5,-17.2], b:[-3.6,-17.6], w:1.25, h:520 },
      { n:'Ashiwada',      a:[-2.3,-16.3], b:[-1.2,-15.6], w:0.8, h:360 },
      { n:'Tenshi',        a:[-17.8,-13],  b:[-19.5,11],  w:3.0, h:1050 },
      { n:'Arakurayama',   a:[7.5,-16.5],  b:[8.4,-17.9], w:0.85, h:330 },
      { n:'Doshi',         a:[10.5,-11.2], b:[25,-13.5],  w:3.0, h:620 },
      { n:'Mikuni',        a:[13.5,-3.2],  b:[21.5,-1.5], w:2.2, h:400 },
      { n:'Tanzawa',       a:[28,-12],     b:[49,-10],    w:7.0, h:1350 },
      { n:'Ashitaka',      a:[5.2,12.6],   b:[8.2,15.2],  w:3.1, h:1250 },
      { n:'Hakone cones',  a:[26.0,13.2],  b:[26.6,15.2], w:2.1, h:950 },
      { n:'Izu',           a:[15,37],      b:[27,64],     w:9.0, h:950 },
      { n:'Daruma',        a:[9,39],       b:[13,52],     w:4.0, h:800 },
      { n:'Southern Alps', a:[-45,-42],    b:[-54,22],    w:9.0, h:2600 },
      { n:'Minobu',        a:[-33,-25],    b:[-36,16],    w:4.2, h:1500 },
      { n:'Chichibu',      a:[-32,-56],    b:[42,-50],    w:9.5, h:2050 },
      { n:'Yatsugatake',   a:[-31,-70],    b:[-35,-82],   w:7.0, h:2500 },
      { n:'Daibosatsu',    a:[10,-35],     b:[31,-39],    w:6.0, h:1550 },
      { n:'Ina',           a:[-72,-62],    b:[-76,32],    w:10,  h:2100 },
      { n:'Shizuoka hills',a:[-30,26],     b:[-52,46],    w:8.0, h:1000 }
    ],
    hakone: { c:[26.5,14.5], r:5.2, w:1.35, h:760 },       // somma ring around the caldera
    // parasitic cones: x,z (km), radius (m), height (m)  — Ōmuro first
    cones: [
      [-6.4,-8.6,1150,400], [-5.0,-6.5,420,120], [-3.9,-7.9,380,95], [-7.6,-6.2,360,90], [-8.3,-9.9,450,110], [-2.9,-9.6,330,80],
      [-4.6,-10.7,300,70], [-9.4,-7.7,340,85], [3.6,5.3,430,120], [5.0,6.9,380,100], [6.3,8.2,350,90], [4.4,8.6,300,70],
      [7.9,9.3,330,85], [2.6,7.4,290,60], [8.3,4.1,300,70], [-6.1,3.9,320,75], [-8.2,2.2,280,65], [9.6,-3.1,300,70], [6.2,-7.9,300,65],
      [-1.6,10.9,300,70], [1.9,11.6,280,60], [4.7,-1.7,520,110]
    ],
    // eight rim peaks: azimuth°, height above the 3688 m rim base, angular width°
    rimPeaks: [ [235,96,17], [330,70,16], [20,34,15], [75,44,16], [115,58,15], [142,46,13], [170,32,13], [197,46,13] ],
    osawaAz: 266,
    hoei: { craters: [ [138,2350,650,2410,520], [141,3450,300,2190,300], [143,4150,190,2000,180] ],   // az°, r(m), radius, floor elev, wall rise
            zan: [148,3100,340,330] },                                                               // az°, r, radius, height
    komitake: [0.3,-4.3,1300,130],
    aokigahara: { c:[-7.4,-12.7], rx:4.3, rz:2.5, rot:-0.35, level:960 },
    // towns: x,z (km), radius (km), density
    towns: [
      { n:'Fujiyoshida', p:[7.3,-14.1], r:2.6, d:1.0 }, { n:'Kawaguchiko', p:[2.7,-16.0], r:1.5, d:0.95 }, { n:'Oishi', p:[1.3,-18.45], r:0.6, d:0.7 },
      { n:'Katsuyama', p:[-0.3,-16.3], r:0.7, d:0.7 }, { n:'Yamanakako', p:[12.4,-5.0], r:1.1, d:0.8 }, { n:'Hirano', p:[15.9,-7.9], r:0.8, d:0.7 },
      { n:'Oshino', p:[9.6,-10.2], r:1.3, d:0.7 }, { n:'Narusawa', p:[-2.4,-13.2], r:0.8, d:0.6 }, { n:'Gotemba', p:[18.8,5.8], r:3.3, d:1.0 },
      { n:'Susono', p:[14.6,12.6], r:2.1, d:0.85 }, { n:'Fujinomiya', p:[-9.6,15.4], r:3.2, d:1.0 }, { n:'Fuji City', p:[-4.7,22.0], r:4.6, d:1.0 },
      { n:'Numazu', p:[12.2,28.0], r:3.6, d:1.0 }, { n:'Mishima', p:[15.6,26.0], r:2.6, d:1.0 }, { n:'Kofu', p:[-13,-33], r:7.5, d:1.0 },
      { n:'Otsuki', p:[22,-27], r:1.6, d:0.8 }, { n:'Odawara', p:[36.5,13.8], r:3.2, d:1.0 }, { n:'Hadano', p:[45,2.5], r:3.4, d:1.0 },
      { n:'Shimizu', p:[-21.5,36.5], r:4.2, d:1.0 }, { n:'Kanto', p:[70,-22], r:16, d:1.0 }, { n:'Nenba', p:[-5.75,-15.9], r:0.28, d:0.0 }
    ],
    pagoda: [6.75,-15.65],                 // Chūreitō (Arakurayama Sengen Park)
    village: [-5.72,-15.78],               // thatched-roof village west of Lake Sai
    flowerFields: [ { p:[-13.4,-9.0], r:0.75, kind:0 }, { p:[0.7,-18.33], r:0.34, kind:1 }, { p:[1.9,-16.55], r:0.3, kind:1 } ],
    grassland: [ [-12.3,-2.5,5.2], [4.2,-9.4,3.0], [12.6,3.0,4.0], [-10.5,5.5,3.2] ],     // x,z,r (km): Asagiri, Kita-Fuji, Higashi-Fuji
    glow: [ [78,1.0], [330,0.45], [165,0.5], [205,0.3] ],                                  // light-pollution azimuths° & strengths (Tokyo, Kofu, Numazu, Fuji)
    // climbing trails: azimuth°, start radius (m), zigzag amplitude (m), number of switchbacks, name
    trails: [
      { n:'Yoshida 吉田',     az:6,   r0:3950, amp:62, zig:58, huts:16 },
      { n:'Fujinomiya 富士宮', az:186, r0:2950, amp:52, zig:44, huts:9 },
      { n:'Subashiri 須走',    az:82,  r0:4600, amp:58, zig:54, huts:8 },
      { n:'Gotemba 御殿場',    az:112, r0:5050, amp:70, zig:52, huts:5 }
    ],
    // roads: km way-points (Catmull-Rom smoothed). major = street-lit
    roads: [
      { major:true,  p:[[-9.6,15.4],[-11.2,9.5],[-12.6,3.0],[-12.9,-3.5],[-12.0,-8.5],[-10.6,-12.4],[-8.3,-13.4],[-5.0,-13.9],[-2.4,-13.4],[0.6,-14.6],[2.7,-15.9],[5.2,-15.2],[7.3,-14.1]] },  // R139
      { major:true,  p:[[7.3,-14.1],[8.8,-11.6],[10.8,-8.4],[12.4,-5.2],[14.6,-3.0],[16.6,0.6],[18.8,5.8]] },                                   // R138
      { major:true,  p:[[18.8,5.8],[17.0,10.2],[14.6,12.6],[13.6,20.0],[12.2,27.6],[5.0,26.2],[-4.7,22.6],[-12.0,24.0],[-20.0,30.5]] },         // Tomei
      { major:false, p:[[2.7,-15.9],[2.2,-12.6],[0.6,-10.4],[-1.4,-8.6],[-3.1,-7.2],[-2.6,-5.9],[-1.2,-5.2],[0.2,-4.6],[0.4,-3.95]] },          // Subaru Line
      { major:false, p:[[-9.6,15.4],[-6.6,11.2],[-3.6,8.0],[-1.8,5.6],[-0.9,4.2],[-0.3,3.0],[1.6,4.4],[5.2,6.0],[10.5,7.0],[18.8,5.8]] },       // Fujisan Skyline
      { major:true,  p:[[-0.9,-16.55],[1.2,-16.6],[3.6,-16.7],[5.4,-17.2],[5.3,-18.1],[3.4,-18.3],[1.2,-18.3],[-0.9,-18.1],[-1.4,-17.3],[-0.9,-16.55]] }, // Kawaguchi ring
      { major:false, p:[[10.6,-5.2],[12.8,-4.7],[15.6,-5.8],[16.4,-7.4],[14.6,-8.0],[12.0,-7.3],[10.6,-6.2],[10.6,-5.2]] },                     // Yamanaka ring
      { major:false, p:[[-5.0,-13.9],[-5.6,-15.6],[-4.2,-16.0],[-2.4,-16.1],[-0.3,-16.3]] },                                                    // Sai north shore
      { major:true,  p:[[7.3,-14.1],[9.0,-18.0],[14.0,-23.0],[22,-27]] },                                                                         // to Otsuki
      { major:true,  p:[[-4.7,22.0],[-7.4,18.6],[-9.6,15.4]] }
    ]
  },

  /* ---- eruption --------------------------------------------------------- */
  eruption: {
    duration: 300,                                   // timeline seconds at 1×
    speeds: [1, 2, 5, 15],
    stages: [                                         // start time of each stage on the timeline
      { id:'unrest',  t:0,   label:'1 · Unrest 前兆' },        { id:'blast',  t:26,  label:'2 · Opening blast 開口' },
      { id:'column',  t:32,  label:'3 · Eruption column 噴煙柱' }, { id:'lightning', t:48, label:'4 · Volcanic lightning 火山雷' },
      { id:'fountain',t:56,  label:'5 · Fountains & bombs 噴泉' }, { id:'lava', t:70, label:'6 · Lava flows 溶岩流' },
      { id:'pdc',     t:96,  label:'7 · Pyroclastic flows 火砕流' }, { id:'ash', t:120, label:'8 · Ash fall 降灰' },
      { id:'waning',  t:215, label:'9 · Waning 衰退' },         { id:'after', t:270, label:'Aftermath 噴火後' }
    ],
    styles: {
      A: { label:'A · Hōei 1707 (explosive)',   vents:[[138,2350]], column:15500, umbrella:26000, fountain:0.55, lavaRate:0.35, pdc:[96,134,172], ash:1.0,  windDeg:255, plumeAsh:1.0 },
      B: { label:'B · Jōgan 864 (fissure)',     vents:[[318,4700],[319,5300],[320,5900],[321,6500],[322,7100],[322.5,7700],[323,8300],[323.5,8900]], column:4200, umbrella:6000, fountain:1.0, lavaRate:1.6, pdc:[], ash:0.25, windDeg:250, plumeAsh:0.35 },
      C: { label:'C · Summit “what-if”',        vents:[[0,0]], column:13500, umbrella:22000, fountain:0.8, lavaRate:0.8, pdc:[100,128,150,178], ash:0.85, windDeg:255, plumeAsh:0.9 }
    },
    soundSpeed: 343, gravity: 9.81,
    lava: { tick: 0.25, cool: 0.0032, quench: 0.35, maxThick: 25, source: 55 },
    bombs: 56, shake: 1.0
  },

  /* ---- post ------------------------------------------------------------- */
  post: { bloom: 0.75, bloomThresh: 1.0, exposureKey: 0.19, exposureMin: 0.06, exposureMax: 28, adapt: 1.6, vignette: 0.22,
          grade: {                                         // lift/tint by time of day
            day:   { tint:[1.0,1.0,1.0],   sat:1.04, con:1.03 },
            gold:  { tint:[1.06,0.99,0.92], sat:1.10, con:1.05 },
            dusk:  { tint:[0.98,0.97,1.06], sat:1.05, con:1.04 },
            night: { tint:[0.86,0.94,1.12], sat:0.88, con:1.06 } } },

  audio: { master: 0.5 },
  camera: { fov: 46, minDist: 30, maxDist: 160000, eye: 1.8, flySpeed: 180 }
};

/* ============================== 2. UTILITIES ============================== */
const DEG = Math.PI / 180;
const clamp = (x, a, b) => x < a ? a : (x > b ? b : x);
const sat = x => x < 0 ? 0 : (x > 1 ? 1 : x);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const damp = (cur, target, rate, dt) => cur + (target - cur) * (1 - Math.exp(-rate * dt));
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const RNG = mulberry32(CONFIG.seed);
const rnd = (a = 1, b) => b === undefined ? RNG() * a : a + RNG() * (b - a);
/** value from a 12-entry mid-month table for a fractional month (0..12, x.5 = mid-month), wrapping across the year */
function monthTable(tab, m) { const f = ((m - 0.5) % 12 + 12) % 12, i = Math.floor(f), t = f - i; return lerp(tab[i], tab[(i + 1) % 12], t); }
/** azimuth (deg, clockwise from north) + radius (m) → [x, z] */
const azr = (az, r) => [Math.sin(az * DEG) * r, -Math.cos(az * DEG) * r];
const km = v => [v[0] * 1000, v[1] * 1000];
const fmt2 = n => (n < 10 ? '0' : '') + n;
const REDUCED_MOTION = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---- astronomy: sun & moon for a JST date at the summit (low-precision ephemeris, good to ~0.2°) ---- */
const Astro = (function () {
  const rad = DEG, dayMs = 86400000, J1970 = 2440588, J2000 = 2451545, e = rad * 23.4397;
  const toDays = ms => ms / dayMs - 0.5 + J1970 - J2000;
  const raOf = (l, b) => Math.atan2(Math.sin(l) * Math.cos(e) - Math.tan(b) * Math.sin(e), Math.cos(l));
  const decOf = (l, b) => Math.asin(Math.sin(b) * Math.cos(e) + Math.cos(b) * Math.sin(e) * Math.sin(l));
  function sunCoords(d) {
    const M = rad * (357.5291 + 0.98560028 * d);
    const C = rad * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M));
    const L = M + C + rad * 102.9372 + Math.PI;
    return { ra: raOf(L, 0), dec: decOf(L, 0) };
  }
  function moonCoords(d) {
    const L = rad * (218.316 + 13.176396 * d), M = rad * (134.963 + 13.064993 * d), F = rad * (93.272 + 13.229350 * d);
    const l = L + rad * 6.289 * Math.sin(M), b = rad * 5.128 * Math.sin(F);
    return { ra: raOf(l, b), dec: decOf(l, b), dist: 385001 - 20905 * Math.cos(M) };
  }
  /** equatorial (ra, dec) → world unit vector for local sidereal time lst and latitude phi */
  function eqToWorld(ra, dec, lst, phi, out) {
    const H = lst - ra, sinAlt = Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H);
    const alt = Math.asin(clamp(sinAlt, -1, 1));
    const az = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(phi) - Math.tan(dec) * Math.cos(phi));   // from south, westward
    out.x = -Math.sin(az) * Math.cos(alt); out.y = sinAlt; out.z = Math.cos(az) * Math.cos(alt);
    return out;
  }
  /** ms (UTC) for a fractional month (0..12) and JST hour */
  function dateMs(monthF, hour) {
    const m = Math.floor(((monthF % 12) + 12) % 12), fr = monthF - Math.floor(monthF);
    const dim = new Date(Date.UTC(CONFIG.year, m + 1, 0)).getUTCDate();
    const day = 1 + Math.min(dim - 1, Math.floor(fr * dim));
    return { ms: Date.UTC(CONFIG.year, m, day) + (hour - CONFIG.tz) * 3600000, month: m, day: day };
  }
  function compute(monthF, hour, out) {
    const dm = dateMs(monthF, hour), d = toDays(dm.ms), phi = CONFIG.lat * rad, lw = -CONFIG.lon * rad;
    const lst = rad * (280.16 + 360.9856235 * d) - lw;
    const s = sunCoords(d), m = moonCoords(d);
    eqToWorld(s.ra, s.dec, lst, phi, out.sun); eqToWorld(m.ra, m.dec, lst, phi, out.moon);
    // illuminated fraction & waxing/waning
    const sd = 149598000, ph = Math.acos(clamp(Math.sin(s.dec) * Math.sin(m.dec) + Math.cos(s.dec) * Math.cos(m.dec) * Math.cos(s.ra - m.ra), -1, 1));
    const inc = Math.atan2(sd * Math.sin(ph), m.dist - sd * Math.cos(ph));
    const ang = Math.atan2(Math.cos(s.dec) * Math.sin(s.ra - m.ra), Math.sin(s.dec) * Math.cos(m.dec) - Math.cos(s.dec) * Math.sin(m.dec) * Math.cos(s.ra - m.ra));
    out.moonFrac = (1 + Math.cos(inc)) / 2;
    out.moonPhase = 0.5 + 0.5 * inc * (ang < 0 ? -1 : 1) / Math.PI;
    out.lst = lst; out.month = dm.month; out.day = dm.day;
    // rotation taking equatorial unit vectors to world (columns = images of the basis)
    const a = eqToWorld(0, 0, lst, phi, {}), b = eqToWorld(Math.PI / 2, 0, lst, phi, {}), c = eqToWorld(0, Math.PI / 2 - 1e-9, lst, phi, {});
    out.eq = [a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z];           // column-major mat3
    return out;
  }
  return { compute, dateMs };
})();
