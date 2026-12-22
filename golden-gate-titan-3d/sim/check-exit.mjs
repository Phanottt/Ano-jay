// closest distance from the eye to any triangle of the cabin, from the first frame until we are out
import fs from 'node:fs';
const R = new URL('..', import.meta.url).pathname + '/';
const THREE = await import(R + 'node_modules/three/build/three.module.js');
const { camera, drive } = await import(R + 'src/film/timeline.js');
const J = JSON.parse(fs.readFileSync(R + 'public/models/in-cabin.json')), b = fs.readFileSync(R + 'public/models/in-cabin.bin'), v = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + J.verts * 40)), I = new Uint32Array(b.buffer.slice(b.byteOffset + J.verts * 40, b.byteOffset + J.verts * 40 + J.tris * 12));
const T = []; for (let i = 0; i < I.length; i += 3) T.push(new THREE.Triangle(...[0, 1, 2].map((k) => new THREE.Vector3().fromArray(v, I[i + k] * 10))));
// the added door frame, as boxes
const F = [new THREE.Box3(new THREE.Vector3(0.83, 0.02, -0.82), new THREE.Vector3(1.05, 0.36, 0.80))];
let worst = [9, 0], p = new THREE.Vector3(), q = new THREE.Vector3();
for (let f = 0; f < 240; f++) for (const h of [0, 0.5]) { const t = (f + h - 0.25) / 24, c = camera(Math.max(0, t)), d = drive(Math.max(0, t)); p.set(c.eye[0] - (-1.6 + d.x), c.eye[1] - 1.25, c.eye[2] - (4.4 + d.z)); let m = 9; for (const tr of T) { tr.closestPointToPoint(p, q); m = Math.min(m, q.distanceTo(p)); } for (const x of F) m = Math.min(m, x.distanceToPoint(p)); if (m < worst[0]) worst = [m, t]; }
console.log('closest the eye comes to the cabin', worst[0].toFixed(3), 'm at', worst[1].toFixed(2), 's (near plane 0.08)');
let j = [0, 0]; for (const t of [7.3, 8.8, 9.4, 13, 20, 26]) { const a = camera(t - 1e-4), b = camera(t + 1e-4); const s = Math.hypot(...a.eye.map((x, i) => x - b.eye[i])) + Math.abs(a.yaw - b.yaw) + Math.abs(a.pitch - b.pitch) + Math.abs(a.roll - b.roll); if (s > j[0]) j = [s, t]; }
console.log('largest camera step across the joins', j[0].toFixed(4), 'at', j[1]);
