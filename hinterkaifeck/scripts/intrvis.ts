// where is the intruder on screen? prints screen x,y of his head and feet (NDC) and the camera distance.   npx tsx scripts/intrvis.ts t0 t1 [step]
import * as THREE from 'three';
import {applyCam} from '../src/hk/camera';
import {camAt, intruderAt, nearAt} from '../src/hk/story';
const cam = new THREE.PerspectiveCamera(50, 1080 / 1920, 0.3, 7000), F = 60;
const B2T = (x: number, y: number, z: number) => new THREE.Vector3(x, z, -y);
const [a0, a1, st] = [+process.argv[2], +process.argv[3], +(process.argv[4] ?? 6)];
for (let n = Math.round(a0 * F); n <= Math.round(a1 * F); n += st) {
  const t = n / F; applyCam(cam, camAt(t)); cam.near = nearAt(t); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
  const ip = intruderAt(t); if (!ip.show) { console.log(n, t.toFixed(3), 'hidden'); continue; }
  const f = (z: number) => { const q = B2T(ip.x, ip.y, z).project(cam); return `${q.x.toFixed(2)},${q.y.toFixed(2)}${q.z < 1 && Math.abs(q.x) < 1.1 && Math.abs(q.y) < 1.1 ? '*' : ''}`; };
  const d = B2T(ip.x, ip.y, 1.0).distanceTo(cam.position);
  console.log(n, t.toFixed(3), 'x', ip.x.toFixed(2), 'head', f(1.75), 'hip', f(0.9), 'feet', f(0), 'dist', d.toFixed(2));
}
