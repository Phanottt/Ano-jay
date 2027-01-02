import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
const R = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
R.setPixelRatio(devicePixelRatio); document.body.appendChild(R.domElement);
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(20, 1, .1, 50);
const C = document.createElement('canvas'); C.width = C.height = 128;
const g = C.getContext('2d'), gr = g.createRadialGradient(64,64,4,64,64,64);
gr.addColorStop(0,'rgba(0,0,0,.34)'); gr.addColorStop(1,'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0,0,128,128);
const sh = new THREE.Mesh(new THREE.PlaneGeometry(1.1,.8), new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(C), transparent:true, depthWrite:false}));
sh.rotation.x = -Math.PI/2; sh.position.y = .002; scene.add(sh);
const ctl = new OrbitControls(cam, R.domElement);
ctl.target.set(0,.92,0); ctl.enablePan = false; ctl.minDistance = 1; ctl.maxDistance = 12;
let dist = 5.9, auto = true, model;
function place(deg){ const a = deg*Math.PI/180; cam.position.set(Math.sin(a)*dist, 1.12, Math.cos(a)*dist); ctl.update(); }
function size(){ R.setSize(innerWidth, innerHeight); cam.aspect = innerWidth/innerHeight;
  dist = Math.max(5.9, 5.9*.5/cam.aspect); cam.updateProjectionMatrix(); }
addEventListener('resize', size); size(); place(0);
const bytes = Uint8Array.from(atob(window.GLB), c => c.charCodeAt(0));
new GLTFLoader().parse(bytes.buffer, '', gl => { model = gl.scene; scene.add(model); model.traverse(o => { if (o.isSkinnedMesh) o.frustumCulled = false; }); panel(); window.ready = true; });
ctl.addEventListener('start', () => auto = false);
window.setAngle = d => { auto = false; place(d); R.render(scene, cam); };
window.face = d => { auto = false; const a = d*Math.PI/180, y = 1.66; ctl.minDistance = .1; ctl.target.set(0,y,.03); cam.position.set(Math.sin(a)*1.65, y, .03+Math.cos(a)*1.65); ctl.update(); R.render(scene, cam); };
// joint rules: every rotation is clamped to the limits stored in the model
const rad = Math.PI/180, lim = b => b.userData.limits;
function setJoint(n, v){ const b = model.getObjectByName(n), L = lim(b);
  const c = ['x','y','z'].map((k,i) => THREE.MathUtils.clamp(v[i], L[k][0]*rad, L[k][1]*rad)); b.rotation.set(...c); return c.map(a => a/rad); }
window.pose = list => { const out = list.map(([n,...v]) => setJoint(n, v)); R.render(scene, cam); return out; };
// walk cycle, in place. ph = 0..1 through one stride (two steps)
const rest = {};
window.walk = (ph, deg) => {
  auto = false; const S = Math.sin, C = Math.cos, TAU = 2*Math.PI;
  const bone = n => model.getObjectByName(n), d = (x,y=0,z=0) => [x*rad, y*rad, z*rad];
  for (const [side, off, m] of [['L',0,1],['R',.5,-1]]) {
    const p = TAU*(ph+off), thigh = -24*S(p) - 2, knee = 5 + 58*Math.max(0,C(p))**2;
    setJoint('thigh_'+side, d(thigh)); setJoint('shin_'+side, d(knee)); setJoint('foot_'+side, d(-(thigh+knee)*.75));
    setJoint('upperArm_'+side, d(20*S(p), 0, -17*m)); setJoint('foreArm_'+side, d(-16 - 14*Math.max(0,-S(p))));
  }
  setJoint('spine', d(4, -5*S(TAU*ph))); setJoint('head', d(-3, 4*S(TAU*ph)));
  // keep the supporting foot on the floor
  const hips = bone('hips'); rest.y ??= hips.position.y; hips.position.y = rest.y; model.updateMatrixWorld(true);
  const v = new THREE.Vector3(), low = Math.min(...['L','R'].map(s => bone('foot_'+s).getWorldPosition(v).y));
  rest.foot ??= (1344-1285)*1.8/987; hips.position.y -= low - rest.foot;
  place(deg); R.render(scene, cam);
};
function panel(){
  const sel = document.getElementById('joint'), rows = [...document.querySelectorAll('#pose label')];
  model.traverse(o => { if (o.userData.limits) sel.add(new Option(o.name.replace('_L',' (left)').replace('_R',' (right)'), o.name)); });
  const show = () => { const b = model.getObjectByName(sel.value); rows.forEach((row,i) => { const k = 'xyz'[i], [lo,hi] = lim(b)[k], s = row.querySelector('input');
    s.min = lo; s.max = hi; s.disabled = lo === hi; s.value = b.rotation[k]/rad;
    row.querySelector('span').textContent = lo === hi ? k.toUpperCase()+' locked' : `${k.toUpperCase()} ${Math.round(s.value)}° (${lo} to ${hi})`; }); };
  sel.onchange = show;
  rows.forEach(row => row.querySelector('input').oninput = () => { auto = false;
    setJoint(sel.value, rows.map(r => r.querySelector('input').value*rad)); show(); });
  document.getElementById('reset').onclick = () => { model.traverse(o => { if (o.userData.limits) o.rotation.set(0,0,0); }); show(); };
  sel.value = 'foreArm_L'; show();
}
document.querySelectorAll('button').forEach(b => b.onclick = () => { if (b.dataset.a === 'spin') auto = !auto; else { auto = false; place(+b.dataset.a); } });
let t0 = performance.now(), ang = 0;
R.setAnimationLoop(t => { const dt = (t-t0)/1000; t0 = t;
  if (auto) { ang = Math.atan2(cam.position.x, cam.position.z)*180/Math.PI + dt*45; place(ang); } else ctl.update();
  R.render(scene, cam); });
