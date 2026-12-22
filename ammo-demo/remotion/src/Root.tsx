import React from 'react';
import {Composition} from 'remotion';
import {AmmoCapacity} from './AmmoCapacity';

export const Root: React.FC = () => (
  <Composition id="AmmoCapacity" component={AmmoCapacity} durationInFrames={319} fps={30} width={1280} height={720} />
);
