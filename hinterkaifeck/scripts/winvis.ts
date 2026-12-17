// when is the kitchen window (x 4.5..5.5, y 8, z 0.95..2.25) inside the frame?   npx tsx scripts/winvis.ts t0 t1
import * as THREE from 'three';
import {applyCam} from '../src/hk/camera';
import {camAt, nearAt} from '../src/hk/story';
const cam = new THREE.PerspectiveCamera(50, 1080 / 1920, 0.3, 7000), F = 60;
const B2T = (x: number, y: number, z: number) => new THREE.Vector3(x, z, -y);
const [a0, a1] = [+process.argv[2], +process.argv[3]]; let prev = '';
for (let n = Math.round(a0 * F); n <= Math.round(a1 * F); n++) {
  const t = n / F; applyCam(cam, camAt(t)); cam.near = nearAt(t); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
  const c = camAt(t); const inside = c.p.y < 8;
  let vis = false; const pts: string[] = [];
  for (const [x, z] of [[4.5, 0.95], [5.5, 0.95], [4.5, 2.25], [5.5, 2.25], [5, 1.6]]) {
    const q = B2T(x, 8.0, z).project(cam); const ok = q.z < 1 && Math.abs(q.x) < 1 && Math.abs(q.y) < 1; vis ||= ok;
  }
  const s = `${vis ? 'IN FRAME' : 'out'}${inside ? '' : ' (cam outside)'}`;
  if (s !== prev) { console.log(t.toFixed(3), s); prev = s; }
}
