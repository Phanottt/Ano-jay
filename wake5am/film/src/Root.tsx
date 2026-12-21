import React from 'react';
import {Composition, AbsoluteFill, Audio, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import * as THREE from 'three';
import {Scene, DUR, camAt, THUMB} from './Scene';
import {Overlay} from './Overlay';
import '@fontsource/archivo-black';

const Film: React.FC<{caps?: boolean}> = ({caps = true}) => {
  const f = useCurrentFrame(); const {width, height, fps} = useVideoConfig();
  const t = f / fps;
  // screen-space whip blur from camera speed
  const a = camAt(t - 1 / 120), b = camAt(t + 1 / 120);
  const dp = Math.hypot(b.pos[0] - a.pos[0], b.pos[1] - a.pos[1], b.pos[2] - a.pos[2]);
  const dl = Math.hypot(b.look[0] - a.look[0], b.look[1] - a.look[1], b.look[2] - a.look[2]);
  const sp = (dp + dl * 0.6) * 120;
  const blur = Math.max(0, Math.min(14, (sp - 4) * 0.55));
  return (
    <AbsoluteFill style={{background: '#1B2250'}}>
      <AbsoluteFill style={{filter: blur > 0.3 ? `blur(${blur.toFixed(1)}px)` : undefined}}>
        <ThreeCanvas width={width} height={height} gl={{antialias: true, toneMapping: THREE.NoToneMapping}} camera={{fov: 58, near: 0.05, far: 60, position: [0, 2, 4]}}>
          <Scene t={t} />
        </ThreeCanvas>
      </AbsoluteFill>
      {caps && <Overlay t={t} blur={blur} />}
      <Audio src={staticFile('vo.mp3')} />
    </AbsoluteFill>
  );
};

const Thumb: React.FC<{v: boolean}> = ({v}) => {
  const {width, height} = useVideoConfig();
  THUMB.cam = v ? {pos: [0.6, 2.2, 3.4], look: [-0.15, 1.55, -1.9], fov: 63} : {pos: [0.4, 1.9, 3.6], look: [-1.1, 0.9, -1.9], fov: 48};
  const F = "'Archivo Black', Impact, sans-serif";
  const st = (px: number) => ({WebkitTextStroke: `${px}px #1E1A33`, paintOrder: 'stroke fill' as const});
  return (
    <AbsoluteFill style={{background: '#1B2250'}}>
      <ThreeCanvas width={width} height={height} gl={{antialias: true, toneMapping: THREE.NoToneMapping}} camera={{fov: 50, near: 0.05, far: 60, position: [0, 2, 4]}}>
        <Scene t={27.0} />
      </ThreeCanvas>
      {v ? (
        <div style={{position: 'absolute', left: 60, top: 450, width: 880, fontFamily: F, color: '#fff', lineHeight: 0.95, ...st(14), textShadow: '0 10px 0 rgba(30,26,51,0.9)'}}>
          <div style={{fontSize: 84, whiteSpace: 'nowrap'}}>HOW TO WAKE UP</div><div style={{fontSize: 230, color: '#FFC933', marginTop: 6}}>5 AM</div>
        </div>
      ) : (
        <div style={{position: 'absolute', left: 70, top: 90, width: 900, fontFamily: F, color: '#fff', lineHeight: 0.95, ...st(14), textShadow: '0 10px 0 rgba(30,26,51,0.9)'}}>
          <div style={{fontSize: 130}}>HOW TO</div><div style={{fontSize: 170}}>WAKE UP</div><div style={{fontSize: 270, color: '#FFC933', marginTop: 10}}>5 AM</div>
        </div>
      )}
    </AbsoluteFill>
  );
};

export const Root: React.FC = () => (
  <>
    <Composition id="Film" component={Film} durationInFrames={Math.round(DUR * 60)} fps={60} width={1080} height={1920} />
    <Composition id="Thumb916" component={Thumb} defaultProps={{v: true}} durationInFrames={1} fps={60} width={1080} height={1920} />
    <Composition id="Thumb169" component={Thumb} defaultProps={{v: false}} durationInFrames={1} fps={60} width={1920} height={1080} />
  </>
);
