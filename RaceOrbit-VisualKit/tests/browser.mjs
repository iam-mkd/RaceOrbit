import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir,writeFile} from 'node:fs/promises';
import {launch,openCapture,base} from '../scripts/browser.mjs';

const browser=await launch();
const report={browser:browser.version(),screens:[],dimensions:[],stories:[],errors:[]};
const monitor=page=>{
 page.on('pageerror',e=>report.errors.push(e.message));
 page.on('response',r=>{if(r.status()>=400)report.errors.push(`${r.status()} ${r.url()}`);});
 page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text());});
};
const sha=buffer=>createHash('sha256').update(buffer).digest('hex');
try{
 await mkdir('docs/comparison',{recursive:true});
 const p=await openCapture(browser,1440,900);
 monitor(p);
 for(const scene of ['home','overview','pace','strategy','replay','wallpaper']){
  await p.evaluate(s=>visualKit.setScene(s),scene);
  const viewport=p.viewportSize();
  assert.equal(await p.locator(scene==='wallpaper'?'.wall-scene':'.app').count(),1);
  assert.equal(await p.locator('#studio').isVisible(),false);
  if(scene==='home'||scene==='wallpaper')assert.equal(await p.locator('.earth canvas').count(),1);
  if(scene==='pace')assert.equal(await p.locator('[data-pace-points] circle').count(),2);
  if(scene==='replay')assert.equal(await p.locator('[data-track-path]').count(),1);
  await p.screenshot({path:`docs/comparison/${scene}.png`,timeout:90000});
  report.screens.push({scene,viewport});
 }
 await p.evaluate(()=>visualKit.setScene('home',{settings:true}));
 await p.screenshot({path:'docs/comparison/settings.png'});
 await p.evaluate(()=>visualKit.setScene('replay'));
 await p.evaluate(()=>visualKit.isolate('followed-driver'));
 await p.screenshot({path:'docs/comparison/isolated-driver.png',omitBackground:true});
 await p.close();
 const shot=await openCapture(browser,960,540,{story:'replay'});
 monitor(shot);
 const catalog=await shot.evaluate(()=>visualKit.stories);
 for(const {id} of catalog){
  await shot.evaluate(s=>visualKit.setStory(s),id);
  const {duration}=await shot.evaluate(()=>visualKit.info());
  const time=Math.round(duration*.43*60);
  await shot.evaluate(([i,fps])=>visualKit.renderFrame(i,fps),[time,60]);
  const expected=sha(await shot.screenshot({path:`docs/comparison/story-${id}.png`}));
  await shot.evaluate(()=>visualKit.seek(0));
  await shot.evaluate(([i,fps])=>visualKit.renderFrame(i,fps),[time,60]);
  assert.equal(sha(await shot.screenshot()),expected,`${id} backward seek should reproduce pixels`);
  const elapsed=await shot.evaluate(async()=>{
   const start=performance.now();
   for(let i=1;i<=20;i++)await visualKit.renderFrame(i,30);
   return performance.now()-start;
  });
  const heap=await shot.evaluate(()=>performance.memory?.usedJSHeapSize);
  const visited=await shot.evaluate(async duration=>{
   const scenes=new Set();
   for(let t=0;t<=duration;t+=.5){
    await visualKit.seek(t);
    scenes.add(visualKit.info().scene);
   }
   return [...scenes];
  },duration);
  report.stories.push({id,deterministic:true,visited,frames:20,evaluationMs:Math.round(elapsed),jsHeapMiB:Math.round(heap/2**20)});
 }
 await shot.close();
 const sizes=[[1920,1080],[2560,1440],[3840,2160],[7680,4320],[1080,1920],[2160,3840],[1080,1080],[1080,1350],[2520,1080],[1372,822]];
 const p2=await openCapture(browser,...sizes[0],{scene:'overview'});monitor(p2);
 for(const [w,h] of sizes){
  await p2.setViewportSize({width:w,height:h});
  await p2.evaluate(([w,h])=>{visualKit.setSize(w,h);return visualKit.setScene('overview');},[w,h]);
  const metrics=await p2.locator('#composition').evaluate(el=>{
   const r=el.getBoundingClientRect();
   return {width:r.width,height:r.height,logicalWidth:el.clientWidth,logicalHeight:el.clientHeight};
  });
  assert.ok(Math.abs(metrics.width-w)<4&&Math.abs(metrics.height-h)<4,JSON.stringify(metrics));
  const start=performance.now();
  await p2.screenshot({path:`docs/comparison/resolution-${w}x${h}.png`,timeout:90000});
  report.dimensions.push({width:w,height:h,logicalWidth:metrics.logicalWidth,logicalHeight:metrics.logicalHeight,captureMs:Math.round(performance.now()-start)});
 }
 await p2.setViewportSize({width:7680,height:4320});
 await p2.evaluate(()=>{visualKit.setSize(7680,4320);return visualKit.setScene('home');});
 const earthSize=await p2.locator('.earth canvas').evaluate(canvas=>[canvas.width,canvas.height]);
 assert.ok(Math.max(...earthSize)<=3072);
 await p2.screenshot({path:'docs/comparison/home-7680x4320.png',timeout:90000});
 report.earth8k={internalCanvas:earthSize,output:[7680,4320]};
 await p2.setViewportSize({width:1080,height:1920});
 await p2.evaluate(()=>{visualKit.setSize(1080,1920);return visualKit.setScene('home');});
 await p2.screenshot({path:'docs/comparison/home-portrait.png'});
 await p2.evaluate(()=>visualKit.setScene('replay'));
 await p2.screenshot({path:'docs/comparison/replay-portrait.png'});
 await p2.close();
 const ui=await browser.newPage({viewport:{width:1440,height:900}});monitor(ui);
 await ui.goto(base);
 await ui.waitForFunction(()=>window.visualKit);
 await ui.getByRole('button',{name:'Settings',exact:true}).click();
 await ui.getByRole('checkbox',{name:'Clouds',exact:true}).uncheck();
 await ui.getByRole('button',{name:'Close settings',exact:true}).click();
 await ui.getByRole('button',{name:'Compact Next race',exact:true}).click();
 assert.equal(await ui.locator('[data-target=countdown]').getAttribute('data-compact'),'true');
 const header=ui.locator('[data-target=countdown] > header');
 await header.focus();
 await ui.keyboard.press('ArrowRight');
 assert.match(await ui.locator('[data-target=countdown]').getAttribute('style'),/translate: 4px/);
 await header.click({button:'right'});
 await ui.getByRole('button',{name:'Compact / expand',exact:true}).click();
 assert.equal(await ui.locator('[data-target=countdown]').getAttribute('data-compact'),'false');
 await ui.getByRole('button',{name:'Apply live wallpaper',exact:true}).click();
 assert.equal(await ui.getByRole('dialog').isVisible(),true);
 await ui.getByRole('dialog').getByRole('button',{name:'Apply live wallpaper',exact:true}).click();
 assert.equal(await ui.locator('[data-target=wallpaper]').count(),1);
 await ui.keyboard.press('Escape');
 assert.equal(await ui.locator('[data-target=home]').count(),1);
 await ui.locator('#scene').selectOption('pace');
 await ui.getByLabel('Lap filter').selectOption('all');
 await ui.locator('[data-action=chartLap]').fill('20');
 assert.equal(await ui.locator('[data-pace-lap]').textContent(),'Lap 20');
 await ui.locator('#scene').selectOption('strategy');
 await ui.locator('.pit').nth(2).click();
 assert.equal(await ui.locator('.pit[aria-pressed=true]').count(),1);
 await ui.locator('#scene').selectOption('replay');
 await ui.locator('.moments button').first().click();
 assert.notEqual(await ui.locator('[data-race-clock]').textContent(),'00:00:00');
 await ui.locator('#story').selectOption('meet');
 await ui.locator('#seek').fill('240');
 assert.equal(await ui.evaluate(()=>visualKit.info().scene),'overview');
 await ui.locator('#play').click();
 await ui.waitForFunction(()=>visualKit.info().time>8);
 await ui.locator('#play').click();
 await ui.locator('#restart').click();
 assert.equal(await ui.evaluate(()=>visualKit.info().time),0);
 await ui.locator('#clean').click();assert.equal(await ui.locator('#studio').isVisible(),false);
 await ui.keyboard.press('Escape');assert.equal(await ui.locator('#studio').isVisible(),true);
 report.interaction='Passed settings, compact panel, keyboard panel movement, context menu, wallpaper dialog and preview, pace, strategy, replay moments, story seek, play/pause/restart and clean mode';
 await ui.close();
 assert.deepEqual(report.errors,[]);
}finally{
 await writeFile('docs/test-results.json',JSON.stringify(report,null,2)+'\n');
 await browser.close();
}
console.log(JSON.stringify(report,null,2));
