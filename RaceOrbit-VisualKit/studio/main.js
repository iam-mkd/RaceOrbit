import {createApp,defaults} from '../engine/app.js';
import {evaluate,clamp} from '../engine/timeline.js';
import {makeRenderer} from '../engine/renderer.js';
import {options,clock} from '../components/ui.js';
import {races} from '../data/fixtures.js';
import {replayRange} from '../data/replay.js';

const query=new URLSearchParams(location.search);
const viewport=document.getElementById('viewport');
const composition=document.getElementById('composition');
const camera=document.getElementById('camera');
const studio=document.getElementById('studio');
const renderer=makeRenderer(composition,camera,document.getElementById('transition'));
const scenes=['home','overview','pace','strategy','replay','wallpaper'];
const ratios={'16:9':[1920,1080],'9:16':[1080,1920],'1:1':[1080,1080],'4:5':[1080,1350],'21:9':[2520,1080]};
const resolutions=[[1920,1080],[2560,1440],[3840,2160],[7680,4320],[1080,1920],[2160,3840],[1080,1080],[1080,1350],[2520,1080]];
const json=async url=>{
 const response=await fetch(new URL(url,import.meta.url));
 if(!response.ok)throw new Error(`Could not load ${url}`);
 return response.json();
};
const catalog=await json('../stories/index.json');
const stories=await Promise.all(catalog.map(({id})=>json(`../stories/${id}.json`)));
const lookup=new Map(stories.map(story=>[story.id,story]));
const value=(id)=>studio.querySelector('#'+id);
const clean=query.has('clean');
const capture=query.has('capture');
const boundSize=(n,fallback)=>Number.isFinite(+n)&&+n>=160?clamp(Math.round(+n),160,8192):fallback;
let width=boundSize(query.get('width'),1920);
let height=boundSize(query.get('height'),1080);
let story=lookup.get(query.get('story'))??null;
let scene=scenes.includes(query.get('scene'))?query.get('scene'):'home';
let manual={...defaults(),...(scene==='replay'?{round:22,driver:12,replayTime:1830}:{})};
let time=0,playing=false,speed=1,fps=30,frame=0,lastClock=0,density=1,ratioName='16:9';
let rawState=manual,displayScene=scene;
let isolated=[],excluded=[],missing=[];
const app=createApp(camera,(nextScene,state,type)=>{
 if(clean||capture)return;
 if(story){
  story=null;playing=false;time=0;value('story').value='';
 }
 scene=nextScene;manual=state;
 if(type==='scene')value('scene').value=scene;
 paint();
});
studio.innerHTML=`<div class="studio-row"><strong class="studio-title"><b></b>RaceOrbit VisualKit</strong>
<label>Story <select id="story">${options([['','Scene preview'],...catalog.map(s=>[s.id,s.title])],story?.id??'')}</select></label>
<label>Scene <select id="scene">${options(scenes.map(s=>[s,s[0].toUpperCase()+s.slice(1)]),scene)}</select></label>
<label>Aspect <select id="ratio">${options([...Object.keys(ratios).map(s=>[s,s]),['custom','Custom']],ratioName)}</select></label>
<label>Resolution <select id="resolution">${options([...resolutions.map(([w,h])=>[`${w}x${h}`,`${w} × ${h}`]),['custom','Custom']],`${width}x${height}`)}</select></label>
<span class="dimensions studio-row" hidden><label>Width <input id="width" type="number" min="160" max="8192" value="${width}"></label><label>Height <input id="height" type="number" min="160" max="8192" value="${height}"></label></span>
<button id="clean" title="Press Escape to show controls">Presentation</button><button id="full">Fullscreen</button></div>
<div class="studio-row"><button id="play" class="studio-play">Play</button><button id="restart">Restart</button>
<label class="scrub">Timeline <input id="seek" type="range" min="0" max="0" step="1" value="0"></label>
<output id="stamp"></output>
<label>Speed <select id="speed">${options([[.25,'0.25×'],[.5,'0.5×'],[1,'1×'],[1.5,'1.5×'],[2,'2×']],1)}</select></label>
<label>FPS <select id="fps">${options([[24,24],[30,30],[60,60]],30)}</select></label></div>`;
document.body.dataset.clean=String(clean||capture);

function layout(){
 const ratio=width/height;
 const logicalWidth=ratio<.95?600:Math.round(ratio*900);
 const logicalHeight=ratio<.95?Math.round(logicalWidth/ratio):900;
 const viewWidth=viewport.clientWidth,viewHeight=viewport.clientHeight;
 const scale=Math.min(viewWidth/logicalWidth,viewHeight/logicalHeight);
 composition.style.width=logicalWidth+'px';
 composition.style.height=logicalHeight+'px';
 composition.style.transform=`scale(${scale})`;
 density=Math.max(1,(capture?scale:Math.min(scale,1.5))*devicePixelRatio);
}
const list=v=>v==null?[]:[].concat(v);
function mode(){document.body.dataset.isolate=String(!!isolated.length);document.body.dataset.transparent=String(!!isolated.length);document.body.dataset.exclude=String(!!excluded.length);paint();return missing;}
function paint(){
 const rendered=story?evaluate(story,time):{scene,state:manual,targets:{},fade:0};
 displayScene=rendered.scene;
 rawState=rendered.state;
 app.render(displayScene,rawState,time,density);
 if(story)app.setInteractive(displayScene,rawState);
 renderer(rendered.targets,rendered.fade);
 camera.querySelectorAll('[data-isolated],[data-excluded]').forEach(e=>{e.removeAttribute('data-isolated');e.removeAttribute('data-excluded');});
 missing=[];
 for(const [names,attr] of [[isolated,'data-isolated'],[excluded,'data-excluded']])for(const n of names){
  const found=camera.querySelectorAll(`[data-target="${CSS.escape(n)}"]`);
  found.forEach(e=>e.setAttribute(attr,'true'));
  if(!found.length)missing.push(n);
 }
 value('seek').max=story?Math.ceil(story.duration*fps):0;
 value('seek').value=Math.round(time*fps);
 value('seek').disabled=!story;
 value('stamp').textContent=`${clock(time)}.${String(Math.floor(time*1000)%1000).padStart(3,'0')} · F ${String(Math.round(time*fps)).padStart(4,'0')}`;
 value('play').textContent=playing?'Pause':'Play';
 value('play').disabled=!story;
}
function halt(){
 playing=false;cancelAnimationFrame(frame);frame=0;
}
let lastPaint=0;
function tick(now){
 frame=requestAnimationFrame(tick);
 if(playing&&story){
  time=Math.min(story.duration,lastClock.time+(now-lastClock.start)*speed/1000);
  if(time===story.duration)halt();
  paint();lastPaint=now;
 }else if(!story&&manual.replayPlaying&&scene==='replay'&&manual.round===22){
  const range=replayRange(races.get(22));
  const dt=lastPaint?Math.min(.12,(now-lastPaint)/1000):0;
  manual.replayTime=Math.min(range.end,(manual.replayTime??range.start)+dt*manual.replaySpeed);
  if(manual.replayTime===range.end)manual.replayPlaying=false;
  paint();lastPaint=now;
 }else if(!story&&['home','wallpaper'].includes(scene)&&manual.ambient&&!manual.reduced&&!capture&&now-lastPaint>(manual.halfRate?33:16)){
  time+=lastPaint?Math.min(.1,(now-lastPaint)/1000):0;
  paint();lastPaint=now;
 }
}
function schedule(){if(!frame&&!capture)frame=requestAnimationFrame(tick);}
function chooseStory(id){
 halt();story=lookup.get(id)??null;time=0;
 if(!story){manual={...defaults(),...rawState,replayPlaying:false};scene=displayScene;app.setInteractive(scene,manual);}
 value('story').value=story?.id??'';paint();schedule();
}
function chooseScene(name,state={}){
 halt();story=null;scene=scenes.includes(name)?name:'home';time=0;
 manual={...defaults(),...(scene==='replay'?{round:22,driver:12,replayTime:1830}:{}),...state};
 app.setInteractive(scene,manual);value('scene').value=scene;value('story').value='';paint();schedule();
}
function setSize(w,h){
 width=boundSize(w,width);height=boundSize(h,height);
 const choice=`${width}x${height}`;
 ratioName=Object.entries(ratios).find(([,r])=>r[0]*height===r[1]*width)?.[0]??'custom';
 value('ratio').value=ratioName;
 value('resolution').value=resolutions.some(r=>r[0]===width&&r[1]===height)?choice:'custom';
 value('width').value=width;value('height').value=height;
 studio.querySelector('.dimensions').hidden=value('resolution').value!=='custom';
 layout();paint();
}
value('story').onchange=e=>chooseStory(e.target.value);
value('scene').onchange=e=>chooseScene(e.target.value);
value('resolution').onchange=e=>{
 if(e.target.value==='custom'){studio.querySelector('.dimensions').hidden=false;return;}
 setSize(...e.target.value.split('x'));
};
value('ratio').onchange=e=>{
 if(e.target.value==='custom'){value('resolution').value='custom';studio.querySelector('.dimensions').hidden=false;return;}
 setSize(...ratios[e.target.value]);
};
value('width').onchange=()=>setSize(value('width').value,value('height').value);
value('height').onchange=value('width').onchange;
value('fps').onchange=e=>{fps=Number(e.target.value);paint();};
value('seek').oninput=e=>{halt();time=Number(e.target.value)/fps;paint();schedule();};
value('speed').onchange=e=>{speed=Number(e.target.value);lastClock={time,start:performance.now()};};
value('play').onclick=()=>{
 if(!story)return;
 if(playing)halt();
 else{if(time>=story.duration)time=0;lastClock={time,start:performance.now()};playing=true;}
 paint();schedule();
};
value('restart').onclick=()=>{time=0;lastClock={time,start:performance.now()};paint();schedule();};
value('clean').onclick=()=>{document.body.dataset.clean='true';};
value('full').onclick=()=>{if(document.fullscreenElement)document.exitFullscreen();else document.documentElement.requestFullscreen();};
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&!clean&&!capture&&document.body.dataset.clean==='true'){document.body.dataset.clean='false';}});
new ResizeObserver(()=>{layout();paint();}).observe(viewport);
app.setInteractive(scene,manual);
setSize(width,height);
schedule();
window.visualKit={
 stories:catalog,scenes,
 async setStory(id){if(!lookup.has(id))throw new Error('Unknown story: '+id);chooseStory(id);await app.ready();paint();},
 async loadStory(object){lookup.set(object.id,object);await this.setStory(object.id);},
 async setScene(name,state){chooseScene(name,state);await app.ready();paint();},
 setSize,
 async seek(seconds){halt();time=clamp(seconds,0,story?.duration??Number.MAX_SAFE_INTEGER);paint();await app.ready();},
 async renderFrame(index,rate){if(!Number.isInteger(index)||index<0||!Number.isFinite(rate)||rate<=0)throw new Error('Invalid frame index or rate');await this.seek(index/rate);},
 isolate(names){isolated=list(names);excluded=[];return mode();},
 exclude(names){excluded=list(names);isolated=[];return mode();},
 info(){return {story:story?.id??null,scene:displayScene,time,duration:story?.duration??0,width,height,fps,density};},
 ready:app.ready
};
