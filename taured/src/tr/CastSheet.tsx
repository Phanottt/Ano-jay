// Character reference sheets, rendered with the film's own engine: the same rigged Person3D figures, toon shading,
// drawn faces and 4 px ink outline as in the film (no Sculta: characters are always built in cast3d.ts).
// One frame = one view of one character. Frame f: character CAST[floor(f / NV)], view VIEWS[f % NV].
// Render with scripts/cast_sheets.mjs (frames -> guides/cast/<id>_<view>.png), then guides/cast/make_cast_sheets.py.
import React, {useLayoutEffect, useRef} from 'react';
import {AbsoluteFill, continueRender, delayRender, useCurrentFrame, useVideoConfig} from 'remotion';
import * as THREE from 'three';
import {Person3D, pose, Pose3, makeTraveller, makeOfficer, makeGuardTall, makeGuardStout, makeTeller, makeDetective} from './chars/cast3d';
import {Expr} from './chars/draw2d';
import {U, ink, newId, toon} from './materials';
import {MOODS} from './mood';
import {P, hex} from './palette';
import {Post} from './post';

export const CAST: {id: string; name: string; make: () => Person3D}[] = [
  {id: 'traveller', name: 'The traveller (suit, fedora, beard)', make: makeTraveller},
  {id: 'officer', name: 'Officer (peaked cap, glasses, uniform)', make: makeOfficer},
  {id: 'guard_tall', name: 'Guard, tall (tunic, gloves, moustache)', make: makeGuardTall},
  {id: 'guard_stout', name: 'Guard, stout (tunic, gloves)', make: makeGuardStout},
  {id: 'detective', name: 'Detective (trench coat, side parting)', make: makeDetective},
  {id: 'teller', name: 'Clerk / teller (long coat, grey hair)', make: makeTeller},
];
type View = {id: string; yaw: number; face?: Expr; p?: Partial<Pose3>};
export const VIEWS: View[] = [
  {id: 'front', yaw: 0}, {id: 'threeq', yaw: -0.65}, {id: 'side', yaw: -Math.PI / 2}, {id: 'back', yaw: Math.PI},
  {id: 'walk', yaw: -0.65, p: {walk: 1, phase: 0.12}},
  {id: 'face_calm', yaw: -0.25, face: 'calm'}, {id: 'face_puzzled', yaw: -0.25, face: 'puzzled'},
  {id: 'face_uneasy', yaw: -0.25, face: 'uneasy'}, {id: 'face_suspicious', yaw: -0.25, face: 'suspicious'},
  {id: 'face_shocked', yaw: -0.25, face: 'shocked'}, {id: 'face_smile', yaw: -0.25, face: 'smile'},
];
export const NV = VIEWS.length;

class Sheet {
  r: THREE.WebGLRenderer; scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(24, 1, 0.1, 100); post: Post;
  people: Person3D[];
  constructor(public canvas: HTMLCanvasElement, w: number, h: number) {
    this.r = new THREE.WebGLRenderer({canvas, antialias: false, alpha: false, preserveDrawingBuffer: true});
    this.r.setPixelRatio(1); this.r.setSize(w, h, false);
    this.r.outputColorSpace = THREE.LinearSRGBColorSpace; this.r.toneMapping = THREE.NoToneMapping;
    this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
    this.scene.background = new THREE.Color(...hex(P.navy));
    this.post = new Post(this.r, w, h, U); Object.assign(this.post.paper, MOODS.clean);
    // studio key light from the front-right, no fog
    U.uL.value.set(0.55, 0.7, 0.75).normalize(); U.uFog.value.set(1e5, 2e5, 0);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(1.4, 64), toon({lit: '#2B3A57', shade: '#22304A', fog: false, lamps: false}));
    floor.rotation.x = -Math.PI / 2; ink(floor, 'line', newId()); this.scene.add(floor);
    this.people = CAST.map((c) => { const p = c.make(); p.addTo(this.scene); return p; });
  }
  render(f: number, viewH: number) {
    const ci = Math.floor(f / NV) % CAST.length, v = VIEWS[f % NV];
    this.people.forEach((p) => p.hide());
    const p = this.people[ci];
    p.update(new THREE.Vector3(0, 0, 0), v.yaw, pose({expr: v.face ?? 'calm', ...v.p}), 0, this.cam, viewH);
    const hp = new THREE.Vector3(); p.head.getWorldPosition(hp);
    if (v.face) {   // head-and-shoulders close-up
      this.cam.fov = 30; this.cam.position.set(0, hp.y - 0.03, 1.5); this.cam.lookAt(0, hp.y - 0.07, 0);
    } else {        // full figure, whatever its height
      const top = hp.y + 0.35, mid = top * 0.5;
      this.cam.fov = 24; const d = (top * 0.5) / Math.tan(THREE.MathUtils.degToRad(12));
      this.cam.position.set(0, mid + 0.25, d); this.cam.lookAt(0, mid, 0);
    }
    this.cam.updateProjectionMatrix(); this.cam.updateMatrixWorld(true);
    p.update(new THREE.Vector3(0, 0, 0), v.yaw, pose({expr: v.face ?? 'calm', ...v.p}), 0, this.cam, viewH);   // face line width for this camera
    p.uLit.value = 1;
    this.post.render(this.scene, this.cam, null);
  }
}

let SHEET: Sheet | null = null;
export const CastSheet: React.FC = () => {
  const frame = useCurrentFrame();
  const {width, height} = useVideoConfig();
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const h = delayRender('sheet ' + frame);
    if (!SHEET || SHEET.canvas !== ref.current) SHEET = new Sheet(ref.current!, width, height);
    SHEET.render(frame, height);
    continueRender(h);
  }, [frame, width, height]);
  return (
    <AbsoluteFill style={{background: P.navy}}>
      <canvas ref={ref} width={width} height={height} style={{position: 'absolute', width: '100%', height: '100%'}} />
    </AbsoluteFill>
  );
};
