// Lists when the legs reach below a main cable (heights in metres over the unbroken cable). Below it = through the hangers.
import fs from 'node:fs';const R=new URL('../',import.meta.url).pathname;
const {titanAt,roughen,SCALE,REST}=await import(R+'src/scene/titan.js');const {cableY}=await import(R+'src/scene/bridge.js');const T=await import(R+'node_modules/three/build/three.module.js');
const m=JSON.parse(fs.readFileSync(R+'public/models/titan-leg.json')),b=fs.readFileSync(R+'public/models/titan-leg.bin'),raw=new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+m.verts*40));roughen({meta:m,raw,attributes:{position:{data:{}}}});
const J=[...REST,REST[0]],ss=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)};
for(const [leg,side] of [['stomp',-1],['stand',1]]){for(let t=19.6;t<25.01;t+=.1){const s=titanAt(t)[leg],o={};
for(let i=0;i<m.verts;i++){const p=[raw[i*10],raw[i*10+1],raw[i*10+2]],up=ss(.64,1.1,p[1]),a=ss(.415,.52,p[1]+(p[2]+.02)*.35),B=ss(.045,.115,p[1]-(p[2]+.05)*.3),c=ss(.05,.078,p[2]-(p[0]-.2)*.25),W=[a*(1-up),(1-a)*B,(1-a)*(1-B)*(1-c),(1-a)*(1-B)*c,up],P=new T.Vector3();
W.forEach((w,k)=>{if(w>0)P.addScaledVector(new T.Vector3((p[0]-J[k][0])*SCALE*side,(p[1]-J[k][1])*SCALE,(p[2]-J[k][2])*SCALE).applyQuaternion(s.quat[k]).add(s.pos[k]),w)});
for(const x of [-13.7,13.7]){if(Math.abs(P.x-x)<1.5&&P.z>-170&&P.z<60){const h=P.y-cableY(P.z),q=o[x]??=[1e9,-1e9,0,0];q[0]=Math.min(q[0],h);q[1]=Math.max(q[1],h);if(P.y>0&&h<0)q[2]++}}}
const l=Object.entries(o).filter(([,q])=>q[0]<0.5).map(([x,q])=>`cable ${x}: lowest ${q[0].toFixed(1)} highest ${q[1].toFixed(1)}`);if(l.length)console.log(leg,t.toFixed(1),l.join(' | '))}}
