import {clamp} from './timeline.js';
const target = (root,name) => root.querySelector(`[data-target="${CSS.escape(name)}"]`);
const transforms = ({x=0,y=0,scale=1}) => `translate(${x}%,${y}%) scale(${scale})`;
export function makeRenderer(composition,camera,veil){
 const previous=new Map(), texts=new Map();
 return (targets={},fade=0)=>{
  for(const [element,styles] of previous){
   for(const [key,value] of styles)element.style[key]=value;
  }
  previous.clear();
  for(const [el,baseline] of texts)if(el.textContent===baseline.rendered)el.textContent=baseline.text;
  texts.clear();
  const motion=targets.camera??{};
  camera.style.transform='';
  let x=motion.x??0,y=motion.y??0;
  const focus=motion.focus&&target(camera,motion.focus);
  if(focus){
   const outer=composition.getBoundingClientRect(), rect=focus.getBoundingClientRect();
   x+=(.5-(rect.left+rect.width/2-outer.left)/outer.width)*100*(motion.scale??1);
   y+=(.5-(rect.top+rect.height/2-outer.top)/outer.height)*100*(motion.scale??1);
  }
  camera.style.transform=transforms({...motion,x,y});
  veil.style.opacity=fade;
  function style(el,key,value){
   if(!previous.has(el))previous.set(el,new Map());
   if(!previous.get(el).has(key))previous.get(el).set(key,el.style[key]);
   el.style[key]=value;
  }
  for(const [name,props] of Object.entries(targets)){
   if(name==='camera')continue;
   const el=target(camera,name);
   if(!el)continue;
   const {opacity,scale,x,y,reveal,highlight,scroll,text}=props;
   if(opacity!=null)style(el,'opacity',opacity);
   if(scale!=null||x!=null||y!=null)style(el,'transform',transforms({scale,x,y}));
   if(reveal!=null)style(el,'clipPath',`inset(0 ${100-100*clamp(reveal,0,1)}% 0 0)`);
   if(highlight!=null)style(el,'filter',`brightness(${1+highlight*.22})`);
   if(scroll!=null)el.scrollTop=scroll;
   if(text!=null&&!el.children.length){
    const rendered=typeof text==='number'?text.toFixed(props.decimals??0):String(text);
    texts.set(el,{text:el.textContent,rendered});el.textContent=rendered;
   }
  }
 };
}
