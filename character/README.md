# Worker character

| File | Use |
|---|---|
| `model/worker.glb` | Textured, skinned model (16 bones, 1.8 m, A-pose). Blender, Unity, Godot, three.js |
| `model/worker.obj` + `.mtl` + `worker_texture.png` | Static mesh, no bones (e.g. for Mixamo auto-rigging) |
| `viewer.html` | Open in a browser: drag to rotate, "Pose joints" to try the joints |
| `joints.json` | Joint rules: rotation limits per bone, in degrees (edit `build/joints.py`) |
| `blender_joint_limits.py` | Turns the rules into Limit Rotation constraints in Blender |
| `out/worker_360.mp4` | 8 s turntable, 1080x1920, 30 fps |

Rebuild: `cd build && npm install && ./run.sh`. The turntable frames come from `node render.js <dir> turn`.
The material is unlit: lighting is the lighting baked into the reference renders.

## Joint rules
- Elbows only bend forward (0 to 140), knees only backward (0 to 135).
- All other joints are held to a natural range; see `joints.json`.
- The GLB stores the limits as custom properties, but glTF has no constraint standard: other apps do not
  enforce them by themselves. In Blender: import `model/worker.glb`, then run `blender_joint_limits.py`.
