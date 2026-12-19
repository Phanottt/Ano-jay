// QA only: builds the engine on a small canvas and logs Engine.probe(t) for t in [t0, t1) (see scripts/probe.mjs).
import '@fontsource/space-grotesk/700.css';
import '@fontsource/noto-sans-jp/700.css';
import React, {useEffect, useRef, useState} from 'react';
import {continueRender, delayRender, getInputProps} from 'remotion';
import {Engine} from './engine';
import {camAt, dawnAt, nearAt, passportAt, roomLit} from './story';

export const Probe: React.FC = () => {
  const ref = useRef<HTMLCanvasElement>(null);
  const [h] = useState(() => delayRender('probe'));
  useEffect(() => {
    const {t0 = 0, t1 = 86, dt = 1 / 20, sig = false, limbs = false} = getInputProps() as {t0?: number; t1?: number; dt?: number; sig?: boolean; limbs?: boolean};
    if (sig) {   // the story's state per frame (no engine): to find which frames a story change touches
      for (let i = 0; t0 + i * dt < t1 - 1e-9; i++) { const t = t0 + i * dt, c = camAt(t), ps = passportAt(t);
        console.log('PROBE ' + JSON.stringify([+t.toFixed(4), [c.p.x, c.p.y, c.p.z, c.yaw, c.pitch, c.mm, nearAt(t, c.p), dawnAt(t), roomLit(t), ps.show ? 1 : 0].map((x) => +x.toFixed(4))])); }
      continueRender(h); return;
    }
    Promise.all([document.fonts.load('700 74px "Space Grotesk"', 'ABC'), document.fonts.load('700 40px "Noto Sans JP"', '税関')]).then(() => {
      const e = new Engine(ref.current!, 108, 192);
      for (let i = 0; t0 + i * dt < t1 - 1e-9; i++) console.log('PROBE ' + JSON.stringify(limbs ? e.limbs(t0 + i * dt) : e.probe(t0 + i * dt)));
      continueRender(h);
    });
  }, [h]);
  return <canvas ref={ref} width={108} height={192} />;
};
