import '@react-three/fiber';
import React from 'react';
import * as THREE from 'three';

export type V3 = [number, number, number];

// ---------- palette ----------
export const P = {
  ink: '#1E1A33',
  wallL: '#4A4F8F', wallS: '#363A70',
  floorL: '#9A6448', floorS: '#744A36',
  sheetL: '#EDE8FA', sheetS: '#C9C2E3',
  blanket: '#5B6CC9', blanketD: '#4656A8',
  pj: '#4F7BD9', pjD: '#3E62B3', pjStripe: '#F4F8FB',
  skin: '#F0C3A0', skinD: '#D9A27F',
  hair: '#6B4430',
  roosterBody: '#D9692B', roosterComb: '#D93B3B', beak: '#FFC933',
  clockFace: '#F4F8FB', metal: '#B9C2CC', metalD: '#8A94A3',
  moon: '#B9C7FF', yellow: '#FFC933', dawn: '#FFD9A0',
  wood: '#8B5A3E', woodD: '#6A432E', woodDark: '#4A2F20',
  rug: '#8A6FC0', rugD: '#6C55A0',
  jacket: '#2FA59A', navy: '#1B2250',
};

// ---------- helpers ----------
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const sstep = (x: number) => { x = clamp(x); return x * x * (3 - 2 * x); };
export const ramp = (t: number, a: number, b: number) => sstep((t - a) / (b - a));
export const lin = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const lerpV = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
export const hash = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
export const D2R = Math.PI / 180;
// piecewise keyframes with smoothstep between keys. keys: [t, value][]  value number | V3
export function kf(t: number, keys: [number, number][]): number;
export function kf(t: number, keys: [number, V3][]): V3;
export function kf(t: number, keys: any[]): any {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    if (t <= keys[i][0]) {
      const k = sstep((t - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0]));
      const a = keys[i - 1][1], b = keys[i][1];
      return typeof a === 'number' ? lerp(a, b, k) : lerpV(a, b, k);
    }
  }
  return keys[keys.length - 1][1];
}
// linear keyframes (for constant-speed things)
export function kl(t: number, keys: [number, number][]): number {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) if (t <= keys[i][0]) return lerp(keys[i - 1][1], keys[i][1], (t - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0]));
  return keys[keys.length - 1][1];
}
// a hit that decays: 1 at t0 -> 0 after d seconds
export const pulse = (t: number, t0: number, d: number) => (t < t0 || t > t0 + d ? 0 : 1 - (t - t0) / d);
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
export const len = (a: V3) => Math.hypot(a[0], a[1], a[2]);
export const nrm = (a: V3): V3 => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// global dawn blend (0 night .. 1 dawn); set once per frame by the scene
export const G = {dawn: 0};
const WARM = new THREE.Color(P.dawn);
export const T = (hex: string, k = 0.55) => {
  if (G.dawn <= 0) return hex;
  const c = new THREE.Color(hex);
  c.lerp(new THREE.Color('#FFE2B8'), G.dawn * 0.35 * k).multiply(new THREE.Color().setRGB(lerp(1, 1.18, G.dawn), lerp(1, 1.08, G.dawn), lerp(1, 0.9, G.dawn)));
  return '#' + c.getHexString();
};

// ---------- toon material ----------
export const GRAD = (() => {
  const d = new Uint8Array([105, 255]);
  const tx = new THREE.DataTexture(d, 2, 1, THREE.RedFormat);
  tx.minFilter = tx.magFilter = THREE.NearestFilter; tx.needsUpdate = true; return tx;
})();

type Gk = 'box' | 'sph' | 'cyl' | 'cone' | 'tor';
const Geo = ({g}: {g: Gk}) => {
  switch (g) {
    case 'box': return <boxGeometry args={[1, 1, 1]} />;
    case 'cyl': return <cylinderGeometry args={[0.5, 0.5, 1, 20]} />;
    case 'cone': return <coneGeometry args={[0.5, 1, 18]} />;
    case 'tor': return <torusGeometry args={[0.5, 0.12, 8, 24]} />;
    default: return <sphereGeometry args={[0.5, 24, 16]} />;
  }
};

export type PartProps = {
  g?: Gk; s?: V3 | number; p?: V3; r?: V3; c: string; ink?: boolean | string; w?: number; vis?: boolean; unlit?: boolean; op?: number; children?: React.ReactNode;
};
export const Part = ({g = 'sph', s = [1, 1, 1], p = [0, 0, 0], r = [0, 0, 0], c, ink = true, w = 0.022, vis = true, unlit = false, op = 1, children}: PartProps) => {
  if (!vis) return null;
  const sz: V3 = typeof s === 'number' ? [s, s, s] : s;
  const inkc = typeof ink === 'string' ? ink : P.ink;
  return (
    <group position={p} rotation={r}>
      <mesh scale={sz}>
        <Geo g={g} />
        {unlit ? <meshBasicMaterial color={c} transparent={op < 1} opacity={op} /> : <meshToonMaterial color={c} gradientMap={GRAD} transparent={op < 1} opacity={op} />}
      </mesh>
      {ink && g !== 'tor' && (
        <mesh scale={[sz[0] + 2 * w, sz[1] + 2 * w, sz[2] + 2 * w]}>
          <Geo g={g} />
          <meshBasicMaterial color={inkc} side={THREE.BackSide} transparent={op < 1} opacity={op} />
        </mesh>
      )}
      {children}
    </group>
  );
};

// cylinder between two points (with round end caps)
const UP = new THREE.Vector3(0, 1, 0);
export const Bone = ({a, b, r, c, caps = true, w = 0.02}: {a: V3; b: V3; r: number; c: string; caps?: boolean; w?: number}) => {
  const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b);
  const d = vb.clone().sub(va), L = d.length() || 1e-4;
  const q = new THREE.Quaternion().setFromUnitVectors(UP, d.clone().normalize());
  const mid = va.clone().add(vb).multiplyScalar(0.5);
  return (
    <group position={[mid.x, mid.y, mid.z]} quaternion={q}>
      <Part g="cyl" s={[2 * r, L, 2 * r]} c={c} w={w} />
      {caps && <Part g="sph" s={2 * r} p={[0, L / 2, 0]} c={c} w={w} />}
      {caps && <Part g="sph" s={2 * r} p={[0, -L / 2, 0]} c={c} w={w} />}
    </group>
  );
};

// 2-bone IK (stretches if the target is out of reach). returns the joint and the end
export function ik2(A: V3, Tg: V3, l1: number, l2: number, hint: V3, maxStretch = 3): {J: V3; E: V3} {
  const dv = sub(Tg, A); let d = len(dv);
  const reach = l1 + l2;
  let s = 1;
  if (d > reach * 0.985) s = Math.min(maxStretch, d / (reach * 0.985));
  const L1 = l1 * s, L2 = l2 * s;
  d = Math.max(Math.min(d, (L1 + L2) * 0.999), Math.abs(L1 - L2) + 1e-3);
  const dir = nrm(dv);
  const x = (d * d + L1 * L1 - L2 * L2) / (2 * d), y = Math.sqrt(Math.max(L1 * L1 - x * x, 0));
  let h = sub(hint, mul(dir, dot(hint, dir)));
  if (len(h) < 1e-4) h = [0, 1, 0];
  h = nrm(h);
  const J = add(add(A, mul(dir, x)), mul(h, y));
  const E = add(A, mul(dir, Math.min(d, L1 + L2)));
  return {J, E: len(dv) > L1 + L2 ? E : Tg};
}

// world <-> local through an Object3D (pos, rotY, rotX, YXZ)
export function xf(pos: V3, rotY: number, rotX: number, rotZ = 0) {
  const o = new THREE.Object3D(); o.position.set(...pos); o.rotation.order = 'YXZ'; o.rotation.set(rotX, rotY, rotZ); o.updateMatrix(); o.updateMatrixWorld(true);
  return {
    toLocal: (p: V3): V3 => { const v = new THREE.Vector3(...p).applyMatrix4(o.matrix.clone().invert()); return [v.x, v.y, v.z]; },
    toWorld: (p: V3): V3 => { const v = new THREE.Vector3(...p).applyMatrix4(o.matrix); return [v.x, v.y, v.z]; },
  };
}

// flat yellow sound arcs (unlit). ph in 0..1 loops
export const Arcs = ({p = [0, 0, 0] as V3, r = [0, 0, 0] as V3, ph, n = 3, size = 0.3, col = P.yellow, side = 1, op = 1}: {p?: V3; r?: V3; ph: number; n?: number; size?: number; col?: string; side?: number; op?: number}) => (
  <group position={p} rotation={r}>
    {Array.from({length: n}).map((_, i) => {
      const k = (ph + i / n) % 1;
      const rad = size * (0.35 + k * 1.4);
      return (
        <mesh key={i} rotation={[0, 0, side > 0 ? -Math.PI / 4 : Math.PI - Math.PI / 4]}>
          <torusGeometry args={[rad, size * 0.07, 6, 24, Math.PI / 2]} />
          <meshBasicMaterial color={col} transparent opacity={op * (1 - k) * 1.2 > 1 ? 1 : op * (1 - k) * 1.2} />
        </mesh>
      );
    })}
  </group>
);

// soft blob shadow on the floor (flat, offset to the lower right = away from the moon)
export const Blob = ({x, z, rx = 0.4, rz = 0.3, o = 0.28, y = 0.006}: {x: number; z: number; rx?: number; rz?: number; o?: number; y?: number}) => (
  <mesh position={[x + rx * 0.35, y, z + rz * 0.3]} rotation={[-Math.PI / 2, 0, 0]} scale={[rx * 2, rz * 2, 1]}>
    <circleGeometry args={[0.5, 24]} />
    <meshBasicMaterial color="#14102A" transparent opacity={o} />
  </mesh>
);
