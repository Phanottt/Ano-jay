// Thumbnails / covers rendered by the film's own engine: frame 0 pulled slightly wider, plus the title.
import '@fontsource/space-grotesk/700.css';
import React, {useEffect, useLayoutEffect, useRef, useState} from 'react';
import {AbsoluteFill, continueRender, delayRender, useVideoConfig} from 'remotion';
import {Engine} from './engine';
import {OVERRIDE, type Pose} from './story';

const INK = '#0B1320';
let ENGINE: Engine | null = null;
export type ThumbProps = {variant: 'tall' | 'wide'};
const CAMS: Record<string, Pose> = {
  tall: {p: [0, -1.95, 1.56], at: [0.02, 0, 1.38], mm: 39},
  wide: {p: [-0.3, -1.75, 1.4], at: [-0.34, 0, 1.23], mm: 47},
};
export const Thumb: React.FC<ThumbProps> = ({variant}) => {
  const {width, height} = useVideoConfig(), ref = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false), [fh] = useState(() => delayRender('fonts'));
  useEffect(() => { document.fonts.load('700 74px "Space Grotesk"', 'ABC0123').then(() => document.fonts.ready).then(() => { setReady(true); continueRender(fh); }); }, [fh]);
  useLayoutEffect(() => {
    if (!ready) return;
    const h = delayRender('thumb');
    OVERRIDE.cam = CAMS[variant];
    if (!ENGINE || ENGINE.canvas !== ref.current) ENGINE = new Engine(ref.current!, width, height);
    ENGINE.render(0); continueRender(h);
  }, [ready, width, height, variant]);
  const tall = variant === 'tall';
  const big = (size: number, col = '#FFFFFF'): React.CSSProperties => ({fontFamily: '"Space Grotesk", Arial, sans-serif', fontWeight: 700, fontSize: size, lineHeight: 0.98, color: col, whiteSpace: 'nowrap',
    WebkitTextStroke: `${size * 0.14}px ${INK}`, paintOrder: 'stroke fill', letterSpacing: size * 0.01});
  return (
    <AbsoluteFill style={{background: '#1D2533'}}>
      <canvas ref={ref} width={width} height={height} style={{position: 'absolute', width: '100%', height: '100%'}} />
      {tall ? <div style={{position: 'absolute', top: 445, left: 0, width: 950, textAlign: 'center', paddingLeft: 65, boxSizing: 'border-box'}}>
        <div style={big(132)}>IMPRISON</div><div style={big(132, '#C9F56B')}>AN ALIEN</div>
      </div> : <div style={{position: 'absolute', left: 90, top: 250}}>
        <div style={big(196)}>IMPRISON</div><div style={{...big(196, '#C9F56B'), marginTop: 20}}>AN ALIEN</div>
      </div>}
    </AbsoluteFill>
  );
};
