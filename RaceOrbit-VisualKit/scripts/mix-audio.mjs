import {readFile,writeFile,stat,rename} from 'node:fs/promises';
import {rmSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {parseArgs} from 'node:util';
import {validateCues,mix,encodeWav} from './audio-synth.mjs';

const {values:args}=parseArgs({options:{out:{type:'string',default:'exports/hero'}}});
const root=fileURLToPath(new URL('..',import.meta.url));
const out=resolve(root,args.out);
const rate=48000,tail=.5,ceiling=10**(-3/20),maxDecodedPeakDb=-1;

const pre=spawnSync(process.execPath,[join(root,'scripts','check-ffmpeg.mjs')],{stdio:'inherit'});
if(pre.status!==0)process.exit(pre.status??1);
const run=(cmd,argv,options={})=>{
 const r=spawnSync(cmd,argv,{cwd:out,maxBuffer:1<<28,...options});
 if(r.status!==0)throw new Error(`${cmd} failed (${r.status}): ${r.stderr}`,{cause:r.error});
 return r;
};
const probe=file=>JSON.parse(run('ffprobe',['-v','error','-count_frames','-show_streams','-of','json',file],{encoding:'utf8'}).stdout);
const heroPath=join(out,'hero.mp4');
if(!(await stat(heroPath).catch(()=>null)))throw new Error(`${heroPath} not found — run npm run hero:render first`);

const sheet=JSON.parse(await readFile(join(root,'stories','hero.audio.json'),'utf8'));
const errors=validateCues(sheet.cues,sheet.duration);
if(errors.length)throw new Error(`invalid cue sheet: ${errors.join('; ')}`);

const decode=file=>{
 const raw=run('ffmpeg',['-hide_banner','-loglevel','error','-i',file,'-f','f32le','-ac','2','-ar',String(rate),'-'],{cwd:root}).stdout;
 const n=Math.floor(raw.length/8),left=new Float32Array(n),right=new Float32Array(n);
 for(let i=0;i<n;i++){left[i]=raw.readFloatLE(i*8);right[i]=raw.readFloatLE(i*8+4);}
 return {left,right};
};
const clips={passby:decode(join(root,'audio','source','rtb45-shanghai-passby.flac'))};
const audio=mix(sheet.cues,sheet.duration,rate,clips,ceiling);
// synth tails can run past the end; fade the last 0.5 s so the track ends in silence
const fade=Math.round(tail*rate),frames=audio.left.length;
for(let i=0;i<fade;i++){
 const g=(fade-1-i)/fade;
 audio.left[frames-fade+i]*=g;audio.right[frames-fade+i]*=g;
}
let peak=0;
for(const ch of [audio.left,audio.right])for(const v of ch)peak=Math.max(peak,Math.abs(v));
const tmpWav='hero-sound.tmp.wav',tmpMp4='hero-sound.tmp.mp4';
process.on('exit',()=>{for(const f of [tmpWav,tmpMp4])rmSync(join(out,f),{force:true});});
const wavPath=join(out,'hero-sound.wav'),mp4Path=join(out,'hero-sound.mp4');
await writeFile(join(out,tmpWav),encodeWav(audio,rate));
run('ffmpeg',['-hide_banner','-loglevel','error','-y','-i','hero.mp4','-i',tmpWav,'-map','0:v','-map','1:a','-c:v','copy','-c:a','aac','-b:a','160k','-ar',String(rate),'-movflags','+faststart','-shortest',tmpMp4]);

const src=probe('hero.mp4').streams.find(s=>s.codec_type==='video');
const info=probe(tmpMp4),video=info.streams.find(s=>s.codec_type==='video'),sound=info.streams.find(s=>s.codec_type==='audio');
const duration=Number(JSON.parse(run('ffprobe',['-v','error','-show_entries','format=duration','-of','json',tmpMp4],{encoding:'utf8'}).stdout).format.duration);
const size=(await stat(join(out,tmpMp4))).size;
const stats=run('ffmpeg',['-hide_banner','-nostats','-i',tmpMp4,'-map','0:a','-af','astats=metadata=0','-f','null','-']).stderr.toString();
const overall=stats.slice(stats.lastIndexOf('Overall'));
const decodedPeak=Number(/Peak level dB:\s*(-?[\d.]+|-?inf)/.exec(overall)?.[1]);
const bad=[];
if(!video)bad.push('no video stream');
else for(const key of ['codec_name','width','height','r_frame_rate','nb_read_frames','pix_fmt'])
 if(video[key]!==src[key])bad.push(`video ${key} ${video[key]}, hero.mp4 has ${src[key]}`);
if(!sound)bad.push('no audio stream');
else{
 if(sound.codec_name!=='aac')bad.push(`audio codec ${sound.codec_name}, expected aac`);
 if(Number(sound.sample_rate)!==rate)bad.push(`sample rate ${sound.sample_rate}, expected ${rate}`);
 if(sound.channels!==2)bad.push(`${sound.channels} audio channels, expected 2`);
}
if(info.streams.length!==2)bad.push(`${info.streams.length} streams, expected 2`);
if(Math.abs(duration-sheet.duration)>.05)bad.push(`duration ${duration} s, expected ${sheet.duration} ± 0.05`);
if(size>10_000_000)bad.push(`size ${size} bytes exceeds 10,000,000`);
if(peak>ceiling+1e-6)bad.push(`mix peak ${peak} exceeds ceiling ${ceiling}`);
if(!Number.isFinite(decodedPeak))bad.push('could not read decoded peak level');
else if(decodedPeak>maxDecodedPeakDb)bad.push(`decoded AAC peak ${decodedPeak} dBFS exceeds ${maxDecodedPeakDb}`);
if(bad.length){console.error(`hero-sound.mp4 failed checks:\n- ${bad.join('\n- ')}`);process.exit(1);}
await rename(join(out,tmpWav),wavPath);await rename(join(out,tmpMp4),mp4Path);
console.log(`Mixed ${mp4Path} (${size} bytes, mix peak ${(20*Math.log10(peak)).toFixed(2)} dBFS, decoded AAC peak ${decodedPeak} dBFS)`);
