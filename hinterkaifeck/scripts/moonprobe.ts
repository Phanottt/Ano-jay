import * as THREE from 'three';
import {applyCam} from '../src/hk/camera';
import {camAt} from '../src/hk/story';
const W = 1080, H = 1920, az = Number(process.argv[2] ?? 257) * Math.PI / 180, el = Number(process.argv[3] ?? 10.5) * Math.PI / 180;
const cam = new THREE.PerspectiveCamera(50, W / H, 0.3, 7000);
const dir = new THREE.Vector3(Math.cos(az) * Math.cos(el), Math.sin(el), -Math.sin(az) * Math.cos(el));
for (const t of [0, 1, 2, 2.3, 2.8, 3.3, 3.8, 4.3, 4.8, 5.3, 5.6, 44, 46, 48, 50, 51.5]) {
  applyCam(cam, camAt(t));
  const q = cam.position.clone().add(dir.clone().multiplyScalar(1000)).project(cam);
  const r = Math.tan(0.03) / Math.tan(cam.fov * Math.PI / 360) * H / 2;
  console.log(t.toFixed(1), 'moon x', ((q.x + 1) * W / 2).toFixed(0), 'y', ((1 - q.y) * H / 2).toFixed(0), 'r', r.toFixed(0), q.z < 1 ? '' : 'behind');
}
