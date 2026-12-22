import { Composition } from 'remotion';
import { Titan } from './Titan.jsx';
import { FPS, SECONDS, WIDTH, HEIGHT } from '../film/timeline.js';
// quality = sub-frames averaged into each frame. fps and scale can be given on the command line; motion is keyed in seconds.
export const Root = () => <Composition id="Titan" component={Titan} width={WIDTH} height={HEIGHT} fps={FPS} durationInFrames={SECONDS * FPS} defaultProps={{ quality: 16, fps: FPS, width: WIDTH, people: false }} calculateMetadata={({ props }) => ({ fps: props.fps, durationInFrames: SECONDS * props.fps, width: props.width, height: Math.round((props.width * 9) / 16) })} />;
