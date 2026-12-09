import {races,venues,next,headlines} from '../data/fixtures.js';
import {replayRange} from '../data/replay.js';
import {raceMoments} from '../data/moments.js';
import {action,button,icon,id} from '../components/ui.js';
import {settings,wallpaperDialog} from '../components/settings.js';
import {home,updateCircuit} from '../scenes/home.js';
import {explorer,updatePace} from '../scenes/explorer.js';
import {updateReplay} from '../scenes/replay.js';
import {wallpaper} from '../scenes/wallpaper.js';
import {clamp} from './timeline.js';

export const defaults = () => ({
 round:23,standings:'drivers',filter:'comparable',replaySpeed:16,quality:'high',
 lat:26,lon:55,distance:4.36,sun:18,clouds:true,ambient:true,halfRate:false,reduced:false,widgets:{}
});
const views=[['home','Home','globe'],['overview','Races','flag'],['replay','Replay','play']];
const markup = (scene,state) => {
 if(scene==='wallpaper')return wallpaper(state);
 const buttons=views.map(([key,label,glyph])=>{
  const selected=key===scene||(key==='overview'&&['pace','strategy'].includes(scene));
  return `<button ${id('nav-'+key)} ${action('scene',key)} ${selected?'aria-current="page" class="flood"':''}>${icon(glyph)}${label}</button>`;
 }).join('');
 const title=scene==='home'?'Home':scene==='replay'?'Replay':'Races';
 return `<div class="app" ${id('application')}><aside class="rail" ${id('navigation-rail')}><div class="brand" ${id('wordmark')}>RaceOrbit<i class="kerb"></i></div><nav aria-label="Main navigation">${buttons}</nav><span class="fill"></span><button ${id('nav-settings')} ${action('settings')} aria-expanded="${!!state.settings}">${icon('settings')}Settings</button></aside>
 <header class="app-header row between" ${id('application-header')}><h1>${title}</h1><div class="row"><span class="chip" ${id('season-chip')}>Next: 2026 · Round 23 of 23</span><div class="wallpaper row" ${id('wallpaper-control')}><small>Wallpaper ${state.wallpaper?'on':'off'}</small>${button(state.wallpaper?'Stop live wallpaper':'Apply live wallpaper','wallpaper-dialog','','outline')}</div></div></header>
 <div class="app-body">${scene==='home'?home(state):explorer(scene,races.get(state.round),state)}${state.settings?settings(state):''}${state.wallpaperDialog?wallpaperDialog(state.wallpaper):''}</div></div>`;
};
function timeLabel(seconds){
 const minutes=Math.max(0,Math.floor(seconds/60));
 return `${Math.floor(minutes/1440)}d ${String(Math.floor(minutes/60)%24).padStart(2,'0')}h ${String(minutes%60).padStart(2,'0')}m`;
}
export function createApp(root,notify){
 let homeEarth,drawEarth,earthReady,structure,current,earthKey,drag,menu;
 let mode='home', local=defaults(), lastTime=0;

 function render(scene,state={},time=0,density=1){
  state={...defaults(),...state,round:races.has(state.round)?state.round:23};
  current=state;
  const structural=JSON.stringify([
   scene,state.round,state.standings,state.news,state.driver&&scene==='overview'?state.driver:null,
   state.filter,state.pair,state.pit,state.replayPlaying,state.replaySpeed,state.interval,
   state.settings,state.wallpaper,state.wallpaperDialog,state.status,state.quality
  ]);
  if(structural!==structure){
   const scroll=root.querySelector('.explorer')?.scrollTop??0;
   const previousMode=root.dataset.scene;
   root.innerHTML=markup(scene,state);
   root.dataset.scene=scene;
   structure=structural;
   if(scene===previousMode&&root.querySelector('.explorer'))root.querySelector('.explorer').scrollTop=scroll;
   const dialog=root.querySelector('dialog'); if(dialog)dialog.showModal();
   const earth=root.querySelector('.earth');
   if(earth){
    if(homeEarth) earth.replaceWith(homeEarth);
    else {
     homeEarth=earth;
     const status=earth.querySelector('.earth-status');
     status.textContent='Loading Earth imagery…';
     earthReady=import('../components/earth.js').then(({mountEarth})=>mountEarth(earth)).then(draw=>{
      drawEarth=draw;status.textContent='';
      if(['home','wallpaper'].includes(root.dataset.scene))render(root.dataset.scene,current,lastTime,density);
     }).catch(error=>{status.textContent='Earth imagery could not be loaded.';console.warn(error);});
    }
    earthKey=null;
   }
  }
  lastTime=time;
  if(scene==='home'||scene==='wallpaper'){
   root.querySelector('[data-target=countdown-value]').textContent=timeLabel(state.countdown??next.seconds-time);
   if(scene==='home')updateCircuit(root,state.circuit);
   for(const widget of root.querySelectorAll('[data-widget]')){
    const key=widget.dataset.widget, values=state.widgets[key]??{};
    if(key!=='circuit')widget.hidden=!!values.hidden;
    const compact=String(!!values.compact);
    if(widget.dataset.compact!==compact){
     widget.dataset.compact=compact;
     const toggle=widget.querySelector('[data-action=compact]');
     const label=(values.compact?'Expand ':'Compact ')+widget.querySelector('h2').textContent;
     toggle.title=label;toggle.setAttribute('aria-label',label);toggle.innerHTML=icon(values.compact?'plus':'minus');
    }
    widget.style.backgroundColor=values.opacity!=null?`color-mix(in srgb,var(--color-surface) ${values.opacity*100}%,transparent)`:'';
    widget.style.translate=values.x!=null?`${values.x}px ${values.y}px`:'';
    widget.style.zIndex=values.x!=null?4:'';
   }
   const globeTime=state.ambient&&!state.reduced?time:0;
   const globeKey=[state.lat,state.lon,state.distance,state.sun,globeTime,state.clouds,state.circuit,density,state.quality,scene,homeEarth.clientWidth,homeEarth.clientHeight].join('|');
   if(drawEarth&&earthKey!==globeKey){
    drawEarth({...state,time:globeTime,density,selected:state.circuit,space:scene==='wallpaper'});
    earthKey=globeKey;
   }
  }else if(scene==='pace')updatePace(root,races.get(state.round),state);
  else if(scene==='replay')updateReplay(root,races.get(state.round),state);
 }
 const patchWidget=(key,values)=>{
  local.widgets={...local.widgets,[key]:{...local.widgets[key],...values}};
 };
 const selectVenue=key=>{
  const venue=venues.get(key);
  if(venue)Object.assign(local,{circuit:key,lat:venue.lat,lon:venue.lon,distance:3.2});
 };
 function input(element,value){
  const type=element.dataset.action, key=element.dataset.value;
  if(type==='scene'){
   mode=key;
   if(mode==='replay'&&local.round!==22&&!local.manualRace)local.round=22;
   local.status=null;
  }else if(type==='round'){
   local.round=Number(value);Object.assign(local,{manualRace:true,chartLap:null,driver:null,pair:null,replayTime:null,pit:null,status:null});
  }else if(type==='refresh'){
   local.status='loading';
   setTimeout(()=>{if(local.status==='loading'){local.status=null;notify(mode,local);}},500);
  }else if(type==='driver')local.driver=Number(value);
  else if(type==='pair'){
   const list=local.pair??races.get(local.round).classification.slice(0,2).map(r=>r.number);
   local.pair=list.map((n,i)=>i===Number(key)?Number(value):n);
  }else if(type==='filter')local.filter=value;
  else if(type==='pit')local.pit=value;
  else if(type==='chartLap'||type==='replayTime')local[type]=Number(value);
  else if(type==='replay-play')local.replayPlaying=!local.replayPlaying;
  else if(type==='replay-speed')local.replaySpeed=Number(value);
  else if(type==='interval')local.interval=!local.interval;
  else if(type==='moment'){
   const moment=raceMoments(races.get(local.round))[Number(value)];
   if(moment)Object.assign(local,{replayTime:moment.time,driver:moment.driver});
  }else if(type==='step-driver'){
   const entries=races.get(local.round).classification.map(r=>r.number);
   const i=entries.indexOf(local.driver??12);
   local.driver=entries[(i+Number(value)+entries.length)%entries.length];
  }else if(type==='settings')local.settings=!local.settings;
  else if(type==='setting-quality')local.quality=value;
  else if(type==='setting')local[key]=value;
  else if(type==='reset-settings')Object.assign(local,{quality:'high',clouds:true,ambient:true,halfRate:false,reduced:false});
  else if(type==='reset-layout')local.widgets={};
  else if(type==='compact'||type==='widget-compact')patchWidget(key,{compact:type==='compact'?!local.widgets[key]?.compact:value});
  else if(type==='widget-show'||type==='hide'){
   if(key==='circuit')local.circuit=null;
   else patchWidget(key,{hidden:type==='hide'||!value});
  }else if(type==='widget-opacity')patchWidget(key,{opacity:Number(value)});
  else if(type==='standings')local.standings=value;
  else if(type==='circuit')selectVenue(value);
  else if(type==='news'){
   local.news=local.news===Number(value)?null:Number(value);
   const venue=headlines[local.news]?.[1]; if(venue)selectVenue(venue);
  }else if(type==='wallpaper-dialog')local.wallpaperDialog=!local.wallpaperDialog;
  else if(type==='wallpaper-toggle'){local.wallpaper=!local.wallpaper;local.wallpaperDialog=false;if(local.wallpaper)mode='wallpaper';}
  else if(type==='wallpaper-exit'){mode='home';local.wallpaper=false;}
  else return;
  notify(mode,local,type);
 }
 const find=e=>e.target.closest('[data-action]');
 root.addEventListener('click',e=>{
  const target=find(e);
  if(target&&!target.matches('input,select'))input(target,target.dataset.value);
  menu?.remove();
 });
 root.addEventListener('input',e=>{
  const target=find(e);
  if(target?.matches('input,select'))input(target,target.type==='checkbox'?target.checked:target.value);
 });
 root.addEventListener('cancel',e=>{
  if(e.target.matches('dialog')){e.preventDefault();local.wallpaperDialog=false;notify(mode,local);}
 },true);
 root.addEventListener('pointermove',e=>{
  const chart=e.target.closest('[data-chart-total]');
  if(chart&&e.buttons===0){
   const rect=chart.getBoundingClientRect(), n=Number(chart.dataset.chartTotal);
   const lap=clamp(Math.round((660*(e.clientX-rect.left)/rect.width-52)/596*(n-1))+1,1,n);
   if(lap!==local.chartLap){local.chartLap=lap;notify(mode,local,'chartLap');}
  }
  if(!drag)return;
  const x=(e.clientX-drag.x)/drag.scale,y=(e.clientY-drag.y)/drag.scale;
  if(drag.widget)patchWidget(drag.widget,{x:clamp(drag.left+x,...drag.boundsX),y:clamp(drag.top+y,...drag.boundsY)});
  else Object.assign(local,{lon:drag.lon-x*.34,lat:clamp(drag.lat+y*.34,-82,82)});
  notify(mode,local,'drag');
 });
 root.addEventListener('pointerdown',e=>{
  if(e.button!==0||e.target.closest('button,select,input'))return;
  const widget=e.target.closest('.widget>header')?.closest('.widget');
  if(!widget&&!e.target.closest('.earth'))return;
  const scale=root.getBoundingClientRect().width/root.offsetWidth;
  if(widget){
   const outer=root.querySelector('.home').getBoundingClientRect(), rect=widget.getBoundingClientRect();
   const old=local.widgets[widget.dataset.widget]??{};
   drag={widget:widget.dataset.widget,left:old.x??0,top:old.y??0,
    boundsX:[(old.x??0)+(outer.left-rect.left)/scale,(old.x??0)+(outer.right-rect.right)/scale],
    boundsY:[(old.y??0)+(outer.top-rect.top)/scale,(old.y??0)+(outer.bottom-rect.bottom)/scale]};
  }else drag={lon:current.lon,lat:current.lat};
  Object.assign(drag,{x:e.clientX,y:e.clientY,scale});root.setPointerCapture(e.pointerId);
 });
 root.addEventListener('lostpointercapture',()=>{drag=null;});
 root.addEventListener('wheel',e=>{
  if(!e.target.closest('.earth'))return;
  e.preventDefault();local.distance=clamp(current.distance+e.deltaY*.003,2.3,7);notify(mode,local,'drag');
 },{passive:false});
 root.addEventListener('contextmenu',e=>{
  const widget=e.target.closest('[data-widget]');if(!widget)return;
  e.preventDefault();menu?.remove();menu=document.createElement('div');menu.className='menu';menu.setAttribute('role','menu');
  const rect=root.getBoundingClientRect(),scale=rect.width/root.offsetWidth,key=widget.dataset.widget;
  menu.style.left=Math.min(root.offsetWidth-130,(e.clientX-rect.left)/scale)+'px';
  menu.style.top=Math.min(root.offsetHeight-80,(e.clientY-rect.top)/scale)+'px';
  menu.innerHTML=button('Compact / expand','compact',key)+button('Hide panel','hide',key);
  root.append(menu);
 });
 window.addEventListener('keydown',e=>{
  const element=e.target instanceof Element?e.target:null;
  if(e.ctrlKey&&e.key===','){e.preventDefault();local.settings=!local.settings;notify(mode,local);return;}
  if(e.key==='Escape'){
   if(mode==='wallpaper'){mode='home';local.wallpaper=false;notify(mode,local);return;}
   if(!menu?.isConnected&&!local.circuit&&!local.settings&&!local.wallpaperDialog)return;
   menu?.remove();Object.assign(local,{circuit:null,settings:false,wallpaperDialog:false});notify(mode,local);return;
  }
  const header=element?.closest('.widget>header');
  if(header&&e.key.startsWith('Arrow')&&!element.closest('button')){
   const key=header.closest('[data-widget]').dataset.widget, props=local.widgets[key]??{};
   const delta=e.shiftKey?16:4;
   e.preventDefault();patchWidget(key,{x:(props.x??0)+({'ArrowLeft':-delta,'ArrowRight':delta}[e.key]??0),y:(props.y??0)+({'ArrowUp':-delta,'ArrowDown':delta}[e.key]??0)});
   notify(mode,local,'drag');return;
  }
  const focused=element?.closest('[data-action=driver]');
  if(focused&&!focused.matches('button')&&(e.key==='Enter'||e.key===' ')){e.preventDefault();input(focused,focused.dataset.value);return;}
  if(mode!=='replay'||local.round!==22||element?.closest('input,select,button')||e.ctrlKey||e.metaKey)return;
  if(e.key===' '){e.preventDefault();local.replayPlaying=!local.replayPlaying;}
  else if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
   e.preventDefault();const {start,end}=replayRange(races.get(local.round));
   local.replayTime=clamp((local.replayTime??start)+(e.key==='ArrowLeft'?-1:1)*(e.shiftKey?30:5),start,end);
  }else if(e.key==='['||e.key===']'){
   const ids=races.get(local.round).classification.map(r=>r.number);
   local.driver=ids[(ids.indexOf(local.driver??12)+(e.key===']'?1:ids.length-1))%ids.length];
  }else return;
  notify(mode,local);
 });
 return {render,ready:()=>earthReady??Promise.resolve(),
  setInteractive(scene,state){mode=scene;local={...defaults(),...state};},
  getInteractive:()=>({scene:mode,state:local})};
}
