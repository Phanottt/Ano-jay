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
  // the Builder lifting the second ball onto the base, desert dunes behind him
  tall: {t: 8.5, p: [-0.5, -4.6, 1.9], at: [1.2, -0.1, 1.55], mm: 28},
  wide: {t: 8.5, p: [-0.2, -3.7, 1.3], at: [0.3, -0.1, 1.15], mm: 34},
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
  // heat shimmer: wavy light lines rising off the sand (drawn over the picture)
  const wave = (y: number, amp: number, ph: number, w: number) => { const pts: string[] = []; for (let x = -20; x <= w + 20; x += 20) pts.push(`${x},${(y + Math.sin(x / 90 + ph) * amp).toFixed(1)}`); return 'M' + pts.join(' L'); };
  const rows = tall ? [940, 1030, 1130, 1240, 1350, 1460, 1570] : [610, 700, 790, 880, 970];
  return (
    <AbsoluteFill style={{background: '#F7E3B5'}}>
      <canvas ref={ref} width={width} height={height} style={{position: 'absolute', width: '100%', height: '100%'}} />
      <svg width={width} height={height} style={{position: 'absolute', left: 0, top: 0}}>
        {rows.map((y, i) => <path key={i} d={wave(y, 13, i * 1.7, width)} fill="none" stroke="rgba(255,248,224,0.55)" strokeWidth={8} strokeLinecap="round" />)}
        
      </svg>
      {tall ? <div style={{position: 'absolute', top: 430, width: '100%', textAlign: 'center'}}>
        <div style={big(80)}>How to keep a</div><div style={big(150, '#FFE9A8')}>SNOWMAN</div><div style={big(150, '#FFE9A8')}>ALIVE</div><div style={big(86)}>in the desert</div>
      </div> : <div style={{position: 'absolute', left: 90, top: 110, width: 900}}>
        <div style={{...big(230), color: '#FFE9A8', marginBottom: 14}}>45°</div><div style={big(92)}>A snowman</div><div style={big(92)}>in the desert</div>
      </div>}
    </AbsoluteFill>
  );
};
