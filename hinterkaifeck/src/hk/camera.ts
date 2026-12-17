// One continuous camera take. Keys are written in the script's Blender coordinates (X east, Y north, Z up) with a look-at
// point (or an explicit yaw / pitch) and a lens in mm (36 mm sensor width... height-fit: 28 mm outdoors, 35 mm in rooms,
// 50 mm close-ups). Position, yaw, pitch and lens each run through a monotone cubic (no overshoot), so every move eases
// into its stops and the whips stay inside their 16 frames.
import * as THREE from 'three';
import {pchip} from './math';

type V = [number, number, number];
export type Key = {t: number; p: V; at?: V; yaw?: number; pitch?: number; mm: number; stop?: boolean; spin?: 1 | -1};
export type CamState = {p: THREE.Vector3; yaw: number; pitch: number; fov: number; mm: number};

/** vertical field of view for a focal length, with the 36 mm frame width fitted to the 9:16 frame height */
export const fovOf = (mm: number) => 2 * Math.atan(18 / mm) * 180 / Math.PI;

export function makeCam(keys: Key[]) {
  // yaw/pitch from look-at points, yaw unwrapped key to key (spin forces the long way round)
  const yaws: number[] = [], pitches: number[] = [];
  keys.forEach((k, i) => {
    let yaw: number, pitch: number;
    if (k.at) {
      const dx = k.at[0] - k.p[0], dy = k.at[1] - k.p[1], dz = k.at[2] - k.p[2];
      yaw = Math.atan2(dy, dx) * 180 / Math.PI; pitch = Math.atan2(dz, Math.hypot(dx, dy)) * 180 / Math.PI;
    } else { yaw = k.yaw!; pitch = k.pitch!; }
    if (k.yaw !== undefined && k.at) yaw = k.yaw;
    if (k.pitch !== undefined && k.at) pitch = k.pitch;
    if (i > 0) {
      const prev = yaws[i - 1];
      while (yaw - prev > 180) yaw -= 360;
      while (yaw - prev < -180) yaw += 360;
      if (k.spin === 1 && yaw < prev) yaw += 360;
      if (k.spin === -1 && yaw > prev) yaw -= 360;
    }
    yaws.push(yaw); pitches.push(pitch);
  });
  const ts = keys.map((k) => k.t), stop = keys.map((k) => !!k.stop);
  const fx = pchip(ts, keys.map((k) => k.p[0]), stop), fy = pchip(ts, keys.map((k) => k.p[1]), stop), fz = pchip(ts, keys.map((k) => k.p[2]), stop);
  const fyaw = pchip(ts, yaws, stop), fpitch = pchip(ts, pitches, stop), fmm = pchip(ts, keys.map((k) => k.mm), stop);
  return (t: number): CamState => {
    const mm = fmm(t);
    return {p: new THREE.Vector3(fx(t), fy(t), fz(t)), yaw: fyaw(t), pitch: fpitch(t), mm, fov: fovOf(mm)};
  };
}

/** put a three.js camera at a Blender-space camera state */
export function applyCam(cam: THREE.PerspectiveCamera, s: CamState, roll = 0) {
  cam.position.set(s.p.x, s.p.z, -s.p.y);
  const yaw = (s.yaw * Math.PI) / 180, pitch = (s.pitch * Math.PI) / 180;
  // Blender yaw 0 = looking east (+x); three.js camera looks down -z by default. Heading in three: dir = (cos yaw, 0, -sin yaw)
  const dir = new THREE.Vector3(Math.cos(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.sin(yaw) * Math.cos(pitch));
  const target = cam.position.clone().add(dir);
  cam.up.set(Math.sin(roll) * Math.sin(yaw), Math.cos(roll), Math.sin(roll) * Math.cos(yaw));
  cam.lookAt(target);
  cam.fov = s.fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
}
