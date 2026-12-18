// The 3D cast on a patch of snow, the camera circling them: the proof that they stay solid from every side (kit cast
// sheet and the "3D when it moves" demo). who = one figure, or 'all' in a row. One full orbit per composition length.
import React, {useLayoutEffect, useRef} from 'react';
import * as THREE from 'three';
import {AbsoluteFill, continueRender, delayRender, useCurrentFrame, useVideoConfig} from 'remotion';
import {Andreas3D, NeighbourMan3D, NeighbourWoman3D} from './chars/people3d';
import {Intruder3D} from './chars/intruder3d';
import {A0, N0} from './chars/draw';
import {toon, U} from './materials';
import {Post} from './post';
import {P} from './palette';
import {fovOf} from './camera';

export type Who = 'all' | 'andreas' | 'man' | 'woman' | 'intruder';
type Rig = {r: THREE.WebGLRenderer; post: Post; scene: THREE.Scene; cam: THREE.PerspectiveCamera; a: Andreas3D; m: NeighbourMan3D; w: NeighbourWoman3D; i: Intruder3D; canvas: HTMLCanvasElement};
let RIG: Rig | null = null;

function rig(canvas: HTMLCanvasElement, W: number, H: number): Rig {
  if (RIG && RIG.canvas === canvas) return RIG;
  const r = new THREE.WebGLRenderer({canvas, antialias: false, preserveDrawingBuffer: true});
  r.setPixelRatio(1); r.setSize(W, H, false); r.outputColorSpace = THREE.LinearSRGBColorSpace; r.toneMapping = THREE.NoToneMapping;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(P.navy);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(30, 64).rotateX(-Math.PI / 2), toon({lit: P.snow, shade: P.snowShade, fog: false}));
  ground.userData.ink = 'none'; scene.add(ground);
  const a = new Andreas3D(), m = new NeighbourMan3D(), w = new NeighbourWoman3D(), i = new Intruder3D();
  for (const f of [a, m, w, i]) f.addTo(scene);
  const cam = new THREE.PerspectiveCamera(40, W / H, 0.05, 200);
  RIG = {r, post: new Post(r, W, H, U), scene, cam, a, m, w, i, canvas};
  return RIG;
}

export const Turntable: React.FC<{who: Who}> = ({who}) => {
  const frame = useCurrentFrame(); const {width, height, durationInFrames} = useVideoConfig();
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const h = delayRender('turn ' + frame);
    const R = rig(ref.current!, width, height);
    const u = frame / durationInFrames, ang = u * Math.PI * 2;
    for (let k = 0; k < 6; k++) U.uLampK.value[k] = 0;
    U.uDawn.value = 0;
    const show = (w: Who) => who === 'all' || who === w;
    const X: Record<Exclude<Who, 'all'>, number> = who === 'all' ? {man: -1.35, woman: -0.45, andreas: 0.45, intruder: 1.4} : {man: 0, woman: 0, andreas: 0, intruder: 0};
    const at = (x: number) => new THREE.Vector3(x, 0, 0);
    if (show('andreas')) { R.a.update(at(X.andreas), 0, {...A0, lantern: 0.55, expr: 'uneasy', look: [0.2, 0.1]}, 'out', R.cam, height); R.a.light([]); } else R.a.hide();
    if (show('man')) { R.m.update(at(X.man), 0, {...N0, expr: 'uneasy'}, 'out', R.cam, height); R.m.light([]); } else R.m.hide();
    if (show('woman')) { R.w.update(at(X.woman), 0, {...N0, expr: 'uneasy'}, 'out', R.cam, height); R.w.light([]); } else R.w.hide();
    if (show('intruder')) R.i.update(at(X.intruder), 0, {walk: 0, phase: 0, tilt: 0.12, lean: 0.02, look: 0, watch: 1, breath: frame / 26}); else R.i.hide();
    // the orbit: starts in front, goes all the way round, with a gentle crane (high at the back, low in front)
    const dist = who === 'all' ? 7.2 : 3.3, mm = who === 'all' ? 30 : 35;
    const cy = 1.05 + 0.75 * (1 - Math.cos(ang)) / 2;
    R.cam.fov = fovOf(mm); R.cam.aspect = width / height;
    R.cam.position.set(Math.sin(ang) * dist, cy, Math.cos(ang) * dist);
    R.cam.lookAt(0, 0.88, 0); R.cam.updateProjectionMatrix(); R.cam.updateMatrixWorld();
    // a second pass so the face line widths use this frame's camera
    if (show('andreas')) R.a.update(at(X.andreas), 0, {...A0, lantern: 0.55, expr: 'uneasy', look: [0.2, 0.1]}, 'out', R.cam, height);
    if (show('man')) R.m.update(at(X.man), 0, {...N0, expr: 'uneasy'}, 'out', R.cam, height);
    if (show('woman')) R.w.update(at(X.woman), 0, {...N0, expr: 'uneasy'}, 'out', R.cam, height);
    R.post.fade = 0; R.post.render(R.scene, R.cam, null);
    continueRender(h);
  }, [frame, width, height, who, durationInFrames]);
  return <AbsoluteFill style={{background: P.navy}}><canvas ref={ref} width={width} height={height} style={{width: '100%', height: '100%'}} /></AbsoluteFill>;
};
