// Load a Sculta base-cast character (.glb from references/characters/glb, copied to public/cast/) and shade it like the
// rest of the film: every part gets the flat two-tone toon material in its own colour and the ink outline.
// The GLBs are already Y-up, metres, feet on y = 0, facing +Z (Blender -Y), so they drop into the world with
// B2T(x, y, z) like any other prop. Parts keep their names (head, hair, torso, upperarm_R, hand_L ...): find
// one with root.getObjectByName('forearm_R') to pose or hide it.
//
// Usage inside a Remotion component (loading is async, so hold the frame):
//   const [h] = useState(() => delayRender('cast'));
//   useEffect(() => { loadBaseCast(staticFile('cast/man_average.glb'), Z.hall).then((o) => { scene.add(o); continueRender(h); }); }, []);
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {ink, newId, toon} from '../materials';
import {shadeOf} from './cast3d';

const toHex = (m: THREE.Material) => {
  const c = (m as THREE.MeshStandardMaterial).color ?? new THREE.Color(1, 1, 1);
  return '#' + c.getHexString();
};

/** swap the GLB's standard materials for toon ones and register every mesh for the ink outline pass */
export function toonify(root: THREE.Object3D, zone = 0, outline = true) {
  const cache = new Map<string, THREE.ShaderMaterial>();
  const id = newId();                       // one id for the whole figure: outlines only on its silhouette
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const src = mesh.material as THREE.Material;
    const lit = toHex(src);
    let mat = cache.get(lit);
    if (!mat) { mat = toon({lit, shade: shadeOf(lit), smooth: true, t1: 0.12, charLit: true, zone, interior: zone !== 0}); cache.set(lit, mat); }
    mesh.material = mat;
    mesh.frustumCulled = false;
    ink(mesh, outline ? 'line' : 'none', id);
  });
  return root;
}

const loader = new GLTFLoader();
/** load one base-cast .glb and return its toon-shaded root, ready to add to the scene */
export async function loadBaseCast(url: string, zone = 0, outline = true): Promise<THREE.Group> {
  const g = await loader.loadAsync(url);
  return toonify(g.scene, zone, outline) as THREE.Group;
}
