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
const validated=new WeakSet();
export function validateStage(story){
 const seen=new Set(['rest']);
 for(const clip of story.clips){
  const layers=clip.layers??[], used=new Set();
  if(layers.length>4) throw new Error(`clip at ${clip.at} declares ${layers.length} layers; at most 4 plus rest`);
  let prev=null;
  for(const {name,targets,z} of layers){
   if(prev&&z<prev.z) throw new Error(`clip at ${clip.at}: layer "${name}" (z ${z}) is declared after "${prev.name}" (z ${prev.z}); declare layers back to front with non-decreasing z`);
   prev={name,z};
   if(name==='rest') throw new Error(`layer name "rest" is reserved`);
   if(seen.has(name)) throw new Error(`duplicate layer name "${name}"`);
   seen.add(name);
   for(const target of targets){
    if(used.has(target)) throw new Error(`target "${target}" is in two layers of the clip at ${clip.at}`);
    used.add(target);
   }
  }
 }
 for(const {property,keys} of story.stage?.tracks??[]){
  if(property==='focus'){
   for(const [,value] of keys) if(typeof value==='string'&&!seen.has(value)) throw new Error(`focus names unknown layer "${value}"`);
  }else if(property.startsWith('layer.')){
   const parts=property.split('.'), [,name,prop]=parts;
   if(parts.length!==3) throw new Error(`track "${property}" must be layer.<name>.<prop>`);
   if(!seen.has(name)) throw new Error(`track "${property}" names unknown layer "${name}"`);
   if(!['z','x','y','opacity'].includes(prop)) throw new Error(`track "${property}" has unknown layer property "${prop}"; use z, x, y or opacity`);
  }
 }
}
export function evaluateStage(story,seconds){
 if(!validated.has(story)){validateStage(story);validated.add(story)}
 const time=clamp(seconds,0,story.duration);
 const index=Math.max(0,story.clips.findLastIndex(c=>c.at<=time)), clip=story.clips[index];
 const declared=clip.layers??[];
 const camera={x:0,y:0,z:0,yaw:0,pitch:0,roll:0,fov:30};
 const out={focus:0,aperture:0,title:0}, props={};
 const zOf=name=>name==='rest'?0:story.clips.flatMap(c=>c.layers??[]).find(l=>l.name===name).z;
 for(const {property,keys} of story.stage?.tracks??[]){
  const ks=property==='focus'?keys.map(([t,v,c])=>[t,typeof v==='string'?zOf(v):v,c]):keys;
  const value=sample(ks,time);
  if(property.startsWith('camera.'))camera[property.slice(7)]=value;
  else if(property.startsWith('layer.')){const [,name,prop]=property.split('.');(props[name]??={})[prop]=value}
  else out[property]=value;
 }
 const layers=[{name:'rest',targets:null,z:0,x:0,y:0,opacity:1,...props.rest},
  ...declared.map(l=>({name:l.name,targets:l.targets,z:l.z,x:0,y:0,opacity:1,...props[l.name]}))];
 return {time,clip:index,camera,focus:out.focus,aperture:out.aperture,title:out.title,layers};
}
