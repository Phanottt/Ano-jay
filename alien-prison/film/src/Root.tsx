import React from 'react';
import {Composition} from 'remotion';
import {Film} from './tr/Film';
import {Thumb} from './tr/Thumb';
import {TOTAL} from './tr/vo';

const FPS = 60;
export const Root: React.FC = () => (<>
  <Composition id="Film" component={Film} durationInFrames={Math.round(TOTAL * FPS)} fps={FPS} width={1080} height={1920} defaultProps={{audio: 'mix.wav'}} />
  <Composition id="Preview" component={Film} durationInFrames={Math.round(TOTAL * FPS)} fps={FPS} width={540} height={960} defaultProps={{audio: 'voice.wav'}} />
  <Composition id="ThumbTall" component={Thumb} durationInFrames={1} fps={FPS} width={1080} height={1920} defaultProps={{variant: 'tall' as const}} />
  <Composition id="ThumbWide" component={Thumb} durationInFrames={1} fps={FPS} width={1920} height={1080} defaultProps={{variant: 'wide' as const}} />
</>);
