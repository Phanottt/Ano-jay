// The film: one WebGL canvas (the 3D world with the 2D cast) and the caption overlay, plus the sound mix.
import '@fontsource/space-grotesk/700.css';
import React, {useEffect, useLayoutEffect, useRef, useState} from 'react';
import {AbsoluteFill, Audio, continueRender, delayRender, getInputProps, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {Engine} from './engine';
import {Overlay} from './Overlay';
import {P} from './palette';

let ENGINE: Engine | null = null;
const fontsReady = typeof document !== 'undefined' ? document.fonts.load('700 74px "Space Grotesk"').then(() => document.fonts.ready) : Promise.resolve();

export const Film: React.FC<{audio?: string; caps?: boolean}> = ({audio, caps = true}) => {
  const frame = useCurrentFrame();
  const {fps, width, height} = useVideoConfig();
  const ref = useRef<HTMLCanvasElement>(null);
  const [fh] = useState(() => delayRender('fonts'));
  useEffect(() => { fontsReady.then(() => continueRender(fh)); }, [fh]);
  const t = frame / fps;
  useLayoutEffect(() => {
    const h = delayRender('frame ' + frame);
    if (!ENGINE || ENGINE.canvas !== ref.current) ENGINE = new Engine(ref.current!, width, height);
    ENGINE.render(t);
    continueRender(h);
  }, [frame, width, height]);
  const ip = getInputProps() as {nocaps?: boolean};
  return (
    <AbsoluteFill style={{background: P.navy}}>
      <canvas ref={ref} width={width} height={height} style={{position: 'absolute', width: '100%', height: '100%'}} />
      {caps && !ip.nocaps ? <Overlay t={t} w={width} h={height} /> : null}
      {audio ? <Audio src={staticFile(audio)} /> : null}
    </AbsoluteFill>
  );
};
