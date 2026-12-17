import {Config} from '@remotion/cli/config';
// Mac / Windows: use the GPU through ANGLE. Linux without a GPU: render with scripts/render.mjs (SwiftShader, parallel workers).
if (process.platform === 'darwin' || process.platform === 'win32') Config.setChromiumOpenGlRenderer('angle');
Config.setDelayRenderTimeoutInMilliseconds(300000);
Config.setVideoImageFormat('jpeg');
Config.setJpegQuality(95);
