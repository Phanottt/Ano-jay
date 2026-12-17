import * as THREE from 'three';
import {applyCam} from '../src/hk/camera';
import {andreasAt, camAt, nearAt} from '../src/hk/story';
import {groundH} from '../src/hk/world/terrain';
const W = 1080, H = 1920;
const cam = new THREE.PerspectiveCamera(50, W / H, 0.3, 7000);
const B2T = (x: number, y: number, z: number) => new THREE.Vector3(x, z, -y);
const proj = (v: THREE.Vector3) => { const q = v.clone().project(cam); return [(q.x + 1) * W / 2, (1 - q.y) * H / 2]; };
const [a0, a1, st] = process.argv.slice(2).map(Number);
for (let t = a0; t <= a1 + 1e-6; t += st) {
  const a = andreasAt(t), s = camAt(t); cam.near = nearAt(t); applyCam(cam, s);
  const z0 = a.zone === 'out' ? groundH(a.p[0], a.p[1]) : a.p[2];
  const f = proj(B2T(a.p[0], a.p[1], z0)), h = proj(B2T(a.p[0], a.p[1], z0 + 1.72));
  console.log(t.toFixed(2), 'cam', s.p.x.toFixed(2), s.p.y.toFixed(2), s.p.z.toFixed(2), 'yaw', s.yaw.toFixed(1), 'pitch', s.pitch.toFixed(1), 'mm', s.mm.toFixed(0),
    '| A', a.show ? `${a.p.map((v) => v.toFixed(2))} head ${h.map((v) => v.toFixed(0))} feet ${f.map((v) => v.toFixed(0))}` : '-');
}
