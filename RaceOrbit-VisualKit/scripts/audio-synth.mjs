export const TYPES=['bed','shimmer','whoosh','thump','blip','tick','hit','clip'];
const TAU=Math.PI*2;
const db=x=>10**(x/20);
function mulberry32(seed){
 let a=seed>>>0;
 return()=>{
  a=(a+0x6D2B79F5)>>>0;
  let t=Math.imul(a^a>>>15,1|a);
  t=t+Math.imul(t^t>>>7,61|t)^t;
  return((t^t>>>14)>>>0)/4294967296;
 };
}
const pair=n=>({left:new Float32Array(n),right:new Float32Array(n)});
const isNum=v=>typeof v==='number'&&Number.isFinite(v);
export function validateCues(cues,duration){
 if(!Array.isArray(cues))return['cues must be an array'];
 const errors=[];
 if(!(isNum(duration)&&duration>0))errors.push(`duration ${duration} must be a positive finite number`);
 cues.forEach((cue,i)=>{
  const at=`cue ${i}`;
  if(!cue||typeof cue!=='object')return errors.push(`${at}: not an object (${cue})`);
  if(!TYPES.includes(cue.type))errors.push(`${at}: unknown type "${cue.type}"`);
  if(cue.gain!==undefined&&!(cue.gain>0&&isFinite(cue.gain)))errors.push(`${at}: gain ${cue.gain} must be positive`);
  if(!isNum(cue.at)||cue.at<0||cue.at>=duration)errors.push(`${at}: at ${cue.at} outside 0..${duration}`);
  for(const key of ['pitch','length','fadeIn','fadeOut','seed'])
   if(cue[key]!==undefined&&(!isNum(cue[key])||cue[key]<0))errors.push(`${at}: invalid ${key} ${cue[key]}`);
  if(cue.type==='clip'&&(typeof cue.src!=='string'||!cue.src))errors.push(`${at}: clip needs a non-empty src (${cue.src})`);
 });
 return errors;
}
// per-channel PRNG (seed*2+c): wide stereo image, still deterministic
function build(cue,rate,secs,fn){
 const n=Math.max(1,Math.round(secs*rate)),out=pair(n),seed=cue.seed??1;
 [out.left,out.right].forEach((buf,c)=>{
  const rnd=mulberry32(seed*2+c),state={};
  for(let i=0;i<n;i++)buf[i]=fn(i/rate,rnd,state,c);
 });
 return out;
}
const sine=(f,t,ph=0)=>Math.sin(TAU*f*t+ph);
const lowpass=(state,x,k)=>state.y=(state.y??0)+k*(x-(state.y??0));
const renderers={
 bed(cue,rate){
  const secs=cue.length??4;
  return build(cue,rate,secs,(t,rnd,s,c)=>{
   const tone=(sine(55,t)+sine(110,t,c*.3))*db(-30);
   const noise=lowpass(s,rnd()*2-1,.02)*db(-24);
   return(tone+noise)*Math.min(1,t/.05,(secs-t)/.05)**3;
  });
 },
 shimmer(cue,rate){
  const f=[1200,1700,2400],d=[1,1.007,.994];
  return build(cue,rate,4.2,(t,rnd,s,c)=>{
   let v=0;
   f.forEach((hz,k)=>v+=sine(hz*(d[(k+c)%3]),t,k*2.1)/3);
   return v*Math.exp(-t/.6)*Math.min(1,t/.01)*.35;
  });
 },
 whoosh(cue,rate){
  const len=cue.length??.6;
  return build(cue,rate,len+.3,(t,rnd,s,c)=>{
   const p=Math.min(1,t/len),fc=300*(3000/300)**p;
   const g=2*Math.sin(Math.PI*fc/rate),q=.35;
   s.lo=(s.lo??0);s.bp=(s.bp??0);
   const hi=rnd()*2-1-s.lo-q*s.bp;
   s.bp+=g*hi;s.lo+=g*s.bp;
   const env=t<len?p**2:Math.exp(-(t-len)/.03);
   return s.bp*env*.6;
  });
 },
 thump(cue,rate){
  return build(cue,rate,.8,(t,rnd,s,c)=>{
   s.ph=(s.ph??0)+TAU*(60+90*Math.exp(-t/.04))/rate;
   return Math.sin(s.ph)*Math.exp(-t/.25*3)*Math.min(1,t/.002)*.9;
  });
 },
 blip(cue,rate){
  const f=1600*(cue.pitch??1);
  return build(cue,rate,.8,(t,rnd,s,c)=>sine(f*(c?1.004:.996),t)*Math.exp(-t/.08)*Math.min(1,t/.002)*.5);
 },
 tick(cue,rate){
  const f=2400*(cue.pitch??1);
  return build(cue,rate,.1,(t,rnd)=>(sine(f,t)*.7+(rnd()*2-1)*.3)*Math.exp(-t/.03*3)*.4);
 },
 hit(cue,rate){
  return build(cue,rate,2,(t,rnd,s,c)=>{
   s.ph=(s.ph??0)+TAU*(55+85*Math.exp(-t/.05))/rate;
   const body=Math.sin(s.ph)*Math.exp(-t/.8*3);
   const burst=lowpass(s,rnd()*2-1,.08)*Math.exp(-t/.15)*1.5;
   return(body+burst)*.65;
  });
 },
};
export function renderCue(cue,rate){
 const render=renderers[cue.type];
 if(!render)throw new Error(`cannot render type "${cue.type}"`);
 return render(cue,rate);
}
export function limit(buf,ceiling=.891){
 const knee=.7*ceiling,span=ceiling-knee;
 for(let i=0;i<buf.length;i++){
  const x=buf[i],a=Math.abs(x);
  const y=a>knee?Math.sign(x)*(knee+span*Math.tanh((a-knee)/span)):x;
  buf[i]=Math.max(-ceiling,Math.min(ceiling,y));
 }
 return buf;
}
export function mix(cues,duration,rate,clips={},ceiling=.891){
 const frames=Math.round(duration*rate),out=pair(frames);
 for(const cue of cues){
  const sound=cue.type==='clip'?clips[cue.src]:renderCue(cue,rate);
  if(!sound)throw new Error(`no clip loaded for "${cue.src}"`);
  const start=Math.round(cue.at*rate),gain=cue.gain??1;
  const n=sound.left.length,fi=Math.round((cue.fadeIn??0)*rate),fo=Math.round((cue.fadeOut??0)*rate);
  const end=Math.min(n,frames-start);
  for(let i=0;i<end;i++){
   let g=gain;
   if(fi&&i<fi)g*=i/fi;
   if(fo&&i>=n-fo)g*=(n-i)/fo;
   out.left[start+i]+=sound.left[i]*g;
   out.right[start+i]+=sound.right[i]*g;
  }
 }
 limit(out.left,ceiling);limit(out.right,ceiling);
 return out;
}
export function encodeWav({left,right},rate){
 const frames=left.length,buf=Buffer.alloc(44+frames*4);
 buf.write('RIFF',0,'latin1');buf.writeUInt32LE(36+frames*4,4);buf.write('WAVEfmt ',8,'latin1');
 buf.writeUInt32LE(16,16);buf.writeUInt16LE(1,20);buf.writeUInt16LE(2,22);
 buf.writeUInt32LE(rate,24);buf.writeUInt32LE(rate*4,28);buf.writeUInt16LE(4,32);buf.writeUInt16LE(16,34);
 buf.write('data',36,'latin1');buf.writeUInt32LE(frames*4,40);
 const q=v=>Math.round(Math.max(-1,Math.min(1,v))*32767);
 for(let i=0;i<frames;i++){buf.writeInt16LE(q(left[i]),44+i*4);buf.writeInt16LE(q(right[i]),46+i*4);}
 return buf;
}
