import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve,join,relative,isAbsolute} from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseArgs} from 'node:util';
import {launch,openCapture} from './browser.mjs';
import {evaluateStage,validateStage} from '../engine/timeline.js';

const {values:args}=parseArgs({options:{
 story:{type:'string',default:'hero'},file:{type:'string'},out:{type:'string',default:'exports/hero'},
 width:{type:'string',default:'3840'},height:{type:'string',default:'2160'},fps:{type:'string',default:'30'},
 from:{type:'string',default:'0'},to:{type:'string'}
}});
const [width,height,fps,from]=[args.width,args.height,args.fps,args.from].map(Number);
if(![width,height].every(x=>Number.isInteger(x)&&x>=160&&x<=8192)||!Number.isInteger(fps)||fps<1||fps>120||!Number.isInteger(from)||from<0){
 throw new Error('Use integer dimensions from 160–8192, an integer frame rate from 1–120, and a nonnegative integer start frame.');
}
const root=fileURLToPath(new URL('..',import.meta.url));
const outDir=resolve(root,args.out);
const rel=relative(root,outDir);
if(rel.startsWith('..')||isAbsolute(rel))throw new Error(`${outDir} is outside the kit root ${root}; the static server cannot serve it.`);
const read=async path=>JSON.parse(await readFile(path,'utf8'));
const story=args.file?await read(resolve(root,args.file)):await read(new URL(`../stories/${args.story}.json`,import.meta.url));
validateStage(story);
const frames=Math.ceil(story.duration*fps-1e-8);
const to=args.to===undefined?frames:Number(args.to);
if(!Number.isInteger(to)||to<=from||to>frames)throw new Error(`--to must be an integer in (${from}, ${frames}].`);
const layersDir=join(outDir,'layers');
const name=i=>`frame-${String(i).padStart(6,'0')}.png`;

const browser=await launch();
try{
 const page=await openCapture(browser,width,height,{});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.evaluate(s=>visualKit.loadStory(s),story);
 const {width:lw,height:lh}=await page.evaluate(()=>visualKit.info());
 const manifest={story:story.id,fps,frames,width,height,logical:{width:lw,height:lh}};
 const path=join(layersDir,'manifest.json');
 await mkdir(layersDir,{recursive:true});
 const prior=await readFile(path,'utf8').then(JSON.parse,()=>null);
 if(prior){
  if(JSON.stringify(prior)!==JSON.stringify(manifest))throw new Error(`Existing manifest does not match this run: ${JSON.stringify(prior)} vs ${JSON.stringify(manifest)}`);
 }else await writeFile(path,JSON.stringify(manifest,null,2)+'\n');
 const made=new Set();
 for(let i=from;i<to;i++){
  const t0=Date.now();
  await page.evaluate(([f,r])=>visualKit.renderFrame(f,r),[i,fps]);
  const {layers}=evaluateStage(story,i/fps);
  const clash=await page.evaluate(layers=>{
   const els=layers.filter(l=>l.targets).flatMap(l=>l.targets.map(t=>[l.name,t,document.querySelector(`[data-target="${CSS.escape(t)}"]`)]));
   for(const [an,at,a] of els)for(const [bn,bt,b] of els)if(an!==bn&&a&&b&&a.contains(b))return `${at} contains ${bt}`;
   return null;
  },layers);
  if(clash)throw new Error(`frame ${i}: ${clash}`);
  for(const layer of layers){
   const rest=layer.targets===null;
   const missing=await page.evaluate(([rest,targets])=>rest?visualKit.exclude(targets):visualKit.isolate(targets),[rest,rest?layers.flatMap(l=>l.targets??[]):layer.targets]);
   if(missing.length)throw new Error(`frame ${i}: missing target ${missing.join(', ')}`);
   if(errors.length)throw new Error(errors.join('\n'));
   const dir=join(layersDir,layer.name);
   if(!made.has(dir)){await mkdir(dir,{recursive:true});made.add(dir);}
   await page.screenshot({path:join(dir,name(i)),omitBackground:!rest,timeout:90000});
  }
  if(i%fps===0||i===to-1)console.log(`frame ${i+1}/${to} (${Date.now()-t0} ms, ${layers.length} layers)`);
 }
 console.log(`Captured frames ${from}–${to-1} at ${width} × ${height} into ${layersDir}`);
}finally{await browser.close();}
