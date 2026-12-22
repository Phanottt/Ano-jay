// Frame pipeline: colour pass (MSAA) -> ID pass (id/depth/normal) -> 4 px ink outlines -> FXAA -> camera motion blur.
import * as THREE from 'three';
import {MOODS} from './mood';

const FS_VERT = /* glsl */ `varying vec2 vUv; void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const COMPOSITE = /* glsl */ `
uniform sampler2D tColor; uniform sampler2D tId; uniform vec2 uRes; uniform float uScale;
uniform vec3 uInk; uniform vec3 uFogCol; uniform vec3 uFog; uniform float uInkK;
varying vec2 vUv;
const vec2 D[8] = vec2[8](vec2(1.,0.), vec2(-1.,0.), vec2(0.,1.), vec2(0.,-1.), vec2(.7071,.7071), vec2(-.7071,.7071), vec2(.7071,-.7071), vec2(-.7071,-.7071));
float idOf(float code){ return floor(code / 4.0 + 0.01); }
float outl(float code){ return mod(floor(code / 2.0 + 0.01), 2.0); }
float crs(float code){ return mod(floor(code + 0.01), 2.0); }
vec3 nrm(vec4 s){ return vec3(s.b, s.a, sqrt(max(0.0, 1.0 - s.b*s.b - s.a*s.a))); }
void main(){
  vec3 col = texture2D(tColor, vUv).rgb;
  vec4 c = texture2D(tId, vUv);
  float cd = c.g != 0.0 ? abs(c.g) : 1e9;
  float a = 0.0; float ownD = 1e9;
  for (int ri = 0; ri < 3; ri++) {
    float r = (ri == 0 ? 1.0 : (ri == 1 ? 1.65 : 2.3)) * uScale;
    float w = ri == 2 ? 0.55 : 1.0;
    for (int k = 0; k < 8; k++) {
      vec4 q = texture2D(tId, vUv + D[k] * r / uRes);
      float qd = q.g != 0.0 ? abs(q.g) : 1e9;
      if (cd > 9e8 && qd > 9e8) continue;
      bool cn = cd <= qd;
      float oc = cn ? c.r : q.r; float od = cn ? cd : qd;
      if (outl(oc) < 0.5) continue;
      bool edge = false;
      if (abs(idOf(c.r) - idOf(q.r)) > 0.5) edge = true;
      else {
        // same surface: a depth step is an edge only if it is not explained by the plane (second difference), so a
        // ground plane seen at a grazing angle never inks itself
        vec4 o = texture2D(tId, vUv - D[k] * r / uRes);
        float odp = o.g != 0.0 ? abs(o.g) : 1e9;
        float dd = abs(qd + odp - 2.0 * cd);
        if (abs(cd - qd) > max(0.07, 0.03 * min(cd, qd)) && dd > max(0.1, 0.05 * min(cd, qd))) edge = true;
        else if (crs(oc) > 0.5 && dot(nrm(c), nrm(q)) < 0.55) edge = true;
      }
      if (!edge) continue;
      float lr = uScale * mix(2.3, 1.0, smoothstep(45.0, 260.0, od));
      if (r > lr + 0.01) continue;
      if (w > a) { a = w; ownD = od; } else if (w == a) ownD = min(ownD, od);
    }
  }
  vec3 inkc = uInk;
  float f = clamp((ownD - uFog.x) / (uFog.y - uFog.x), 0.0, 1.0) * uFog.z;
  inkc = mix(inkc, uFogCol, f);
  col = mix(col, inkc, a * uInkK);
  gl_FragColor = vec4(col, 1.0);
}`;

// FXAA (Lottes 3.11 console-style, compact)
const FXAA = /* glsl */ `
uniform sampler2D tSrc; uniform vec2 uRes; varying vec2 vUv;
float lum(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); }
void main(){
  vec2 px = 1.0 / uRes;
  vec3 rgbM = texture2D(tSrc, vUv).rgb;
  float lNW = lum(texture2D(tSrc, vUv + vec2(-1.,-1.)*px).rgb), lNE = lum(texture2D(tSrc, vUv + vec2(1.,-1.)*px).rgb);
  float lSW = lum(texture2D(tSrc, vUv + vec2(-1.,1.)*px).rgb), lSE = lum(texture2D(tSrc, vUv + vec2(1.,1.)*px).rgb);
  float lM = lum(rgbM);
  float lMin = min(lM, min(min(lNW, lNE), min(lSW, lSE))), lMax = max(lM, max(max(lNW, lNE), max(lSW, lSE)));
  if (lMax - lMin < max(0.03, lMax * 0.1)) { gl_FragColor = vec4(rgbM, 1.0); return; }
  vec2 dir = vec2(-((lNW + lNE) - (lSW + lSE)), ((lNW + lSW) - (lNE + lSE)));
  float red = max((lNW + lNE + lSW + lSE) * 0.25 * 0.125, 1.0/128.0);
  float rcp = 1.0 / (min(abs(dir.x), abs(dir.y)) + red);
  dir = clamp(dir * rcp, vec2(-8.0), vec2(8.0)) * px;
  vec3 a = 0.5 * (texture2D(tSrc, vUv + dir * (1.0/3.0 - 0.5)).rgb + texture2D(tSrc, vUv + dir * (2.0/3.0 - 0.5)).rgb);
  vec3 b = a * 0.5 + 0.25 * (texture2D(tSrc, vUv + dir * -0.5).rgb + texture2D(tSrc, vUv + dir * 0.5).rgb);
  float lB = lum(b);
  gl_FragColor = vec4((lB < lMin || lB > lMax) ? a : b, 1.0);
}`;

// camera motion blur from depth: every pixel is smeared along its own screen path over the shutter
const BLUR = /* glsl */ `
uniform sampler2D tSrc; uniform sampler2D tId; uniform vec2 uRes;
uniform mat4 uInvProj; uniform mat4 uCamWorld; uniform mat4 uPrevVP; uniform mat4 uNextVP; uniform float uTaps; uniform float uMaxPx;
uniform float uFade; uniform vec3 uFadeCol;
varying vec2 vUv;
vec2 proj(mat4 vp, vec3 w){ vec4 p = vp * vec4(w, 1.0); return (p.xy / max(p.w, 1e-3)) * 0.5 + 0.5; }
void main(){
  vec4 s = texture2D(tId, vUv);
  if (s.g < 0.0) { gl_FragColor = vec4(mix(texture2D(tSrc, vUv).rgb, uFadeCol, uFade), 1.0); return; }
  float d = s.g > 0.0 ? s.g : 4000.0;
  vec4 r = uInvProj * vec4(vUv * 2.0 - 1.0, 1.0, 1.0); vec3 ray = r.xyz / r.w;
  vec3 vp = ray * (d / -ray.z);
  vec3 w = (uCamWorld * vec4(vp, 1.0)).xyz;
  vec2 v = (proj(uNextVP, w) - proj(uPrevVP, w)) * 0.5;
  vec2 vpx = v * uRes; float L = length(vpx);
  if (L > uMaxPx) v *= uMaxPx / L;
  vec3 acc = vec3(0.0); float n = 0.0;
  for (int i = 0; i < 40; i++) {
    if (float(i) >= uTaps) break;
    float k = (float(i) + 0.5) / uTaps * 2.0 - 1.0;
    vec2 uv2 = vUv + v * k;
    if (texture2D(tId, uv2).g < 0.0) continue;
    acc += texture2D(tSrc, uv2).rgb; n += 1.0;
  }
  vec3 col = n > 0.5 ? acc / n : texture2D(tSrc, vUv).rgb;
  col = mix(col, uFadeCol, uFade);
  gl_FragColor = vec4(col, 1.0);
}`;

const COPY = /* glsl */ `uniform sampler2D tSrc; uniform float uFade; uniform vec3 uFadeCol; varying vec2 vUv;
void main(){ vec3 c = texture2D(tSrc, vUv).rgb; gl_FragColor = vec4(mix(c, uFadeCol, uFade), 1.0); }`;


// "printed storybook" paper pass (the GPU version of texture.ts): wobble, blotch, grain, fibres, a soft vignette.
// Brightness only, never hue. The seed changes every 4 frames ("boil" on fours) while the camera stays smooth.
const PAPER = /* glsl */ `
uniform sampler2D tSrc; uniform vec2 uRes; uniform float uSeed; uniform float uWob; uniform float uBlo; uniform float uGr; uniform float uFib; uniform float uVig;
varying vec2 vUv;
float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + 1.0), f.x), f.y); }
float segD(vec2 p, vec2 a, vec2 b) { vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h); }
void main(){
  float k = uRes.y / 1920.0;
  vec2 px = vUv * uRes;
  vec2 so = vec2(uSeed * 17.31, uSeed * 7.77);
  vec2 d = vec2(vn(px / (46.0 * k) + so), vn(px / (46.0 * k) + so + 31.7)) * 2.0 - 1.0;
  vec3 c = texture2D(tSrc, vUv + d * uWob * k / uRes).rgb;
  float bl = (vn(px / (140.0 * k) + so * 0.5) * 2.0 - 1.0) * 0.7 + (vn(px / (38.0 * k) + so * 0.3) * 2.0 - 1.0) * 0.3;
  float m = 1.0 + uBlo * bl + uGr * (h21(floor(px) + so) * 2.0 - 1.0);
  c *= m;
  // fibres: at most one short faint stroke per 64 px cell
  vec2 cs = vec2(64.0 * k); vec2 ci = floor(px / cs);
  for (int oy = -1; oy <= 1; oy++) for (int ox = -1; ox <= 1; ox++) {
    vec2 cc = ci + vec2(float(ox), float(oy));
    float r = h21(cc + so * 1.3);
    if (r > 0.42 * uFib) continue;
    vec2 a = (cc + vec2(h21(cc + 1.1 + so), h21(cc + 2.3 + so))) * cs;
    float ang = h21(cc + 3.7 + so) * 3.14159; float L = (6.0 + h21(cc + 5.1) * 22.0) * k;
    vec2 b = a + vec2(cos(ang), sin(ang)) * L;
    float dd = segD(px, a, b);
    float al = (0.05 + h21(cc + 7.9) * 0.06) * (1.0 - smoothstep(0.5 * k, 1.4 * k, dd));
    vec3 fc = h21(cc + 9.3) < 0.5 ? vec3(0.933, 0.953, 0.969) : vec3(0.043, 0.075, 0.125);
    c = mix(c, fc, al);
  }
  vec2 q = (vUv - 0.5) * vec2(1.0, 1.25);
  c *= 1.0 - uVig * smoothstep(0.38, 0.95, length(q));
  gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
}`;

export type BlurInfo = {prevVP: THREE.Matrix4; nextVP: THREE.Matrix4; maxPx: number} | null;

export class Post {
  w: number; h: number; scale: number;
  rtMain: THREE.WebGLRenderTarget; rtId: THREE.WebGLRenderTarget; rtA: THREE.WebGLRenderTarget; rtB: THREE.WebGLRenderTarget;
  quad: THREE.Mesh; cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); qs = new THREE.Scene();
  mComp: THREE.ShaderMaterial; mFxaa: THREE.ShaderMaterial; mBlur: THREE.ShaderMaterial; mCopy: THREE.ShaderMaterial; mPaper: THREE.ShaderMaterial;
  rtC: THREE.WebGLRenderTarget; paper = {seed: 0, ...MOODS.clean};   // default: clean (engine applies the film's MOOD)
  inkK = 1; fade = 0; fadeCol = new THREE.Vector3();
  constructor(public r: THREE.WebGLRenderer, w: number, h: number, shared: {uInk: any; uFogCol: any; uFog: any}) {
    this.w = w; this.h = h; this.scale = h / 1920;
    const floatOk = r.extensions.has('EXT_color_buffer_float');
    this.rtMain = new THREE.WebGLRenderTarget(w, h, {samples: 4, type: THREE.UnsignedByteType, depthBuffer: true});
    this.rtId = new THREE.WebGLRenderTarget(w, h, {type: floatOk ? THREE.FloatType : THREE.HalfFloatType, depthBuffer: true,
      minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false});
    this.rtA = new THREE.WebGLRenderTarget(w, h, {type: THREE.UnsignedByteType, depthBuffer: false});
    this.rtB = new THREE.WebGLRenderTarget(w, h, {type: THREE.UnsignedByteType, depthBuffer: false});
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    const mk = (frag: string, uniforms: any) => new THREE.ShaderMaterial({vertexShader: FS_VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false});
    const res = {value: new THREE.Vector2(w, h)};
    this.mComp = mk(COMPOSITE, {tColor: {value: null}, tId: {value: null}, uRes: res, uScale: {value: this.scale}, uInk: shared.uInk,
      uFogCol: shared.uFogCol, uFog: shared.uFog, uInkK: {value: 1}});
    this.mFxaa = mk(FXAA, {tSrc: {value: null}, uRes: res});
    this.mBlur = mk(BLUR, {tSrc: {value: null}, tId: {value: null}, uRes: res, uInvProj: {value: new THREE.Matrix4()}, uCamWorld: {value: new THREE.Matrix4()},
      uPrevVP: {value: new THREE.Matrix4()}, uNextVP: {value: new THREE.Matrix4()}, uTaps: {value: 16}, uMaxPx: {value: 240},
      uFade: {value: 0}, uFadeCol: {value: this.fadeCol}});
    this.mPaper = mk(PAPER, {tSrc: {value: null}, uRes: res, uSeed: {value: 0}, uWob: {value: 2.2}, uBlo: {value: 0.11}, uGr: {value: 0.1}, uFib: {value: 1}, uVig: {value: 0.22}});
    this.rtC = new THREE.WebGLRenderTarget(w, h, {type: THREE.UnsignedByteType, depthBuffer: false});
    this.mCopy = mk(COPY, {tSrc: {value: null}, uFade: {value: 0}, uFadeCol: {value: this.fadeCol}});
    this.quad = new THREE.Mesh(g, this.mComp); this.quad.frustumCulled = false; this.qs.add(this.quad);
  }
  private pass(mat: THREE.ShaderMaterial, target: THREE.WebGLRenderTarget | null) {
    this.quad.material = mat; this.r.setRenderTarget(target); this.r.render(this.qs, this.cam);
  }
  private idPass(scene: THREE.Scene, camera: THREE.Camera) {
    const swapped: THREE.Object3D[] = [], hidden: THREE.Object3D[] = [];
    scene.traverseVisible((o: any) => {
      if (!(o.isMesh || o.isPoints || o.isSprite || o.isLine)) return;
      if (o.userData.idMat) { o.userData._m = o.material; o.material = o.userData.idMat; swapped.push(o); }
      else { hidden.push(o); }
    });
    for (const o of hidden) o.visible = false;
    const bg = scene.background; scene.background = null;
    const cc = new THREE.Color(); this.r.getClearColor(cc); const ca = this.r.getClearAlpha();
    this.r.setClearColor(0x000000, 0);
    this.r.setRenderTarget(this.rtId); this.r.clear(); this.r.render(scene, camera);
    this.r.setClearColor(cc, ca); scene.background = bg;
    for (const o of swapped as any[]) o.material = o.userData._m;
    for (const o of hidden) o.visible = true;
  }
  render(scene: THREE.Scene, camera: THREE.PerspectiveCamera, blur: BlurInfo) {
    const r = this.r;
    r.setRenderTarget(this.rtMain); r.clear(); r.render(scene, camera);
    this.idPass(scene, camera);
    this.mComp.uniforms.tColor.value = this.rtMain.texture; this.mComp.uniforms.tId.value = this.rtId.texture;
    this.mComp.uniforms.uInkK.value = this.inkK;
    this.pass(this.mComp, this.rtA);
    if (blur && blur.maxPx > 1.2) {
      this.mFxaa.uniforms.tSrc.value = this.rtA.texture; this.pass(this.mFxaa, this.rtB);
      const u = this.mBlur.uniforms;
      u.tSrc.value = this.rtB.texture; u.tId.value = this.rtId.texture;
      u.uInvProj.value.copy(camera.projectionMatrixInverse); u.uCamWorld.value.copy(camera.matrixWorld);
      u.uPrevVP.value.copy(blur.prevVP); u.uNextVP.value.copy(blur.nextVP);
      u.uTaps.value = Math.min(40, Math.max(6, Math.ceil(blur.maxPx / 3)));
      u.uFade.value = this.fade;
      this.pass(this.mBlur, this.rtC);
    } else {
      this.mFxaa.uniforms.tSrc.value = this.rtA.texture; this.pass(this.mFxaa, this.rtB);
      this.mCopy.uniforms.tSrc.value = this.rtB.texture; this.mCopy.uniforms.uFade.value = this.fade; this.pass(this.mCopy, this.rtC);
    }
    const pu = this.mPaper.uniforms, pp = this.paper;
    pu.tSrc.value = this.rtC.texture; pu.uSeed.value = pp.seed; pu.uWob.value = pp.wobble; pu.uBlo.value = pp.blotch;
    pu.uGr.value = pp.grain; pu.uFib.value = pp.fibres; pu.uVig.value = pp.vig;
    this.pass(this.mPaper, null);
  }
}
