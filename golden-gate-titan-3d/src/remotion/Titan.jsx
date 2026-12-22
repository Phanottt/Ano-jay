import { useEffect, useRef } from 'react';
import { AbsoluteFill, cancelRender, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { Film } from '../film/film.js';
import { Words } from './Words.jsx';
import { LEAD } from '../film/timeline.js';
// three.js draws the frame number it is given; Remotion only waits for it to finish.
export const Titan = ({ quality, people = false }) => {
  const f = useCurrentFrame(), { width, height, fps } = useVideoConfig(), canvas = useRef(null), film = useRef(null);
  useEffect(() => { const h = delayRender(`frame ${f}`, { timeoutInMilliseconds: 280000 }); (async () => { film.current ??= new Film(canvas.current, width, height, { assets: staticFile('/').replace(/\/?$/, '/'), samples: quality, fps, people }); await film.current.render(f); requestAnimationFrame(() => continueRender(h)); })().catch(cancelRender); }, [f, width, height, fps, quality]);
  return <AbsoluteFill style={{ background: '#000' }}><canvas ref={canvas} width={width} height={height} style={{ width, height }} /><Words t={f / fps - LEAD} w={width} /></AbsoluteFill>;
};
