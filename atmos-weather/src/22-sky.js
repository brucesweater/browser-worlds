// ---------- sky dome: every pixel is a view direction, so the lake can mirror it and the camera can turn freely ----------
const SKY_FRAG = `
precision highp float;
varying vec3 vP;
uniform vec3 uSun, uMoon, uFlashDir, uZen, uHor, uSunCol, uLit, uShade, uFogCol;
uniform vec2 uScroll;
uniform float uT, uRot, uCloud, uDark, uFog, uFlash, uAurora, uBow, uSand, uNight, uDay, uSunVis;

float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.-2.*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), u.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), u.x), u.y); }
const mat2 RM = mat2(.8, .6, -.6, .8);
float fbm(vec2 p){ float a = .5, s = 0.; for(int i=0;i<5;i++){ s += a*noise(p); p = RM*p*2.02 + 11.3; a *= .5; } return s/.96875; }
float fbm3(vec2 p){ float a = .5, s = 0.; for(int i=0;i<3;i++){ s += a*noise(p); p = RM*p*2.1 + 5.7; a *= .5; } return s/.875; }
vec3 hsv(float h, float s, float v){ vec3 k = clamp(abs(fract(h + vec3(0., 2./3., 1./3.))*6. - 3.) - 1., 0., 1.); return v*mix(vec3(1.), k, s); }
float stars(vec2 q, float sc){
  vec2 g = q*sc, id = floor(g), f = fract(g) - .5; float r = hash(id);
  float d = length(f - (vec2(hash(id+3.1), hash(id+7.7)) - .5)*.7);
  return smoothstep(.11, 0., d) * (.62 + .38*sin(uT*(1.5 + r*5.) + r*90.)) * smoothstep(.84, 1., r);
}
float aurora(vec2 q, out float lift){
  float a = 0.; lift = 0.;
  for(int i=0;i<3;i++){
    float fi = float(i), x = q.x*(1.1 + fi*.45) + fi*3.1;
    float wave = sin(x*3.1 + uT*.22 + noise(vec2(x*.9, uT*.07 + fi))*5.);
    float d = q.y - (.22 + .13*fi + .1*wave + .09*noise(vec2(x*2.7 + fi*5., uT*.05)));
    float curtain = smoothstep(0., .05, d) * exp(-d*(4.6 - fi));
    a += curtain * (.5 + .5*noise(vec2(x*16. + wave*2.5, uT*.35 + fi*9.))) * (.75 - fi*.17);
    lift += curtain * d;
  }
  return a;
}
void main(){
  vec3 d = normalize(vP - cameraPosition);
  float h = clamp(d.y, 0., 1.);
  vec3 col = mix(uHor, uZen, pow(h, .45));
  float sa = acos(clamp(dot(d, uSun), -1., 1.)), ma = acos(clamp(dot(d, uMoon), -1., 1.));

  // one cloud deck on a plane overhead
  float yy = max(d.y, 0.) + .075;
  vec2 cuv = d.xz/yy*1.2 + uScroll;
  float warp = fbm3(cuv*.45 + vec2(0., uT*.012));
  vec2 cq = cuv + warp*.65 + vec2(uT*.004, 0.);
  float n = fbm(cq), thr = mix(.86, .2, uCloud), soft = mix(.2, .36, uCloud);
  float dens = smoothstep(thr, thr + soft, n) * smoothstep(-.005, .07, d.y);
  vec2 toL = normalize(mix(uMoon.xz, uSun.xz, uDay) - d.xz + 1e-4);
  float shade = smoothstep(thr, thr + soft, fbm(cq + toL*.11));
  float clear = 1. - dens;

  if(uNight > .01){
    float c = cos(uRot), s = sin(uRot);
    vec2 sp = mat2(c, s, -s, c) * (d.xz/(1. + max(d.y, 0.)));
    float st = stars(sp, 70.) + stars(sp + 9.7, 140.)*.75 + stars(sp + 3.3, 260.)*.5;
    float band = exp(-pow((sp.y + sp.x*.55 - .12)*2.8, 2.));
    col += (vec3(.9, .95, 1.)*st*1.3 + vec3(.34, .38, .58)*band*(fbm3(sp*4.)*.9 + .1)*.36 + vec3(.9,.95,1.)*band*stars(sp + 21., 380.)*.5)
           * uNight * clear * smoothstep(0., .12, d.y) * (1. - uFog) * (1. - uSand);
    vec3 mr = normalize(cross(vec3(0., 1., 0.), uMoon)), mu = cross(uMoon, mr);
    vec2 mq = vec2(dot(d, mr), dot(d, mu))/.045; float m2 = dot(mq, mq);
    if(m2 < 1.2 && dot(d, uMoon) > 0.){
      vec3 nr = vec3(mq, sqrt(max(0., 1. - m2)));
      float lit = smoothstep(-.08, .3, dot(nr, normalize(vec3(-.72, .28, .5))));
      col = mix(col, vec3(.96, .96, 1.)*(.76 + .24*fbm3(mq*2.1 + 4.))*(.06 + .94*lit), smoothstep(1., .88, m2) * uNight * (.25 + .75*clear));
    }
    col += vec3(.55, .65, .95) * (exp(-ma*6.)*.16 + exp(-ma*22.)*.22) * uNight * (.3 + .7*clear);
  }
  if(uAurora > .01){
    float lift; float a = aurora(vec2(atan(d.x, -d.z)*1.25, d.y*1.7), lift) * smoothstep(-.35, .5, -d.z);
    col += mix(vec3(.16, 1., .52), vec3(.72, .22, .92), clamp(lift*3.4, 0., 1.)) * a * uAurora * 1.3 * clear;
    col += vec3(.05, .2, .12) * uAurora * (1. - h) * .3;
  }
  col += uSunCol * (exp(-sa*5.)*.34 + exp(-sa*17.)*.55) * uSunVis * (1. - uCloud*uDark*.85) * (.35 + .65*clear);
  col = mix(col, uSunCol*1.5 + .2, smoothstep(.045, .037, sa) * uSunVis * clear);

  vec3 cc = mix(uLit, uShade, clamp(dens*.48 + shade*.62, 0., 1.));
  cc *= mix(1., .4, uDark * smoothstep(.25, .95, n));
  cc += uSunCol * dens*clear*4. * exp(-sa*3.8) * .55 * uSunVis;
  cc += vec3(.72, .8, 1.) * uFlash * (.22 + 1.7*exp(-acos(clamp(dot(d, uFlashDir), -1., 1.))*2.6)) * (.3 + n);
  col = mix(col, cc, dens);
  col = mix(col, uHor, pow(1. - h, 7.)*.7);

  if(uBow > .01){ // primary bow 42 degrees from the antisolar point, secondary at 51 with its colours reversed
    float ba = acos(clamp(dot(d, -uSun), -1., 1.)), R1 = .733, w1 = .05, R2 = .89, w2 = .075;
    float t1 = (ba - R1)/w1, t2 = (ba - R2)/w2, lift = smoothstep(0., .1, d.y);
    col *= 1. - .12*uBow*smoothstep(R1 + w1, R1 + w1 + .02, ba)*smoothstep(R2, R2 - .02, ba);
    col += vec3(.05)*uBow*smoothstep(R1, R1 - .12, ba)*lift;
    col += hsv(.8*pow(clamp(1. - t1, 0., 1.), 1.4), .85, 1.) * smoothstep(0., .14, t1)*smoothstep(1., .9, t1) * uBow * .55 * lift;
    col += hsv(.78*clamp(t2, 0., 1.), .7, 1.) * smoothstep(0., .25, t2)*smoothstep(1., .75, t2) * uBow * .17 * lift;
  }
  float azi = atan(d.x, -d.z);
  if(uSand > .01){ float sn = fbm3(vec2(azi*3. - uT*.55, d.y*9. + uT*.1)); col = mix(col, uHor*(.62 + .6*sn), uSand*(.38 + .5*sn)*(1. - h*.45)); }
  col = mix(col, uFogCol*(.9 + .2*fbm3(vec2(azi*2.4 + uT*.02, d.y*5.))), clamp(uFog*(1.05 - h*.5), 0., .98));
  col += vec3(.5, .56, .7) * uFlash * .1 + (hash(gl_FragCoord.xy + fract(uT)) - .5) / 160.;
  gl_FragColor = vec4(col, 1.);
}`;

const Sky = { scroll: 0 };
Sky.init = () => {
  const u = Sky.u = {};
  for (const k of ['uSun', 'uMoon', 'uFlashDir']) u[k] = { value: V3(0, 1, 0) };
  for (const k of ['uZen', 'uHor', 'uSunCol', 'uLit', 'uShade', 'uFogCol']) u[k] = { value: new THREE.Color() };
  for (const k of ['uT', 'uRot', 'uCloud', 'uDark', 'uFog', 'uFlash', 'uAurora', 'uBow', 'uSand', 'uNight', 'uDay', 'uSunVis']) u[k] = { value: 0 };
  u.uScroll = { value: new THREE.Vector2() };
  const mat = new THREE.ShaderMaterial({ uniforms: u, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vP; void main(){ vP = (modelMatrix*vec4(position, 1.)).xyz; gl_Position = projectionMatrix*viewMatrix*vec4(vP, 1.); gl_Position.z = gl_Position.w; }' });
  Sky.mesh = new THREE.Mesh(new THREE.SphereGeometry(3000, 24, 12), mat); Sky.mesh.frustumCulled = false; Sky.mesh.renderOrder = -10;
  World.scene.add(Sky.mesh);
};
Sky.update = () => {
  Sky.scroll += A.dt * (.012 + A.windNow * .16);
  const u = Sky.u, low = 1 - smooth(0, .4, A.el), rgb = (k, c) => u[k].value.setRGB(c[0], c[1], c[2]);
  let lit = mix3([.15, .18, .27], mix3([1, 1, 1], [1, .74, .55], low), A.day).map(c => c * (1 - .42 * S.dark));
  let shade = mix3([.028, .036, .065], mix3([.56, .62, .72], [.4, .28, .37], low), A.day).map(c => c * (1 - .5 * S.dark));
  if (S.tornado > .01) { lit = mix3(lit, [lit[0] * .78, lit[1] * .96, lit[2] * .66], S.tornado); shade = mix3(shade, [shade[0] * .7, shade[1] * .95, shade[2] * .62], S.tornado); }
  if (S.sand > .01) { lit = mix3(lit, A.hor.map(c => c * 1.15), S.sand * .8); shade = mix3(shade, A.hor.map(c => c * .6), S.sand * .8); }
  u.uSun.value.set(...A.sunDir); u.uMoon.value.set(...A.moonDir); u.uScroll.value.set(-Sky.scroll, Sky.scroll * .18);
  rgb('uZen', A.zen); rgb('uHor', A.hor); rgb('uSunCol', A.sunCol); rgb('uLit', lit); rgb('uShade', shade); rgb('uFogCol', A.fogCol);
  const f = { uT: A.t, uRot: S.time * .12, uCloud: S.cloud, uDark: S.dark, uFog: clamp(S.fog * .92 + S.snow * .12 + S.rain * .1), uFlash: A.flash,
    uAurora: S.aurora * A.night, uBow: S.rainbow * A.day, uSand: S.sand, uNight: A.night, uDay: A.day, uSunVis: smooth(-.1, .03, A.el) };
  for (const k in f) u[k].value = f[k];
};
