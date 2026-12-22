// The containment lab and everything in it, built in code. Blender coordinates (X right, Y away, Z up, metres).
import * as THREE from 'three';
import {ink, newId, toon, type ToonOpts, type Ink} from '../materials';
import {Batch, box, cylZ, cylAx, sphere, rbox, canvasTex} from './kit';
import {TOP, BAYS, RAMP} from '../story';

const INK = '#0B1320';
const WALL = {lit: '#3B4A5E', shade: '#2F3C4E'};
const FLOOR = {lit: '#2A3444', shade: '#222B38'};
const STEEL = {lit: '#8C949E', shade: '#5F6772'};
const STEEL_D = {lit: '#5F6772', shade: '#454C55'};
const STEEL_L = {lit: '#B4BCC6', shade: '#8C949E'};
const DARK = {lit: '#1D2533', shade: '#141A24'};
const SOFA = {lit: '#C8463C', shade: '#96302A'};

export const mesh = (parent: THREE.Object3D, g: THREE.BufferGeometry, o: ToonOpts, role: Ink = 'crease') => {
  const m = ink(new THREE.Mesh(g, toon(o)), role, newId()); m.frustumCulled = false; parent.add(m); return m;
};
/** flat transparent glass (no ink, drawn after the solids) */
export const glass = (parent: THREE.Object3D, g: THREE.BufferGeometry, color = '#BFE0F5', opacity = 0.13, order = 5) => {
  const m = new THREE.Mesh(g, toon({lit: color, emissive: true, opacity, depthWrite: false, side: THREE.DoubleSide, fog: false}));
  m.userData.ink = 'none'; m.renderOrder = order; m.frustumCulled = false; parent.add(m); return m;
};
const group = (parent: THREE.Object3D, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
/** a ring flat in the X/Y plane */
const torus = (R: number, r: number, z: number, n = 48) => { const g = new THREE.TorusGeometry(R, r, 8, n); g.translate(0, 0, z); return g; };
/** a soft dark ellipse (contact shadow) */
export function ao(parent: THREE.Object3D, x: number, y: number, z: number, rx: number, ry: number, a = 0.3) {
  const m = new THREE.ShaderMaterial({uniforms: {uA: {value: a}}, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float uA; varying vec2 vUv; void main(){ float d = length(vUv - 0.5) * 2.0; if (d > 1.0) discard; gl_FragColor = vec4(0.043, 0.075, 0.125, uA * (1.0 - smoothstep(0.6, 1.0, d))); }'});
  const s = new THREE.Mesh(new THREE.PlaneGeometry(rx * 2, ry * 2), m); s.position.set(x, y, z); s.renderOrder = 2; s.userData.ink = 'none'; parent.add(s); return s;
}
function text(w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void) { return canvasTex(w, h, draw); }
/** an upright picture facing -y (toward the camera) */
function sign(parent: THREE.Object3D, tex: THREE.Texture, x: number, y: number, z: number, w: number, h: number, turnZ = 0, emissive = true) {
  const g = new THREE.PlaneGeometry(w, h); g.rotateX(Math.PI / 2); g.rotateZ(turnZ);
  const m = new THREE.Mesh(g, toon({lit: '#FFFFFF', map: tex, emissive, cutout: true})); m.position.set(x, y, z); m.userData.ink = 'none'; m.frustumCulled = false; parent.add(m); return m;
}

// ------------------------------------------------------------------ the room
function shell(W: THREE.Object3D) {
  const b = new Batch();
  b.add(FLOOR, box(-2.7, -5.6, -0.1, 2.7, 2.3, 0), 'occlude');
  b.add(WALL, [box(-2.7, 2.2, 0, 2.7, 2.3, 4.8), box(-2.7, -3.2, 0, -2.6, 2.2, 4.8), box(2.6, -3.2, 0, 2.7, 2.2, 4.8)], 'occlude');
  // floor plates, wall panel seams, skirting, ribs
  const seams: THREE.BufferGeometry[] = [];
  for (let x = -2.1; x <= 2.1; x += 0.7) seams.push(box(x - 0.006, -5.5, 0.001, x + 0.006, 2.2, 0.006));
  for (let y = -4.9; y <= 2.0; y += 0.7) seams.push(box(-2.6, y - 0.006, 0.001, 2.6, y + 0.006, 0.0062));
  b.add({lit: '#1F2836', shade: '#1A212D'}, seams, 'occlude');
  const rib: THREE.BufferGeometry[] = [];
  for (const x of [-1.75, -0.6, 0.6, 1.75]) rib.push(box(x - 0.04, 2.15, 0, x + 0.04, 2.2, 4.2));
  for (const y of [-2.45, -1.05, -0.35, 0.35, 1.05, 1.75]) rib.push(box(-2.6, y - 0.025, 0, -2.575, y + 0.025, 4.2));
  for (const y of [-2.2, -0.8, 0.6, 1.6]) rib.push(box(2.55, y - 0.04, 0, 2.6, y + 0.04, 4.2));
  b.add({lit: '#33415A', shade: '#28344A'}, rib);
  b.add(STEEL_D, [box(-2.6, 2.13, 0, 2.6, 2.19, 0.14), box(-2.6, -3.2, 0, -2.57, 2.2, 0.14), box(2.57, -3.2, 0, 2.6, 2.2, 0.14)]);
  b.add(STEEL_D, [box(-2.6, 2.12, 2.55, 2.6, 2.19, 2.63)]);
  // pipes on the back wall
  b.add(STEEL, [cylAx('x', 0, 2.08, 2.86, 5.2, 0.05), cylAx('x', 0, 2.1, 3.02, 5.2, 0.028)], 'line');
  // a round vault hatch behind the plinth
  const ring = (R: number, r: number, y: number) => { const g = new THREE.TorusGeometry(R, r, 10, 48); g.rotateX(Math.PI / 2); g.translate(-0.55, y, 1.35); return g; };
  b.add(STEEL_D, [ring(0.66, 0.065, 2.15), ring(0.4, 0.028, 2.14)], 'line');
  const disc = new THREE.CylinderGeometry(0.62, 0.62, 0.04, 40); disc.translate(-0.55, 2.19, 1.35); b.add({lit: '#46566D', shade: '#374558'}, disc);
  const bolts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; bolts.push(sphere(-0.55 + Math.cos(a) * 0.53, 2.15, 1.35 + Math.sin(a) * 0.53, 0.026, 1, 1, 1, 8)); }
  b.add(STEEL, bolts, 'line');
  b.add(STEEL, [box(-0.82, 2.1, 1.33, -0.28, 2.14, 1.37), box(-0.57, 2.1, 1.08, -0.53, 2.14, 1.62)], 'line');
  // a control cabinet with little lamps on the right
  b.add(STEEL_D, box(1.0, 1.85, 0, 1.65, 2.18, 1.25));
  b.add(DARK, [box(1.08, 1.83, 0.78, 1.57, 1.85, 1.14)]);
  const lamps: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 4; i++) lamps.push(sphere(1.16 + i * 0.11, 1.82, 0.62, 0.025, 1, 1, 1, 8));
  b.add({lit: '#8FD0E8', emissive: true}, lamps, 'line');
  // ceiling strip lights and the hoist rail
  const strip: THREE.BufferGeometry[] = [], hous: THREE.BufferGeometry[] = [];
  for (const x of [-1.6, 0, 1.6]) { strip.push(box(x - 0.32, 1.98, 3.3, x + 0.32, 2.03, 3.36)); hous.push(box(x - 0.36, 2.02, 3.27, x + 0.36, 2.16, 3.41)); }
  b.add({lit: '#E8F6FF', emissive: true}, strip, 'line'); b.add(STEEL_D, hous);
  b.add(STEEL, [box(-2.6, -0.06, 3.32, 2.6, 0.06, 3.4), box(-2.6, -0.09, 3.4, 2.6, 0.09, 3.43)]);
  b.build(W);
  // hazard ring on the floor round the plinth
  const n = 28;
  for (let i = 0; i < n; i++) { const g = new THREE.RingGeometry(0.64, 0.74, 4, 1, (i / n) * Math.PI * 2, (Math.PI * 2) / n + 0.001); g.translate(0, 0, 0.009);
    mesh(W, g, {lit: i % 2 ? '#C9CED6' : '#1D2533', emissive: false}, 'occlude'); }
  // stencil on the back wall
  sign(W, text(1024, 256, (g, w) => { g.clearRect(0, 0, w, 256); g.fillStyle = '#93A6C2'; g.font = '700 118px "Space Grotesk", sans-serif'; g.textAlign = 'center'; g.fillText('CONTAINMENT', w / 2, 120); g.font = '700 96px "Space Grotesk", sans-serif'; g.fillText('LEVEL B-7', w / 2, 232); }), 1.55, 2.135, 2.3, 0.9, 0.225);
}

function plinth(W: THREE.Object3D) {
  const b = new Batch();
  b.add(STEEL, cylZ(0, 0, 0.08, TOP - 0.06, 0.4, 0.4, 40), 'line');
  b.add(STEEL_D, [cylZ(0, 0, 0, 0.08, 0.52, 0.5, 40), cylZ(0, 0, 0.5, 0.56, 0.415, 0.415, 40)], 'line');
  b.add(STEEL_L, cylZ(0, 0, TOP - 0.06, TOP, 0.5, 0.5, 48), 'line');
  const rivets: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; rivets.push(sphere(Math.cos(a) * 0.405, Math.sin(a) * 0.405, 0.72, 0.016, 1, 1, 1, 8)); }
  b.add(STEEL_D, rivets, 'line');
  b.build(W); ao(W, 0, 0, 0.012, 0.7, 0.62, 0.4);
}

// ------------------------------------------------------------------ prisons (each built round the plinth axis, z = plinth top)
export function makeJar(parent: THREE.Object3D) {
  const root = group(parent), tilt = group(root, 0, 0, TOP);
  // base: a steel disc; the hole is a dark ring let into it, with a lime rim once something has melted through
  mesh(tilt, cylZ(0, 0, 0, 0.03, 0.195, 0.19, 40), STEEL, 'line');
  const hole = group(tilt, 0, -0.165, 0.0);
  // flattened to sit inside the 3 cm base, so it never reads as a loose disc when the jar is lifted
  const flat = (g: THREE.BufferGeometry, y: number) => g.scale(1, 0.26, 1).rotateX(Math.PI / 2).translate(0, y, 0.015);
  mesh(hole, flat(new THREE.CircleGeometry(0.045, 24), -0.034), {lit: INK, emissive: true, side: THREE.DoubleSide}, 'occlude');
  mesh(hole, flat(new THREE.TorusGeometry(0.047, 0.008, 8, 28), -0.035), {lit: '#9BE22D', emissive: true}, 'line');
  const wall = new THREE.CylinderGeometry(0.18, 0.18, 0.5, 48, 1, true); wall.rotateX(Math.PI / 2); wall.translate(0, 0, 0.28); glass(tilt, wall, '#BFE0F5', 0.1);
  for (const [z, r] of [[0.53, 0.183], [0.55, 0.168]] as const) mesh(tilt, torus(r, 0.007, z), STEEL_L, 'line');
  for (const x of [-0.181, 0.181]) mesh(tilt, cylZ(x, 0, 0.03, 0.53, 0.0045, 0.0045, 6), {lit: '#D5ECF8', shade: '#A9CBE0'}, 'line');
  const shine = new THREE.CylinderGeometry(0.1815, 0.1815, 0.4, 6, 1, true, -0.62, 0.11); shine.rotateX(Math.PI / 2); shine.rotateZ(0); shine.translate(0, 0, 0.29);
  glass(tilt, shine, '#FFFFFF', 0.5, 6);
  // the lid
  const lid = group(tilt, 0, 0, 0.55);
  mesh(lid, cylZ(0, 0, 0, 0.055, 0.185, 0.185, 40), STEEL, 'line');
  mesh(lid, cylZ(0, 0, 0.055, 0.075, 0.12, 0.11, 32), STEEL_L, 'line');
  const ribs: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; ribs.push(rbox(Math.cos(a) * 0.186, Math.sin(a) * 0.186, 0.028, 0.012, 0.022, 0.048, a)); }
  mesh(lid, mergeG(ribs), STEEL_D);
  mesh(lid, rbox(0.06, 0, 0.082, 0.07, 0.022, 0.016), STEEL_D);
  // tape: a helix, three turns outside the glass
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 180; i++) { const u = i / 180, a = u * Math.PI * 6 - Math.PI / 2; pts.push(new THREE.Vector3(Math.cos(a) * 0.193, Math.sin(a) * 0.193, 0.44 + 0.13 * u)); }
  const tape = mesh(tilt, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 260, 0.022, 6), {lit: '#D7DCE2', shade: '#A9B0BA', side: THREE.DoubleSide}, 'line');
  return {root, tilt, lid, tape, hole, tapeCount: tape.geometry.index!.count};
}
function mergeG(gs: THREE.BufferGeometry[]) {
  const b = new Batch(); b.add(STEEL, gs); const g = new THREE.Group(); const [m] = b.build(g); return m.geometry;
}

export function makeBox(parent: THREE.Object3D) {
  const root = group(parent), g = group(root, 0, 0, TOP);
  const s = 0.25, h = 0.46, b = new Batch();
  b.add(STEEL, [box(-s, s - 0.025, 0, s, s, h), box(-s, -s, 0, -s + 0.025, s, h), box(s - 0.025, -s, 0, s, s, h), box(-s, -s, 0, s, -s + 0.025, h), box(-s, -s, 0, s, s, 0.02)]);
  b.add(STEEL_D, [box(-s - 0.008, -s - 0.008, 0, s + 0.008, -s, 0.035), box(-s - 0.008, -s - 0.008, h - 0.035, s + 0.008, -s, h), box(-s - 0.008, -s - 0.008, 0, -s + 0.03, -s, h), box(s - 0.03, -s - 0.008, 0, s + 0.008, -s, h)]);
  const rv: THREE.BufferGeometry[] = [];
  for (const x of [-0.205, 0.205]) for (const z of [0.06, 0.4]) rv.push(sphere(x, -s - 0.01, z, 0.016, 1, 0.7, 1, 8));
  b.add(STEEL_L, rv, 'line');
  b.build(g);
  // the keyhole (x 0.12, z 0.25 above the plinth)
  const plate = new THREE.CylinderGeometry(0.062, 0.062, 0.014, 32); plate.translate(0.12, -s - 0.012, 0.25); mesh(g, plate, STEEL_L, 'line');
  const kc = new THREE.CylinderGeometry(0.022, 0.022, 0.004, 20); kc.translate(0.12, -s - 0.021, 0.263); mesh(g, kc, {lit: INK, emissive: true}, 'line');
  mesh(g, box(0.109, -s - 0.022, 0.215, 0.131, -s - 0.019, 0.26), {lit: INK, emissive: true}, 'occlude');
  const lid = group(g, 0, s, h);
  mesh(lid, box(-s - 0.008, -2 * s - 0.008, 0, s + 0.008, 0.008, 0.04), STEEL_L);
  const seam: THREE.Mesh = mesh(g, box(-s, -s - 0.014, h - 0.004, s, -s - 0.009, h + 0.006), {lit: '#FFB05A', emissive: true}, 'occlude');
  return {root, lid, seam};
}

export function makeTank(parent: THREE.Object3D) {
  const root = group(parent), g = group(root, 0, 0, TOP);
  const s = 0.3, h = 0.75, b = new Batch();
  b.add(STEEL_D, [box(-s - 0.02, -s - 0.02, 0, s + 0.02, s + 0.02, 0.03)]);
  const fr: THREE.BufferGeometry[] = [];
  for (const x of [-s, s]) for (const y of [-s, s]) fr.push(box(x - 0.012, y - 0.012, 0.03, x + 0.012, y + 0.012, h));
  for (const z of [h - 0.012]) { for (const y of [-s, s]) fr.push(box(-s, y - 0.012, z - 0.012, s, y + 0.012, z + 0.012)); for (const x of [-s, s]) fr.push(box(x - 0.012, -s, z - 0.012, x + 0.012, s, z + 0.012)); }
  b.add(STEEL, fr, 'line');
  b.build(g);
  glass(g, box(-s, -s, 0.03, s, s, h), '#BFE0F5', 0.07);
  glass(g, box(-s + 0.05, -s - 0.003, 0.1, -s + 0.085, -s - 0.002, h - 0.08), '#FFFFFF', 0.45, 6);
  const wg = new THREE.BoxGeometry(2 * s - 0.03, 2 * s - 0.03, 1); wg.translate(0, 0, 0.5);
  const water = glass(g, wg, '#4FA8E0', 0.3, 4); water.position.z = 0.032;
  const sg = new THREE.PlaneGeometry(2 * s - 0.03, 2 * s - 0.03, 12, 12);
  const surf = glass(g, sg, '#CFF2FF', 0.38, 4);
  const lid = group(g, 0, s, h + 0.012);
  mesh(lid, box(-s - 0.02, -2 * s - 0.02, 0, s + 0.02, 0.02, 0.045), STEEL);
  const bolts = [[-0.23, -0.07], [0.23, -0.07], [-0.23, -0.53], [0.23, -0.53]].map(([x, y]) => { const bg = group(lid, x, y, 0.045);
    mesh(bg, cylZ(0, 0, 0, 0.045, 0.028, 0.028, 6), STEEL_L, 'line'); return bg; });
  const straw = mesh(g, cylZ(0, 0, 0, 1, 0.012, 0.012, 10), {lit: '#F4F1E8', shade: '#C9C4B4'}, 'line');
  const bubble = glass(g, new THREE.SphereGeometry(1, 20, 14), '#EAFBFF', 0.55, 8);
  return {root, water, surf, lid, bolts, straw, bubble};
}

export function makeRing(parent: THREE.Object3D) {
  const root = group(parent), g = group(root, 0, 0, TOP);
  const R = 0.34;
  mesh(g, torus(R, 0.04, 0.032), STEEL_D, 'line'); mesh(g, torus(R, 0.032, 0.72), STEEL_D, 'line');
  const emit: [number, number][] = [];
  for (let i = 0; i < 6; i++) { const a = -Math.PI / 2 - 0.52 + (i / 6) * Math.PI * 2; emit.push([Math.cos(a) * R, Math.sin(a) * R]); }
  for (const [x, y] of emit) { mesh(g, cylZ(x, y, 0.03, 0.09, 0.033, 0.026, 12), STEEL_L, 'line'); mesh(g, cylZ(x, y, 0.66, 0.72, 0.026, 0.033, 12), STEEL_L, 'line'); }
  mesh(g, cylZ(-R, 0, 0.03, 0.72, 0.012, 0.012, 8), STEEL_D, 'line'); mesh(g, cylZ(R, 0, 0.03, 0.72, 0.012, 0.012, 8), STEEL_D, 'line');
  const beams = emit.map(([x, y]) => {
    const bg = group(g, x, y, 0.09);
    mesh(bg, cylZ(0, 0, 0, 0.57, 0.009, 0.009, 8), {lit: '#FF4B4B', emissive: true}, 'occlude');
    glass(bg, cylZ(0, 0, 0, 0.57, 0.026, 0.026, 10), '#FF4B4B', 0.3, 6);
    return bg;
  });
  return {root, beams};
}

export function makeFreezer(parent: THREE.Object3D) {
  const root = group(parent), g = group(root, 0, 0, TOP);
  const s = 0.275, h = 0.8, b = new Batch(), white = {lit: '#C7CFD9', shade: '#8F99A6'};
  b.add(white, [box(-s, s - 0.05, 0, s, s, h), box(-s, -s, 0, -s + 0.05, s, h), box(s - 0.05, -s, 0, s, s, h), box(-s, -s, 0, s, s, 0.05), box(-s, -s, h - 0.12, s, s, h)]);
  b.add({lit: '#A9D8F0', shade: '#86BEDC'}, box(-s + 0.05, s - 0.06, 0.05, s - 0.05, s - 0.05, h - 0.12));
  b.add(STEEL_D, [box(-s + 0.04, -s - 0.012, h - 0.1, s - 0.04, -s, h - 0.03)]);
  b.build(g);
  mesh(g, sphere(0.17, -s - 0.016, h - 0.065, 0.016), {lit: '#8FD0E8', emissive: true}, 'line');
  const door = group(g, -s, -s - 0.012, 0);
  const dw = 2 * s, d = new Batch();
  d.add(white, [box(0, -0.04, 0.02, dw, 0, 0.16), box(0, -0.04, 0.52, dw, 0, h - 0.13), box(0, -0.04, 0.16, 0.09, 0, 0.52), box(dw - 0.09, -0.04, 0.16, dw, 0, 0.52)]);
  d.add(STEEL_D, [box(dw - 0.065, -0.075, 0.24, dw - 0.035, -0.04, 0.46)]);
  d.build(door);
  glass(door, box(0.09, -0.022, 0.16, dw - 0.09, -0.018, 0.52), '#BFE8FF', 0.16);
  // frost: grows from the corners in
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 256; const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.NoColorSpace;
  const fg = new THREE.PlaneGeometry(dw - 0.18, 0.36); fg.rotateX(Math.PI / 2);
  const fm = new THREE.Mesh(fg, new THREE.ShaderMaterial({transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: {uK: {value: 0}},
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uK; varying vec2 vUv;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){ vec2 c = min(vUv, 1.0 - vUv); float d = length(c * vec2(1.0, 1.0)); float n = h(floor(vUv * 22.0)) * 0.12;
        if (d + n > uK * 0.62) discard; gl_FragColor = vec4(0.93, 0.98, 1.0, 0.62 + 0.25 * step(0.9, h(floor(vUv * 60.0)))); }`}));
  fm.position.set(dw / 2, -0.05, 0.34); fm.userData.ink = 'none'; fm.renderOrder = 7; door.add(fm);
  return {root, door, frost: fm.material as THREE.ShaderMaterial, frostMesh: fm};
}
export function makeRamp(parent: THREE.Object3D) {
  const root = group(parent);
  const [a, b] = RAMP, A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), len = d.length();
  const g = group(root); g.position.copy(A).addScaledVector(d, 0.5); g.position.z -= 0.045;
  g.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), d.normalize());
  mesh(g, box(-0.13, -len / 2, -0.014, 0.13, len / 2, 0.002), STEEL_L);
  for (const x of [-0.135, 0.135]) mesh(g, box(x - 0.008, -len / 2, -0.016, x + 0.008, len / 2, 0.03), STEEL_D);
  return {root};
}

export function makeMagnet(parent: THREE.Object3D) {
  const root = group(parent), g = group(root, 0, 0, TOP);
  const R = 0.38;
  mesh(g, torus(R, 0.055, 0.055), {lit: '#3F78C8', shade: '#2C5590'}, 'line');
  mesh(g, torus(R, 0.055, 0.85), {lit: '#3F78C8', shade: '#2C5590'}, 'line');
  for (const x of [-R, R]) { mesh(g, cylZ(x, 0, 0.055, 0.85, 0.02, 0.02, 10), STEEL, 'line'); for (const z of [0.12, 0.79]) mesh(g, cylZ(x, 0, z - 0.035, z + 0.035, 0.034, 0.034, 10), STEEL_D, 'line'); }
  const coil: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; for (const z of [0.055, 0.85]) coil.push(rbox(Math.cos(a) * R, Math.sin(a) * R, z, 0.13, 0.04, 0.13, a)); }
  mesh(g, mergeG(coil), {lit: '#C98A4B', shade: '#94602F'});
  const glows = [0.12, 0.785].map((z) => glass(g, torus(R - 0.02, 0.03, z), '#7FD8FF', 0.6, 6));
  return {root, glows};
}

export function makeRoom(parent: THREE.Object3D, warm: {mul: THREE.Vector3; add: THREE.Vector3}) {
  const root = group(parent), g = group(root, 0, 0, TOP);
  const own = (m: THREE.Mesh) => { const s = m.material as THREE.ShaderMaterial; s.uniforms.uMul = {value: warm.mul}; s.uniforms.uAdd = {value: warm.add}; return m; };
  const w = 0.475, d = 0.35, h = 0.7;
  own(mesh(g, box(-w, -d, 0, w, d, 0.035), {lit: '#8A5E44', shade: '#684430'}));
  own(mesh(g, box(-w, d - 0.03, 0.035, w, d, h), {lit: '#B9A488', shade: '#8E7C64', pattern: {kind: 3, axis: 1, s: 0.22, c2: '#A8907A', c3: '#9A8470'}}));
  for (const x of [-w, w - 0.03]) own(mesh(g, box(x, -d, 0.035, x + 0.03, d - 0.03, h), {lit: '#A8947A', shade: '#80705C'}));
  own(mesh(g, box(-w - 0.015, -d - 0.015, h, w + 0.015, d + 0.015, h + 0.04), STEEL_D));
  // rug, picture, lamp
  own(mesh(g, box(-0.32, -0.27, 0.035, 0.3, 0.1, 0.042), {lit: '#4E5E7A', shade: '#3A4760'}));
  own(mesh(g, box(0.02, d - 0.045, 0.45, 0.22, d - 0.03, 0.6), {lit: '#2F3C4E', shade: '#222C3A'}));
  own(mesh(g, box(0.038, d - 0.05, 0.468, 0.202, d - 0.045, 0.582), {lit: '#9FD0E8', shade: '#7FB0C8'}, 'line'));
  own(mesh(g, cylZ(0, -0.02, h - 0.075, h, 0.006, 0.006, 6), STEEL_D, 'line'));
  const shade_ = new THREE.CylinderGeometry(0.035, 0.085, 0.075, 20, 1, true); shade_.rotateX(Math.PI / 2); shade_.translate(0, -0.02, h - 0.1);
  own(mesh(g, shade_, {lit: '#F2B24C', shade: '#C98F35', side: THREE.DoubleSide}, 'line'));
  const bulb = mesh(g, sphere(0, -0.02, h - 0.13, 0.03), {lit: '#FFE3A8', emissive: true}, 'line');
  // TV on a stand, left
  const tvg = group(g, -0.33, 0.14, 0.035);
  own(mesh(tvg, box(-0.09, -0.07, 0, 0.09, 0.07, 0.11), {lit: '#6A4A38', shade: '#4E3428'}));
  const tvb = group(tvg, 0, 0, 0.11); tvb.rotation.z = 0.35;
  own(mesh(tvb, box(-0.11, -0.03, 0, 0.11, 0.03, 0.17), {lit: '#2A3140', shade: '#1C222E'}));
  const scr = text(256, 192, (c, W_, H_) => { c.fillStyle = '#8FD0F0'; c.fillRect(0, 0, W_, H_); c.fillStyle = '#F4F8FB'; c.beginPath(); c.arc(70, 60, 26, 0, 7); c.fill();
    c.fillStyle = '#3F78C8'; c.beginPath(); c.moveTo(0, 192); c.lineTo(90, 90); c.lineTo(160, 150); c.lineTo(200, 112); c.lineTo(256, 170); c.lineTo(256, 192); c.fill(); });
  const off = mesh(tvb, box(-0.092, -0.033, 0.02, 0.092, -0.031, 0.15), {lit: '#0E1420', emissive: true}, 'line');
  const on = sign(tvb, scr, 0, -0.035, 0.085, 0.18, 0.126);
  // the sofa (their own, red)
  const sofa = group(g, 0, 0.09, 0.035);
  const sb = (gm: THREE.BufferGeometry) => own(mesh(sofa, gm, SOFA));
  sb(box(-0.24, -0.13, 0.02, 0.24, 0.11, 0.09)); sb(box(-0.24, 0.09, 0.09, 0.24, 0.17, 0.3));
  sb(box(-0.29, -0.14, 0.02, -0.22, 0.17, 0.17)); sb(box(0.22, -0.14, 0.02, 0.29, 0.17, 0.17));
  const cush = own(mesh(sofa, box(-0.21, -0.12, 0.09, 0.21, 0.09, 0.15), {lit: '#D65A4E', shade: '#A83C34'}));
  for (const x of [-0.25, 0.25]) for (const y of [-0.11, 0.13]) own(mesh(sofa, box(x - 0.015, y - 0.015, 0, x + 0.015, y + 0.015, 0.02), DARK));
  const remote = group(g); own(mesh(remote, box(-0.02, -0.014, -0.05, 0.02, 0.014, 0.05), DARK, 'line')); own(mesh(remote, sphere(0, -0.016, 0.025, 0.009), {lit: '#C8463C', emissive: true}, 'line'));
  // the front door: a glass door hinged on the left, the lock knob on the inside near the right
  const door = group(g, -w, -d - 0.012, 0.035);
  const dw = 2 * w, fr = new Batch();
  fr.add(STEEL, [box(0, -0.012, 0, dw, 0.012, 0.035), box(0, -0.012, h - 0.07, dw, 0.012, h - 0.035), box(0, -0.012, 0.035, 0.03, 0.012, h - 0.07), box(dw - 0.03, -0.012, 0.035, dw, 0.012, h - 0.07)]);
  fr.build(door);
  glass(door, box(0.03, -0.003, 0.035, dw - 0.03, 0.003, h - 0.07), '#CFE8FF', 0.08);
  glass(door, box(0.1, -0.006, 0.1, 0.125, -0.004, h - 0.16), '#FFFFFF', 0.35, 6);
  const lock = group(door, dw - 0.09, 0, 0.27);
  const lp = new THREE.CylinderGeometry(0.042, 0.042, 0.03, 20); mesh(lock, lp, STEEL_L, 'line');
  mesh(lock, box(-0.008, -0.03, -0.034, 0.008, 0.03, 0.034), DARK, 'line');
  return {root, sofa, cush, remote, door, lock, on, off, bulb};
}

/** the wreck shelf along the left wall, with a number plate per bay */
function shelf(W: THREE.Object3D) {
  const b = new Batch();
  b.add(STEEL, [box(-2.57, -1.78, 0.5, -1.96, 1.78, 0.55)]);
  b.add(STEEL_D, [box(-1.975, -1.78, 0.47, -1.955, 1.78, 0.5)]);
  for (const y of [-1.75, -1.05, -0.35, 0.35, 1.05, 1.75]) b.add(STEEL_D, [box(-2.02, y - 0.02, 0, -1.98, y + 0.02, 0.5), box(-2.55, y - 0.02, 0, -2.51, y + 0.02, 0.5)]);
  b.build(W);
  BAYS.forEach((y, i) => {
    sign(W, text(256, 128, (c) => { c.fillStyle = '#C9D2DC'; c.fillRect(0, 0, 256, 128); c.fillStyle = INK; c.font = '700 86px "Space Grotesk", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('0' + (i + 1), 128, 70); }),
      -2.562, y, 1.68, 0.24, 0.12, Math.PI / 2);
    ao(W, -2.25, y, 0.556, 0.28, 0.3, 0.32);
  });
}
/** the five wrecks, standing in their bays */
export function wrecks(W: THREE.Object3D) {
  const place = (i: number) => group(W, -2.24, BAYS[i], 0.55);
  const lift = (o: THREE.Object3D) => { o.position.z = -TOP; };
  // 1 holed jar (lid beside it)
  const w0 = place(0), j = makeJar(w0); lift(j.root); j.tape.geometry.setDrawRange(0, j.tapeCount); j.hole.scale.setScalar(1.3); j.hole.position.y = -0.165; j.root.rotation.z = 0; j.tilt.rotation.z = Math.PI / 2;
  // 2 open steel box
  const w1 = place(1), bx = makeBox(w1); lift(bx.root); w1.rotation.z = Math.PI / 2; w1.scale.setScalar(0.85); bx.lid.rotation.x = -1.9; bx.seam.visible = false;
  // 3 empty tank
  const w2 = place(2), t = makeTank(w2); lift(t.root); w2.rotation.z = Math.PI / 2; w2.scale.setScalar(0.78); t.water.visible = t.surf.visible = t.straw.visible = t.bubble.visible = false; t.lid.rotation.x = -0.9;
  // 4 unplugged laser ring
  const w3 = place(3), r = makeRing(w3); lift(r.root); w3.rotation.z = Math.PI / 2; w3.scale.setScalar(0.72); r.beams.forEach((m) => { m.visible = false; });
  const cord = new THREE.CatmullRomCurve3([new THREE.Vector3(0.1, -0.33, 0.04), new THREE.Vector3(0.2, -0.42, 0.015), new THREE.Vector3(0.33, -0.3, 0.015), new THREE.Vector3(0.36, -0.36, 0.015)]);
  mesh(w3, new THREE.TubeGeometry(cord, 24, 0.012, 6), {lit: '#FF4B4B', shade: '#B8343A'}, 'line');
  // 5 open freezer
  const w4 = place(4), f = makeFreezer(w4); lift(f.root); w4.rotation.z = Math.PI / 2; w4.scale.setScalar(0.72); f.door.rotation.z = -1.9; f.frostMesh.visible = false;
  // the tick stamps, in front of each wreck (facing +x)
  const tickTex = text(256, 256, (c) => { c.clearRect(0, 0, 256, 256); c.beginPath(); c.arc(128, 128, 112, 0, 7); c.fillStyle = '#F4F8FB'; c.fill(); c.lineWidth = 16; c.strokeStyle = INK; c.stroke();
    c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); c.moveTo(66, 132); c.lineTo(112, 180); c.lineTo(196, 82); c.strokeStyle = INK; c.lineWidth = 52; c.stroke(); c.strokeStyle = '#E2463C'; c.lineWidth = 28; c.stroke(); });
  const ticks = BAYS.map((y) => sign(W, tickTex, -1.86, y + 0.17, 1.28, 0.17, 0.17, Math.PI / 2));
  const pools = BAYS.map((y) => { const g = new THREE.CircleGeometry(0.3, 32); g.translate(-2.24, y, 0.558); return glass(W, g, '#E8F6FF', 0.32, 3); });
  return {w: [w0, w1, w2, w3, w4], ticks, pools};
}

// ------------------------------------------------------------------ counter board on its swing arm
export function makeCounter(W: THREE.Object3D) {
  const root = group(W);
  mesh(root, box(-0.19, -0.014, -0.125, 0.19, 0.022, 0.125), STEEL_D, 'line');
  mesh(root, cylZ(0.0, 0.02, 0.12, 3.0, 0.011, 0.011, 8), STEEL_D, 'line');
  const cv = document.createElement('canvas'); cv.width = 720; cv.height = 460; const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.NoColorSpace; tex.anisotropy = 8;
  const face = sign(root, tex, 0, -0.017, 0, 0.355, 0.227);
  let key = '';
  const draw = (n: number, flip: number) => {
    const k = `${n}|${flip.toFixed(2)}`; if (k === key) return; key = k;
    const c = cv.getContext('2d')!;
    c.fillStyle = '#141B28'; c.fillRect(0, 0, 720, 460); c.lineWidth = 14; c.strokeStyle = '#C9D2DC'; c.strokeRect(10, 10, 700, 440);
    c.fillStyle = '#F4F8FB'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '700 54px "Space Grotesk", sans-serif';
    c.fillText('DAYS WITHOUT', 360, 62); c.fillText('ESCAPE', 360, 122);
    c.fillStyle = '#26324A'; c.fillRect(250, 165, 220, 262);
    c.save(); c.translate(360, 300); c.scale(1, Math.max(0.05, flip)); c.fillStyle = n ? '#F4F8FB' : '#FF6B5B'; c.font = '700 260px "Space Grotesk", sans-serif'; c.fillText(String(n), 0, 8); c.restore();
    c.fillStyle = '#141B28'; c.fillRect(250, 293, 220, 6);
    tex.needsUpdate = true;
  };
  return {root, draw, face};
}

export function buildLab(W: THREE.Object3D) { shell(W); plinth(W); shelf(W); }
