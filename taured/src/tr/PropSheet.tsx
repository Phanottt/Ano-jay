// Reference renders of the Sculta things and places, in the film's look (toon shading, ink outline, lamplight glow).
// Frame f: item SCULPT[floor(f / 2)], view f % 2 (0 = three-quarter hero, 1 = front / eye level).
// Render: node scripts/stills.mjs PropSheet out/propsheet $(seq -s, 0 <2*items-1>) --scale 0.5 --rebundle
// then guides/props/make_prop_sheets.py out/propsheet.
import React, {useEffect, useLayoutEffect, useRef, useState} from 'react';
import {AbsoluteFill, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import * as THREE from 'three';
import {U, ink, newId, toon} from './materials';
import {MOODS} from './mood';
import {P, hex} from './palette';
import {Post} from './post';
import {SCULPT} from './sculptIndex';
import {loadSculpt} from './world/sculpt';

export const PROP_VIEWS = 2;

class Sheet {
  r: THREE.WebGLRenderer; scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(30, 1, 0.05, 500); post: Post;
  items: THREE.Group[] = []; floor: THREE.Mesh;
  constructor(public canvas: HTMLCanvasElement, w: number, h: number, items: THREE.Group[]) {
    this.r = new THREE.WebGLRenderer({canvas, antialias: false, alpha: false, preserveDrawingBuffer: true});
    this.r.setPixelRatio(1); this.r.setSize(w, h, false);
    this.r.outputColorSpace = THREE.LinearSRGBColorSpace; this.r.toneMapping = THREE.NoToneMapping;
    this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
    this.scene.background = new THREE.Color(...hex(P.navy));
    this.post = new Post(this.r, w, h, U); Object.assign(this.post.paper, MOODS.clean);
    U.uL.value.set(0.5, 0.75, 0.65).normalize(); U.uFog.value.set(1e5, 2e5, 0);
    this.floor = new THREE.Mesh(new THREE.CircleGeometry(1, 64), toon({lit: '#2B3A57', shade: '#22304A', fog: false, lamps: false}));
    this.floor.rotation.x = -Math.PI / 2; ink(this.floor, 'line', newId()); this.scene.add(this.floor);
    this.items = items; for (const o of items) { o.visible = false; this.scene.add(o); }
  }
  render(f: number) {
    const i = Math.floor(f / PROP_VIEWS) % this.items.length, v = f % PROP_VIEWS, place = SCULPT[i].kind === 'place';
    this.items.forEach((o, k) => (o.visible = k === i));
    const o = this.items[i]; o.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(o);
    // props that stand on the floor get a small disc under them; wall and ceiling pieces and places do not
    const onFloor = !place && Math.abs(box.min.y) < 0.01;
    const sz0 = box.getSize(new THREE.Vector3()), c0 = box.getCenter(new THREE.Vector3());
    this.floor.visible = onFloor;
    const fr = Math.max(sz0.x, sz0.z) * 0.62 + 0.08; this.floor.scale.setScalar(fr); this.floor.position.set(c0.x, -0.002, c0.z);
    // frame the prop and its disc together, so nothing is cropped
    if (onFloor) box.union(new THREE.Box3(new THREE.Vector3(c0.x - fr, 0, c0.z - fr), new THREE.Vector3(c0.x + fr, 0, c0.z + fr)));
    const size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
    const R = size.length() / 2;
    // three-quarter from the front-left and above; view 1: straight on, lower
    const dir = v === 0 ? (place ? new THREE.Vector3(-0.32, 0.9, 0.78) : new THREE.Vector3(-0.62, 0.42, 0.68)) : new THREE.Vector3(0, place ? 0.42 : 0.12, 1);
    dir.normalize();
    this.cam.fov = 30;
    // exact fit: start from the bounding sphere, then move in or out until the box corners fill 88 % of the frame
    let d = (R * 1.08) / Math.sin(THREE.MathUtils.degToRad(this.cam.fov / 2));
    const corners = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => new THREE.Vector3(k & 1 ? box.max.x : box.min.x, k & 2 ? box.max.y : box.min.y, k & 4 ? box.max.z : box.min.z));
    for (let it = 0; it < 6; it++) {
      this.cam.position.copy(c).addScaledVector(dir, d); this.cam.lookAt(c);
      this.cam.near = Math.max(0.02, d - R * 3); this.cam.far = d + R * 4;
      this.cam.updateProjectionMatrix(); this.cam.updateMatrixWorld(true);
      let m = 0; for (const q of corners) { const n = q.clone().project(this.cam); m = Math.max(m, Math.abs(n.x), Math.abs(n.y)); }
      d *= 0.35 + 0.65 * (m / (place ? 0.94 : 0.88));
    }
    this.cam.position.copy(c).addScaledVector(dir, d); this.cam.lookAt(c);
    this.cam.near = Math.max(0.02, d - R * 3); this.cam.far = d + R * 4;
    this.cam.updateProjectionMatrix(); this.cam.updateMatrixWorld(true);
    this.post.render(this.scene, this.cam, null);
  }
}

let SHEET: Sheet | null = null;
let LOADED: Promise<THREE.Group[]> | null = null;
export const PropSheet: React.FC = () => {
  const frame = useCurrentFrame();
  const {width, height} = useVideoConfig();
  const ref = useRef<HTMLCanvasElement>(null);
  const [items, setItems] = useState<THREE.Group[] | null>(null);
  const [lh] = useState(() => delayRender('load sculpt'));
  useEffect(() => {
    LOADED ??= Promise.all(SCULPT.map((s) => loadSculpt(staticFile(`sculpt/${s.id}.glb`), 0)));
    LOADED.then((g) => { setItems(g); continueRender(lh); });
  }, [lh]);
  useLayoutEffect(() => {
    if (!items) return;
    const h = delayRender('prop ' + frame);
    if (!SHEET || SHEET.canvas !== ref.current) SHEET = new Sheet(ref.current!, width, height, items);
    SHEET.render(frame);
    continueRender(h);
  }, [frame, width, height, items]);
  return (
    <AbsoluteFill style={{background: P.navy}}>
      <canvas ref={ref} width={width} height={height} style={{position: 'absolute', width: '100%', height: '100%'}} />
    </AbsoluteFill>
  );
};
