// Renders any frame of the film on a canvas.
import { Stage } from '../engine/stage.js';
import { buildScene } from '../scene/index.js';
import { FPS, SHUTTER, LEAD, ease } from './timeline.js';
import { lids, BLACK } from './car.js';
export class Film {
  constructor(canvas, w, h, { assets = '/', samples = 16, fps = FPS, people = false } = {}) { this.stage = new Stage(canvas, w, h); this.samples = samples; this.fps = fps; this.ready = buildScene(this.stage, assets, { people }); }
  async render(f) {
    const S = await this.ready, t = f / this.fps - LEAD, n = this.samples % 7 === 0 ? this.samples + 1 : this.samples, lid = lids(t), fade = t >= BLACK ? 0 : ease(0, 0.12, lid);
    this.stage.render({ time: t, shutter: SHUTTER / this.fps, samples: n, seed: f, look: { ...S.look(t), fade, lid }, camera: S.camera, update: S.update });
  }
}
