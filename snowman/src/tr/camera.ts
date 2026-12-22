// The camera holds still and makes one eased move per story beat. Positions are in the script's Blender coordinates (X east,
// Y north, Z up): position, look-at point and a lens in mm (36 mm sensor, height-fit). Each move runs position, look-at and
// lens through the same smootherstep curve, so they start and stop together. No whips, no shake, no roll.
import * as THREE from 'three';
import {lerp, smoother} from './math';

type V = [number, number, number];
export type Pose = {p: V; at: V; mm: number};
/** move from the previous pose to `to` between t0 and t1; `via` bows the path (quadratic Bezier) to stay clear of someone.
    t0 == t1 is a change of framing that must be covered by a full-frame effect (the sandstorm). */
export type Move = {t0: number; t1: number; to: Pose; via?: V; row?: number};
export type CamState = {p: THREE.Vector3; yaw: number; pitch: number; fov: number; mm: number};

/** vertical field of view for a focal length, with the 36 mm frame width fitted to the 9:16 frame height */
export const fovOf = (mm: number) => 2 * Math.atan(18 / mm) * 180 / Math.PI;

export function makeCam(start: Pose, moves: Move[]) {
  return (t: number): CamState => {
    let from = start, to = start, u = 0, via: V | undefined;
    for (const m of moves) {
      if (t < m.t0) break;
      from = to; to = m.to; via = m.via; u = m.t1 > m.t0 ? smoother(m.t0, m.t1, t) : 1;
    }
    const at = [0, 1, 2].map((i) => lerp(from.at[i], to.at[i], u));
    const p = [0, 1, 2].map((i) => (via ? lerp(lerp(from.p[i], via[i], u), lerp(via[i], to.p[i], u), u) : lerp(from.p[i], to.p[i], u)));
    const dx = at[0] - p[0], dy = at[1] - p[1], dz = at[2] - p[2], mm = lerp(from.mm, to.mm, u);
    return {p: new THREE.Vector3(p[0], p[1], p[2]), yaw: (Math.atan2(dy, dx) * 180) / Math.PI, pitch: (Math.atan2(dz, Math.hypot(dx, dy)) * 180) / Math.PI, mm, fov: fovOf(mm)};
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
