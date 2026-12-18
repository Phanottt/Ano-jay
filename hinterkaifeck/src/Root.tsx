import React from 'react';
import {Composition} from 'remotion';
import {CharSheet} from './hk/CharSheet';
import {Film} from './hk/Film';
import {TOTAL} from './hk/vo';
import {Turntable} from './hk/Turntable';

const FPS = 60;
export const Root: React.FC = () => (<>
  <Composition id="Film" component={Film} durationInFrames={Math.round(TOTAL * FPS)} fps={FPS} width={1080} height={1920} defaultProps={{audio: 'mix.wav'}} />
  <Composition id="Preview" component={Film} durationInFrames={Math.round(TOTAL * FPS)} fps={FPS} width={540} height={960} defaultProps={{audio: 'voice.wav'}} />
  <Composition id="CharSheet" component={CharSheet} durationInFrames={1} fps={60} width={2100} height={1900} />
  {/* the 3D cast turning: one orbit per composition (8 s). TurnAll = the four in a row */}
  {(['all', 'andreas', 'man', 'woman', 'intruder'] as const).map((w) => (
    <Composition key={w} id={'Turn' + w[0].toUpperCase() + w.slice(1)} component={Turntable} durationInFrames={480} fps={FPS} width={1080} height={1920} defaultProps={{who: w}} />
  ))}
  {/* the three faces close up, the expressions changing every 2 s (calm, uneasy, listening, frightened) */}
  <Composition id="TurnFaces" component={Turntable} durationInFrames={480} fps={FPS} width={1920} height={1080} defaultProps={{who: 'faces' as const}} />
</>);
