// ───────────────────────────────────────────────────────────────────────────
// 24 · Materials for the moves — Fold Step afterimages, the Flatland shell
// ───────────────────────────────────────────────────────────────────────────
const GLSL_SPECTRUM = /* glsl */`vec3 spectrum(float t){return .5+.5*cos(6.28318*(t+vec3(0.,.33,.67)));}`;
// Afterimage: a thin-film silhouette in the world, a wet ink shape on paper (alpha = ink).
function ghostMat() {
  return mat(/* glsl */`
void main(){
  vec4 wp=modelMatrix*vec4(position,1.);vW=wp.xyz;vN=normalize(mat3(modelMatrix)*normal);
  gl_Position=proj(vW);vCw=gl_Position.w;
}`, GLSL_SPECTRUM + /* glsl */`
uniform float uA,uHue;
void main(){
  vec3 N=normalize(vN),V=normalize(uEye-vW);
  float fr=pow(1.-abs(dot(N,V)),1.5);
  float scan=.55+.45*step(.5,fract(vW.y*26.+uTime*4.));
  vec3 c=spectrum(uHue+fr*.5+vW.y*.2)*(.3+2.8*fr)*scan;
  oC=vec4(c*uA*1.7*fogTr(vW),uA*(.3+.7*fr));
  oA=vec4(0.);
}`, { uA: { value: 0 }, uHue: { value: 0 } }, { ...BLEND_ADD, side: THREE.DoubleSide });
}
// Flatland shell: a soap-bubble skin on the sphere where the dimension is inverted.
const foldMat = mat(/* glsl */`
uniform vec4 uFold;
void main(){
  vW=uFold.xyz+position*uFold.w;vN=position;
  gl_Position=proj(vW);vCw=gl_Position.w;
}`, GLSL_SPECTRUM + /* glsl */`
void main(){
  vec3 N=normalize(vN),V=normalize(uEye-vW);
  float fr=pow(1.-abs(dot(N,V)),3.4);
  float sw=fbm(N.xz*2.6+N.y*1.9+uTime*.12);
  vec3 c=spectrum(fr*.9+sw*.9+uTime*.04)*(.004+.5*fr);
  oC=vec4(c*fogTr(vW),fr*.8);
  oA=vec4(0.);
}`, {}, { ...BLEND_ADD, side: THREE.DoubleSide });
