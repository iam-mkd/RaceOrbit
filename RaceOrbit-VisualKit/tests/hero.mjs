import assert from 'node:assert/strict';
import {base,launch,openCapture} from '../scripts/browser.mjs';
import {spawnSync} from 'node:child_process';
import {readFileSync,readdirSync,writeFileSync,rmSync,mkdirSync,existsSync,renameSync,copyFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve,join} from 'node:path';
import {over,diff,gradient} from './pixels.mjs';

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
 await stageTests();
 await renderTests();
}finally{await browser.close();}
await encodeTest();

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
 for(const name of ['header','count'])assert.deepEqual(files(name).map(idx),[0,1,2,3,4],name);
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

async function stageTests(){
 const fixture=resolve('tests/fixtures/stage-mini.json');
 const story=JSON.parse(readFileSync(fixture,'utf8'));
 const layers=resolve('exports/test-hero/ok/layers');
 const b=await launch();
 try{
  const plain=await openCapture(b,960,540,{story:'stage-mini'});
  await plain.evaluate(async s=>visualKit.loadStory(s),story);
  const flat=async i=>{await plain.evaluate(i=>visualKit.renderFrame(i,10),i);return plain.screenshot();};
  const open=async()=>{
   const p=await b.newPage({viewport:{width:960,height:540},deviceScaleFactor:1});
   const errors=[];p.on('pageerror',e=>errors.push(e.message));
   const q=new URLSearchParams({file:'/tests/fixtures/stage-mini.json',layers:'/exports/test-hero/ok/layers',width:960,height:540});
   const res=await p.goto(new URL(`stage/index.html?${q}`,base).href,{waitUntil:'domcontentloaded'});
   assert.equal(res.status(),200,'stage/index.html');
   await p.waitForFunction(()=>Boolean(window.stage),{},{timeout:20000});
   await p.evaluate(()=>stage.ready);
   assert.deepEqual(await p.evaluate(()=>stage.info()),{frames:10,fps:10});
   return {p,errors};
  };
  const shot=async(p,i)=>{const t0=Date.now();await p.evaluate(i=>stage.render(i),i);const ms=Date.now()-t0;return [await p.screenshot(),ms];};
  const {p,errors}=await open();
  // Flat equivalence: aperture 0, default camera, real non-zero depths.
  const [s3,ms]=await shot(p,3);
  const d=await diff(p,await flat(3),s3);
  // Same bounds against Pass 1's own layers composited in 2D, which isolates Pass 2 from Pass 1's layer split.
  const layer=n=>readFileSync(join(layers,n,'frame-000003.png'));
  const dl=await diff(p,await over(p,layer('rest'),layer('header'),layer('count')),s3);
  assert.ok(dl.p999<=4&&dl.mean<0.75,'flat vs layers '+JSON.stringify(dl));
  console.log('stage flat',JSON.stringify({plain:d,layers:dl}),`${ms} ms/frame`);
  // Focus: map in focus at aperture 4, rest (z 0) defocused.
  const [s8]=await shot(p,8);
  const f8=await flat(8);
  const rect=await plain.evaluate(()=>{const r=document.querySelector('[data-target="circuit-map"]').getBoundingClientRect(),o=document.querySelector('[data-target="running-order"]').getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,top:Math.min(r.y,o.y)};});
  const x0=Math.max(0,Math.ceil(rect.x)),y0=Math.max(0,Math.ceil(rect.y));
  const mapBox={x:x0,y:y0,w:Math.min(960,Math.floor(rect.x+rect.w))-x0,h:Math.min(540,Math.floor(rect.y+rect.h))-y0};
  // No equal-shape box over rest is free of map/order at 960x540, so use an equal-area box in the free band above both cards (10 px clear of their shadows).
  const rh=Math.floor(rect.top)-10,rw=Math.min(960,Math.round(mapBox.w*mapBox.h/rh));
  const restBox={x:Math.floor((960-rw)/2),y:0,w:rw,h:rh};
  const g={map:[await gradient(p,s8,mapBox),await gradient(p,f8,mapBox)],rest:[await gradient(p,s8,restBox),await gradient(p,f8,restBox)]};
  const ratio={map:g.map[0]/g.map[1],rest:g.rest[0]/g.rest[1]};
  assert.ok(ratio.map>=0.9,'map '+JSON.stringify({g,ratio,mapBox}));
  assert.ok(ratio.rest<=0.6,'rest '+JSON.stringify({g,ratio,restBox}));
  console.log('stage focus ok',JSON.stringify({g,ratio,mapBox,restBox}));
  assert.deepEqual(errors,[]);
  // Determinism in a fresh page.
  const fresh=await open();
  const sha=buf=>createHash('sha256').update(buf).digest('hex');
  const [a]=await shot(fresh.p,8);await shot(fresh.p,3);const [c]=await shot(fresh.p,8);
  assert.equal(sha(a),sha(c));
  // Missing layer.
  const png=join(layers,'map','frame-000008.png'),aside=png+'.aside';
  renameSync(png,aside);
  try{
   const err=await fresh.p.evaluate(()=>stage.render(8).then(()=>null,e=>e.message));
   assert.match(err??'',/frame 8: missing layer/);
  }finally{renameSync(aside,png);}
  // Asserted last so the other checks still report if it fails.
  assert.ok(d.p999<=4&&d.mean<0.75,'flat '+JSON.stringify(d));
  console.log('stage ok');
 }finally{await b.close();}
}

function renderStage(...extra){
 return spawnSync(process.execPath,['scripts/render-stage.mjs','--story','stage-mini','--file',resolve('tests/fixtures/stage-mini.json'),'--out','exports/test-hero/ok','--width','960','--height','540','--fps','10',...extra],{env:process.env,encoding:'utf8'});
}

async function renderTests(){
 const frames=resolve('exports/test-hero/ok/frames');
 rmSync(frames,{recursive:true,force:true});
 const r=renderStage('--no-encode');
 assert.equal(r.status,0,r.stderr);
 const name=i=>join(frames,`frame-${String(i).padStart(6,'0')}.png`);
 for(let i=0;i<10;i++){
  const b=readFileSync(name(i));
  assert.equal(b.toString('latin1',1,4),'PNG',name(i));
  assert.deepEqual([b.readUInt32BE(16),b.readUInt32BE(20)],[960,540],name(i));
 }
 assert.equal(readdirSync(frames).length,10);
 const before=readFileSync(name(4));
 const again=renderStage('--no-encode','--from','3','--to','5');
 assert.equal(again.status,0,again.stderr);
 assert.ok(before.equals(readFileSync(name(4))),'frame 4 changed on partial re-render');
 rmSync(frames,{recursive:true,force:true});
 const early=renderStage('--from','3');
 assert.notEqual(early.status,0);
 assert.match(early.stderr,/full frame range/);
 assert.ok(!existsSync(frames),'fail-fast must not render frames');
 const mismatch=renderStage('--fps','30');
 assert.notEqual(mismatch.status,0);
 assert.match(mismatch.stderr,/differs from --fps/);
 assert.ok(!existsSync(frames));
 const r1=renderStage('--no-encode');
 assert.equal(r1.status,0,r1.stderr);
 const outside=renderStage('--no-encode','--out','../outside');
 assert.notEqual(outside.status,0);
 assert.match(outside.stderr,/outside the kit root/);
 console.log('render ok');
}

async function encodeTest(){
 const missing='ffmpeg not found on PATH — install FFmpeg to run the encode gate';
 const frames=resolve('exports/test-hero/ok/frames');
 if(spawnSync('ffmpeg',['-version']).error){
  rmSync(frames,{recursive:true,force:true});
  const f=renderStage();
  assert.notEqual(f.status,0);
  assert.match(f.stderr,/ffmpeg not found on PATH/);
  assert.ok(!existsSync(frames),'missing ffmpeg must fail before rendering');
  console.error(missing);process.exitCode=1;return;
 }
 const manifest=JSON.parse(readFileSync(resolve('exports/test-hero/ok/layers/manifest.json'),'utf8'));
 copyFileSync(join(frames,'frame-000009.png'),join(frames,'frame-000010.png'));
 const r=renderStage();
 assert.equal(r.status,0,r.stderr);
 const probe=spawnSync('ffprobe',['-v','error','-count_frames','-show_streams','-of','json','hero.mp4'],{cwd:resolve('exports/test-hero/ok'),encoding:'utf8'});
 assert.equal(probe.status,0,probe.stderr);
 const streams=JSON.parse(probe.stdout).streams;
 assert.equal(streams.filter(s=>s.codec_type==='audio').length,0);
 const video=streams.find(s=>s.codec_type==='video');
 assert.equal(Number(video.nb_read_frames),manifest.frames);
 console.log('encode ok');
}
