// One-off check: hero's real layer PNGs, composited flat, match a plain renderFrame (spec §5).
import {readFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {launch,openCapture} from '../scripts/browser.mjs';
import {evaluateStage} from '../engine/timeline.js';
import {over,diff} from './pixels.mjs';

const dir=resolve('exports/hero-preview/layers');
const story=JSON.parse(readFileSync(resolve('stories/hero.json'),'utf8'));
const png=(name,i)=>readFileSync(join(dir,name,`frame-${String(i).padStart(6,'0')}.png`));
const browser=await launch();
let failed=false;
try{
 const page=await openCapture(browser,1920,1080,{story:'hero'});
 await page.evaluate(s=>visualKit.loadStory(s),story);
 for(const i of [60,150,270,480,700]){
  await page.evaluate(i=>visualKit.renderFrame(i,30),i);
  const plain=await page.screenshot();
  const [rest,...others]=evaluateStage(story,i/30).layers.map(l=>l.name);
  const d=await diff(page,plain,await over(page,png(rest,i),...others.map(n=>png(n,i))));
  const ok=d.p999<=4&&d.mean<0.75;
  failed||=!ok;
  console.log(`frame ${i} [${[rest,...others].join(',')}] ${ok?'ok':'FAIL'}`,JSON.stringify(d));
 }
}finally{await browser.close();}
if(failed)process.exitCode=1;
