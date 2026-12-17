import React from 'react';
import {Composition} from 'remotion';
import {CharSheet} from './hk/CharSheet';
import {Film} from './hk/Film';
import {TOTAL} from './hk/vo';

const FPS = 60;
export const Root: React.FC = () => (<>
  <Composition id="Film" component={Film} durationInFrames={Math.round(TOTAL * FPS)} fps={FPS} width={1080} height={1920} defaultProps={{audio: 'mix.wav'}} />
  <Composition id="Preview" component={Film} durationInFrames={Math.round(TOTAL * FPS)} fps={FPS} width={540} height={960} defaultProps={{audio: 'voice.wav'}} />
  <Composition id="CharSheet" component={CharSheet} durationInFrames={1} fps={60} width={2100} height={1900} />
</>);
