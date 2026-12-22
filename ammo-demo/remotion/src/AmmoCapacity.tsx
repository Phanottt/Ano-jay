import React, {useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {AbsoluteFill, continueRender, delayRender, interpolate, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import * as THREE from 'three';

type Meta = {counts: number[]; stepMs: number[]; ms60: number; ms30: number; stopFrame: number; arena: number};
type Data = {meta: Meta; pos: Float32Array; offsets: number[]};

const MAX = 5000;

const useData = (): Data | null => {
  const [data, setData] = useState<Data | null>(null);
  const [handle] = useState(() => delayRender('load baked ammo.js positions'));
  useEffect(() => {
    (async () => {
      const meta: Meta = await (await fetch(staticFile('meta.json'))).json();
      const pos = new Float32Array(await (await fetch(staticFile('positions.bin'))).arrayBuffer());
      const offsets: number[] = [];
      let o = 0;
      for (const c of meta.counts) { offsets.push(o); o += c * 3; }
      setData({meta, pos, offsets});
      continueRender(handle);
    })();
  }, [handle]);
  return data;
};

const Spheres: React.FC<{data: Data; frame: number}> = ({data, frame}) => {
  const ref = useRef<THREE.InstancedMesh>(null);
  const colors = useMemo(() => {
    const c = new Float32Array(MAX * 3); const col = new THREE.Color();
    for (let i = 0; i < MAX; i++) { col.setHSL(((i * 0.618034) % 1), 0.7, 0.55); c.set([col.r, col.g, col.b], i * 3); }
    return c;
  }, []);
  useLayoutEffect(() => {
    const m = ref.current; if (!m) return;
    const f = Math.min(frame, data.meta.counts.length - 1);
    const n = data.meta.counts[f], off = data.offsets[f], d = new THREE.Object3D();
    for (let i = 0; i < n; i++) {
      d.position.set(data.pos[off + i * 3], data.pos[off + i * 3 + 1], data.pos[off + i * 3 + 2]);
      d.updateMatrix(); m.setMatrixAt(i, d.matrix);
    }
    m.count = n; m.instanceMatrix.needsUpdate = true;
  }, [frame, data]);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, MAX]} frustumCulled={false}>
      <sphereGeometry args={[0.5, 14, 10]}>
        <instancedBufferAttribute attach="attributes-color" args={[colors, 3]} />
      </sphereGeometry>
      <meshStandardMaterial vertexColors roughness={0.45} metalness={0.1} />
    </instancedMesh>
  );
};

const Arena: React.FC<{S: number}> = ({S}) => (
  <group>
    <mesh position={[0, -1, 0]} receiveShadow><boxGeometry args={[S * 2, 2, S * 2]} /><meshStandardMaterial color="#1b222c" roughness={0.9} /></mesh>
    <lineSegments position={[0, 0.01, 0]}>
      <edgesGeometry args={[new THREE.BoxGeometry(S * 2, 0.02, S * 2)]} /><lineBasicMaterial color="#58a6ff" />
    </lineSegments>
    {[[S, 0, 0.2, S * 2], [-S, 0, 0.2, S * 2], [0, S, S * 2, 0.2], [0, -S, S * 2, 0.2]].map((w, i) => (
      <mesh key={i} position={[w[0], 1.5, w[1]]}><boxGeometry args={[w[2] , 3, w[3]]} /><meshStandardMaterial color="#58a6ff" transparent opacity={0.12} /></mesh>
    ))}
  </group>
);

export const AmmoCapacity: React.FC = () => {
  const frame = useCurrentFrame();
  const {width, height} = useVideoConfig();
  const data = useData();
  if (!data) return <AbsoluteFill style={{background: '#0d1117'}} />;
  const {meta} = data;
  const f = Math.min(frame, meta.counts.length - 1);
  const n = meta.counts[f];
  const step = f < 10 ? 0.2 : meta.stepMs[f];
  const fps = Math.min(60, 1000 / Math.max(step * 2 + 4, 16.7)); // 2 physics ticks per video frame + ~4 ms render cost
  const hit60 = meta.ms60 && n >= meta.ms60, hit30 = meta.ms30 && f >= meta.stopFrame;
  const orbit = interpolate(frame, [0, meta.counts.length], [0.55, 1.15]);
  const R = 46, camX = Math.sin(orbit) * R, camZ = Math.cos(orbit) * R;
  const fin = interpolate(frame, [meta.stopFrame, meta.stopFrame + 12], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const mono: React.CSSProperties = {fontFamily: 'DejaVu Sans Mono, monospace'};
  return (
    <AbsoluteFill style={{background: 'linear-gradient(#0d1117,#10161f)'}}>
      <ThreeCanvas width={width} height={height} camera={{position: [camX, 34, camZ], fov: 40, near: 1, far: 300}} onCreated={({camera}) => camera.lookAt(0, 4, 0)}>
        <ambientLight intensity={0.7} />
        <directionalLight position={[20, 40, 15]} intensity={2.2} />
        <Arena S={meta.arena} />
        <Spheres data={data} frame={frame} />
      </ThreeCanvas>
      <div style={{...mono, position: 'absolute', left: 24, top: 24, padding: '16px 22px', width: 440, background: 'rgba(13,17,23,.85)', border: '1px solid #30363d', borderRadius: 8, color: '#e6edf3', fontSize: 20, lineHeight: '30px'}}>
        <div style={{color: '#58a6ff', fontWeight: 700, fontSize: 21}}>ammo.js max-capacity test</div>
        <div>rigid bodies : {n.toLocaleString()}</div>
        <div>physics step : {step.toFixed(1)} ms</div>
        <div>frame rate   : ~{fps.toFixed(0)} fps</div>
        <div style={{color: hit60 ? '#3fb950' : '#8b949e'}}>60 fps limit : {hit60 ? `~${meta.ms60.toLocaleString()} bodies` : '...'}</div>
        <div style={{color: hit30 ? '#d29922' : '#8b949e'}}>30 fps limit : {hit30 ? `~${meta.ms30.toLocaleString()} bodies` : '...'}</div>
      </div>
      <div style={{...mono, position: 'absolute', bottom: 40, left: 0, right: 0, textAlign: 'center', opacity: fin, transform: `translateY(${(1 - fin) * 20}px)`}}>
        <div style={{display: 'inline-block', padding: '14px 36px', background: 'rgba(13,17,23,.88)', border: '1px solid #f85149', borderRadius: 8}}>
          <div style={{color: '#f85149', fontSize: 34, fontWeight: 700}}>MAX CAPACITY ≈ {meta.ms30.toLocaleString()} BODIES</div>
          <div style={{color: '#e6edf3', fontSize: 18}}>ammo.js · single thread · sphere colliders · rendered with three.js + Remotion</div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
