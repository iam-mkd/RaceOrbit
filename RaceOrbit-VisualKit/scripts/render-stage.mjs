import {mkdir,readFile,rm,stat} from 'node:fs/promises';
import {resolve,join,relative,isAbsolute,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {parseArgs} from 'node:util';
import {base,launch} from './browser.mjs';

const {values:args}=parseArgs({options:{
 story:{type:'string',default:'hero'},file:{type:'string'},out:{type:'string',default:'exports/hero'},
 width:{type:'string',default:'1920'},height:{type:'string',default:'1080'},fps:{type:'string',default:'30'},gpu:{type:'string',default:'false'},
 from:{type:'string',default:'0'},to:{type:'string'},'no-encode':{type:'boolean',default:false}
}});
const missing='ffmpeg not found on PATH — install FFmpeg to run the encode gate';
const missingProbe='ffprobe not found on PATH — install FFmpeg (it ships ffprobe) to run the encode gate';
const root=fileURLToPath(new URL('..',import.meta.url));
const [width,height,from]=[args.width,args.height,args.from].map(Number);
if(![width,height].every(x=>Number.isInteger(x)&&x>=160&&x<=8192)||!Number.isInteger(from)||from<0){
 throw new Error('Use integer dimensions from 160–8192 and a nonnegative integer start frame.');
}
if(!['true','false'].includes(args.gpu))throw new Error('--gpu must be true or false.');
const encode=!args['no-encode'];
if(encode&&(width%2||height%2))throw new Error('Use even dimensions for video encoding.');
const url=path=>{
 const rel=relative(root,path);
 if(rel.startsWith('..')||isAbsolute(rel))throw new Error(`${path} is outside the kit root ${root}; the static server cannot serve it.`);
 return '/'+rel.split(sep).join('/');
};
const out=resolve(root,args.out);
const layersUrl=url(join(out,'layers'));
const fileUrl=args.file?url(resolve(root,args.file)):null;
const manifest=JSON.parse(await readFile(join(out,'layers','manifest.json'),'utf8'));
const {frames,fps}=manifest;
const to=args.to===undefined?frames:Number(args.to);
if(!Number.isInteger(to)||to<=from||to>frames)throw new Error(`--to must be an integer in (${from}, ${frames}].`);
if(encode){
 if(manifest.fps!==Number(args.fps))throw new Error(`Manifest fps ${manifest.fps} differs from --fps ${args.fps}.`);
 if(from!==0||to!==frames)throw new Error('Encoding needs the full frame range; use --no-encode with --from/--to.');
 if(spawnSync('ffmpeg',['-version']).error?.code==='ENOENT')throw new Error(missing);
 if(spawnSync('ffprobe',['-version']).error?.code==='ENOENT')throw new Error(missingProbe);
}
const framesDir=join(out,'frames');
await mkdir(framesDir,{recursive:true});
const name=i=>`frame-${String(i).padStart(6,'0')}.png`;

const browser=await launch({gpu:args.gpu==='true'});
try{
 const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 const q=new URLSearchParams({...(fileUrl?{file:fileUrl}:{story:args.story}),layers:layersUrl,width,height});
 await page.goto(new URL(`stage/index.html?${q}`,base).href,{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>Boolean(window.stage),{},{timeout:20000});
 await page.evaluate(()=>stage.ready);
 for(let i=from;i<to;i++){
  const t0=Date.now();
  await page.evaluate(i=>stage.render(i),i);
  if(errors.length)throw new Error(errors.join('\n'));
  await page.screenshot({path:join(framesDir,name(i)),timeout:90000});
  if(i%fps===0||i===to-1)console.log(`frame ${i+1}/${to} (${Date.now()-t0} ms)`);
 }
 console.log(`Rendered frames ${from}–${to-1} at ${width} × ${height} into ${framesDir}`);
}finally{await browser.close();}

if(encode){
 const run=(cmd,argv)=>{
  const r=spawnSync(cmd,argv,{cwd:out,encoding:'utf8'});
  if(r.error?.code==='ENOENT')throw new Error(cmd==='ffprobe'?missingProbe:missing);
  if(r.status!==0)throw new Error(`${cmd} failed (${r.status}): ${r.stderr}`,{cause:r.error});
  return r;
 };
 const input=['-hide_banner','-loglevel','error','-y','-framerate',String(fps),'-i','frames/frame-%06d.png','-frames:v',String(frames)];
 const color=['-vf','scale=out_color_matrix=bt709,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709'];
 const rate=['-c:v','libx264','-preset','slow','-b:v','2800k','-maxrate','3500k','-bufsize','7000k'];
 try{
  run('ffmpeg',[...input,...color,...rate,'-pix_fmt','yuv420p','-pass','1','-an','-f','null','-']);
  run('ffmpeg',[...input,...color,...rate,'-pass','2','-pix_fmt','yuv420p','-movflags','+faststart','-an','hero.mp4']);
 }finally{
  for(const f of ['ffmpeg2pass-0.log','ffmpeg2pass-0.log.mbtree'])await rm(join(out,f),{force:true});
 }
 const probe=JSON.parse(run('ffprobe',['-v','error','-count_frames','-show_streams','-of','json','hero.mp4']).stdout);
 const video=probe.streams.find(s=>s.codec_type==='video');
 const size=(await stat(join(out,'hero.mp4'))).size;
 const bad=[];
 if(!video)bad.push('no video stream');
 else{
  if(video.width!==width||video.height!==height)bad.push(`size ${video.width}×${video.height}, expected ${width}×${height}`);
  if(video.r_frame_rate!==`${fps}/1`)bad.push(`r_frame_rate ${video.r_frame_rate}, expected ${fps}/1`);
 }
 if(video&&Number(video.nb_read_frames)!==frames)bad.push(`${video.nb_read_frames} frames, expected ${frames}`);
 if(probe.streams.some(s=>s.codec_type==='audio'))bad.push('audio stream present');
 if(size>10_000_000)bad.push(`size ${size} bytes exceeds 10,000,000`);
 if(bad.length)throw new Error(`hero.mp4 failed checks: ${bad.join('; ')}`);
 console.log(`Encoded ${join(out,'hero.mp4')} (${size} bytes)`);
}
