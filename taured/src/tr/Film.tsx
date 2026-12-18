// The film: one WebGL canvas (the 3D world and cast) and the title/caption overlay, plus the sound mix.
// The engine is built only after the fonts have loaded: the prop textures (passport, map, signs) are drawn at build time.
import '@fontsource/space-grotesk/700.css';
import '@fontsource/noto-sans-jp/700.css';
import React, {useEffect, useLayoutEffect, useRef, useState} from 'react';
import {AbsoluteFill, Audio, continueRender, delayRender, getInputProps, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {Engine} from './engine';
import {Overlay} from './Overlay';
import {P} from './palette';

let ENGINE: Engine | null = null;
const fontsReady: Promise<unknown> = typeof document !== 'undefined'
  ? Promise.all([
    document.fonts.load('700 74px "Space Grotesk"', 'ABCabc 0123'),
    document.fonts.load('700 40px "Noto Sans JP"', '税関到着銀行警察新聞'),
    document.fonts.load('700 30px "Liberation Mono"', 'ABC123'),
  ]).then(() => document.fonts.ready)
  : Promise.resolve();

export const Film: React.FC<{audio?: string; caps?: boolean}> = ({audio, caps = true}) => {
  const frame = useCurrentFrame();
  const {fps, width, height} = useVideoConfig();
  const ref = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  const [fh] = useState(() => delayRender('fonts'));
  useEffect(() => { fontsReady.then(() => { setReady(true); continueRender(fh); }); }, [fh]);
  const t = frame / fps;
  useLayoutEffect(() => {
    if (!ready) return;
    const h = delayRender('frame ' + frame);
    if (!ENGINE || ENGINE.canvas !== ref.current) ENGINE = new Engine(ref.current!, width, height);
    ENGINE.render(t);
    continueRender(h);
  }, [frame, width, height, ready]);
  const ip = getInputProps() as {nocaps?: boolean};
  return (
    <AbsoluteFill style={{background: P.navy}}>
      <canvas ref={ref} width={width} height={height} style={{position: 'absolute', width: '100%', height: '100%'}} />
      {caps && !ip.nocaps ? <Overlay t={t} w={width} h={height} /> : null}
      {audio ? <Audio src={staticFile(audio)} /> : null}
    </AbsoluteFill>
  );
};
