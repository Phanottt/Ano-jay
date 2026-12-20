// Thumbnails / covers rendered by the film's own engine: one frame of the world plus a big title (stills only).
import '@fontsource/space-grotesk/700.css';
import React, {useEffect, useLayoutEffect, useRef, useState} from 'react';
import {AbsoluteFill, continueRender, delayRender, useVideoConfig} from 'remotion';
import * as THREE from 'three';
import {Engine} from './engine';
import {OVERRIDE} from './story';
import {fovOf, type CamState} from './camera';

const INK = '#2A1A14';
let ENGINE: Engine | null = null;
export type ThumbProps = {variant: 'tall' | 'wide'};
const CAMS: Record<string, {t: number; p: [number, number, number]; at: [number, number, number]; mm: number}> = {
  tall: {t: 0.62, p: [0.7, -3.0, 1.5], at: [0.7, -0.2, 1.8], mm: 44},
  wide: {t: 0.62, p: [0.7, -1.75, 1.5], at: [-0.1, -0.2, 1.5], mm: 34},
};
export const Thumb: React.FC<ThumbProps> = ({variant}) => {
  const {width, height} = useVideoConfig(), ref = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false), [fh] = useState(() => delayRender('fonts'));
  useEffect(() => { document.fonts.load('700 74px "Space Grotesk"', 'ABC45°').then(() => document.fonts.ready).then(() => { setReady(true); continueRender(fh); }); }, [fh]);
  useLayoutEffect(() => {
    if (!ready) return;
    const h = delayRender('thumb'), c = CAMS[variant];
    const at = new THREE.Vector3(...c.at), p = new THREE.Vector3(...c.p);
    OVERRIDE.cam = () => ({p, yaw: (Math.atan2(at.y - p.y, at.x - p.x) * 180) / Math.PI, pitch: (Math.atan2(at.z - p.z, Math.hypot(at.x - p.x, at.y - p.y)) * 180) / Math.PI, fov: fovOf(c.mm), mm: c.mm} as CamState);
    if (!ENGINE || ENGINE.canvas !== ref.current) ENGINE = new Engine(ref.current!, width, height);
    ENGINE.render(c.t); continueRender(h);
  }, [ready, width, height, variant]);
  const k = width / 1080, tall = variant === 'tall';
  const big = (size: number, col = '#FFFFFF'): React.CSSProperties => ({fontFamily: '"Space Grotesk", Arial, sans-serif', fontWeight: 700, fontSize: size, lineHeight: 0.98, color: col,
    WebkitTextStroke: `${size * 0.14}px ${INK}`, paintOrder: 'stroke fill', letterSpacing: size * 0.02, textTransform: 'uppercase'});
  return (
    <AbsoluteFill style={{background: '#F7E3B5'}}>
      <canvas ref={ref} width={width} height={height} style={{position: 'absolute', width: '100%', height: '100%'}} />
      {tall ? <div style={{position: 'absolute', top: 110, width: '100%', textAlign: 'center'}}>
        <div style={big(78 * k)}>How to keep a</div><div style={big(150 * k, '#FFE9A8')}>SNOWMAN</div><div style={big(150 * k, '#FFE9A8')}>ALIVE</div><div style={big(92 * k)}>in the desert</div>
      </div> : <div style={{position: 'absolute', left: 70, top: 90, width: 980}}>
        <div style={{...big(300), color: '#FFE9A8', marginBottom: 20}}>45°</div><div style={big(100)}>A snowman</div><div style={big(100)}>in the desert</div>
        <div style={{...big(64), marginTop: 28}}>How to keep him alive</div>
      </div>}
    </AbsoluteFill>
  );
};
