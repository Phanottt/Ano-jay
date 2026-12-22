// The vase film's sub-frame renderer, re-lit for a bridge in fog. 1 unit = 1 m.
import * as THREE from 'three';
import * as G from './glsl.js';

const V3 = THREE.Vector3, M4 = THREE.Matrix4;
const R2 = (i, a = 0, b = 0) => [(0.5 + a + i * 0.7548776662466927) % 1, (0.5 + b + i * 0.5698402909980532) % 1];
const tent = (u) => (u < 0.5 ? Math.sqrt(2 * u) - 1 : 1 - Math.sqrt(2 - 2 * u));
const disc = ([u, v]) => { const r = Math.sqrt(u), t = v * Math.PI * 2; return [r * Math.cos(t), r * Math.sin(t)]; };

export const DEFAULT_LOOK = {
  exposure: 0.42, sky: 1.0, spec: 1, fill: [0.02, 0.022, 0.024], fogCol: [0.765, 0.880, 0.985], sun: [0.35, 0.78, -0.42], sunny: 0.9,
  fog: [0.0072, 55, 0.0010, 0.85], ceiling: [1.8, 60, 125], halo: 0.006,          // density at the road, height scale, floor density, drift; extra depth above a height
  near: [11, 0, -5], wide: [58, 0, -44],                                          // half size, x and z of the two shadow maps
  vignette: 0.16, grain: 0.012, contrast: 0.30, toe: 0.55, tint: [1, 1, 1], fade: 1,
};

export class Stage {
  constructor(canvas, width, height, opts = {}) {
    this.w = width; this.h = height;
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' }));
    r.setPixelRatio(1); r.setSize(width, height, false); r.autoClear = false; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.toneMapping = THREE.NoToneMapping; r.shadowMap.enabled = false;
    const rt = (w, h, o = {}) => new THREE.WebGLRenderTarget(Math.ceil(w), Math.ceil(h), { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, ...o });
    this.rtScene = rt(width, height, { depthBuffer: true }); this.rtScene.depthTexture = new THREE.DepthTexture(width, height, THREE.FloatType); this.rtAcc = rt(width, height);
    this.rtMirror = rt(width / 2, height / 2, { depthBuffer: true }); this.rtDust = rt(width / 2, height / 2);
    this.rtB = [rt(width / 4, height / 4), rt(width / 4, height / 4), rt(width / 16, height / 16), rt(width / 16, height / 16)];
    const sm = (n) => { const t = new THREE.WebGLRenderTarget(n, n, { depthBuffer: true }); t.depthTexture = new THREE.DepthTexture(n, n, THREE.UnsignedIntType); t.depthTexture.compareFunction = THREE.LessEqualCompare; t.depthTexture.minFilter = t.depthTexture.magFilter = THREE.LinearFilter; return t; };
    this.resA = opts.nearRes ?? 2048; this.resB = opts.wideRes ?? 2048; this.rtA = sm(this.resA); this.rtBs = sm(this.resB);
    const u = (v) => ({ value: v }), v4s = () => Array.from({ length: 12 }, () => new THREE.Vector4());
    this.U = {
      uView: u(new M4()), uProj: u(new M4()), uEye: u(new V3()), uFlip: u(1), uTime: u(0), uJit: u(0), uRes: u(new THREE.Vector2(width, height)), uInv: u(new M4()), uVPm: u(new M4()),
      uDirA: u(new V3()), uDirB: u(new V3()), uEA: u(new V3()), uEB: u(new V3()), uMA: u(new M4()), uMB: u(new M4()), uMapA: u(this.rtA.depthTexture), uMapB: u(this.rtBs.depthTexture), uTexel: u(new THREE.Vector2(2.2 / this.resA, 1.8 / this.resB)), uBias: u(new THREE.Vector2()),
      uFog: u(new THREE.Vector4()), uFog2: u(new THREE.Vector4()), uFogCol: u(new V3()), uSun: u(new V3()), uWin: u(new V3()), uWinL: u(new V3()), uCab: u(new V3()), uSkyGain: u(1), uSpecGain: u(1), uFill: u(new V3()), uLp: u(v4s()), uLc: u(v4s()), uLn: u(0), uN3: u(noise3()), uMirror: u(this.rtMirror.texture),
    };
    this.S = { uView: u(new M4()), uProj: u(new M4()) };
    this.scene = this.group(); this.shadowScene = this.group(); this.mirrorHidden = []; this.items = []; this.cam = new THREE.Camera(); this.lamps = [];
    const fs = (frag, uni, o = {}) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: G.HEAD + G.FULLSCREEN_VERT, fragmentShader: G.HEAD + frag, uniforms: uni, depthTest: false, depthWrite: false, ...o });
    this.mCopy = fs(G.FRAG_COPY, { uTex: u(this.rtScene.texture), uDust: u(this.rtDust.texture), uDustOn: u(0), uGain: u(1) }, { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true });
    this.mDust = fs(G.FRAG_DUST, { ...this.U, uDepth: u(this.rtScene.depthTexture), uAge: u(0), uSeed: u(0), uAt: u(new THREE.Vector4()), uFogD: this.U.uFog });
    this.mBright = fs(G.FRAG_BRIGHT, { uTex: u(this.rtAcc.texture), uPx: u(new THREE.Vector2()), uExposure: u(1) }); this.mBlur = fs(G.FRAG_BLUR, { uTex: u(null), uDir: u(new THREE.Vector2()) });
    this.mFinal = fs(G.FRAG_FINAL, { uTex: u(this.rtAcc.texture), uGlow: u(this.rtB[0].texture), uGlow2: u(this.rtB[2].texture), uExposure: u(1), uVignette: u(0), uGrain: u(0), uSeed: u(0), uFade: u(1), uLid: u(1), uContrast: u(0), uToe: u(1), uRes: this.U.uRes, uTint: u(new V3(1, 1, 1)) });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mFinal); this.quad.frustumCulled = false; this.qScene = new THREE.Scene(); this.qScene.add(this.quad);
    const sky = this.mesh(new THREE.PlaneGeometry(2, 2), G.VERT_SKY, G.FRAG_SKY, {}, {}, { depthWrite: false }); sky.renderOrder = 4; this.scene.add(sky);
  }
  group() { const s = new THREE.Scene(); s.matrixWorldAutoUpdate = false; return s; }
  mesh(geometry, vert, frag, uni, defines = {}, o = {}) { const head = G.HEAD + Object.entries(defines).map(([k, v]) => `#define ${k} ${v}\n`).join(''); const m = new THREE.Mesh(geometry, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: head + G.VERT_COMMON + vert, fragmentShader: head + G.LIGHTING + frag, uniforms: { ...this.U, ...uni }, side: THREE.DoubleSide, ...o })); m.frustumCulled = false; m.matrixAutoUpdate = false; return m; }

  // fade: solid, but see-through against what is already drawn (its own depth first, after the sky).
  // xf: Transforms. shadow: true | false | 'only'. mirror: seen in the wet road. glass: blended after everything solid.
  add({ geometry, frag, xf = null, instances = 0, uniforms = {}, shadow = true, mirror = true, glass = false, defines = {}, vert = null, order = 0, depthFrag = G.FRAG_PRE, fade = false }) {
    const uni = { ...uniforms }, item = { xf }; if (xf) uni.uXf = { value: xf.texture }; if (instances) defines = { ...defines, INSTANCED: 1 }; vert ??= xf ? G.VERT_RIGID : G.VERT_WORLD;
    if (instances) { const g = new THREE.InstancedBufferGeometry(); g.index = geometry.index; for (const k in geometry.attributes) g.setAttribute(k, geometry.attributes[k]); g.instanceCount = instances; geometry = g; }
    if (shadow !== 'only') { item.mesh = this.mesh(geometry, vert, frag, uni, defines, glass || fade ? { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor } : {}); item.mesh.renderOrder = fade ? 4.6 : glass ? 5 + order : order; this.scene.add(item.mesh); if (!mirror) this.mirrorHidden.push(item.mesh);
      if (!glass) { item.pre = this.mesh(geometry, vert, frag, uni, defines, { colorWrite: false }); item.pre.material.fragmentShader = G.HEAD + Object.keys(defines).map((k) => `#define ${k} 1\n`).join('') + depthFrag; if (fade) item.pre.material.transparent = true; item.pre.renderOrder = fade ? 4.5 : -20 + order; this.scene.add(item.pre); item.mesh.material.depthWrite = false; if (!mirror) this.mirrorHidden.push(item.pre); } }   // depth first, so every pixel is shaded once
    if (shadow) { const head = G.HEAD + Object.keys(defines).map((k) => `#define ${k} 1\n`).join(''); item.shadow = new THREE.Mesh(geometry, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: head + G.VERT_COMMON + vert, fragmentShader: head + G.FRAG_DEPTH, uniforms: { ...this.S, ...uni }, side: THREE.DoubleSide, colorWrite: false })); item.shadow.frustumCulled = false; item.shadow.matrixAutoUpdate = false; this.shadowScene.add(item.shadow); }
    item.uniforms = uni; item.on = true; item.show = (on) => { item.on = on; if (item.mesh) item.mesh.visible = on; if (item.pre) item.pre.visible = on; if (item.shadow) item.shadow.visible = on; }; this.items.push(item); return item;
  }
  touch(scene) { scene.traverse((o) => { if (o.material) o.material.uniformsNeedUpdate = true; }); }

  setLook(look) {
    const L = (this.look = { ...DEFAULT_LOOK, ...look }), U = this.U;
    U.uFog.value.set(...L.fog); U.uFog2.value.set(...L.ceiling, L.halo); U.uFogCol.value.set(...L.fogCol); U.uSun.value.set(...L.sun).normalize(); U.uSkyGain.value = L.sky; U.uSpecGain.value = L.spec; U.uFill.value.set(...L.fill);
  }
  // two sky directions per sub-frame: one seen by the near shadow map, one by the wide map
  setLight(j, N) {
    const U = this.U, L = this.look, rad = (d) => L.sky * (0.72 + 0.62 * d.y + L.sunny * Math.max(0, d.dot(U.uSun.value)) ** 5), one = (rt, d, half, cx, cz, M, E, cy) => {
      const c = new V3(cx, cy, cz), e = c.clone().addScaledVector(d, 200), D = half; E.set(...L.fogCol).multiplyScalar((rad(d) * SKY_NORM) / 2); this.shadowPass(rt, lookAt(e, c), new M4().makeOrthographic(-D, D, D, -D, 200 - Math.max(D * 1.6, 60), 200 + Math.max(D * 1.6, 30)), M); return Math.max(D * 1.6, 60) + Math.max(D * 1.6, 30);
    };
    const a = skyDir(2 * j, 2 * N), b = skyDir((2 * j + N) % (2 * N) + 1 - (N % 2 ? 1 : 0), 2 * N); U.uDirA.value.copy(a); U.uDirB.value.copy(b); U.uJit.value = j;
    const da = one(this.rtA, a, ...L.near, U.uMA.value, U.uEA.value, 0.8), db = one(this.rtBs, b, ...L.wide, U.uMB.value, U.uEB.value, 4); U.uBias.value.set(0.006 / da, 0.06 / db);
  }
  shadowPass(rt, view, proj, out) { const r = this.renderer; this.S.uView.value.copy(view); this.S.uProj.value.copy(proj); out.multiplyMatrices(proj, view); this.touch(this.shadowScene); r.setRenderTarget(rt); r.clear(true, true, false); r.render(this.shadowScene, this.cam); }

  setCamera(cam, j) { // {eye, yaw, pitch, roll (degrees; yaw to the right), fov (vertical), focus, aperture}
    const D = Math.PI / 180, y = cam.yaw * D, p = cam.pitch * D, E = new V3(...cam.eye), f = new V3(Math.sin(y) * Math.cos(p), Math.sin(p), -Math.cos(y) * Math.cos(p)), r0 = new V3(Math.cos(y), 0, Math.sin(y)), u0 = new V3().crossVectors(r0, f), k = (cam.roll ?? 0) * D;
    const r = r0.clone().multiplyScalar(Math.cos(k)).addScaledVector(u0, -Math.sin(k)), u = new V3().crossVectors(r, f), focus = cam.focus ?? 12, near = cam.near ?? 0.1, far = 900, [lx, ly] = cam.aperture ? disc(R2(j, 0.71, 0.19)).map((x) => x * cam.aperture) : [0, 0]; E.addScaledVector(r, lx).addScaledVector(u, ly);
    const th = Math.tan((cam.fov * D) / 2) * near, tw = (th * this.w) / this.h, [ju, jv] = R2(j, 0.5, 0.5), px = (tent(ju) * 0.85 * 2 * tw) / this.w - (lx * near) / focus, py = (tent(jv) * 0.85 * 2 * th) / this.h - (ly * near) / focus, U = this.U;
    U.uProj.value.makePerspective(-tw + px, tw + px, th + py, -th + py, near, far); U.uView.value.copy(new M4().makeBasis(r, u, f.clone().negate()).setPosition(E).invert()); U.uEye.value.copy(E); U.uInv.value.multiplyMatrices(U.uProj.value, U.uView.value).invert();
  }
  blit(mat, rt) { this.quad.material = mat; mat.uniformsNeedUpdate = true; this.renderer.setRenderTarget(rt); this.renderer.render(this.qScene, this.cam); }

  drawScene() {
    const r = this.renderer, U = this.U;
    // the wet road first: the same scene seen from below the asphalt
    const view = U.uView.value.clone(), eye = U.uEye.value.clone(), inv = U.uInv.value.clone(), vis = this.mirrorHidden.map((m) => m.visible); this.mirrorHidden.forEach((m) => (m.visible = false));
    U.uView.value.multiply(new M4().makeScale(1, -1, 1)); U.uEye.value.y *= -1; U.uFlip.value = -1; U.uVPm.value.multiplyMatrices(U.uProj.value, U.uView.value); U.uInv.value.copy(U.uVPm.value).invert();
    this.touch(this.scene); r.setRenderTarget(this.rtMirror); r.clear(true, true, false); r.render(this.scene, this.cam);
    this.mirrorHidden.forEach((m, i) => (m.visible = vis[i])); U.uView.value.copy(view); U.uEye.value.copy(eye); U.uInv.value.copy(inv); U.uFlip.value = 1; this.touch(this.scene); r.setRenderTarget(this.rtScene); r.clear(true, true, false); r.render(this.scene, this.cam);
  }

  // update(t, j): move everything to second t; returns { lamps: [{p, c}], dust: {at, amount, age} | null }
  render({ time, shutter, samples = 16, look, camera, update, seed = 0 }) {
    const r = this.renderer; this.setLook(look ?? {}); const L = this.look; r.setRenderTarget(this.rtAcc); r.setClearColor(0x000000, 0); r.clear(true, false, false);
    for (let j = 0; j < samples; j++) {
      const s = ((j * 7 + 3) % samples + 0.5) / samples, t = time + (s - 0.5) * shutter, fx = update(t, j); for (const it of this.items) it.xf?.upload();
      const U = this.U; U.uTime.value = t; const ls = fx.lamps ?? []; U.uLn.value = Math.min(12, ls.length); ls.slice(0, 12).forEach((l, i) => { U.uLp.value[i].set(...l.p, l.soft ?? 0); U.uLc.value[i].set(...l.c, 0); });
      this.setLight(j, samples); this.setCamera(camera(t), j); this.drawScene();
      const C = this.mCopy.uniforms; C.uDustOn.value = 0;
      if (fx.dust) { const q = this.mDust.uniforms; q.uAt.value.set(...fx.dust.at, fx.dust.amount); q.uAge.value = fx.dust.age; r.setRenderTarget(this.rtDust); this.blit(this.mDust, this.rtDust); C.uDustOn.value = 1; }
      C.uGain.value = 1 / samples; this.blit(this.mCopy, this.rtAcc);
    }
    const B = this.rtB, blur = (a, b, sx, sy) => { this.mBlur.uniforms.uTex.value = a.texture; this.mBlur.uniforms.uDir.value.set(sx / a.width, sy / a.height); this.blit(this.mBlur, b); };
    this.mBright.uniforms.uTex.value = this.rtAcc.texture; this.mBright.uniforms.uPx.value.set(1 / this.w, 1 / this.h); this.mBright.uniforms.uExposure.value = L.exposure; this.blit(this.mBright, B[0]); blur(B[0], B[1], 1, 0); blur(B[1], B[0], 0, 1); blur(B[0], B[2], 0, 0); blur(B[2], B[3], 1.2, 0); blur(B[3], B[2], 0, 1.2);
    const F = this.mFinal.uniforms; F.uExposure.value = L.exposure; F.uVignette.value = L.vignette; F.uGrain.value = L.grain; F.uSeed.value = seed % 97; F.uFade.value = L.fade; F.uLid.value = L.lid ?? 1; F.uContrast.value = L.contrast; F.uToe.value = L.toe; F.uTint.value.set(...L.tint); this.blit(this.mFinal, null); r.getContext().finish();
  }
}

const LOW = 0.04, SKY_NORM = 2 * Math.PI * (1 - LOW);
function skyDir(j, N) { const y = LOW + (1 - LOW) * ((j + 0.5) / N), a = j * 2.399963229728653 + 0.6, s = Math.sqrt(1 - y * y); return new V3(s * Math.cos(a), y, s * Math.sin(a)); }
function lookAt(e, c) { const z = e.clone().sub(c).normalize(), x = new V3().crossVectors(Math.abs(z.y) > 0.99 ? new V3(0, 0, -1) : new V3(0, 1, 0), z).normalize(), y = new V3().crossVectors(z, x); return new M4().makeBasis(x, y, z).setPosition(e).invert(); }
function noise3() { const n = 64, d = new Uint16Array(n ** 3); let s = 12345; for (let i = 0; i < d.length; i++) { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; d[i] = THREE.DataUtils.toHalfFloat((s >>> 8) / 16777216); } const t = new THREE.Data3DTexture(d, n, n, n); t.format = THREE.RedFormat; t.type = THREE.HalfFloatType; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.needsUpdate = true; return t; }

// 4xN float texture of body transforms: position + scale, quaternion, tint + brake lights, spare (x: headlights)
export class Transforms {
  constructor(n) { this.n = n; this.data = new Float32Array(n * 16); for (let i = 0; i < n; i++) this.data.set([0, 0, 0, 1, 0, 0, 0, 1, 1, 1, 1, 0, 0, 0, 0, 0], i * 16); this.texture = new THREE.DataTexture(this.data, 4, n, THREE.RGBAFormat, THREE.FloatType); this.texture.needsUpdate = true; }
  set(i, p, q, s = 1) { const d = this.data, o = i * 16; d[o] = p[0]; d[o + 1] = p[1]; d[o + 2] = p[2]; d[o + 3] = s; d[o + 4] = q[0]; d[o + 5] = q[1]; d[o + 6] = q[2]; d[o + 7] = q[3]; this.dirty = true; }
  tint(i, c, brake = 0, head = 0) { this.data.set([...c, brake, head, 0, 0, 0], i * 16 + 8); this.dirty = true; }
  upload() { if (this.dirty) { this.texture.needsUpdate = true; this.dirty = false; } }
}
