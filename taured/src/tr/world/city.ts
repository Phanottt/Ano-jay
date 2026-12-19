// Tokyo at night, south of the airport: the street (asphalt, kerbs, tram rails, zebra crossing, street lamps, telephone
// poles and wires, parked 1950s cars), low shops, the city blocks, a skyline ring, Mt Fuji far to the south-west, and the
// tall 1950s hotel (no balconies) with ONE lit window high up. Behind that window: the hotel room and the corridor.
// Blender coordinates. Hotel north facade at y = HOTEL.y; the room is on floor 8.
import * as THREE from 'three';
import {P} from '../palette';
import {Z, toon} from '../materials';
import {Batch, box, canvasTex, chair, cylAx, cylZ, panel, rbox, shadeHex, slabZ, sphere, suitcase, wall, type V} from './kit';
import {mergeG} from './hall';
import {rng} from '../math';

export const HOTEL = {x0: -9.5, x1: 9.5, y: -50, y1: -64, floor: 3.2, floors: 10};
/** the room behind the lit window (floor 8) and the corridor behind it */
export const ROOM = {x0: -2.2, x1: 2.2, y0: -55, y1: -50, z0: 25.6, z1: 28.85, winX: 0, winW: 1.5, winZ0: 26.5, winZ1: 28.3, doorX: 1.2, doorW: 0.92};
export const CORR = {x0: -9, x1: 9, y0: -57.3, y1: -55};

export type CityHandles = {
  streetLamps: {p: THREE.Vector3; r: number}[];
  roomLamp: THREE.Vector3; corrLamps: THREE.Vector3[];
  setRoomWindow(k: number): void;             // the lit window (amber 1 -> dark 0)
  door: THREE.Group;                          // the room door (hinge at its west edge), rotate .rotation.z
  briefcase: THREE.Group;                     // T's briefcase in the room (hide when "gone")
  bedCover: THREE.Mesh;                       // the bed: slept-in (crumpled) vs made
  bedMade: THREE.Mesh;
  dawnWin: THREE.Mesh;                        // corridor end window (night navy -> dawn grey)
};
const T = (v: V) => new THREE.Vector3(v[0], v[2], -v[1]);

export function buildCity(W: THREE.Group): CityHandles {
  const R = rng(1954), zo = Z.out;
  const b = new Batch();
  const EX = (lit: string, shade?: string) => ({lit, shade: shade ?? shadeHex(lit), zone: zo});
  // ---------------- the street (runs east-west at y -16..-24)
  b.add({...EX(P.street, '#1E2738'), pattern: {kind: 6, s: 1.6, c2: '#2C364A', c3: '#3E4A60'}}, slabZ(-200, 200, -24, -16, 0.02, true, [], 20), 'none');
  // sidewalks with paving slabs, kerbs
  b.add({...EX(P.kerb, '#2E384C'), pattern: {kind: 7, s: 1.2, c2: '#424E64', c3: '#2A3446'}}, [slabZ(-200, 200, -16, -12, 0.16, true, [], 20), slabZ(-200, 200, -28, -24, 0.16, true, [], 20)], 'none');
  b.add(EX('#4A566C', '#36425A'), [box(-200, -16.15, 0, 200, -16, 0.16), box(-200, -24, 0, 200, -23.85, 0.16)]);
  // tram rails, lane dashes, zebra
  const marks: THREE.BufferGeometry[] = [];
  for (const y of [-19.2, -18.0, -22.0, -20.8]) marks.push(box(-200, y - 0.04, 0.02, 200, y + 0.04, 0.05));
  b.add(EX('#6E7A8D', '#4E5A6D'), marks, 'none');
  const dash: THREE.BufferGeometry[] = [];
  for (let x = -200; x < 200; x += 6) dash.push(box(x, -20.05, 0.025, x + 3, -19.95, 0.03));
  for (let k = 0; k < 8; k++) dash.push(box(-4.5 + k * 0.6 * 1.0 + 0.0, -23.6, 0.025, -4.2 + k * 0.6, -16.4, 0.03).translate(0, 0, 0));
  b.add({lit: '#9AA6B8', shade: '#7A8698', zone: zo}, dash, 'none');
  // street lamps (amber) on both pavements, and telephone poles with wires
  const streetLamps: {p: THREE.Vector3; r: number}[] = [];
  for (let x = -84; x <= 84; x += 16) for (const [y, f] of [[-15.0, -1], [-25.0, 1]] as const) {
    const xx = x + (f > 0 ? 8 : 0);
    b.add(EX('#3A4458', '#262F44'), [cylZ(xx, y, 0.16, 5.6, 0.09, 0.06, 8), cylZ(xx, y, 0.16, 0.6, 0.16, 0.14, 10), rbox(xx, y + f * 0.6, 5.6, 0.08, 1.3, 0.08)]);
    b.add(EX('#2A3244', '#1C2232'), shade(xx, y + f * 1.2, 5.25, 5.55, 0.34, 0.12), 'line');
    b.add({lit: P.amber, emissive: true, zone: zo}, sphere(xx, y + f * 1.2, 5.25, 0.15, 1, 1, 0.7, 10), 'line');
    streetLamps.push({p: T([xx, y + f * 1.2, 5.0]), r: 7.5});
  }
  const poles: THREE.BufferGeometry[] = [], wires: THREE.BufferGeometry[] = [];
  const PY = -27.2;
  for (let x = -96; x <= 96; x += 24) {
    poles.push(cylZ(x, PY, 0, 9.5, 0.14, 0.11, 8), rbox(x, PY, 8.8, 0.12, 2.2, 0.12), rbox(x, PY, 8.0, 0.1, 1.6, 0.1));
    if (x < 96) for (const [dy, z] of [[-1.0, 8.9], [-0.4, 8.9], [0.4, 8.9], [1.0, 8.9], [-0.7, 8.1], [0.7, 8.1]] as const) {
      const c = new THREE.QuadraticBezierCurve3(new THREE.Vector3(x, PY + dy, z), new THREE.Vector3(x + 12, PY + dy, z - 0.9), new THREE.Vector3(x + 24, PY + dy, z));
      wires.push(new THREE.TubeGeometry(c, 16, 0.018, 4));
    }
  }
  b.add(EX('#3A3530', '#2A2622'), poles); b.add(EX(P.ink, P.ink), wires, 'none');
  // parked cars (rounded 1950s saloons)
  const car = (x: number, y: number, yaw: number, col: string) => {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const at = (f: number, l: number, z: number, lx: number, ly: number, lz: number) => rbox(x + c * f - s * l, y + s * f + c * l, z, lx, ly, lz, yaw);
    b.add({...EX(col), pattern: undefined}, [at(0, 0, 0.62, 4.6, 1.75, 0.6), at(-0.2, 0, 1.15, 2.4, 1.55, 0.5), at(2.0, 0, 0.75, 0.8, 1.7, 0.5)]);
    b.add(EX('#1A2538', '#121A28'), [at(-0.2, 0.79, 1.15, 2.1, 0.02, 0.36), at(-0.2, -0.79, 1.15, 2.1, 0.02, 0.36), at(0.95, 0, 1.15, 0.04, 1.4, 0.36), at(-1.42, 0, 1.15, 0.04, 1.4, 0.36)], 'line');
    for (const f of [-1.5, 1.5]) for (const l of [-0.86, 0.86]) { const w = cylAx('y', 0, 0, 0, 0.26, 0.36, 14); w.rotateZ(yaw); w.translate(x + c * f - s * l, y + s * f + c * l, 0.38); b.add(EX('#15181E', '#0E1014'), w, 'line'); }
    b.add(EX('#AEB8C4', '#8E98A4'), [at(2.42, 0, 0.55, 0.12, 1.7, 0.16), at(-2.32, 0, 0.55, 0.12, 1.7, 0.16)], 'line');
  };
  car(-14, -17.3, 0, '#5A6B7F'); car(-6.5, -17.3, 0, '#7A3B3B'); car(11, -22.7, Math.PI, '#3E4E6A'); car(22, -17.3, 0, '#6E6A60'); car(-30, -22.7, Math.PI, '#2B3F62'); car(36, -22.7, Math.PI, '#4E5E54');
  // ---------------- buildings: low shops along the street, city blocks around, the skyline ring
  const lit: THREE.BufferGeometry[] = [], dark: THREE.BufferGeometry[] = [];
  const block = (x0: number, y0: number, x1: number, y1: number, hgt: number, litP: number, facing: 'n' | 's' | 'both', col: string) => {
    b.add({...EX(col, shadeHex(col, 0.72))}, box(x0, y0, 0, x1, y1, hgt));
    b.add(EX(shadeHex(col, 0.6), shadeHex(col, 0.5)), box(x0 - 0.15, y0 - 0.15, hgt, x1 + 0.15, y1 + 0.15, hgt + 0.3));
    const fl = Math.floor((hgt - 0.6) / 3.1);
    for (let f = 0; f < fl; f++) for (let x = x0 + 1.0; x < x1 - 0.8; x += 2.2) {
      for (const side of facing === 'both' ? ['n', 's'] : [facing]) {
        const y = side === 'n' ? y1 + 0.02 : y0 - 0.06;
        const g = box(x, y, 1.1 + f * 3.1, x + 1.2, y + 0.04, 2.6 + f * 3.1);
        (R() < litP ? lit : dark).push(g);
      }
    }
  };
  // shops on the north side of the street (between hall and street) and south side
  for (let x = -60; x < 60; x += 9) { if (x > -20 && x < 16) continue; block(x, -11.5, x + 8, -4, 6 + R() * 3, 0.15, 's', R() < 0.5 ? P.bldg : '#36425A'); }
  for (let x = -70; x < 70; x += 10) { if (x > -14 && x < 12) continue; block(x, -40, x + 9, -28.5, 6.5 + R() * 4, 0.2, 'n', R() < 0.5 ? P.bldg : '#323E56'); }
  // low shops right across from the hotel (kept low so the hotel window reads)
  for (const x of [-12, -3, 6]) block(x, -40, x + 8, -28.5, 5.5, 0.25, 'n', '#36425A');
  // blocks beside and behind the hotel
  for (const [x0, y0, x1, y1, hh] of [[-26, -62, -12, -46, 18], [12, -60, 26, -45, 15], [-40, -70, -28, -52, 24], [30, -72, 44, -54, 21], [-10, -86, 10, -70, 28], [-30, -96, -14, -80, 34], [16, -92, 32, -78, 26]] as const)
    block(x0, y0, x1, y1, hh, 0.12, 'n', R() < 0.5 ? P.bldg : '#2A364C');
  // west and east of the hall: warehouses
  for (const [x0, y0, x1, y1, hh] of [[-60, -6, -42, 8, 9], [20, -6, 40, 8, 8], [44, -8, 64, 6, 10]] as const) block(x0, y0, x1, y1, hh, 0.08, 'both', P.bldg);
  // skyline ring
  for (let i = 0; i < 90; i++) {
    const a = Math.PI * (1.02 + R() * 0.96), r = 170 + R() * 230, cx = Math.cos(a) * r, cy = Math.sin(a) * r * 0.9 - 40;
    const w = 10 + R() * 18, d = 10 + R() * 16, hh = 8 + R() * 34;
    b.add(EX(R() < 0.5 ? '#25324A' : '#1E2A40', '#18223A'), box(cx - w / 2, cy - d / 2, 0, cx + w / 2, cy + d / 2, hh), 'line');
    for (let k = 0; k < 6; k++) if (R() < 0.6) lit.push(box(cx - w / 2 + R() * (w - 1.5), cy + d / 2 + 0.05, 2 + R() * (hh - 4), cx - w / 2 + R() * (w - 1.5) + 1.2, cy + d / 2 + 0.1, 0).translate(0, 0, 0));
  }
  // Mt Fuji (far, south-west) with a snow cap
  const fuji = new THREE.CylinderGeometry(40, 900, 520, 40, 1); fuji.rotateX(Math.PI / 2); fuji.translate(-1500, -1200, 260);
  b.add({lit: P.fuji, shade: '#26385E', zone: zo}, fuji, 'line');
  const cap = new THREE.CylinderGeometry(40, 260, 150, 40, 1); cap.rotateX(Math.PI / 2); cap.translate(-1500, -1200, 447);
  b.add({lit: P.fujiSnow, shade: '#9AA6B8', zone: zo}, cap, 'none');
  // low hills ring
  for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI * 2, r = 900 + (i % 3) * 120; const hh = 40 + (i * 37) % 70;
    const g = new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2); g.rotateX(Math.PI / 2); g.scale(220, 220, hh); g.translate(Math.cos(a) * r, Math.sin(a) * r, 0);
    b.add({lit: '#1E2A44', shade: '#18223A', zone: zo}, g, 'none'); }

  // ---------------- the hotel (no balconies). Window grid: 7 columns x floors 1..9; the room window is a hole.
  const H = HOTEL, fh = H.floor, top = fh * H.floors;
  const cols = [-7.5, -5, -2.5, 0, 2.5, 5, 7.5];
  const holes: [number, number, number, number][] = [[ROOM.winX - ROOM.winW / 2, ROOM.winX + ROOM.winW / 2, ROOM.winZ0, ROOM.winZ1]];
  b.add({...EX(P.hotel, P.hotelShade), pattern: {kind: 7, axis: 1, s: 0.9, c2: '#525E74', c3: '#3A4560'}}, wall('n', H.y, H.x0, H.x1, 0, top, holes, 1.5));
  b.add({...EX(P.hotel, P.hotelShade), pattern: {kind: 7, axis: 2, s: 0.9, c2: '#525E74', c3: '#3A4560'}}, [wall('e', H.x1, H.y1, H.y, 0, top, [], 3), wall('w', H.x0, H.y1, H.y, 0, top, [], 3)]);
  b.add(EX(P.hotelShade), [wall('s', H.y1, H.x0, H.x1, 0, top, [], 3), slabZ(H.x0, H.x1, H.y1, H.y, top, true)]);
  // pilasters, floor bands, cornice, a parapet, a rooftop sign frame and a water tank
  const trim: THREE.BufferGeometry[] = [];
  for (const x of [-8.75, -6.25, -3.75, -1.25, 1.25, 3.75, 6.25, 8.75]) trim.push(box(x - 0.18, H.y, 3.6, x + 0.18, H.y + 0.22, top));
  for (let f = 1; f <= H.floors; f++) trim.push(box(H.x0, H.y, f * fh - 0.14, H.x1, H.y + 0.3, f * fh + 0.08));
  trim.push(box(H.x0 - 0.3, H.y - 0.3, top, H.x1 + 0.3, H.y + 0.45, top + 0.6), box(H.x0 - 0.3, H.y1 - 0.3, top, H.x0 + 0.1, H.y + 0.45, top + 0.6), box(H.x1 - 0.1, H.y1 - 0.3, top, H.x1 + 0.3, H.y + 0.45, top + 0.6));
  b.add(EX('#56627A', '#3E4A62'), trim);
  b.add(EX('#3A4458', '#262F44'), [cylZ(5, -58, top, top + 3.4, 1.3, 1.3, 16), cylZ(5, -58, top + 3.4, top + 4.0, 1.4, 0.2, 16), box(-6, -52, top + 0.6, -5.8, -51.8, top + 4.6), box(5.8, -52, top + 0.6, 6, -51.8, top + 4.6)]);
  const hsign = canvasTex(1024, 220, (g, w, hh) => { g.fillStyle = '#1E2740'; g.fillRect(0, 0, w, hh); g.strokeStyle = '#C3CCD8'; g.lineWidth = 10; g.strokeRect(12, 12, w - 24, hh - 24);
    g.fillStyle = '#E3DCCB'; g.textAlign = 'center'; g.font = '700 120px "Space Grotesk", "DejaVu Sans", sans-serif'; g.fillText('HOTEL', w / 2, 152); });
  panel(W, hsign, [0, -51.85, top + 2.8], 12, 2.6, 'n', {zone: zo});
  // window grid
  const hwin: THREE.BufferGeometry[] = [], sills: THREE.BufferGeometry[] = [];
  for (let f = 1; f < H.floors; f++) for (const x of cols) {
    const z0 = f * fh + 0.9, z1 = f * fh + 2.7;
    sills.push(box(x - 0.85, H.y, z0 - 0.12, x + 0.85, H.y + 0.24, z0), box(x - 0.82, H.y, z1, x + 0.82, H.y + 0.12, z1 + 0.14));
    if (f === 8 && x === 0) continue;
    hwin.push(box(x - 0.75, H.y + 0.01, z0, x + 0.75, H.y + 0.04, z1));
  }
  b.add(EX('#56627A', '#3E4A62'), sills);
  b.add(EX(P.glassDark, '#141E2E'), hwin, 'line');
  // window frames (muntins) over the dark glass
  const mun: THREE.BufferGeometry[] = [];
  for (let f = 1; f < H.floors; f++) for (const x of cols) { const z0 = f * fh + 0.9, z1 = f * fh + 2.7;
    mun.push(box(x - 0.03, H.y + 0.04, z0, x + 0.03, H.y + 0.08, z1), box(x - 0.75, H.y + 0.04, (z0 + z1) / 2 + 0.2, x + 0.75, H.y + 0.08, (z0 + z1) / 2 + 0.26)); }
  b.add(EX('#2A3448', '#1E2738'), mun, 'none');
  // ground floor: lobby glass (lit), canopy, doors, steps, two lamps by the door
  lit.push(box(-8.6, H.y + 0.02, 0.4, -1.4, H.y + 0.05, 2.9), box(1.4, H.y + 0.02, 0.4, 8.6, H.y + 0.05, 2.9));
  b.add(EX('#2A3448', '#1E2738'), [box(-1.4, H.y + 0.02, 0, 1.4, H.y + 0.08, 2.6), box(-2.2, H.y, 3.0, 2.2, H.y + 2.4, 3.25), box(-2.6, H.y, 0, 2.6, H.y + 1.2, 0.16)]);
  for (const x of [-4.8, -2.4, 0, 2.4, 4.8]) if (x !== 0) b.add(EX('#2A3448'), box(x - 0.08, H.y + 0.02, 0.4, x + 0.08, H.y + 0.1, 2.9));
  // ---------------- the room (floor 8): inward walls, floor (carpet), ceiling, furniture
  const zr = Z.room, IN = (l: string, s?: string) => ({lit: l, shade: s ?? shadeHex(l), zone: zr, interior: true});
  const Rm = ROOM;
  b.add({...IN(P.carpet, P.carpetBorder), pattern: {kind: 4, s: 0.5, c2: '#6A4A50', c3: P.carpetBorder}}, slabZ(Rm.x0, Rm.x1, Rm.y0, Rm.y1, Rm.z0 + 0.01, true, [], 1.5));
  b.add(IN('#5A606E', '#44495A'), slabZ(Rm.x0, Rm.x1, Rm.y0, Rm.y1, Rm.z1, false, [], 2));
  const wp = {...IN(P.roomWall, P.roomWallShade), pattern: {kind: 3 as const, axis: 1 as const, s: 0.5, c2: P.wallpaperLine, c3: '#7A8196'}};
  b.add(wp, [wall('s', Rm.y1 - 0.02, Rm.x0, Rm.x1, Rm.z0, Rm.z1, [[Rm.winX - Rm.winW / 2, Rm.winX + Rm.winW / 2, Rm.winZ0, Rm.winZ1]], 1),
    wall('n', Rm.y0, Rm.x0, Rm.x1, Rm.z0, Rm.z1, [[Rm.doorX - Rm.doorW / 2, Rm.doorX + Rm.doorW / 2, Rm.z0, Rm.z0 + 2.1]], 1)]);
  b.add({...wp, pattern: {...wp.pattern, axis: 2 as const}}, [wall('w', Rm.x1, Rm.y0, Rm.y1, Rm.z0, Rm.z1, [], 1), wall('e', Rm.x0, Rm.y0, Rm.y1, Rm.z0, Rm.z1, [], 1)]);
  // window reveal (deep sill, frame) + curtains + skirting + picture rail
  const rz = Rm.z0;
  b.add(IN('#3E4452', '#2E3340'), [box(-0.85, Rm.y1 - 0.25, Rm.winZ0 - 0.06, 0.85, Rm.y1 + 0.02, Rm.winZ0), box(-0.85, Rm.y1 - 0.25, Rm.winZ1, 0.85, Rm.y1 + 0.02, Rm.winZ1 + 0.06),
    box(-0.85, Rm.y1 - 0.25, Rm.winZ0, -0.75, Rm.y1, Rm.winZ1), box(0.75, Rm.y1 - 0.25, Rm.winZ0, 0.85, Rm.y1, Rm.winZ1)]);
  b.add(IN('#2A303C', '#1E232C'), [box(-0.03, Rm.y1 - 0.06, Rm.winZ0, 0.03, Rm.y1 - 0.02, Rm.winZ1), box(-0.75, Rm.y1 - 0.06, 27.5, 0.75, Rm.y1 - 0.02, 27.56)], 'line');
  for (const s of [-1, 1]) {
    const cg: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 4; k++) cg.push(cylZ(s * (0.95 + k * 0.12), Rm.y1 - 0.18, rz + 0.05, Rm.z1 - 0.15, 0.07, 0.07, 8));
    b.add(IN(P.curtain, '#2E3A52'), cg);
  }
  b.add(IN('#2A303C'), cylAx('x', 0, Rm.y1 - 0.16, Rm.z1 - 0.12, 3.2, 0.02, 6), 'line');
  b.add(IN('#3E4452', '#2E3340'), [box(Rm.x0, Rm.y0 + 0.008, rz, Rm.x1, Rm.y0 + 0.04, rz + 0.12),   // (off the corridor wall's plane: no show-through) box(Rm.x0, Rm.y1 - 0.04, rz, Rm.x1, Rm.y1, rz + 0.12),
    box(Rm.x0, Rm.y0 + 0.008, rz, Rm.x0 + 0.04, Rm.y1, rz + 0.12), box(Rm.x1 - 0.04, Rm.y0 + 0.008, rz, Rm.x1, Rm.y1, rz + 0.12),
    box(Rm.x0, Rm.y0 + 0.008, Rm.z1 - 0.35, Rm.x1, Rm.y0 + 0.03, Rm.z1 - 0.31), box(Rm.x0, Rm.y0 + 0.008, Rm.z1 - 0.35, Rm.x0 + 0.03, Rm.y1, Rm.z1 - 0.31), box(Rm.x1 - 0.03, Rm.y0 + 0.008, Rm.z1 - 0.35, Rm.x1, Rm.y1, Rm.z1 - 0.31)]);
  // bed (against the west wall, head to the west), headboard, nightstand with the lamp, wardrobe, desk + chair, rug, radiator
  const bx0 = Rm.x0 + 0.05, bxx = Rm.x0 + 2.05, by0 = -53.6, by1 = -52.2;
  b.add(IN(P.deskWood, P.deskWoodShade), [box(bx0, by0, rz, bxx, by1, rz + 0.32), box(bx0, by0 - 0.05, rz, bx0 + 0.08, by1 + 0.05, rz + 1.1)]);
  b.add(IN(P.bedSheet, P.bedSheetShade), [box(bx0 + 0.1, by0 + 0.04, rz + 0.32, bxx - 0.02, by1 - 0.04, rz + 0.5), sphere(bx0 + 0.36, (by0 + by1) / 2, rz + 0.58, 0.28, 0.9, 2.0, 0.35)]);
  const made = new THREE.Mesh(mergeG([box(bx0 + 0.62, by0 - 0.02, rz + 0.36, bxx + 0.02, by1 + 0.02, rz + 0.56), box(bxx - 0.02, by0 - 0.02, rz + 0.12, bxx + 0.04, by1 + 0.02, rz + 0.56),
    box(bx0 + 0.62, by0 - 0.04, rz + 0.12, bxx + 0.02, by0 - 0.02, rz + 0.56), box(bx0 + 0.62, by1 + 0.02, rz + 0.12, bxx + 0.02, by1 + 0.04, rz + 0.56)]), toon(IN(P.blanket, '#38455C')));
  inkIt(made); W.add(made);
  const rum = new THREE.Mesh(mergeG([sphere(bx0 + 1.3, (by0 + by1) / 2 - 0.1, rz + 0.55, 0.55, 1.4, 1.2, 0.22, 12), sphere(bx0 + 0.9, (by0 + by1) / 2 + 0.3, rz + 0.53, 0.4, 1.2, 1.0, 0.18, 10)]), toon(IN(P.blanket, '#38455C')));
  inkIt(rum); W.add(rum);
  const nx = Rm.x0 + 0.3, ny = -51.6;
  b.add(IN(P.deskWood, P.deskWoodShade), [box(nx - 0.25, ny - 0.22, rz, nx + 0.25, ny + 0.22, rz + 0.55), box(nx - 0.2, ny + 0.22, rz + 0.3, nx + 0.2, ny + 0.24, rz + 0.45)]);
  b.add(IN('#3A4458', '#262F44'), [cylZ(nx, ny, rz + 0.55, rz + 0.6, 0.09, 0.07, 12), cylZ(nx, ny, rz + 0.6, rz + 0.86, 0.02, 0.02, 6)]);
  b.add({...IN('#D6C8A8', '#B8AA8A'), side: THREE.DoubleSide}, shade(nx, ny, rz + 0.8, rz + 1.02, 0.17, 0.11, 16), 'line');
  b.add({lit: P.amber, emissive: true, zone: zr}, sphere(nx, ny, rz + 0.86, 0.05), 'line');
  const roomLamp = T([nx, ny, rz + 0.92]);
  b.add({...IN(P.deskWood, P.deskWoodShade), pattern: {kind: 8, axis: 2, s: 0.9, c2: P.deskWoodShade, c3: '#2E2620'}}, box(Rm.x1 - 0.62, -54.9, rz, Rm.x1 - 0.02, -53.5, rz + 2.05));
  b.add(IN('#3A3029'), [box(Rm.x1 - 0.64, -54.22, rz + 0.1, Rm.x1 - 0.62, -54.18, rz + 1.95)], 'line');
  b.add(IN(P.deskWood, P.deskWoodShade), [box(Rm.x1 - 0.55, -52.4, rz + 0.72, Rm.x1 - 0.02, -51.2, rz + 0.76), box(Rm.x1 - 0.5, -52.35, rz, Rm.x1 - 0.46, -52.3, rz + 0.72), box(Rm.x1 - 0.5, -51.3, rz, Rm.x1 - 0.46, -51.25, rz + 0.72)]);
  b.add(IN('#5A6472', '#424A56'), [box(-0.7, Rm.y1 - 0.2, rz + 0.12, 0.7, Rm.y1 - 0.08, rz + 0.75)]);
  for (let k = 0; k < 9; k++) b.add(IN('#6E7884', '#545D69'), box(-0.66 + k * 0.16, Rm.y1 - 0.22, rz + 0.14, -0.6 + k * 0.16, Rm.y1 - 0.07, rz + 0.72));
  b.add({...IN('#4A5470', '#38405A'), pattern: {kind: 4, s: 0.3, c2: '#5E6A88', c3: '#2E3448'}}, box(-0.6, -54.3, rz + 0.012, 1.0, -52.2, rz + 0.02), 'none');
  // a framed picture over the bed
  panel(W, canvasTex(256, 180, (g, w, hh) => { g.fillStyle = '#3E6A7A'; g.fillRect(0, 0, w, hh); g.fillStyle = '#2B3F62'; g.beginPath(); g.moveTo(0, 150); g.lineTo(120, 40); g.lineTo(256, 150); g.fill();
    g.fillStyle = '#C3CCD8'; g.beginPath(); g.moveTo(96, 62); g.lineTo(120, 40); g.lineTo(144, 62); g.fill(); g.fillStyle = '#3A3530'; g.fillRect(0, 150, w, 30); g.strokeStyle = P.ink; g.lineWidth = 14; g.strokeRect(0, 0, w, hh); }),
    [Rm.x0 + 0.03, -52.9, 27.55], 0.8, 0.56, 'e', {zone: zr, interior: true});
  chair(b, Rm.x1 - 0.85, -51.8, 0, zr);
  // the briefcase (by the bed) as its own group so it can vanish
  const briefcase = new THREE.Group(); W.add(briefcase);
  { const bb = new Batch(); suitcase(bb, 0, 0, 0, 0.44, 0.12, 0.32, 0.25, P.briefcase, zr); bb.build(briefcase); briefcase.position.set(-0.05, -53.4, rz); }
  // the door (pivots at its west edge), with a frame in the corridor and the room
  const door = new THREE.Group(); door.position.set(Rm.doorX - Rm.doorW / 2, Rm.y0, rz); W.add(door);
  { const db = new Batch(); const o = {lit: P.door, shade: P.doorShade, zone: zr, interior: true, side: THREE.DoubleSide};
    db.add(o, [box(0, -0.025, 0, Rm.doorW, 0.025, 2.08), box(0.1, -0.04, 1.15, Rm.doorW - 0.1, 0.04, 1.95), box(0.1, -0.04, 0.12, Rm.doorW - 0.1, 0.04, 1.0)]);
    db.add({lit: '#AEB8C4', shade: '#8E98A4', zone: zr, interior: true}, [sphere(Rm.doorW - 0.1, -0.07, 1.0, 0.035), sphere(Rm.doorW - 0.1, 0.07, 1.0, 0.035), box(Rm.doorW - 0.16, -0.06, 0.9, Rm.doorW - 0.12, 0.06, 0.95)], 'line');
    db.build(door); }
  b.add(IN('#3E3530', '#2E2723'), [box(Rm.doorX - Rm.doorW / 2 - 0.1, Rm.y0 - 0.06, rz, Rm.doorX - Rm.doorW / 2, Rm.y0 + 0.06, rz + 2.2), box(Rm.doorX + Rm.doorW / 2, Rm.y0 - 0.06, rz, Rm.doorX + Rm.doorW / 2 + 0.1, Rm.y0 + 0.06, rz + 2.2),
    box(Rm.doorX - Rm.doorW / 2 - 0.1, Rm.y0 - 0.06, rz + 2.1, Rm.doorX + Rm.doorW / 2 + 0.1, Rm.y0 + 0.06, rz + 2.2)]);
  // ---------------- the corridor (runs east-west behind the room)
  const zc = Z.corr, CI = (l: string, s?: string) => ({lit: l, shade: s ?? shadeHex(l), zone: zc, interior: true});
  const C = CORR;
  b.add({...CI(P.carpet, P.carpetBorder), pattern: {kind: 4, s: 0.45, c2: '#6A4A50', c3: P.carpetBorder}}, slabZ(C.x0, C.x1, C.y0 + 0.3, C.y1 - 0.3, rz + 0.012, true, [], 1.5));
  b.add({...CI('#4A443E', '#3A342F'), pattern: {kind: 2, s: 0.16, c2: '#3E3934', c3: '#2E2A26'}}, slabZ(C.x0, C.x1, C.y0, C.y1, rz + 0.005, true, [], 2));
  b.add(CI('#5A606E', '#44495A'), slabZ(C.x0, C.x1, C.y0, C.y1, Rm.z1, false, [], 2));
  const cw = {...CI(P.corridorWall, shadeHex(P.corridorWall)), pattern: {kind: 3 as const, axis: 1 as const, s: 0.6, c2: '#606A7E', c3: '#6E788C'}};
  b.add(cw, [wall('s', C.y1, C.x0, C.x1, rz, Rm.z1, [[Rm.doorX - Rm.doorW / 2, Rm.doorX + Rm.doorW / 2, rz, rz + 2.1]], 1), wall('n', C.y0, C.x0, C.x1, rz, Rm.z1, [], 1)]);
  b.add({...cw, pattern: {...cw.pattern, axis: 2 as const}}, [wall('e', C.x0, C.y0, C.y1, rz, Rm.z1, [[-56.7, -55.6, rz + 0.9, rz + 2.6]], 1), wall('w', C.x1, C.y0, C.y1, rz, Rm.z1, [], 1)]);
  // wainscot, other doors (closed) with number plates, sconces
  b.add({...CI('#4A3F38', '#3A312C'), pattern: {kind: 8, axis: 1, s: 1.0, c2: '#3E352F', c3: '#2A2420'}}, [box(C.x0, C.y1 - 0.04, rz, Rm.doorX - Rm.doorW / 2 - 0.1, C.y1 - 0.012, rz + 1.0), box(Rm.doorX + Rm.doorW / 2 + 0.1, C.y1 - 0.04, rz, C.x1, C.y1 - 0.012, rz + 1.0), box(C.x0, C.y0, rz, C.x1, C.y0 + 0.04, rz + 1.0)]);
  const corrLamps: THREE.Vector3[] = [];
  const doorsC = new Batch();
  for (const dx of [-6.2, -3.2, 4.4, 7.2]) doorStub(doorsC, 's', C.y1, dx, rz, zc);
  for (const dx of [-7.4, -4.4, -1.4, 1.6, 4.6, 7.6]) doorStub(doorsC, 'n', C.y0, dx, rz, zc);
  doorsC.build(W);
  for (const sx of [-6.8, -0.2, 6.0]) {
    b.add(CI('#3A4458', '#262F44'), box(sx - 0.07, C.y1 - 0.12, rz + 2.0, sx + 0.07, C.y1, rz + 2.06));
    b.add({...CI('#D6C8A8', '#B8AA8A'), side: THREE.DoubleSide}, shade(sx, C.y1 - 0.14, rz + 2.02, rz + 2.24, 0.12, 0.08, 12), 'line');
    b.add({lit: P.amber, emissive: true, zone: zc}, sphere(sx, C.y1 - 0.14, rz + 2.12, 0.045), 'line');
    corrLamps.push(T([sx, C.y1 - 0.4, rz + 2.0]));
  }
  // the room number: on the wall above the door frame (it must not hang in the air when the door swings open)
  b.add(CI('#3E3530', '#2E2723'), box(Rm.doorX - 0.14, C.y1 - 0.03, rz + 2.27, Rm.doorX + 0.14, C.y1 - 0.012, rz + 2.43));
  panel(W, canvasTex(128, 64, (g, w, hh) => { g.fillStyle = '#AEB8C4'; g.fillRect(0, 0, w, hh); g.fillStyle = P.ink; g.font = '700 46px "Space Grotesk", sans-serif'; g.textAlign = 'center'; g.fillText('812', w / 2, 49); }),
    [Rm.doorX, C.y1 - 0.036, rz + 2.35], 0.24, 0.12, 's', {zone: zc, interior: true});
  // corridor end window (west end): night navy, later dawn grey
  const dawnWin = new THREE.Mesh(mergeG([box(C.x0 - 0.05, -56.7, rz + 0.9, C.x0 - 0.02, -55.6, rz + 2.6)]), toon({lit: P.glassNight, emissive: true, zone: zc}));
  inkIt(dawnWin); W.add(dawnWin);
  b.add(CI('#2A303C'), [box(C.x0, -56.18, rz + 0.9, C.x0 + 0.04, -56.12, rz + 2.6), box(C.x0, -56.7, rz + 1.75, C.x0 + 0.04, -55.6, rz + 1.8)], 'line');
  // the lit window glass in the facade (amber when the room lamp is on), set by setRoomWindow
  const rw = toon({lit: P.amber, emissive: true, zone: zo, opacity: 0.35, depthWrite: false});
  const roomGlass = new THREE.Mesh(mergeG([box(-0.75, H.y + 0.02, ROOM.winZ0, 0.75, H.y + 0.03, ROOM.winZ1)]), rw);
  roomGlass.userData.ink = 'none'; roomGlass.renderOrder = 4; W.add(roomGlass);
  b.build(W);
  // lit windows (amber) and dark windows of the city
  { const m = new THREE.Mesh(mergeG(lit), toon({lit: P.amber, emissive: true, zone: zo})); inkIt(m, 'none'); W.add(m); }
  { const m = new THREE.Mesh(mergeG(dark), toon({lit: P.glassDark, emissive: true, zone: zo})); inkIt(m, 'none'); W.add(m); }
  return {
    streetLamps, roomLamp, corrLamps, door, briefcase, bedCover: rum, bedMade: made, dawnWin,
    setRoomWindow(k: number) { (rw.uniforms.uOpacity.value as number) = 0.1 + 0.3 * k; (rw.uniforms.cLit.value as THREE.Vector3).set(...lerp3(P.glassDark, P.amber, k)); },
  };
}

function shade(x: number, y: number, z0: number, z1: number, r0: number, r1: number, n = 16) {
  const g = new THREE.CylinderGeometry(r1, r0, z1 - z0, n, 1, true); g.rotateX(Math.PI / 2); g.translate(x, y, (z0 + z1) / 2); return g;
}
function doorStub(b: Batch, side: 'n' | 's', y: number, x: number, z: number, zone: number) {
  const d = side === 'n' ? 1 : -1, o = {lit: P.door, shade: P.doorShade, zone, interior: true};
  b.add(o, [box(x - 0.45, Math.min(y, y + d * 0.04), z, x + 0.45, Math.max(y, y + d * 0.04), z + 2.08),
    box(x - 0.55, Math.min(y, y + d * 0.07), z, x - 0.45, Math.max(y, y + d * 0.07), z + 2.18), box(x + 0.45, Math.min(y, y + d * 0.07), z, x + 0.55, Math.max(y, y + d * 0.07), z + 2.18),
    box(x - 0.55, Math.min(y, y + d * 0.07), z + 2.08, x + 0.55, Math.max(y, y + d * 0.07), z + 2.18)]);
  b.add({lit: '#AEB8C4', shade: '#8E98A4', zone, interior: true}, [sphere(x + 0.33, y + d * 0.07, z + 1.0, 0.03), box(x - 0.08, Math.min(y, y + d * 0.05), z + 1.55, x + 0.08, Math.max(y, y + d * 0.05), z + 1.63)], 'line');
}
function inkIt(m: THREE.Mesh, role: 'line' | 'crease' | 'none' = 'crease') {
  // dynamic import avoidance: tag like ink() does
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  return inkTag(m, role);
}
import {ink as inkTag} from '../materials';
const lerp3 = (a: string, b: string, k: number): [number, number, number] => {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16) / 255), pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16) / 255);
  return [0, 1, 2].map((i) => pa[i] + (pb[i] - pa[i]) * k) as [number, number, number];
};
