// Andreas's sprite view per frame (front/threeq/side/back + flip): prints every change, so one-frame flips stand out.
//   npx tsx scripts/views.ts [from_s] [to_s]
import * as THREE from 'three';
import {viewFor} from '../src/hk/engine';
import {andreasAt, camAt} from '../src/hk/story';
const [a0, a1] = [+(process.argv[2] ?? 0), +(process.argv[3] ?? 52)], F = 60;
let prev = '', since = 0;
for (let n = Math.round(a0 * F); n <= Math.round(a1 * F); n++) {
  const t = n / F, a = andreasAt(t), c = camAt(t);
  const v = a.show ? (a.view ? `${a.view}${a.flip ? '/flip' : ''} (set)` : (() => { const r = viewFor(a.face, a.p, new THREE.Vector3(c.p.x, c.p.y, c.p.z)); return `${r.view}${r.flip ? '/flip' : ''}`; })()) : 'hidden';
  if (v !== prev) { console.log(`${n} ${t.toFixed(3)} s  ${v}${prev && n - since < 6 ? `   <-- previous lasted ${n - since} frames` : ''}`); prev = v; since = n; }
}
