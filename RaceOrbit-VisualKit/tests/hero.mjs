import assert from 'node:assert/strict';
import {launch,openCapture} from '../scripts/browser.mjs';
import {spawnSync} from 'node:child_process';
import {readFileSync,readdirSync,writeFileSync,rmSync,mkdirSync,existsSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {over,diff} from './pixels.mjs';

const browser=await launch();
try{
 const p=await openCapture(browser,1920,1080);
 await p.evaluate(()=>visualKit.setScene('replay'));
 const plain=await p.screenshot();
 assert.deepEqual(await p.evaluate(()=>visualKit.exclude(['circuit-map','running-order'])),[]);
 const rest=await p.screenshot();
 assert.equal(await p.locator('[data-target="circuit-map"]').evaluate(e=>getComputedStyle(e).visibility),'hidden');
 await p.evaluate(()=>visualKit.isolate(['circuit-map','running-order']));
 assert.equal(await p.evaluate(()=>document.body.dataset.exclude),'false');
 const front=await p.screenshot({omitBackground:true});
 const d=await diff(p,plain,await over(p,rest,front));
 assert.ok(d.p999<=3&&d.mean<0.5,JSON.stringify(d));
 assert.deepEqual(await p.evaluate(()=>visualKit.isolate(['no-such-target'])),['no-such-target']);
 await p.evaluate(()=>visualKit.isolate(null));
 assert.equal(await p.evaluate(()=>document.body.dataset.isolate),'false');
 console.log('hero ok',JSON.stringify(d));
 await captureTests();
}finally{await browser.close();}

async function captureTests(){
 const root=resolve('exports/test-hero');
 rmSync(root,{recursive:true,force:true});mkdirSync(root,{recursive:true});
 const fixture=resolve('tests/fixtures/stage-mini.json');
 const run=(file,out,...extra)=>spawnSync(process.execPath,['scripts/capture-layers.mjs','--story','stage-mini','--file',file,'--out',out,'--width','960','--height','540','--fps','10',...extra],{env:process.env,encoding:'utf8'});
 const out=join(root,'ok'),layers=join(out,'layers');
 const r=run(fixture,out);
 assert.equal(r.status,0,r.stderr);
 const manifest=JSON.parse(readFileSync(join(layers,'manifest.json'),'utf8'));
 assert.equal(manifest.frames,10);
 const files=name=>readdirSync(join(layers,name)).sort();
 assert.equal(files('rest').length,10);
 const idx=f=>Number(f.match(/(\d+)\.png$/)[1]);
 for(const name of ['globe','count'])assert.deepEqual(files(name).map(idx),[0,1,2,3,4],name);
 for(const name of ['map','order'])assert.deepEqual(files(name).map(idx),[5,6,7,8,9],name);
 const png=(name,i)=>readFileSync(join(layers,name,`frame-${String(i).padStart(6,'0')}.png`));
 const b=await launch();
 try{
  const p=await openCapture(b,960,540,{story:'stage-mini'});
  await p.evaluate(async s=>visualKit.loadStory(s),JSON.parse(readFileSync(fixture,'utf8')));
  await p.evaluate(()=>visualKit.renderFrame(7,10));
  const plain=await p.screenshot();
  const d=await diff(p,plain,await over(p,png('rest',7),png('map',7),png('order',7)));
  assert.ok(d.p999<=3,JSON.stringify(d));
 }finally{await b.close();}
 const before=png('rest',6);
 const again=run(fixture,out,'--from','5','--to','7');
 assert.equal(again.status,0,again.stderr);
 assert.ok(before.equals(png('rest',6)));
 const bad=JSON.parse(readFileSync(fixture,'utf8'));
 bad.clips[0].layers[0].targets=['no-such-card'];
 const badFile=join(root,'bad.json');writeFileSync(badFile,JSON.stringify(bad));
 const f=run(badFile,join(root,'bad'));
 assert.notEqual(f.status,0);
 assert.match(f.stderr,/frame 0: missing target no-such-card/);
 console.log('capture ok');
}
