import React from 'react';
import {Part, Bone, P, V3, T, G, Blob, D2R, hash} from './lib';
import {Arcs} from './lib';

// ---------- fixed room ----------
export const NIGHT_STAND: V3 = [-1.2, 0.55, -2.6];       // top surface
export const DRESSER_TOP: V3 = [2.2, 0.9, -2.7];
export const BED_PIVOT: V3 = [-0.1, 0, -0.88];

export const Room = ({doorOpen = 0}: {doorOpen?: number}) => (
  <group>
    {/* floor + planks */}
    <Part g="box" c={T(P.floorL)} ink={false} p={[0, -0.05, 0]} s={[6.2, 0.1, 6.2]} />
    {[-2.4, -1.6, -0.8, 0, 0.8, 1.6, 2.4].map((x, i) => <Part key={i} g="box" c={T(P.floorS)} ink={false} p={[x, 0.004, 0]} s={[0.03, 0.008, 6.2]} />)}
    {/* walls */}
    <Part g="box" c={T(P.wallL)} ink={false} p={[0, 1.6, -3.05]} s={[6.2, 3.3, 0.1]} />
    <Part g="box" c={T(P.wallS)} ink={false} p={[-3.05, 1.6, 0]} s={[0.1, 3.3, 6.2]} />
    <Part g="box" c={T(P.wallS)} ink={false} p={[3.05, 1.6, 0]} s={[0.1, 3.3, 6.2]} />
    {/* wall stripes (two flat tone bands) */}
    <Part g="box" c={T('#3F4482')} ink={false} p={[0, 0.5, -2.995]} s={[6.0, 1.0, 0.01]} />
    <Part g="box" c={T('#2A2E5E')} p={[0, 0.06, -2.97]} s={[6.0, 0.12, 0.05]} ink={false} />
    <Part g="box" c={T('#2A2E5E')} p={[-2.97, 0.06, 0]} s={[0.05, 0.12, 6.0]} ink={false} />
    <Part g="box" c={T('#2A2E5E')} p={[2.97, 0.06, 0]} s={[0.05, 0.12, 6.0]} ink={false} />
    {/* window */}
    <group position={[-1.9, 1.8, -2.97]}>
      <Part g="box" c={T('#6A5A8C')} p={[0, 0, 0]} s={[1.3, 1.5, 0.08]} />
      <Part g="box" c={P.navy} ink={false} p={[0, 0, 0.045]} s={[1.1, 1.3, 0.02]} />
      <Part c={P.moon} ink={false} p={[0.2, 0.25, 0.06]} s={[0.34, 0.34, 0.02]} />
      <Part c={P.navy} ink={false} p={[0.32, 0.33, 0.07]} s={[0.26, 0.26, 0.02]} />
      {[[-0.3, -0.3], [-0.35, 0.3], [0.35, -0.4], [-0.1, 0.5]].map((q, i) => <Part key={i} c={P.moon} ink={false} p={[q[0], q[1], 0.06]} s={[0.05, 0.05, 0.01]} />)}
      <Part g="box" c={T('#6A5A8C')} ink={false} p={[0, 0, 0.065]} s={[0.05, 1.3, 0.03]} />
      <Part g="box" c={T('#6A5A8C')} ink={false} p={[0, 0, 0.065]} s={[1.1, 0.05, 0.03]} />
      <Part g="box" c={T('#7C6BA0')} p={[0, -0.8, 0.12]} s={[1.5, 0.07, 0.22]} />
    </group>
    {/* moon shaft on the floor */}
    <mesh position={[-0.9, 0.012, -1.6]} rotation={[-Math.PI / 2, 0, 0.45]}>
      <planeGeometry args={[1.1, 3.4]} /><meshBasicMaterial color="#D6DEFF" transparent opacity={0.17 * (1 - G.dawn)} />
    </mesh>
    {/* wall clock reads 2:00 */}
    <group position={[1.9, 2.45, -2.98]}>
      <Part g="cyl" c={T(P.metal)} s={[0.62, 0.08, 0.62]} r={[Math.PI / 2, 0, 0]} />
      <Part g="cyl" c={P.clockFace} ink={false} unlit s={[0.54, 0.02, 0.54]} p={[0, 0, 0.045]} r={[Math.PI / 2, 0, 0]} />
      {[0, 90, 180, 270].map((a) => <Part key={a} g="box" c={P.ink} ink={false} s={[0.03, 0.07, 0.012]} p={[Math.sin(a * D2R) * 0.22, Math.cos(a * D2R) * 0.22, 0.062]} r={[0, 0, -a * D2R]} />)}
      <group position={[0, 0, 0.07]}>
        <group rotation={[0, 0, -60 * D2R]}><Part g="box" c={P.ink} ink={false} s={[0.04, 0.15, 0.01]} p={[0, 0.07, 0]} /></group>
        <group rotation={[0, 0, 0]}><Part g="box" c={P.ink} ink={false} s={[0.026, 0.23, 0.01]} p={[0, 0.11, 0.006]} /></group>
        <Part c={P.ink} ink={false} s={0.05} />
      </group>
    </group>
    {/* nightstand */}
    <group position={[-1.3, 0, -2.6]}>
      <Part g="box" c={T(P.wood)} p={[0, 0.5, 0]} s={[0.62, 0.1, 0.52]} />
      <Part g="box" c={T(P.woodD)} p={[0, 0.22, 0]} s={[0.56, 0.44, 0.46]} />
      <Part g="box" c={T(P.woodDark)} ink={false} p={[0, 0.3, 0.235]} s={[0.46, 0.16, 0.012]} />
      <Part c={P.metal} ink={false} p={[0, 0.3, 0.255]} s={0.05} />
      <Part g="box" c={T(P.woodDark)} ink={false} p={[0, 0.12, 0.235]} s={[0.46, 0.16, 0.012]} />
      <Part c={P.metal} ink={false} p={[0, 0.12, 0.255]} s={0.05} />
    </group>
    {/* dresser */}
    <group position={[2.2, 0, -2.7]}>
      <Part g="box" c={T(P.wood)} p={[0, 0.88, 0]} s={[1.4, 0.08, 0.6]} />
      <Part g="box" c={T(P.woodD)} p={[0, 0.42, 0]} s={[1.32, 0.84, 0.54]} />
      {[0.65, 0.42, 0.19].map((y, i) => <group key={i}><Part g="box" c={T(P.woodDark)} ink={false} p={[0, y, 0.275]} s={[1.18, 0.18, 0.012]} /><Part c={P.metal} ink={false} p={[0, y, 0.3]} s={0.055} /></group>)}
    </group>
    {/* shelf on the right wall */}
    <Part g="box" c={T(P.wood)} p={[2.82, 1.5, -1.4]} s={[0.36, 0.05, 1.7]} />
    <Part g="box" c={T(P.woodD)} p={[2.96, 1.4, -2.15]} s={[0.1, 0.18, 0.1]} ink={false} />
    <Part g="box" c={T(P.woodD)} p={[2.96, 1.4, -0.65]} s={[0.1, 0.18, 0.1]} ink={false} />
    {/* rug */}
    <Part g="cyl" c={T(P.rug)} p={[-1.5, 0.012, 0.45]} s={[3.0, 0.024, 2.1]} ink={false} />
    <Part g="cyl" c={T(P.rugD)} p={[-1.5, 0.026, 0.45]} s={[2.5, 0.01, 1.65]} ink={false} />
    {/* door in the right wall */}
    <Part g="box" c={T(P.woodDark)} p={[2.985, 1.05, 0.25]} s={[0.04, 2.15, 1.05]} ink={false} />
    <group position={[2.94, 0, 0.7]} rotation={[0, doorOpen * 1.55, 0]}>
      <Part g="box" c={T('#7A4E36')} p={[0, 1.0, -0.45]} s={[0.06, 2.0, 0.9]} />
      <Part c={P.metal} ink={false} p={[-0.05, 1.0, -0.8]} s={0.07} />
    </group>
    {/* blob shadows */}
    <Blob x={-1.3} z={-2.6} rx={0.7} rz={0.6} /><Blob x={2.2} z={-2.7} rx={1.5} rz={0.7} />
  </group>
);

// ---------- laundry pile (origin on the floor) ----------
const LAUNDRY: [V3, V3, string][] = [
  [[0, 0.16, 0], [1.2, 0.34, 0.95], '#E86F9A'], [[0.25, 0.3, 0.1], [0.7, 0.3, 0.6], '#FFFFFF'], [[-0.3, 0.3, -0.1], [0.7, 0.34, 0.6], '#35A8A0'],
  [[0.05, 0.42, -0.2], [0.6, 0.28, 0.5], '#6F7FE0'], [[-0.1, 0.5, 0.15], [0.55, 0.26, 0.45], '#F2A33C'], [[0.38, 0.45, -0.15], [0.45, 0.24, 0.4], '#9B7BE0'],
  [[-0.45, 0.2, 0.3], [0.5, 0.22, 0.4], '#FFFFFF'], [[0.5, 0.18, 0.35], [0.45, 0.2, 0.36], '#35A8A0'],
];
export const Laundry = ({pos}: {pos: V3}) => (
  <group position={pos}>
    {LAUNDRY.map((l, i) => <Part key={i} c={T(l[2])} p={l[0]} s={l[1]} r={[0, i * 0.7, (i % 3 - 1) * 0.12]} />)}
    <Blob x={pos[0] * 0 + 0} z={0} rx={1.1} rz={0.8} y={0.008} />
  </group>
);

// ---------- bed (bed group: origin on the floor at the hinge) ----------
export const Bed = ({tilt = 0, children, pillow = true}: {tilt?: number; children?: React.ReactNode; pillow?: boolean}) => (
  <group position={BED_PIVOT} rotation={[tilt, 0, 0]}>
    {/* local coords: world minus pivot -> head end at z = -2.1 */}
    <Part g="box" c={T('#7A4E36')} p={[0, 0.2, -1.05]} s={[1.5, 0.3, 2.15]} />
    <Part g="box" c={T(P.sheetL)} p={[0, 0.45, -1.05]} s={[1.4, 0.2, 2.0]} />
    <Part g="box" c={T('#7A4E36')} p={[0, 0.7, -2.12]} s={[1.5, 1.35, 0.12]} />
    <Part g="box" c={T('#7A4E36')} p={[0, 0.45, 0.02]} s={[1.5, 0.3, 0.1]} />
    {pillow && <Part c={T(P.sheetL)} p={[-0.15, 0.7, -1.72]} s={[0.78, 0.3, 0.52]} />}
    {[[-0.7, -0.05], [0.7, -0.05], [-0.7, -2.1], [0.7, -2.1]].map((q, i) => <Part key={i} g="cyl" c={T(P.woodDark)} ink={false} p={[q[0], 0.03, q[1]]} s={[0.1, 0.06, 0.1]} />)}
    {children}
  </group>
);
export const Blanket = ({lift = 0}: {lift?: number}) => (
  <group>
    <Part c={T(P.blanket)} p={[0, 0.9 + lift, -0.5]} s={[1.46, 0.5, 1.15]} />
    <Part c={T(P.sheetL)} p={[0, 0.98 + lift, -1.05]} s={[1.44, 0.26, 0.18]} />
  </group>
);

// ---------- machines & props ----------
export const Phone = ({pos, rotY = 0, rotX = 0, ring = 0, ph = 0, glow = 1, scale = 1}: {pos: V3; rotY?: number; rotX?: number; ring?: number; ph?: number; glow?: number; scale?: number}) => (
  <group position={pos} rotation={[rotX, rotY, 0, 'YXZ']} scale={scale}>
    <Part g="box" c="#2A2B55" p={[0, 0, 0]} s={[0.11, 0.2, 0.02]} />
    <Part g="box" c={P.yellow} ink={false} unlit p={[0, 0, 0.012]} s={[0.092, 0.17, 0.004]} op={glow} />
    <Part c={P.ink} ink={false} p={[0, 0.03, 0.016]} s={0.03} />
    {ring > 0 && <><Arcs p={[-0.08, 0.06, 0.04]} ph={ph} size={0.18} side={-1} op={ring} /><Arcs p={[0.08, 0.06, 0.04]} ph={ph} size={0.18} side={1} op={ring} /></>}
  </group>
);

export const Earmuffs = () => (
  <group>
    <mesh><torusGeometry args={[0.31, 0.022, 8, 24, Math.PI]} /><meshToonMaterial color="#FF6F86" /></mesh>
    <Part c="#FF8FA3" p={[-0.31, 0, 0]} s={[0.17, 0.26, 0.26]} />
    <Part c="#FF8FA3" p={[0.31, 0, 0]} s={[0.17, 0.26, 0.26]} />
  </group>
);

const BRASS = '#D9A63A', BRASSD = '#B3822A';
export const Tuba = ({pos, rotY = 0, blast = 0, ph = 0}: {pos: V3; rotY?: number; blast?: number; ph?: number}) => (
  // origin = player's belly; bell points +z, up-tilted
  <group position={pos} rotation={[0, rotY, 0]}>
    <Part g="tor" c={BRASS} s={[0.8, 0.8, 0.8]} p={[0, 0.1, 0.1]} r={[0, Math.PI / 2, 0]} />
    <Part g="cyl" c={BRASSD} s={[0.07, 0.7, 0.07]} p={[0.1, 0.35, 0.3]} />
    <group position={[0, 0.78, 0.38]} rotation={[-0.5 + blast * 0.05, 0, 0]}>
      <Part g="cone" c={BRASS} s={[0.58, 0.55, 0.58]} p={[0, 0.2, 0]} r={[Math.PI, 0, 0]} />
      <Part g="cyl" c={BRASSD} s={[0.62, 0.05, 0.62]} p={[0, 0.48, 0]} />
    </group>
    {blast > 0 && <Arcs p={[0, 1.4, 0.78]} r={[0.3, 0, 0]} ph={ph} size={0.55} side={1} op={blast} n={3} />}
    {blast > 0 && <Arcs p={[0, 1.4, 0.78]} r={[0.3, 0, 0]} ph={ph + 0.15} size={0.55} side={-1} op={blast} n={3} />}
  </group>
);

export const BassDrum = ({pos, rotY = 0, hit = 0}: {pos: V3; rotY?: number; hit?: number}) => (
  <group position={pos} rotation={[0, rotY, 0]} scale={1 + hit * 0.06}>
    <Part g="cyl" c="#B83B3B" s={[0.7, 0.34, 0.7]} p={[0, 0, 0.05]} r={[Math.PI / 2, 0, 0]} />
    <Part g="cyl" c={P.sheetL} ink={false} s={[0.62, 0.02, 0.62]} p={[0, 0, 0.23]} r={[Math.PI / 2, 0, 0]} />
    <Part g="cyl" c={P.yellow} ink={false} s={[0.2, 0.025, 0.2]} p={[0, 0, 0.235]} r={[Math.PI / 2, 0, 0]} />
  </group>
);
export const Cymbal = ({pos = [0, 0, 0] as V3, rotZ = 0, rotX = 0}: {pos?: V3; rotZ?: number; rotX?: number}) => (
  <group position={pos} rotation={[rotX, 0, rotZ]}>
    <Part g="cyl" c={BRASS} s={[0.36, 0.025, 0.36]} p={[0, 0, 0]} />
    <Part c={BRASSD} ink={false} s={[0.1, 0.06, 0.1]} p={[0, 0.02, 0]} />
  </group>
);

export const Winch = ({pos, crank = 0}: {pos: V3; crank?: number}) => (
  <group position={pos}>
    <Part g="box" c={T('#4A2F20')} p={[0, 0.12, 0]} s={[0.5, 0.24, 0.4]} />
    <Part g="cyl" c={P.metal} p={[0, 0.4, 0]} s={[0.22, 0.4, 0.22]} r={[0, 0, Math.PI / 2]} />
    <group position={[0.28, 0.4, 0]} rotation={[crank, 0, 0]}>
      <Part g="cyl" c={P.metalD} p={[0, 0.16, 0]} s={[0.04, 0.32, 0.04]} />
      <Part c={P.yellow} p={[0, 0.34, 0]} s={0.1} />
    </group>
  </group>
);
export const HingeBlock = ({pos}: {pos: V3}) => (
  <group position={pos}>
    <Part g="cyl" c={P.metal} r={[0, 0, Math.PI / 2]} p={[0, 0.06, 0]} s={[0.12, 1.6, 0.12]} />
    <Part g="box" c={P.metalD} p={[-0.78, 0.05, 0.03]} s={[0.08, 0.1, 0.24]} />
    <Part g="box" c={P.metalD} p={[0.78, 0.05, 0.03]} s={[0.08, 0.1, 0.24]} />
  </group>
);

export const SunMachine = ({pos, rise = 1, spin = 0}: {pos: V3; rise?: number; spin?: number}) => (
  <group position={[pos[0], pos[1] - (1 - rise) * 2.6, pos[2]]} rotation={[0, 1.15, 0]}>
    <Part g="box" c={T(P.metalD)} p={[0, 0.07, 0]} s={[0.9, 0.14, 0.6]} />
    <Part g="cyl" c={T(P.metal)} p={[0, 0.9, 0]} s={[0.12, 1.7, 0.12]} />
    <group position={[0, 1.9, 0.08]}>
      <Part g="cyl" c={P.yellow} ink={true} unlit s={[1.1, 0.14, 1.1]} r={[Math.PI / 2, 0, 0]} />
      <group rotation={[0, 0, spin]}>
        {Array.from({length: 12}).map((_, i) => {
          const a = (i / 12) * Math.PI * 2;
          return <Part key={i} g="box" c={P.yellow} unlit ink={false} p={[Math.cos(a) * 0.92, Math.sin(a) * 0.92, 0.0]} s={[0.4, 0.09, 0.05]} r={[0, 0, a]} />;
        })}
      </group>
    </group>
  </group>
);

export const Conveyor = ({pos, belt = 0, slide = 1, pancakes = 3}: {pos: V3; belt?: number; slide?: number; pancakes?: number}) => (
  <group position={[pos[0] + (1 - slide) * 3, pos[1], pos[2]]}>
    <Part g="box" c={T('#4B4F66')} p={[0, 0.5, 0]} s={[2.0, 0.14, 0.5]} />
    <Part g="box" c={T('#2E3045')} ink={false} p={[0, 0.575, 0]} s={[1.9, 0.02, 0.42]} />
    {[-0.9, -0.6, -0.3, 0, 0.3, 0.6, 0.9].map((x, i) => <Part key={i} g="box" c={T('#5A5F7E')} ink={false} p={[((x + belt) % 1.8 + 1.8) % 1.8 - 0.9, 0.586, 0]} s={[0.05, 0.01, 0.4]} />)}
    {[-0.85, 0.85].map((x) => <Part key={x} g="cyl" c={T(P.metal)} p={[x, 0.25, 0.0]} s={[0.1, 0.5, 0.1]} />)}
    {[-0.85, 0.85].map((x) => <Part key={'r' + x} g="cyl" c={T(P.metalD)} p={[x, 0.5, 0]} s={[0.17, 0.5, 0.17]} r={[Math.PI / 2, 0, 0]} />)}
    {Array.from({length: pancakes}).map((_, i) => {
      const x = (((i * 0.6 + belt * 0.6) % 1.8) + 1.8) % 1.8 - 0.9;
      return <group key={i} position={[x, 0.65, 0]}><Part g="cyl" c="#D99A4E" s={[0.34, 0.07, 0.34]} /><Part g="cyl" c="#F0C070" ink={false} s={[0.28, 0.02, 0.28]} p={[0, 0.04, 0]} /><Part g="cyl" c={P.sheetL} ink={false} s={[0.1, 0.04, 0.1]} p={[0, 0.06, 0]} /></group>;
    })}
  </group>
);

export const ShowerNozzle = ({pos, drop = 1, spray = 0, t = 0}: {pos: V3; drop?: number; spray?: number; t?: number}) => {
  const y = pos[1] + (1 - drop) * 1.6;
  return (
    <group position={[pos[0], y, pos[2]]}>
      <Part g="cyl" c={P.metal} p={[0, 0.9, 0]} s={[0.07, 1.8, 0.07]} />
      <Part g="cyl" c={P.metalD} p={[0, 0.0, 0]} s={[0.6, 0.12, 0.6]} />
      <Part g="cone" c={P.metal} p={[0, 0.1, 0]} s={[0.3, 0.14, 0.3]} />
      {spray > 0 && Array.from({length: 46}).map((_, i) => {
        const a = hash(i) * Math.PI * 2, rr = Math.sqrt(hash(i + 50)) * 0.27;
        const k = (t * 1.8 + hash(i + 9)) % 1;
        const yy = -k * (y - 0.1);
        return <mesh key={i} position={[Math.cos(a) * rr * (1 + k * 0.35), yy - 0.08, Math.sin(a) * rr * (1 + k * 0.35)]} scale={[0.35, 1.8, 0.35]}><sphereGeometry args={[0.028, 6, 6]} /><meshBasicMaterial color="#8FD3FF" transparent opacity={spray} /></mesh>;
      })}
    </group>
  );
};

export const RaiseSign = ({pos, rotY = 0, scale = 1, up = 0}: {pos: V3; rotY?: number; scale?: number; up?: number}) => (
  <group position={pos} rotation={[0, rotY, 0]} scale={scale}>
    <Part g="cyl" c={P.woodD} p={[0, -0.15, 0]} s={[0.04, 0.5, 0.04]} />
    <group position={[0, 0.2, 0]}>
      <Part g="cyl" c={P.yellow} s={[0.42, 0.05, 0.42]} r={[Math.PI / 2, 0, 0]} />
      <Part g="box" c={P.ink} ink={false} p={[0, -0.04, 0.032]} s={[0.07, 0.17, 0.01]} />
      <Part g="cone" c={P.ink} ink={false} p={[0, 0.09, 0.032]} s={[0.17, 0.12, 0.02]} r={[Math.PI / 2, 0, 0]} />
    </group>
  </group>
);

export const ZBubble = ({pos, k}: {pos: V3; k: number}) => (
  <group position={[pos[0], pos[1] + k * 0.4, pos[2]]}>
    {[0, 1, 2].map((i) => <mesh key={i} position={[i * 0.09, i * 0.13, 0]}><sphereGeometry args={[0.03 + i * 0.018 + k * 0.01, 10, 10]} /><meshBasicMaterial color="#FFFFFF" transparent opacity={0.9 * (1 - Math.max(0, k - 0.8) * 5)} /></mesh>)}
  </group>
);
