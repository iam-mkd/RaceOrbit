export const clamp=(value,min,max)=>Math.min(max,Math.max(min,value));
const cubic=(a,b,t)=>3*(1-t)**2*t*a+3*(1-t)*t*t*b+t**3;
export function easing(value,curve='smooth'){
 if(value<=0||value>=1||curve==='linear') return value;
 const [x1,y1,x2,y2]=Array.isArray(curve)?curve:[.4,0,.25,1];
 let lo=0,hi=1;
 for(let i=0;i<19;i++){
  const t=(lo+hi)/2;
  if(cubic(x1,x2,t)<value)lo=t; else hi=t;
 }
 return cubic(y1,y2,(lo+hi)/2);
}
export function sample(keys,time) {
 if(time<=keys[0][0]) return keys[0][1];
 for(let i=1;i<keys.length;i++){
  const [end,b,curve]=keys[i], [start,a]=keys[i-1];
  if(time>=end)continue;
  if(typeof a!=='number'||typeof b!=='number'||curve==='hold')return a;
  const t=easing((time-start)/(end-start),curve);
  return a+(b-a)*t;
 }
 return keys.at(-1)[1];
}
export function evaluate(story,seconds){
 const time=clamp(seconds,0,story.duration);
 const clip=story.clips.findLast(c=>c.at<=time)??story.clips[0];
 const local=time-clip.at, fade=clip.fade??0;
 const next=story.clips[story.clips.indexOf(clip)+1];
 const fadeOut=next?.fade&&time>next.at-next.fade?(time-next.at+next.fade)/next.fade:0;
 const state={...clip.state},targets={};
 for(const track of clip.tracks??[]){
  const value=sample(track.keys,local);
  if(track.target==='state')state[track.property]=value;
  else (targets[track.target]??={})[track.property]=value;
 }
 return {scene:clip.scene,state,targets,time,fade:clamp(Math.max(fade?1-local/fade:0,fadeOut),0,1)};
}
