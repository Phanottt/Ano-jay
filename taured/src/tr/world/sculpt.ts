// Things and places modelled in Sculta (.glb in public/sculpt/, scripts and sheets in guides/props/), shaded like the
// rest of the film: every part gets the flat two-tone toon material in its own colour and the ink outline.
// Sculta is for THINGS AND PLACES only: characters are always Person3D (chars/cast3d.ts).
// The GLBs are Y-up, metres, origin on the floor at the footprint centre, front facing +Z (Blender -Y), so they drop
// into the world with B2T like any other prop. Parts keep their names ("chair_seat", "lamp_bulb" ...).
// Material roles by name: *glow* = emissive in its own colour (lamp_glow / fire_glow = amber lamplight, screen_glow = pale cyan screens), glass = see-through, no ink.
//
// In a Remotion component (loading is async, so hold the frame):
//   const [h] = useState(() => delayRender('props'));
//   useEffect(() => { loadSculpt(staticFile('sculpt/desk.glb'), Z.office).then((o) => { o.position.set(...); W.add(o); continueRender(h); }); }, []);
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {ink, newId, toon} from '../materials';
import {shadeOf} from '../chars/cast3d';

const hexOf = (m: THREE.Material) => '#' + ((m as THREE.MeshStandardMaterial).color ?? new THREE.Color(1, 1, 1)).getHexString();

/** swap the GLB's materials for toon ones and register the meshes for the ink outline pass */
export function toonifySculpt(root: THREE.Object3D, zone = 0, outline = true) {
  const cache = new Map<string, THREE.ShaderMaterial>();
  const interior = zone !== 0;
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const src = mesh.material as THREE.Material, name = (src.name || '').toLowerCase(), lit = hexOf(src);
    const kind = name.includes('glow') ? 'glow' : name.includes('glass') ? 'glass' : 'solid';
    const key = kind + lit;
    let mat = cache.get(key);
    if (!mat) {
      mat = kind === 'glow' ? toon({lit, emissive: true, zone, interior, fog: false})
        : kind === 'glass' ? toon({lit, shade: shadeOf(lit), zone, interior, opacity: 0.38, depthWrite: false})
        : toon({lit, shade: shadeOf(lit), zone, interior, t1: 0.1});
      cache.set(key, mat);
    }
    mesh.material = mat;
    mesh.frustumCulled = false;
    ink(mesh, kind === 'glass' || !outline ? 'none' : 'line', newId());
  });
  return root;
}

const loader = new GLTFLoader();
/** load one Sculta .glb and return its toon-shaded root */
export async function loadSculpt(url: string, zone = 0, outline = true): Promise<THREE.Group> {
  const g = await loader.loadAsync(url);
  return toonifySculpt(g.scene, zone, outline) as THREE.Group;
}
