// Where does the camera nearly stop? Screen motion (px per frame at 1080x1920) of points at 3, 10 and 40 m in front of the
// camera, frame to frame; prints spans of at least 0.8 s whose motion stays under the threshold.   npx tsx scripts/holds.ts [px=1.5]
import * as THREE from 'three';
import {applyCam} from '../src/hk/camera';
import {camAt, nearAt} from '../src/hk/story';
const W = 1080, H = 1920, F = 60, TH = +(process.argv[2] ?? 1.5);
const cam = new THREE.PerspectiveCamera(50, W / H, 0.3, 7000), prev = cam.clone();
const mv: number[] = [];
for (let n = 0; n < 3120; n++) {
  applyCam(prev, camAt((n - 1) / F)); prev.near = nearAt(n / F); prev.updateMatrixWorld(); prev.updateProjectionMatrix();
  applyCam(cam, camAt(n / F)); cam.near = nearAt(n / F); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
  let m = 0;
  for (const [x, y, z] of [[0, 0, -3], [0, 0, -10], [0, 0, -40], [1, 1.5, -10], [-1, -1.5, -10]]) {
    const w = new THREE.Vector3(x, y, z).applyMatrix4(cam.matrixWorld);
    const a = w.clone().project(prev), b = w.clone().project(cam);
    m = Math.max(m, Math.hypot((b.x - a.x) * W / 2, (b.y - a.y) * H / 2));
  }
  mv.push(m);
}
if (process.argv[3] === "table") { for (let k = 0; k < 104; k++) { const seg = mv.slice(k * 30, k * 30 + 30); process.stdout.write(`${(k / 2).toFixed(1)}:${(seg.reduce((a, b) => a + b) / 30).toFixed(1)}  `); if (k % 8 === 7) console.log(); } process.exit(0); }
let s = -1;
for (let n = 0; n <= 3120; n++) {
  const slow = n < 3120 && mv[n] < TH;
  if (slow && s < 0) s = n;
  if (!slow && s >= 0) { if (n - s >= 48) { const seg = mv.slice(s, n); console.log(`${(s / F).toFixed(2)}-${(n / F).toFixed(2)} s (${((n - s) / F).toFixed(2)} s)  mean ${(seg.reduce((a, b) => a + b) / seg.length).toFixed(2)} px/frame`); } s = -1; }
}
