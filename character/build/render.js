const { chromium } = require('playwright'); const fs = require('fs');
const out = process.argv[2], mode = process.argv[3] || 'check';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: mode==='check' ? {width:420,height:900} : {width:1080,height:1920} });
  p.on('pageerror', e => console.log(e.message));
  await p.goto('file://' + require('path').resolve(__dirname, '../viewer.html'));
  await p.waitForFunction(() => window.ready); await p.addStyleTag({content:'#b,#pose{display:none}'});
  await p.waitForTimeout(500);
  if (mode === 'check') for (const a of [0,90,180,-90,45,135]) { await p.evaluate(a => setAngle(a), a); await p.screenshot({path:`${out}/a${a}.png`}); }
  else if (mode === 'rom') {
    const R = Math.PI/180, sets = {
      elbows: [['foreArm_L',-999,0,0],['foreArm_R',-999,0,0]], knees: [['thigh_L',-999,0,0],['shin_L',999,0,0]],
      arms_up: [['upperArm_L',0,0,999],['upperArm_R',0,0,-999]], arms_fwd: [['upperArm_L',-90*R,0,0],['upperArm_R',-90*R,0,0]],
      bend: [['spine',999,0,0],['neck',999,0,0]], turn: [['head',0,999,0],['spine',0,-999,0]],
      wrong: [['foreArm_L',999,0,999],['shin_R',-999,999,0]] };
    for (const [n, list] of Object.entries(sets)) {
      const got = await p.evaluate(([list]) => { setAngle(40); window.__r ||= 0; return pose(list.map(([j,...v]) => [j, ...v])); }, [list]);
      console.log(n, JSON.stringify(got.map(a => a.map(Math.round))));
      await p.screenshot({path:`${out}/rom_${n}.png`});
      await p.evaluate(([list]) => pose(list.map(([j]) => [j,0,0,0])), [list]);
    }
  }
  else if (mode === 'walk') for (let i = 0; i < 264; i++) {
    const t = i/263, k = Math.min(1, Math.max(0, (t-.3)/.4)), deg = -90 + 55*k*k*(3-2*k);   // side view, then turn to three-quarter
    await p.evaluate(([ph,deg]) => walk(ph,deg), [(i%33)/33, deg]); await p.screenshot({path:`${out}/f${String(i).padStart(3,'0')}.png`}); }
  else if (mode === 'face') for (const a of [-90,90,0,-45]) { await p.evaluate(a => face(a), a); await p.screenshot({path:`${out}/h${a}.png`}); }
  else if (mode === 'pose') { await p.evaluate(() => { setAngle(35); pose([['upperArm_L',-.2,0,.15],['foreArm_L',-1.1,0,0],['thigh_R',-.5,0,0],['shin_R',.7,0,0],['thigh_L',.3,0,0],['head',0,.4,0]]); }); await p.screenshot({path:`${out}/pose.png`}); }
  else for (let i = 0; i < 240; i++) { await p.evaluate(a => setAngle(a), i*1.5); await p.screenshot({path:`${out}/f${String(i).padStart(3,'0')}.png`}); }
  await b.close();
})();
