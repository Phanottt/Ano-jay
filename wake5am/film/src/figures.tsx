import React from 'react';
import * as THREE from 'three';
import {Part, Bone, ik2, P, V3, Arcs, D2R, T} from './lib';

export type Outfit = {top: string; bottom: string; stripe?: string | null; hair: string; skin?: string; belt?: string | null};
export const OUT_SLEEPER: Outfit = {top: P.pj, bottom: P.pjD, stripe: P.pjStripe, hair: P.hair};
export const OUT_BAND: Outfit = {top: '#2B4A9E', bottom: '#233C82', stripe: null, hair: '#3B2A22', belt: P.yellow};

export type FigProps = {
  pos: V3; rotY?: number; rotX?: number; scale?: number;
  hands?: [V3 | null, V3 | null]; feet?: [V3 | null, V3 | null];
  head?: V3; eyes?: number; look?: [number, number]; mouth?: number; open?: number; brow?: number; red?: boolean;
  outfit?: Outfit; jacket?: number; hairFlat?: number; stretch?: number; bags?: boolean;
  headKids?: React.ReactNode; rootKids?: React.ReactNode; handKids?: [React.ReactNode, React.ReactNode];
};

const SH: V3[] = [[-0.3, 1.27, 0], [0.3, 1.27, 0]];
const HIP: V3[] = [[-0.13, 0.78, 0], [0.13, 0.78, 0]];
const REST_H: V3[] = [[-0.38, 0.82, 0.04], [0.38, 0.82, 0.04]];
const REST_F: V3[] = [[-0.14, 0.08, 0.02], [0.14, 0.08, 0.02]];
export const HEAD_Y = 1.62;

export const Figure = (p: FigProps) => {
  const {pos, rotY = 0, rotX = 0, scale = 1, eyes = 1, mouth = 0, open = 0, brow = 0, red = false, outfit = OUT_SLEEPER, jacket = 0, hairFlat = 0, stretch = 3, bags = true} = p;
  const skin = outfit.skin || P.skin;
  const hands = p.hands || [null, null], feet = p.feet || [null, null];
  const sleeve = jacket > 0.5 ? P.jacket : outfit.top;
  const arms = [0, 1].map((i) => {
    const tgt = hands[i] || REST_H[i];
    const hint: V3 = [i ? 1 : -1, -0.35, -0.7];
    return ik2(SH[i], tgt, 0.3, 0.3, hint, stretch);
  });
  const legs = [0, 1].map((i) => {
    const tgt = feet[i] || REST_F[i];
    return ik2(HIP[i], tgt, 0.37, 0.37, [0, 0.15, 1], 1.3);
  });
  const hr = p.head || [0, 0, 0];
  const e = eyes, closed = e < 0.15;
  const bands: number[] = outfit.stripe ? [-0.16, 0, 0.16] : [];
  return (
    <group position={pos} rotation={[rotX, rotY, 0, 'YXZ']} scale={scale}>
      {/* hips + torso */}
      <Part c={outfit.bottom} p={[0, 0.84, 0]} s={[0.44, 0.34, 0.34]} />
      <Part c={outfit.top} p={[0, 1.1, 0]} s={[0.5, 0.62, 0.36]} />
      {bands.map((dy, i) => { const f = Math.sqrt(1 - (dy / 0.31) ** 2); return <Part key={i} c={outfit.stripe!} ink={false} p={[0, 1.1 + dy, 0]} s={[0.5 * f + 0.022, 0.05, 0.36 * f + 0.022]} />; })}
      {outfit.belt && <Part c={outfit.belt} ink={false} p={[0, 1.1 - 0.12, 0]} s={[0.5 * 0.93 + 0.022, 0.06, 0.36 * 0.93 + 0.022]} />}
      {jacket > 0.01 && <Part c={P.jacket} p={[0, 1.08, 0]} s={[0.56 * jacket, 0.62 * jacket, 0.42 * jacket]} />}
      {/* arms */}
      {[0, 1].map((i) => (
        <group key={'a' + i}>
          <Bone a={SH[i]} b={arms[i].J} r={0.075} c={sleeve} />
          <Bone a={arms[i].J} b={arms[i].E} r={0.07} c={sleeve} />
          <Part c={skin} p={arms[i].E} s={0.15} />
          {p.handKids && p.handKids[i] && <group position={arms[i].E}>{p.handKids[i]}</group>}
        </group>
      ))}
      {/* legs */}
      {[0, 1].map((i) => (
        <group key={'l' + i}>
          <Bone a={HIP[i]} b={legs[i].J} r={0.09} c={outfit.bottom} />
          <Bone a={legs[i].J} b={legs[i].E} r={0.08} c={outfit.bottom} />
          <Part c={skin} p={[legs[i].E[0], legs[i].E[1] - 0.04, legs[i].E[2] + 0.07]} s={[0.15, 0.11, 0.27]} />
        </group>
      ))}
      {/* head */}
      <group position={[0, HEAD_Y, 0.02]} rotation={[hr[0], hr[1], hr[2]]}>
        <Part c={skin} s={0.58} />
        <Part c={skin} p={[-0.29, 0, 0]} s={0.11} />
        <Part c={skin} p={[0.29, 0, 0]} s={0.11} />
        {/* hair */}
        <Part c={outfit.hair} p={[0, 0.15 - hairFlat * 0.05, -0.08 + hairFlat * 0.06]} s={[0.62, 0.36 * (1 - hairFlat * 0.45), 0.6]} />
        <Part c={outfit.hair} p={[-0.1, 0.3 - hairFlat * 0.12, 0.08 + hairFlat * 0.1]} s={0.13} />
        <Part c={outfit.hair} p={[0.06, 0.32 - hairFlat * 0.14, 0.04 + hairFlat * 0.1]} s={0.15} />
        <Part c={outfit.hair} p={[0.17, 0.26 - hairFlat * 0.1, 0.0 + hairFlat * 0.08]} s={0.12} />
        {/* eyes */}
        {[-1, 1].map((sx) => (
          <group key={sx} position={[sx * 0.105, 0.04, 0]}>
            {closed ? (
              <Part g="box" c={P.ink} ink={false} p={[0, -0.005, 0.262]} s={[0.12, 0.022, 0.03]} r={[0, 0, sx * -0.12]} />
            ) : (
              <>
                {red && <Part c="#E0454B" ink={false} p={[0, 0, 0.24]} s={[0.15, 0.17 * e, 0.06]} />}
                <Part c="#FFFFFF" ink={false} p={[0, 0, 0.246]} s={[0.125, 0.145 * e, 0.06]} />
                <Part c={P.ink} ink={false} p={[(p.look?.[0] || 0) * 0.03, (p.look?.[1] || 0) * 0.03, 0.268]} s={[0.065, 0.078 * Math.min(e, 1.1), 0.04]} />
              </>
            )}
            {bags && <Part c={P.skinD} ink={false} p={[0, -0.1, 0.245]} s={[0.12, 0.035, 0.04]} />}
            <Part g="box" c={P.hair === outfit.hair ? '#4A2F22' : outfit.hair} ink={false} p={[0, 0.115 + brow * 0.03, 0.222]} s={[0.115, 0.022, 0.03]} r={[0, 0, sx * -brow * 0.35]} />
          </group>
        ))}
        {/* mouth */}
        {open > 0.05 ? (
          <Part c="#5A1F2A" ink={false} p={[0, -0.12, 0.255]} s={[0.1 + open * 0.04, 0.03 + open * 0.1, 0.05]} />
        ) : mouth > 0.2 ? (
          <mesh position={[0, -0.095, 0.262]} rotation={[0, 0, Math.PI]}><torusGeometry args={[0.065 * (0.6 + mouth * 0.5), 0.011, 6, 14, Math.PI]} /><meshBasicMaterial color={P.ink} /></mesh>
        ) : mouth < -0.2 ? (
          <mesh position={[0, -0.14, 0.262]}><torusGeometry args={[0.055, 0.011, 6, 14, Math.PI]} /><meshBasicMaterial color={P.ink} /></mesh>
        ) : (
          <Part g="box" c={P.ink} ink={false} p={[0, -0.12, 0.262]} s={[0.09, 0.02, 0.03]} />
        )}
        {p.headKids}
      </group>
      {p.rootKids}
    </group>
  );
};

// ---------------- Rooster ----------------
export const Rooster = ({pos, rotY = 0, scale = 1, flap = 0, beak = 0, crow = 0, tie = false, bob = 0, rotX = 0, sad = 0}: {pos: V3; rotY?: number; scale?: number; flap?: number; beak?: number; crow?: number; tie?: boolean; bob?: number; rotX?: number; sad?: number}) => {
  const wing = flap * 1.1;
  return (
    <group position={pos} rotation={[rotX, rotY, 0, 'YXZ']} scale={scale}>
      <group position={[0, bob, 0]}>
        <Part c={P.roosterBody} p={[0, 0.5, 0]} s={[0.5, 0.52, 0.66]} />
        <Part c={P.roosterBody} p={[0, 0.52, 0.2]} s={[0.42, 0.46, 0.38]} />
        {/* tail */}
        <Part c="#B8501F" p={[0, 0.78, -0.4]} s={[0.1, 0.62, 0.2]} r={[-0.55, 0, 0]} />
        <Part c={P.roosterComb} p={[-0.1, 0.74, -0.38]} s={[0.09, 0.55, 0.18]} r={[-0.5, 0, 0.35]} />
        <Part c="#B8501F" p={[0.1, 0.74, -0.38]} s={[0.09, 0.55, 0.18]} r={[-0.5, 0, -0.35]} />
        {/* wings */}
        <group position={[-0.25, 0.62, 0]} rotation={[0, 0, wing]}><Part c="#C9581F" p={[-0.06, -0.1, 0]} s={[0.1, 0.34, 0.42]} /></group>
        <group position={[0.25, 0.62, 0]} rotation={[0, 0, -wing]}><Part c="#C9581F" p={[0.06, -0.1, 0]} s={[0.1, 0.34, 0.42]} /></group>
        {/* head */}
        <group position={[0, 0.9, 0.2]} rotation={[-crow * 0.55 + sad * 0.25, 0, 0]}>
          <Part c={P.roosterBody} s={0.34} />
          <Part c={P.roosterComb} p={[0, 0.2, -0.02]} s={[0.07, 0.14, 0.16]} />
          <Part c={P.roosterComb} p={[0, 0.2, 0.08]} s={[0.07, 0.1, 0.1]} />
          <Part c={P.roosterComb} p={[0, 0.2, -0.12]} s={[0.07, 0.1, 0.1]} />
          <Part c={P.beak} p={[0, 0.0 + beak * 0.0, 0.22]} s={[0.12, 0.06, 0.14]} r={[0, 0, 0]} />
          <Part c={P.beak} p={[0, -0.05 - beak * 0.06, 0.2]} s={[0.1, 0.045, 0.1]} r={[beak * 0.5, 0, 0]} />
          <Part c={P.roosterComb} p={[0, -0.14, 0.14]} s={[0.07, 0.1, 0.07]} />
          {[-1, 1].map((sx) => (
            <group key={sx}>
              <Part c="#FFFFFF" ink={false} p={[sx * 0.1, 0.05, 0.13]} s={[0.09, 0.1 - sad * 0.03, 0.05]} />
              <Part c={P.ink} ink={false} p={[sx * 0.1, 0.045 - sad * 0.01, 0.16]} s={[0.05, 0.06, 0.03]} />
            </group>
          ))}
        </group>
        {tie && <><Part c={P.jacket} p={[0, 0.72, 0.38]} s={[0.1, 0.1, 0.06]} r={[0, 0, 0.8]} /><Part c={P.jacket} p={[0, 0.6, 0.39]} s={[0.07, 0.17, 0.05]} /></>}
      </group>
      {/* legs */}
      {[-1, 1].map((sx) => (
        <group key={sx}>
          <Part g="cyl" c={P.beak} p={[sx * 0.1, 0.13, 0]} s={[0.05, 0.26, 0.05]} />
          <Part g="box" c={P.beak} p={[sx * 0.1, 0.02, 0.05]} s={[0.12, 0.04, 0.17]} />
        </group>
      ))}
    </group>
  );
};

// ---------------- Alarm clock ----------------
// origin = middle of the clock; feet at y = -0.27. face looks +z
export const Clock = ({pos, rotY = 0, scale = 1, min = 0, hr = 150, ring = 0, ringPh = 0, squash = 0, legs = -1, eyes = false, shake = 0, face = true, rotX = 0, rotZ = 0, rings = true, hand = 0}: {pos: V3; rotY?: number; scale?: number; min?: number; hr?: number; ring?: number; ringPh?: number; squash?: number; legs?: number; eyes?: boolean; shake?: number; face?: boolean; rotX?: number; rotZ?: number; rings?: boolean; hand?: number}) => {
  const sy = 1 - squash * 0.35, sxz = 1 + squash * 0.25;
  const ham = ring > 0 ? Math.sin(ringPh * 120) * 0.35 : 0;
  const legA = legs >= 0 ? Math.sin(legs * 14) : 0;
  return (
    <group position={pos} rotation={[rotX, rotY, rotZ, 'YXZ']} scale={[scale * sxz, scale * sy, scale * sxz]}>
      <group position={[Math.sin(ringPh * 90) * 0.012 * shake, 0, 0]} rotation={[0, 0, Math.sin(ringPh * 85) * 0.05 * shake]}>
        <Part g="cyl" c={P.metal} s={[0.38, 0.11, 0.38]} r={[Math.PI / 2, 0, 0]} />
        <Part g="cyl" c={P.clockFace} ink={false} unlit s={[0.31, 0.02, 0.31]} p={[0, 0, 0.058]} r={[Math.PI / 2, 0, 0]} />
        {[0, 90, 180, 270].map((a) => <Part key={a} g="box" c={P.ink} ink={false} s={[0.018, 0.04, 0.012]} p={[Math.sin(a * D2R) * 0.125, Math.cos(a * D2R) * 0.125, 0.072]} r={[0, 0, -a * D2R]} />)}
        <group position={[0, 0, 0.074]}>
          <group rotation={[0, 0, -hr * D2R]}><Part g="box" c={P.ink} ink={false} s={[0.026, 0.085, 0.01]} p={[0, 0.04, 0]} /></group>
          <group rotation={[0, 0, -min * D2R]}><Part g="box" c={P.ink} ink={false} s={[0.018, 0.125, 0.01]} p={[0, 0.06, 0.006]} /></group>
          <Part c={P.ink} ink={false} s={0.03} p={[0, 0, 0.01]} />
        </group>
        {eyes && [-1, 1].map((sx) => <group key={sx}><Part c={P.ink} ink={false} s={[0.05, 0.06, 0.02]} p={[sx * 0.07, 0.03, 0.074]} /><Part c="#FFFFFF" ink={false} s={0.015} p={[sx * 0.07 + 0.008, 0.045, 0.086]} /></group>)}
        <Part g="cone" c={P.yellow} ink={false} s={[0.04, 0.05, 0.015]} p={[Math.sin(150 * D2R) * 0.14, Math.cos(150 * D2R) * 0.14, 0.074]} />
        {/* bells + hammer */}
        <Part c={P.metal} p={[-0.1, 0.21, 0]} s={[0.15, 0.1, 0.15]} r={[0, 0, 0.45]} />
        <Part c={P.metal} p={[0.1, 0.21, 0]} s={[0.15, 0.1, 0.15]} r={[0, 0, -0.45]} />
        <Part g="cyl" c={P.metalD} s={[0.02, 0.07, 0.02]} p={[0, 0.2, 0]} />
        <group position={[0, 0.235, 0]} rotation={[0, 0, ham]}>
          <Part g="cyl" c={P.metalD} s={[0.014, 0.1, 0.014]} p={[0, -0.01, 0]} ink={false} />
          <Part c={P.metalD} s={0.03} p={[0, 0.05, 0]} ink={false} />
        </group>
        {/* sprung leg stubs */}
        {[-1, 1].map((sx) => {
          const ph = legs >= 0 ? sx * legA : 0;
          return <group key={sx} position={[sx * 0.1, -0.2, 0]} rotation={[ph * 0.6, 0, sx * -0.35]}><Part g="cyl" c={P.metalD} s={[0.05, 0.1, 0.05]} p={[0, -0.04, 0]} /><Part g="box" c={P.metalD} s={[0.075, 0.03, 0.11]} p={[0, -0.095, 0.02]} /></group>;
        })}
        {/* arm that holds the hand-slap target marker */}
        {ring > 0 && rings && (
          <>
            <Arcs p={[-0.12, 0.27, 0.05]} ph={ringPh} size={0.16} side={-1} op={ring} />
            <Arcs p={[0.12, 0.27, 0.05]} ph={ringPh} size={0.16} side={1} op={ring} />
          </>
        )}
      </group>
    </group>
  );
};
