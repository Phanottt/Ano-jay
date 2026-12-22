// Loads the packed meshes and textures written by assets/*.py
import * as THREE from 'three';
const bitmap = async (url) => createImageBitmap(await (await fetch(url)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
export async function texture(url, { repeat = true } = {}) { const t = new THREE.Texture(await bitmap(url)); t.colorSpace = THREE.NoColorSpace; t.flipY = false; t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; t.generateMipmaps = true; t.needsUpdate = true; return t; }
export async function textureArray(base, key) {
  const { size: S, layers: n } = await (await fetch(`${base}cars.json`)).json(), d = new Uint8Array(S * S * 4 * n), c = new OffscreenCanvas(S, S).getContext('2d', { willReadFrequently: true });
  for (let i = 0; i < n; i++) { c.drawImage(await bitmap(`${base}car${String(i).padStart(2, '0')}-${key}.jpg`), 0, 0); d.set(c.getImageData(0, 0, S, S).data, i * S * S * 4); }
  const t = new THREE.DataArrayTexture(d, S, S, n); t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
export async function model(base, name) {
  const [m, buf] = await Promise.all([fetch(`${base}${name}.json`).then((r) => r.json()), fetch(`${base}${name}.bin`).then((r) => r.arrayBuffer())]), v = new Float32Array(buf, 0, m.verts * m.stride), ib = new THREE.InterleavedBuffer(v, m.stride), g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.InterleavedBufferAttribute(ib, 3, 0)); g.setAttribute('normal', new THREE.InterleavedBufferAttribute(ib, 3, 3)); g.setAttribute('aUv', new THREE.InterleavedBufferAttribute(ib, 2, 6)); g.setAttribute('aInfo', new THREE.InterleavedBufferAttribute(ib, 2, 8)); if (m.stride > 10) ['aP1', 'aN1', 'aP2', 'aN2', 'aP3', 'aN3'].forEach((k, i) => g.setAttribute(k, new THREE.InterleavedBufferAttribute(ib, 3, 10 + 3 * i))); g.setIndex(new THREE.BufferAttribute(new Uint32Array(buf, m.verts * m.stride * 4, m.tris * 3), 1)); return Object.assign(g, { meta: m, raw: v });
}
// keep the triangles whose kind passes, sharing the vertices
export function pick(g, test) { const I = g.index.array, S = g.meta.stride, out = []; for (let i = 0; i < I.length; i += 3) if (test(g.raw[I[i] * S + 8])) out.push(I[i], I[i + 1], I[i + 2]); const h = new THREE.BufferGeometry(); for (const k in g.attributes) h.setAttribute(k, g.attributes[k]); h.setIndex(out); return h; }
// a lighter copy for things a few pixels tall: corners closer than e metres become one
export function coarse(g, e) { const S = g.meta.stride, v = g.raw, map = new Map(), id = new Uint32Array(g.meta.verts); for (let i = 0; i < id.length; i++) { const o = i * S, k = [v[o], v[o + 1], v[o + 2]].map((x) => Math.round(x / e)).join() + `,${Math.round(v[o + 3])},${Math.round(v[o + 4])},${Math.round(v[o + 5])},${v[o + 8]},${v[o + 9]}`; if (!map.has(k)) map.set(k, i); id[i] = map.get(k); }
  const I = g.index.array, out = [], h = new THREE.BufferGeometry(), q = (i) => [0, 1, 2].map((c) => Math.round(v[i * S + c] / e)).join(); for (let i = 0; i < I.length; i += 3) { const a = id[I[i]], b = id[I[i + 1]], c = id[I[i + 2]], A = q(a), B = q(b), C = q(c); if (A !== B && B !== C && A !== C) out.push(a, b, c); } for (const k in g.attributes) h.setAttribute(k, g.attributes[k]); h.setIndex(new THREE.BufferAttribute(new Uint32Array(out), 1)); return Object.assign(h, { meta: g.meta, raw: v }); }
export function canvasTexture(w, h, draw) { const c = new OffscreenCanvas(w, h), x = c.getContext('2d'); x.translate(0, h); x.scale(1, -1); draw(x, w, h); const t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8; t.minFilter = THREE.LinearMipmapLinearFilter; return t; }
// a growing mesh of boxes and tubes
export class Builder {
  constructor() { this.p = []; this.n = []; this.u = []; this.k = []; this.i = []; this.d = []; this.id = -1; }
  quad(P, n, U, k) { const b = this.p.length / 3; P.forEach((p, j) => { this.p.push(...p); this.n.push(...(Array.isArray(n[0]) ? n[j] : n)); this.u.push(...U[j]); this.k.push(...k); this.d.push(this.id); }); this.i.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  // beam from a to b; w along side axis, d across it. uv in metres (across, along); info = [half width, style]
  beam(a, b, w, d, side = [1, 0, 0], style = 0, rivets = true, w2 = w, d2 = d) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), t = B.clone().sub(A), L = t.length(); t.normalize(); const y = new THREE.Vector3(...side).cross(t).normalize(), x = t.clone().cross(y), c = (O, i, j, W, D) => O.clone().addScaledVector(x, (i * W) / 2).addScaledVector(y, (j * D) / 2).toArray(), s = [[1, 1, -1, 1], [-1, 1, -1, -1], [-1, -1, 1, -1], [1, -1, 1, 1]], N = [y, x.clone().negate(), y.clone().negate(), x];
    s.forEach(([i0, j0, i1, j1], f) => { const h = (f % 2 ? d : w) / 2; this.quad([c(A, i0, j0, w, d), c(A, i1, j1, w, d), c(B, i1, j1, w2, d2), c(B, i0, j0, w2, d2)], N[f].toArray(), [[h, 0], [-h, 0], [-h, L], [h, L]], [rivets ? h : 0, style]); });
    for (const [O, sg, W, D] of [[A, -1, w, d], [B, 1, w2, d2]]) this.quad([c(O, 1, 1, W, D), c(O, -1, 1, W, D), c(O, -1, -1, W, D), c(O, 1, -1, W, D)], t.clone().multiplyScalar(sg).toArray(), [[W / 2, D / 2], [-W / 2, D / 2], [-W / 2, -D / 2], [W / 2, -D / 2]], [0, style]);
  }
  tube(P, r, m = 10, style = 1) {
    const V = P.map((p) => new THREE.Vector3(...p)), b = this.p.length / 3; let len = 0;
    V.forEach((v, i) => { const t = V[Math.min(i + 1, V.length - 1)].clone().sub(V[Math.max(i - 1, 0)]).normalize(), a = new THREE.Vector3(Math.abs(t.x) > 0.9 ? 0 : 1, Math.abs(t.x) > 0.9 ? 1 : 0, 0).cross(t).normalize(), c = t.clone().cross(a), R = Array.isArray(r) ? r[i] : r; if (i) len += v.distanceTo(V[i - 1]); for (let j = 0; j <= m; j++) { const w = (j / m) * Math.PI * 2, n = a.clone().multiplyScalar(Math.cos(w)).addScaledVector(c, Math.sin(w)); this.p.push(...v.clone().addScaledVector(n, R).toArray()); this.n.push(...n.toArray()); this.u.push((j / m) * Math.PI * 2 * R, len); this.k.push(0, style); this.d.push(this.id); } });
    for (let i = 0; i + 1 < V.length; i++) for (let j = 0; j < m; j++) { const q = b + i * (m + 1) + j; this.i.push(q, q + 1, q + m + 2, q, q + m + 2, q + m + 1); }
  }
  // split into what stands still and what rides on a piece of deck
  parts() { const all = this.build(), I = this.i, a = [], b = []; for (let i = 0; i < I.length; i += 3) (this.d[I[i]] < 0 ? a : b).push(I[i], I[i + 1], I[i + 2]); all.setAttribute('aId', new THREE.BufferAttribute(new Float32Array(this.d), 1)); return [a, b].map((x) => { const g = new THREE.BufferGeometry(); for (const k in all.attributes) g.setAttribute(k, all.attributes[k]); g.setIndex(x); return g; }); }
  build() { const g = new THREE.BufferGeometry(), A = (n, a, k) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(a), k)); A('position', this.p, 3); A('normal', this.n, 3); A('aUv', this.u, 2); A('aInfo', this.k, 2); g.setIndex(this.i); return g; }
}
