// Renders any frame of the film on a canvas.
import { Stage } from '../engine/stage.js';
import { buildScene } from '../scene/index.js';
import { FPS, SHUTTER, SECONDS, ease } from './timeline.js';
export class Film {
  constructor(canvas, w, h, { assets = '/', samples = 16, fps = FPS } = {}) { this.stage = new Stage(canvas, w, h); this.samples = samples; this.fps = fps; this.ready = buildScene(this.stage, assets); }
  async render(f) {
    const S = await this.ready, t = f / this.fps, n = this.samples % 7 === 0 ? this.samples + 1 : this.samples, fade = ease(0, 0.9, t) * (1 - ease(27.2, 27.6, t));
    this.stage.render({ time: t, shutter: SHUTTER / this.fps, samples: n, seed: f, look: { ...S.look(t), fade }, camera: S.camera, update: S.update }); void SECONDS;
  }
}
