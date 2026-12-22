// The people test (off unless the film is rendered with --people=1): drivers who leave their cars and run towards us, between the lanes, from the first explosion on.
import * as THREE from 'three';
import * as G from '../engine/glsl.js';
import { Transforms } from '../engine/stage.js';
import { rng } from './bridge.js';
import { CONTACT, ease } from '../film/timeline.js';
import { deckY, arrive, footDist, releaseAt } from '../shared/deck.js';
import { MISSILES } from '../film/strike.js';
const COATS = [[0.30, 0.02, 0.02], [0.02, 0.05, 0.16], [0.05, 0.055, 0.06], [0.22, 0.17, 0.10], [0.05, 0.09, 0.05], [0.42, 0.40, 0.36], [0.34, 0.20, 0.02], [0.10, 0.03, 0.09], [0.015, 0.017, 0.02], [0.10, 0.16, 0.22]];
export const START = MISSILES[0].t1 + 0.12;
export function crowd() { // where each one starts, when, how fast
  const R = rng(77), L = []; for (const x of [-3.62, 3.62, -7.2, 7.2]) for (let z = -15 - 4 * R(); z > -92; z -= 5.5 + 7.5 * R()) L.push({ x: x + (R() - 0.5) * 0.35, z, t0: START + R() * 2.6 + (z < -45 ? 0 : 0.3), v: 3.1 + 1.1 * R(), size: 0.98 + 0.12 * R(), sex: R() < 0.55 ? 0 : 1, coat: COATS[Math.floor(R() * COATS.length)], legs: R(), skin: R(), ph: R() });
  for (let z = -12, k = 0; z > -95; z -= 3.2 + 3.6 * R(), k++) L.push({ x: (k % 2 ? 0.62 : -0.52) + (R() - 0.5) * 0.25, z, t0: START + R() * 1.1, v: 3.3 + 0.9 * R(), size: 0.98 + 0.12 * R(), sex: R() < 0.55 ? 0 : 1, coat: COATS[Math.floor(R() * COATS.length)], legs: R(), skin: R(), ph: R(), mid: true }); return L;      // down the middle, on the yellow lines
}
export async function people(stage, base) {
  const M = await (await fetch(base + 'models/people.json')).json(), buf = await (await fetch(base + 'models/people.bin')).arrayBuffer(), all = crowd(), groups = M.bodies.map((B, k) => {
    const who = all.filter((p) => p.sex === k), xf = new Transforms(who.length), h = M.frames * 2, W = 2048, rows = Math.ceil(B.verts / W), src = new Uint16Array(buf, B.at, B.verts * 4 * h), d = new Uint16Array(W * rows * h * 4); for (let f = 0; f < h; f++) d.set(src.subarray(f * B.verts * 4, (f + 1) * B.verts * 4), f * rows * W * 4);
    const tex = new THREE.DataTexture(d, W, rows * h, THREE.RGBAFormat, THREE.HalfFloatType); tex.minFilter = tex.magFilter = THREE.NearestFilter; tex.needsUpdate = true;
    const g = new THREE.BufferGeometry(), id = Float32Array.from({ length: B.verts * 2 }, (_, i) => (i % 2 ? 0 : i / 2)); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(B.verts * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(B.verts * 3), 3)); g.setAttribute('aUv', new THREE.BufferAttribute(new Float32Array(B.verts * 2), 2)); g.setAttribute('aInfo', new THREE.BufferAttribute(id, 2)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(buf, B.index, B.tris * 3), 1));
    const item = stage.add({ geometry: g, vert: G.VERT_PEOPLE, frag: G.FRAG_PEOPLE, xf, instances: who.length, uniforms: { uRun: { value: tex }, uRunSize: { value: new THREE.Vector2(rows, M.frames) } } }); return { who, xf, item }; });
  return (t) => groups.forEach(({ who, xf, item }) => { item.show(t > START && t < 26); if (t <= START || t >= 26) return; who.forEach((p, i) => {
    const s = t - p.t0, go = Math.max(0, s - 0.25), run = p.v * (go < 0.7 ? (go * go) / 1.4 : go - 0.35), z = p.z + run, x = p.x + (p.mid ? 0.05 : 0.12) * Math.sin(run * 0.5 + p.ph * 6) + (p.mid ? Math.sign(p.x) * 0.22 * ease(-5, -1.5, z) : 0), hit = t > CONTACT && footDist(x, p.z + p.v * (CONTACT - p.t0)) < 7, free = releaseAt(x, z), fall = t > free ? 4.9 * (t - free) ** 2 : 0, up = 1 - ease(0, 0.45, s), hop = t - arrive(x, z), stumble = hop > 0 ? 0.25 * Math.exp(-hop * 2.5) * Math.sin(Math.min(hop * 9, 3.1)) : 0;
    const off = s <= 0 || hit || z > 3 || fall > 40, lean = 0.05 * Math.sin(p.ph * 20) + stumble, q = new THREE.Quaternion().setFromEuler(new THREE.Euler(lean, 0.06 * Math.cos(run * 0.5 + p.ph * 6), 0, 'YXZ'));
    xf.set(i, off ? [0, -500, 0] : [x, (t > CONTACT ? deckY(x, z, t) : 0) - 0.95 * up - fall, z], [q.x, q.y, q.z, q.w], p.size); xf.data.set([...p.coat, 0, (run / (M.stride * p.size) + p.ph) % 1, p.skin, p.legs, 0], i * 16 + 8); }); });
}
