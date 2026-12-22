// The one clock: everything is keyed in seconds, so fps is a single setting.
export const FPS = 24, SECONDS = 28, WIDTH = 1280, HEIGHT = 720, SHUTTER = 0.5, CONTACT = 22.4;
export const ease = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
import { keyed } from '../scene/titan.js';
// eye x y z, yaw (right +), pitch (up +), roll: read off the reference
const CAM = [
  [0, [-1.6, 1.25, 4.4, 0, 2.2, 0]], [3, [-1.6, 1.25, 4.4, 0, 2.2, 0]], [7.3, [-1.6, 1.25, 4.4, 0, 2.2, 0]], [9.4, [0, 1.7, 0, 14, -6, 0]], [11, [0, 1.7, 0, -6, 0, 0]], [13.5, [0, 1.7, 0, -4, 0, 0]], [15.5, [0, 1.7, 0, 0, 0, 0]],
  [18, [0, 1.7, 0, 22, 12, -1]], [20, [0, 1.7, 0, 21, 13, -1]], [21.5, [0, 1.7, 0, 9.5, 24, 0]], [22.4, [0, 1.7, 0, 0, 7, 0]], [23.5, [0, 1.7, 0, 0, 6, 0]], [28, [0, 1.7, 0, 0, 6, 0]],
];
export const FOV = 58;
export const inCar = (t) => t < 8.8;
export function camera(t) { const [x, y, z, yaw, pitch, roll] = keyed(CAM, t); return { eye: [x, y, z], yaw, pitch, roll, fov: FOV, near: inCar(t) ? 0.08 : 0.2, focus: 9, aperture: inCar(t) ? 0.003 : 0.010 }; }
