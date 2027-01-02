# Worker character

| File | Use |
|---|---|
| `model/worker.glb` | Textured, skinned model (16 bones, 1.8 m, A-pose). Blender, Unity, Godot, three.js |
| `model/worker.obj` + `.mtl` + `worker_texture.png` | Static mesh, no bones (e.g. for Mixamo auto-rigging) |
| `viewer.html` | Open in a browser: drag to rotate |
| `out/worker_360.mp4` | 8 s turntable, 1080x1920, 30 fps |

Rebuild: `cd build && npm install && ./run.sh`. The turntable frames come from `node render.js <dir> turn`.
The material is unlit: lighting is the lighting baked into the reference renders.
