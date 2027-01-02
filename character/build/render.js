const { chromium } = require('playwright'); const fs = require('fs');
const out = process.argv[2], mode = process.argv[3] || 'check';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: mode==='check' ? {width:420,height:900} : {width:1080,height:1920} });
  p.on('pageerror', e => console.log(e.message));
  await p.goto('file://' + require('path').resolve(__dirname, '../viewer.html'));
  await p.waitForFunction(() => window.ready); await p.addStyleTag({content:'#b{display:none}'});
  await p.waitForTimeout(500);
  if (mode === 'check') for (const a of [0,90,180,-90,45,135]) { await p.evaluate(a => setAngle(a), a); await p.screenshot({path:`${out}/a${a}.png`}); }
  else if (mode === 'face') for (const a of [-90,90,0,-45]) { await p.evaluate(a => face(a), a); await p.screenshot({path:`${out}/h${a}.png`}); }
  else if (mode === 'pose') { await p.evaluate(() => { setAngle(35); pose([['upperArm_L',-.2,0,.15],['foreArm_L',-1.1,0,0],['thigh_R',-.5,0,0],['shin_R',.7,0,0],['thigh_L',.3,0,0],['head',0,.4,0]]); }); await p.screenshot({path:`${out}/pose.png`}); }
  else for (let i = 0; i < 240; i++) { await p.evaluate(a => setAngle(a), i*1.5); await p.screenshot({path:`${out}/f${String(i).padStart(3,'0')}.png`}); }
  await b.close();
})();
