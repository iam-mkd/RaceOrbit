import {mkdir,writeFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {parseArgs} from 'node:util';
import {launch,openCapture} from './browser.mjs';

const {values:args}=parseArgs({options:{
 story:{type:'string',default:'meet'},scene:{type:'string'},out:{type:'string',default:'exports/render'},
 width:{type:'string',default:'1920'},height:{type:'string',default:'1080'},fps:{type:'string',default:'30'},
 start:{type:'string',default:'0'},seconds:{type:'string'},format:{type:'string',multiple:true},isolate:{type:'string'}
}});
const [width,height,fps,start]=[args.width,args.height,args.fps,args.start].map(Number);
if(![width,height].every(x=>Number.isInteger(x)&&x>=160&&x<=8192)||!Number.isInteger(fps)||fps<1||fps>120||!Number.isFinite(start)||start<0){
 throw new Error('Use integer dimensions from 160–8192, an integer frame rate from 1–120, and a nonnegative start time.');
}
const formats=[...new Set(args.format??[])];
if(formats.some(format=>!['mp4','webm','gif'].includes(format)))throw new Error('Supported encoders: mp4, webm, gif');
if(formats.some(format=>format!=='gif')&&(width%2||height%2))throw new Error('Use even dimensions for video encoding.');
const out=resolve(args.out);
const frames=join(out,'frames');
await mkdir(out,{recursive:true});
await mkdir(frames);
const browser=await launch();
let count;
try{
 const page=await openCapture(browser,width,height,args.scene?{scene:args.scene}:{story:args.story});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 if(args.scene)await page.evaluate(scene=>visualKit.setScene(scene),args.scene);
 else await page.evaluate(story=>visualKit.setStory(story),args.story);
 if(args.isolate){
  const found=await page.evaluate(name=>{visualKit.isolate(name);return Boolean(document.querySelector('[data-isolated=true]'));},args.isolate);
  if(!found)throw new Error('Unknown isolation target in the scene.');
 }
 const meta=await page.evaluate(()=>visualKit.info());
 const seconds=Number(args.seconds??(args.scene?1/fps:meta.duration-start));
 if(!Number.isFinite(seconds)||seconds<=0||(!args.scene&&start+seconds>meta.duration+1e-6))throw new Error('The render interval must fit inside the selected story.');
 count=Math.max(1,Math.ceil(seconds*fps-1e-8));
 const first=Math.round(start*fps);
 for(let i=0;i<count;i++){
  await page.evaluate(([frame,rate])=>visualKit.renderFrame(frame,rate),[first+i,fps]);
  if(errors.length)throw new Error(errors.join('\n'));
  await page.screenshot({path:join(frames,`frame-${String(i).padStart(6,'0')}.png`),omitBackground:!!args.isolate,timeout:90000});
 }
 await writeFile(join(out,'manifest.json'),JSON.stringify({...meta,fps,firstFrame:first,frames:count,isolate:args.isolate??null},null,2)+'\n');
}finally{await browser.close();}
const codec={mp4:['-c:v','libx264','-pix_fmt','yuv420p','-movflags','+faststart'],webm:['-c:v','libvpx-vp9','-pix_fmt','yuv420p','-b:v','0','-crf','30'],gif:['-filter_complex','split[a][b];[a]palettegen[p];[b][p]paletteuse']};
for(const format of formats){
 const result=spawnSync('ffmpeg',['-hide_banner','-loglevel','error','-threads','2','-filter_complex_threads','1','-filter_threads','1','-y','-framerate',String(fps),'-i',join(frames,'frame-%06d.png'),'-frames:v',String(count),...codec[format],join(out,`render.${format}`)],{stdio:'inherit'});
 if(result.status!==0)throw new Error(`FFmpeg ${format} encode failed`,{cause:result.error});
}
console.log(`Rendered ${count} frames at ${width} × ${height} into ${out}`);
