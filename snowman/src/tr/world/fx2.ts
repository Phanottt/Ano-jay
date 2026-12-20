// Effects for the desert film: wrapped dust / snow / sand specks, ballistic bursts, flat camera-facing beams, small puffs.
import * as THREE from 'three';
import {hex} from '../palette';
import {rng} from '../math';

const POINT_VERT = /* glsl */ `
attribute vec4 seed; uniform float uT; uniform vec3 uCenter; uniform vec3 uBox; uniform vec3 uVel; uniform float uPx; uniform float uSize; uniform float uSway;
varying float vA; varying float vS;
void main(){
  vec3 p = (fract(position + uVel * uT / uBox + seed.xyz * 0.0) - 0.5) * uBox;
  p.x += sin(uT * 0.9 + seed.w * 40.0) * uSway; p.z += cos(uT * 0.7 + seed.w * 31.0) * uSway; p.y += sin(uT * 1.1 + seed.w * 17.0) * uSway * 0.5;
  p += uCenter;
  vec4 mv = viewMatrix * vec4(p, 1.0);
  float d = -mv.z;
  vA = smoothstep(0.35, 1.2, d) * (1.0 - smoothstep(uBox.x * 0.42, uBox.x * 0.5, length(p - uCenter)));
  vS = seed.w;
  gl_PointSize = clamp(uSize * (0.6 + seed.w) * projectionMatrix[1][1] * 960.0 * uPx / max(d, 0.01), 1.5 * uPx, 14.0 * uPx);
  gl_Position = projectionMatrix * mv;
}`;
const POINT_FRAG = /* glsl */ `
uniform vec3 uCol; uniform float uAlpha; varying float vA; varying float vS;
void main(){ vec2 c = gl_PointCoord - 0.5; float r = length(c); if (r > 0.5 || vA < 0.01) discard;
  gl_FragColor = vec4(uCol, uAlpha * vA * (0.6 + 0.4 * vS) * (1.0 - smoothstep(0.34, 0.5, r))); }`;

/** specks that wrap inside a box (dust in the sun, falling snow, a storm's sand): the box follows the camera or sits at a fixed centre */
export class Specks {
  obj: THREE.Points; m: THREE.ShaderMaterial;
  constructor(n: number, public box: THREE.Vector3, col: string, size: number, vel: THREE.Vector3, public follow = true, sway = 0.3, seedN = 5) {
    const r = rng(seedN), pos = new Float32Array(n * 3), seed = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { pos.set([r(), r(), r()], i * 3); seed.set([r(), r(), r(), r()], i * 4); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('seed', new THREE.BufferAttribute(seed, 4));
    this.m = new THREE.ShaderMaterial({vertexShader: POINT_VERT, fragmentShader: POINT_FRAG, transparent: true, depthWrite: false,
      uniforms: {uT: {value: 0}, uCenter: {value: new THREE.Vector3()}, uBox: {value: box}, uVel: {value: vel}, uPx: {value: 1}, uSize: {value: size}, uSway: {value: sway}, uCol: {value: new THREE.Vector3(...hex(col))}, uAlpha: {value: 1}}});
    this.obj = new THREE.Points(g, this.m); this.obj.frustumCulled = false; this.obj.renderOrder = 10;
  }
  update(t: number, cam: THREE.Vector3, px: number, alpha: number, center?: THREE.Vector3) {
    const u = this.m.uniforms; u.uT.value = t; u.uPx.value = px; u.uAlpha.value = alpha;
    u.uCenter.value.copy(this.follow ? cam : center ?? new THREE.Vector3()); this.obj.visible = alpha > 0.005;
  }
  setColor(c: string) { (this.m.uniforms.uCol.value as THREE.Vector3).set(...hex(c)); }
}

/** a burst of ballistic specks (sand thrown by the shovel, snow confetti): each is alive from its own start time */
export class Burst {
  obj: THREE.Points; m: THREE.ShaderMaterial;
  constructor(n: number, public origin: THREE.Vector3, public spread: THREE.Vector3, col: string, size: number, public life = 1.4, public gravity = 7, seedN = 3, up = 2.5) {
    const r = rng(seedN), pos = new Float32Array(n * 3), dat = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { pos.set([0, 0, 0], i * 3); dat.set([(r() - 0.5) * 2 * spread.x, up * (0.4 + r()), (r() - 0.5) * 2 * spread.z, r()], i * 4); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('dat', new THREE.BufferAttribute(dat, 4));
    this.m = new THREE.ShaderMaterial({transparent: true, depthWrite: false,
      uniforms: {uA: {value: 0}, uO: {value: origin}, uPx: {value: 1}, uSize: {value: size}, uCol: {value: new THREE.Vector3(...hex(col))}, uG: {value: gravity}, uLife: {value: life}, uK: {value: 1}},
      vertexShader: /* glsl */ `attribute vec4 dat; uniform float uA; uniform vec3 uO; uniform float uPx; uniform float uSize; uniform float uG; uniform float uLife; varying float vA;
        void main(){ float a = uA - dat.w * 0.45; vec3 p = uO + vec3(dat.x, dat.y, dat.z) * max(a, 0.0); p.y += -0.5 * uG * a * a * float(a > 0.0); p.y = max(p.y, uO.y * 0.0 + 0.03);
          vA = (a < 0.0 || a > uLife) ? 0.0 : (1.0 - smoothstep(uLife * 0.6, uLife, a));
          vec4 mv = viewMatrix * vec4(p, 1.0); float d = -mv.z; gl_PointSize = clamp(uSize * (0.7 + dat.w) * projectionMatrix[1][1] * 960.0 * uPx / max(d, 0.01), 1.5 * uPx, 12.0 * uPx); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: /* glsl */ `uniform vec3 uCol; varying float vA; void main(){ vec2 c = gl_PointCoord - 0.5; float r = length(c); if (r > 0.5 || vA < 0.01) discard; gl_FragColor = vec4(uCol, vA * (1.0 - smoothstep(0.35, 0.5, r))); }`});
    this.obj = new THREE.Points(g, this.m); this.obj.frustumCulled = false; this.obj.renderOrder = 10;
  }
  /** a = seconds since the burst started */
  update(a: number, px: number) { this.m.uniforms.uA.value = a; this.m.uniforms.uPx.value = px; this.obj.visible = a > 0 && a < this.life + 0.5; }
}

/** a flat ribbon between two points that always turns its face to the camera (sun beams, the reflected beam, light shafts) */
export class Ribbon {
  mesh: THREE.Mesh; m: THREE.ShaderMaterial; pos = new Float32Array(12);
  constructor(col: string, public order = 8) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setIndex([0, 1, 2, 1, 3, 2]);
    this.m = new THREE.ShaderMaterial({transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: {uCol: {value: new THREE.Vector3(...hex(col))}, uA: {value: 0.4}},
      vertexShader: 'void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform vec3 uCol; uniform float uA; void main(){ gl_FragColor = vec4(uCol, uA); }'});
    this.mesh = new THREE.Mesh(g, this.m); this.mesh.frustumCulled = false; this.mesh.renderOrder = order; this.mesh.userData.ink = 'none';
  }
  /** a, b in scene space; w1 / w2 the widths at each end */
  set(a: THREE.Vector3, b: THREE.Vector3, w1: number, w2: number, alpha: number, cam: THREE.Vector3) {
    this.mesh.visible = alpha > 0.003; this.m.uniforms.uA.value = alpha; if (!this.mesh.visible) return;
    const ax = b.clone().sub(a), mid = a.clone().add(b).multiplyScalar(0.5), view = mid.clone().sub(cam);
    const side = new THREE.Vector3().crossVectors(ax, view).normalize();
    const v = [a.clone().addScaledVector(side, w1 / 2), a.clone().addScaledVector(side, -w1 / 2), b.clone().addScaledVector(side, w2 / 2), b.clone().addScaledVector(side, -w2 / 2)];
    v.forEach((p, i) => { this.pos[i * 3] = p.x; this.pos[i * 3 + 1] = p.y; this.pos[i * 3 + 2] = p.z; });
    (this.mesh.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
  }
}

/** a pool of small flat puffs that rise and fade (cold breath, steam, the camel's crumb) */
export class Puffs {
  obj = new THREE.Group(); items: {m: THREE.Mesh; mat: THREE.ShaderMaterial}[] = [];
  constructor(n: number, col: string) {
    for (let i = 0; i < n; i++) {
      const mat = new THREE.ShaderMaterial({transparent: true, depthWrite: false, uniforms: {uCol: {value: new THREE.Vector3(...hex(col))}, uA: {value: 0}},
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: 'uniform vec3 uCol; uniform float uA; varying vec2 vUv; void main(){ float d = length(vUv - 0.5) * 2.0; if (d > 1.0) discard; gl_FragColor = vec4(uCol, uA * (d < 0.6 ? 1.0 : 0.55)); }'});
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat); m.renderOrder = 9; m.frustumCulled = false; m.userData.ink = 'none'; m.visible = false; this.obj.add(m); this.items.push({m, mat});
    }
  }
  /** i-th puff: position, radius, alpha; faces the camera */
  put(i: number, p: THREE.Vector3, r: number, a: number, cam: THREE.Camera) {
    const it = this.items[i]; if (!it) return; it.m.visible = a > 0.01; it.m.position.copy(p); it.m.scale.setScalar(r * 2); it.m.quaternion.copy(cam.quaternion); it.mat.uniforms.uA.value = a;
  }
  hideAll() { for (const it of this.items) it.m.visible = false; }
}
