import {qatar} from '../data/fixtures.js';
import {driverMap,lineCrossing,formatLapTime} from '../data/race.js';
import {replayRange,lapAt,leaderLapAt,trackStatusAt,tyreAt} from '../data/replay.js';
import {raceMoments} from '../data/moments.js';
import {action,button,card,clock,compounds,esc,iconButton,id,team} from '../components/ui.js';

const speeds=[1,4,16,64];
const momentColors={pit:'#22b35e',restart:'#ffb547',fastest:'#c58aff',lead:'#ff6b5e'};
const signalNames=['Throttle','Brake','Speed','Gear'];
const signalColors=['#22b35e','#ff6b5e','#edeff2','#ffd21f'];
const sampleTime=1800;
const mapSamples=1536;
const svgPath=(values,y,scale)=>values.map((v,i)=>`${i?'L':'M'}${62+i*230/Math.max(1,values.length-1)} ${y+28-v*scale}`).join('');
const weather = () => {
 const w=qatar.weather;
 return `<dl class="stop-data">${[['Air',w.air+' °C'],['Track',w.track+' °C'],['Humidity',w.humidity+'%'],['Wind',w.wind+' m/s'],['Rain',w.rain?'Yes':'No']].map(([k,v])=>`<div class="row between"><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
};
export function replay(race,state){
 if (race.round!==22) return card('replay-unavailable','','<p class="muted" role="status">No local replay for this race.</p>'+button('Open Qatar replay','round',22,'primary'));
 const range=replayRange(race), moments=raceMoments(race);
 const cars=race.drivers.map(d=>`<g ${id('car-'+d.number)} ${action('driver',d.number)} tabindex="0" role="button" aria-label="${esc(d.name)}"><circle r="10" fill="${d.colour}" stroke="#15171a" vector-effect="non-scaling-stroke"/><g class="car-label"><rect x="10" y="-23" width="40" height="19" rx="2" fill="#15171a" stroke="#edeff27a"/><text x="15" y="-9" style="fill:#edeff2">${esc(d.code)}</text></g></g>`).join('');
 const tower=race.drivers.map(d=>`<li ${id('running-'+d.number)} ${action('driver',d.number)}><span data-order-pos class="faint"></span>${button(team(d)+esc(d.code),'driver',d.number)}<span class="right" data-gap></span><span data-tyre class="tyre-dot"></span></li>`).join('');
 const driverHeader=`<div class="driver-focus">${iconButton('left','Previous driver','step-driver',-1)}<div data-driver-focus></div>${iconButton('right','Next driver','step-driver',1)}</div>`;
 const transport=`<div class="transport" ${id('replay-transport')}>${button(state.replayPlaying?'Pause':'Play','replay-play','','primary')}<div class="speed-group" aria-label="Playback speed">${speeds.map(s=>`<button aria-pressed="${s===state.replaySpeed}" ${action('replay-speed',s)}>${s}×</button>`).join('')}</div><span data-race-clock></span><small data-race-lap></small><span class="flag-status" data-race-flag></span>
 <div class="fill replay-scrub">${race.neutralised.map(n=>`<i style="left:${100*(n.startLap-1)/race.totalLaps}%;width:${100*(n.endLap-n.startLap+1)/race.totalLaps}%"></i>`).join('')}<input type="range" aria-label="Replay time" min="${range.start}" max="${range.end}" step=".01" ${action('replayTime')}></div></div>`;
 const momentsBar=`<div class="moments" ${id('replay-moments')}><small>Moments</small>${moments.map((m,i)=>`<button ${id('moment-'+i)} ${action('moment',i)} title="${esc(m.label)}"><i class="dot" style="--dot:${momentColors[m.kind]}"></i>L${m.lap} ${esc(m.label)}</button>`).join('')}</div>`;
 const readings=`<div class="readings"><div><small>Speed</small><b class="big" data-speed>—</b><small>km/h</small></div><div><small>Gear</small><b data-gear>—</b></div><div><small>Tyre</small><b data-telemetry-tyre>—</b></div></div><small data-telemetry-note>Car data</small>
 <svg class="telemetry" viewBox="0 0 300 187" preserveAspectRatio="none" role="img" aria-label="Recorded telemetry traces">${signalNames.map((name,i)=>`<text x="0" y="${20+i*46}">${name}</text><path d="M62 ${29+i*46}H292" stroke="#edf0f21a"/><path data-signal="${i}" ${id('telemetry-'+name.toLowerCase())} fill="none" stroke="${signalColors[i]}" stroke-width="1.5"/>`).join('')}</svg>`;
 return `<div class="stack">${transport}${momentsBar}<div class="replay-grid">
 <div class="stack replay-order">${card('followed-driver','',driverHeader)}${card('running-order','Running order',`<ol class="tower">${tower}</ol>`,button(state.interval?'Interval ↔':'Gap to leader ↔','interval'))}</div>
 <div class="stack replay-map">${card('circuit-map','Circuit',`<svg class="track-map" viewBox="${qatar.trackBox.join(' ')}" aria-label="Lusail International Circuit" role="group"><path data-track-path fill="none" stroke="#e8edf2d9" stroke-width="3" vector-effect="non-scaling-stroke" d="${qatar.track} Z"/><path d="M472 85L496 97" stroke="#fff" stroke-width="3" vector-effect="non-scaling-stroke"/>${cars}</svg>`,race.drivers.length+' cars')}
 <div class="replay-sub">${card('battles','Close battles','<p class="muted" data-battles></p>')}${card('weather','Weather',weather(),'Track conditions')}</div></div>
 <div class="stack replay-side">${card('telemetry','Telemetry',readings,'Car data')}<div class="stack">${card('sector-analysis','Sector analysis','<p class="muted" data-sectors></p>','Latest laps')}${card('team-radio','Team radio','<p class="muted">No offline radio clips for this session.</p>')}</div></div>
 </div><p class="faint">OpenF1 · Qatar circuit and car 12 telemetry · Positions interpolated from lap timing</p></div>`;
}
const cache = new WeakMap();
export function updateReplay(root,race,state){
 const path=root.querySelector('[data-track-path]'); if(!path)return;
 let refs=cache.get(path);
 if(!refs){
  const drivers=driverMap(race);
  const length=path.getTotalLength();
  const samples=Array.from({length:mapSamples+1},(_,i)=>path.getPointAtLength(i*length/mapSamples));
  refs={drivers,samples,byCode:new Map(race.drivers.map(d=>[d.code,d.number])),
   cars:new Map(race.drivers.map(d=>[d.number,root.querySelector(`[data-target="car-${d.number}"]`)])),
   rows:new Map(race.drivers.map(d=>[d.number,root.querySelector(`[data-target="running-${d.number}"]`)]))};
  cache.set(path,refs);
 }
 const range=replayRange(race), t=Math.max(range.start,Math.min(range.end,state.replayTime??range.start));
 const lap=leaderLapAt(race,t), focus=state.driver??12, flag=trackStatusAt(race,t);
 const rawOrder=qatar.order[Math.min(qatar.order.length-1,Math.max(0,lap-1))]??[];
 const known=rawOrder.map(code=>refs.byCode.get(code)).filter(Boolean);
 const order=[...new Set([...known,...race.classification.map(r=>r.number)])];
 const set=(selector,value)=>{const node=root.querySelector(selector);if(node.textContent!==String(value))node.textContent=value;};
 set('[data-race-clock]',clock(t-range.start));
 set('[data-race-lap]',`Lap ${Math.max(1,lap)}/${race.totalLaps}`);
 set('[data-race-flag]',flag==='green'?'Green':flag);
 root.querySelector('[data-race-flag]').dataset.neutral=String(flag!=='green');
 root.querySelector('[data-action=replayTime]').value=t;
 const focusLap=Math.max(1,lapAt(race,focus,t));
 const leaderCross=lineCrossing(race,order[0],Math.max(1,lap-1));
 let lastCross=leaderCross;
 const close=[];
 for(const [i,number] of order.entries()){
  const ownLap=Math.max(1,lapAt(race,number,t)), start=race.laps[number]?.starts[ownLap-1], end=lineCrossing(race,number,ownLap);
  const progress=start!=null&&end>start?Math.min(.999,Math.max(0,(t-start)/(end-start))):0;
  const offset=progress===0&&lap<=1?(1-i*.002)%1:progress;
  const index=offset*mapSamples,a=Math.floor(index),f=index-a;
  const first=refs.samples[a],next=refs.samples[Math.min(a+1,mapSamples)];
  const x=first.x+(next.x-first.x)*f,y=first.y+(next.y-first.y)*f;
  const car=refs.cars.get(number), row=refs.rows.get(number);
  car.setAttribute('transform',`translate(${x} ${y})`);
  car.dataset.focus=String(number===focus);
  car.style.display=ownLap<lap-1?'none':'';
  row.dataset.lit=String(number===focus);
  row.querySelector('[data-order-pos]').textContent=i+1;
  const cross=lineCrossing(race,number,Math.max(1,lap-1));
  const previous=state.interval?lastCross:leaderCross;
  const gap=cross!=null&&previous!=null?Math.max(0,cross-previous):null;
  row.querySelector('[data-gap]').textContent=i===0?'Leader':gap==null?'—':`+${gap.toFixed(3)}`;
  if(i&&cross!=null&&lastCross!=null&&cross>=lastCross&&cross-lastCross<1)close.push(`${refs.drivers.get(order[i-1])?.code} / ${refs.drivers.get(number)?.code}`);
  lastCross=cross;
  const tyre=tyreAt(race,number,ownLap), badge=row.querySelector('[data-tyre]');
  badge.textContent=tyre?.compound?.[0]??'—';
  badge.style.setProperty('--compound',compounds[tyre?.compound]??compounds.UNKNOWN);
 }
 const tower=root.querySelector('.tower');
 if(refs.order!==order.join()){
  order.forEach(n=>tower.append(refs.rows.get(n))); refs.order=order.join();
 }
 const driver=refs.drivers.get(focus);
 const focusBlock=root.querySelector('[data-driver-focus]');
 const label=`<div class="row"><strong>P${order.indexOf(focus)+1}</strong><div><small style="color:${driver?.colour}">${esc(driver?.team)}</small><div>${esc(driver?.name)}</div></div></div><small>#${focus} · Lap ${focusLap}</small>`;
 if(refs.label!==label){focusBlock.innerHTML=label;refs.label=label;}
 if(refs.focus!==focus){path.parentNode.append(refs.cars.get(focus));refs.focus=focus;}
 const tyre=tyreAt(race,focus,focusLap);
 set('[data-telemetry-tyre]',tyre?.compound??'—');
 set('[data-battles]',close.length?close.slice(0,3).join(' · '):'No cars within one second at the timing line.');
 set('[data-sectors]',focusLap>1?`Lap ${focusLap-1} · ${formatLapTime(race.laps[focus]?.times[focusLap-2])}`:'No completed laps yet.');
 const available=focus===12&&t>=sampleTime&&t<=sampleTime+qatar.tel.at(-1)[0];
 let last=available?qatar.tel.findLastIndex(s=>s[0]<=t-sampleTime):-1;
 const sample=qatar.tel[last];
 set('[data-speed]',sample?String(sample[1]):'—');
 set('[data-gear]',sample?.[4]??'—');
 set('[data-telemetry-note]',available?'Recorded car 12 sample':'Car 12 telemetry available around +30 min');
 if(last!==refs.lastSample){
  const samples=last>=0?qatar.tel.slice(Math.max(0,last-22),last+1):[];
  const metrics=s=>[s[2],s[3]*100,s[1],s[4]];
  const scales=[.23,.23,.07,2.9];
  root.querySelectorAll('[data-signal]').forEach((line,i)=>line.setAttribute('d',svgPath(samples.map(s=>metrics(s)[i]),i*46,scales[i])));
  refs.lastSample=last;
 }
}
