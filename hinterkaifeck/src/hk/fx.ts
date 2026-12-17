// 2D-feeling effects living in the 3D world: falling snow, stars, the moon, flat lamp glows, light pools, contact shadows.
import * as THREE from 'three';
import {hex, P} from './palette';
import {U, v3} from './materials';
import {rng} from './math';

/** Falling snow: 2D dots that live in a box around the camera (parallax), never indoors. */
export function makeSnow(count = 5200, box = new THREE.Vector3(70, 46, 70)) {
  const r = rng(7), pos = new Float32Array(count * 3), seed = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    pos.set([r(), r(), r()], i * 3);
    // three layers: fine powder, ordinary flakes and a few big soft clumps that drift more
    const L = r(), size = L < 0.62 ? 0.022 + r() * 0.03 : L < 0.95 ? 0.05 + Math.pow(r(), 1.6) * 0.05 : 0.11 + r() * 0.08;
    seed.set([(r() < 0.3 ? 2 : 1) * box.y / 52, r() * 6.283, size, r()], i * 4);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('seed', new THREE.BufferAttribute(seed, 4));
  const m = new THREE.ShaderMaterial({
    uniforms: {uT: {value: 0}, uCam: {value: new THREE.Vector3()}, uBox: {value: box}, uPx: {value: 1}, uCol: {value: v3(P.snow)},
      uDawn: U.uDawn, uIndoor: {value: [new THREE.Vector4(-16.05, 0, -8.05, 16.05), new THREE.Vector4(10.2, 0.05, 0, 0),
        new THREE.Vector4(-40.05, 0, -8.05, -31.95), new THREE.Vector4(6.8, 0.05, 0, 0)]}, uAlpha: {value: 1}},
    vertexShader: /* glsl */ `
      attribute vec4 seed; uniform float uT; uniform vec3 uCam; uniform vec3 uBox; uniform float uPx; uniform vec4 uIndoor[4];
      varying float vA; varying float vPx; varying float vSeed;
      void main(){
        vec3 p = position * uBox;
        vSeed = seed.w;
        // every flake falls a whole number of box heights per loop, so the last frame flows into the first
        p.y -= uT * seed.x;
        float big = smoothstep(0.09, 0.14, seed.z);
        p.x += sin(uT * 0.24166 * 2.0 + seed.y) * (0.5 + 0.5 * big) + sin(uT * 0.24166 * 9.0 + seed.y * 3.1) * 0.12 * big;
        p.z += sin(uT * 0.24166 * 3.0 + seed.y * 1.7) * 0.3 + cos(uT * 0.24166 * 9.0 + seed.y * 3.1) * 0.12 * big;
        p = mod(p - uCam + uBox * 0.5, uBox) + uCam - uBox * 0.5;
        vA = 1.0;
        if (p.y < 0.0) vA = 0.0;
        // never inside the farmhouse or the neighbours' house (under their roofs)
        if (p.x > -16.5 && p.x < 16.5 && p.z > -8.7 && p.z < 0.7 && p.y < 10.4 - 1.25 * abs(-p.z - 4.0)) vA = 0.0;
        if (p.x > -40.5 && p.x < -31.5 && p.z > -8.5 && p.z < 0.5 && p.y < 7.2 - 0.85 * abs(-p.z - 4.0)) vA = 0.0;
        vec4 mv = viewMatrix * vec4(p, 1.0);
        float d = -mv.z;
        float s = seed.z * projectionMatrix[1][1] * 960.0 * uPx / max(d, 0.01);
        vA *= smoothstep(0.6, 2.2, d) * (1.0 - smoothstep(uBox.x * 0.36, uBox.x * 0.5, d));
        vA *= 0.7 + 0.3 * seed.w;
        gl_PointSize = clamp(s, 1.6 * uPx, 15.0 * uPx);
        vPx = gl_PointSize;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uCol; uniform float uAlpha; varying float vA; varying float vPx; varying float vSeed;
      void main(){ vec2 c = gl_PointCoord - 0.5; float r = length(c); if (r > 0.5 || vA < 0.01) discard;
        // big flakes are lumpy, soft-edged clumps with a brighter core; small ones stay round dots
        float lump = vPx > 5.0 ? 0.07 * sin(atan(c.y, c.x) * 5.0 + vSeed * 40.0) + 0.04 * sin(atan(c.y, c.x) * 3.0 + vSeed * 17.0) : 0.0;
        float rr = r / (1.0 + lump);
        float soft = vPx > 5.0 ? 0.22 : 0.12;
        float e = 1.0 - smoothstep(0.48 - soft, 0.48, rr);
        float core = vPx > 5.0 ? 0.72 + 0.28 * (1.0 - smoothstep(0.0, 0.3, rr)) : 1.0;
        gl_FragColor = vec4(uCol, e * core * vA * 0.92 * uAlpha); }`,
    transparent: true, depthWrite: false,
  });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 10;
  return {obj: pts, update(t: number, cam: THREE.Vector3, pxScale: number, alpha = 1) {
    m.uniforms.uT.value = t; m.uniforms.uCam.value.copy(cam); m.uniforms.uPx.value = pxScale; m.uniforms.uAlpha.value = alpha;
  }};
}

/** dust (indoors) or snow (outdoors) shaken loose by the footsteps: bursts of points falling from a box, world-fixed */
export function makeDust(bursts: {t: number; box: number[]; n: number; out: boolean}[]) {
  const r = rng(23), pos: number[] = [], dat: number[] = [], col: number[] = [];
  const cOut = hex(P.snow), cIn = hex('#D8C39C');
  for (const b of bursts) for (let i = 0; i < b.n; i++) {
    const x = b.box[0] + r() * (b.box[1] - b.box[0]), y = b.box[2] + r() * (b.box[3] - b.box[2]), z = b.box[4] + r() * (b.box[5] - b.box[4]);
    pos.push(x, z, -y);                                                   // Blender -> three.js
    dat.push(b.t + Math.pow(r(), 2) * 0.25, (b.out ? 0.9 : 0.35) + r() * (b.out ? 0.9 : 0.6), r(), (b.out ? 0.018 : 0.01) + r() * 0.016);
    col.push(...(b.out ? cOut : cIn));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('d', new THREE.Float32BufferAttribute(dat, 4));
  g.setAttribute('col', new THREE.Float32BufferAttribute(col, 3));
  const m = new THREE.ShaderMaterial({
    uniforms: {uT: {value: 0}, uPx: {value: 1}},
    vertexShader: /* glsl */ `
      attribute vec4 d; attribute vec3 col; uniform float uT; uniform float uPx; varying float vA; varying vec3 vC;
      void main(){
        float a = uT - d.x; vC = col;
        vec3 p = position;
        p.y -= d.y * max(a, 0.0) + 0.15 * max(a, 0.0) * max(a, 0.0);
        p.x += sin(max(a, 0.0) * 2.7 + d.z * 40.0) * 0.05 * max(a, 0.0);
        p.z += cos(max(a, 0.0) * 2.1 + d.z * 30.0) * 0.05 * max(a, 0.0);
        vA = (a < 0.0 || a > 2.2 || p.y < 0.03) ? 0.0 : smoothstep(0.0, 0.06, a) * (1.0 - smoothstep(1.2, 2.2, a));
        vec4 mv = viewMatrix * vec4(p, 1.0);
        float dist = -mv.z;
        vA *= smoothstep(0.25, 0.6, dist);
        gl_PointSize = clamp(d.w * projectionMatrix[1][1] * 960.0 * uPx / max(dist, 0.01), 1.4 * uPx, 7.0 * uPx);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      varying float vA; varying vec3 vC;
      void main(){ float r = length(gl_PointCoord - 0.5); if (r > 0.5 || vA < 0.01) discard;
        gl_FragColor = vec4(vC, vA * 0.85 * (1.0 - smoothstep(0.3, 0.5, r))); }`,
    transparent: true, depthWrite: false,
  });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 9;
  const t0 = Math.min(...bursts.map((b) => b.t)), t1 = Math.max(...bursts.map((b) => b.t)) + 2.5;
  return {obj: pts, update(t: number, px: number) { pts.visible = t > t0 && t < t1; m.uniforms.uT.value = t; m.uniforms.uPx.value = px; }};
}

/** a flat disc shader (moon, glows, light pools): banded, crisp edge with 1.5 px softness */
const DISC_VERT = /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

/** stars at infinity (follow the camera position) */
export function makeStars(n = 170) {
  const r = rng(11), pos: number[] = [], sz: number[] = [];
  while (pos.length < n * 3) {
    const u = r() * 2 - 1, a = r() * Math.PI * 2, el = Math.asin(u);
    if (el < 0.06) continue;
    pos.push(Math.cos(el) * Math.cos(a) * 3000, Math.sin(el) * 3000, Math.cos(el) * Math.sin(a) * 3000);
    sz.push(r() < 0.15 ? 3.6 : r() < 0.5 ? 2.6 : 2.0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('sz', new THREE.BufferAttribute(new Float32Array(sz), 1));
  const m = new THREE.ShaderMaterial({
    uniforms: {uPx: {value: 1}, uA: {value: 1}, uCol: {value: v3(P.snow)}},
    vertexShader: /* glsl */ `attribute float sz; uniform float uPx; void main(){ gl_PointSize = sz * uPx; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `uniform float uA; uniform vec3 uCol; void main(){ vec2 c = gl_PointCoord - 0.5; float d = length(c); if (d > 0.5) discard; gl_FragColor = vec4(uCol, uA * (1.0 - smoothstep(0.3, 0.5, d)) * 0.85); }`,
    transparent: true, depthWrite: false,
  });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.renderOrder = -5;
  return {obj: pts, update(cam: THREE.Vector3, px: number, a: number) { pts.position.copy(cam); m.uniforms.uPx.value = px; m.uniforms.uA.value = a; }};
}

/** the moon: a flat pale disc with an ink rim, fixed far to the south-west, at infinity */
export function makeMoon(dir: THREE.Vector3, angDiam = 0.085) {
  const R = 3600, rad = Math.tan(angDiam / 2) * R;
  const m = new THREE.ShaderMaterial({
    uniforms: {uCol: {value: v3(P.moon)}, uInk: U.uInk, uA: {value: 1}, uRim: {value: 0.06}},
    vertexShader: DISC_VERT,
    fragmentShader: /* glsl */ `uniform vec3 uCol; uniform vec3 uInk; uniform float uA; uniform float uRim; varying vec2 vUv;
      void main(){ float d = length(vUv - 0.5) * 2.0; float aa = fwidth(d) * 1.2; if (d > 1.0 + aa) discard;
        vec3 c = mix(uCol, uInk, smoothstep(1.0 - uRim - aa, 1.0 - uRim, d));
        gl_FragColor = vec4(c, uA * (1.0 - smoothstep(1.0 - aa, 1.0 + aa, d))); }`,
    transparent: true, depthWrite: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(rad * 2, rad * 2), m);
  mesh.renderOrder = -4; mesh.frustumCulled = false;
  const d = dir.clone().normalize();
  return {obj: mesh, update(cam: THREE.Camera, a: number) {
    mesh.position.copy(cam.position).addScaledVector(d, R); mesh.quaternion.copy(cam.quaternion); m.uniforms.uA.value = a;
  }};
}

/** flat 2D glow: two crisp bands (no gradient), camera-facing, hidden by walls */
export function makeGlow(color: string, radius: number, a1 = 0.38, a2 = 0.17) {
  const m = new THREE.ShaderMaterial({
    uniforms: {uCol: {value: v3(color)}, uA: {value: 1}, uA1: {value: a1}, uA2: {value: a2}, uDawn: U.uDawn},
    vertexShader: DISC_VERT,
    fragmentShader: /* glsl */ `uniform vec3 uCol; uniform float uA; uniform float uA1; uniform float uA2; varying vec2 vUv;
      void main(){ float d = length(vUv - 0.5) * 2.0; float aa = fwidth(d) * 1.5; if (d > 1.0) discard;
        float inner = 1.0 - smoothstep(0.55 - aa, 0.55 + aa, d); float outer = 1.0 - smoothstep(1.0 - aa * 2.0, 1.0, d);
        float a = max(inner * uA1, outer * uA2) * uA; gl_FragColor = vec4(uCol, a); }`,
    transparent: true, depthWrite: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2, radius * 2), m);
  mesh.renderOrder = 6; mesh.frustumCulled = false;
  return {obj: mesh, mat: m, set(p: THREE.Vector3, cam: THREE.Camera, a: number, scale = 1) {
    mesh.position.copy(p); mesh.quaternion.copy(cam.quaternion); mesh.scale.setScalar(scale); m.uniforms.uA.value = a; mesh.visible = a > 0.003;
  }};
}

/** a flat translucent shape lying on the ground (light pool, contact shadow, moonlight patch) */
export function groundShape(shape: THREE.Shape, color: string, alpha: number, y = 0.012, soft = 0.0) {
  const g = new THREE.ShapeGeometry(shape, 24);
  g.rotateX(-Math.PI / 2);
  const m = new THREE.ShaderMaterial({
    uniforms: {uCol: {value: v3(color)}, uA: {value: alpha}, uDawn: U.uDawn},
    vertexShader: /* glsl */ `void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `uniform vec3 uCol; uniform float uA; void main(){ gl_FragColor = vec4(uCol, uA); }`,
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
  });
  const mesh = new THREE.Mesh(g, m); mesh.position.y = y; mesh.renderOrder = 2;
  return {obj: mesh, mat: m, setA(a: number) { m.uniforms.uA.value = a; mesh.visible = a > 0.002; }};
}

/** soft contact shadow ellipse (the one soft thing the PDF asks for) */
export function contactShadow(rx = 0.42, rz = 0.16) {
  const m = new THREE.ShaderMaterial({
    uniforms: {uCol: {value: v3(P.ink)}, uA: {value: 0.26}},
    vertexShader: DISC_VERT,
    fragmentShader: /* glsl */ `uniform vec3 uCol; uniform float uA; varying vec2 vUv;
      void main(){ float d = length(vUv - 0.5) * 2.0; if (d > 1.0) discard; gl_FragColor = vec4(uCol, uA * (1.0 - smoothstep(0.55, 1.0, d))); }`,
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
  });
  const g = new THREE.PlaneGeometry(rx * 2, rz * 2); g.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(g, m); mesh.renderOrder = 3;
  return {obj: mesh, mat: m};
}

export const rgb = (c: string) => new THREE.Vector3(...hex(c));
