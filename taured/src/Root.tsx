import React from 'react';
import {Composition} from 'remotion';
import {Film} from './tr/Film';
import {Probe} from './tr/Probe';
import {CastSheet, CAST, NV} from './tr/CastSheet';
import {PropSheet, PROP_VIEWS} from './tr/PropSheet';
import {SCULPT} from './tr/sculptIndex';
import {TOTAL} from './tr/vo';

const FPS = 60;
export const Root: React.FC = () => (<>
  <Composition id="Film" component={Film} durationInFrames={Math.round(TOTAL * FPS)} fps={FPS} width={1080} height={1920} defaultProps={{audio: 'mix.wav'}} />
  <Composition id="Preview" component={Film} durationInFrames={Math.round(TOTAL * FPS)} fps={FPS} width={540} height={960} defaultProps={{audio: 'voice.wav'}} />
  <Composition id="Probe" component={Probe} durationInFrames={1} fps={FPS} width={108} height={192} />
  <Composition id="CastSheet" component={CastSheet} durationInFrames={CAST.length * NV} fps={FPS} width={1080} height={1440} />
  <Composition id="PropSheet" component={PropSheet} durationInFrames={SCULPT.length * PROP_VIEWS} fps={FPS} width={1200} height={1200} />
</>);
