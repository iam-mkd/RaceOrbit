import {rounds,raceName,raceCircuit} from '../data/fixtures.js';
import {driverMap,fastestLap,formatLapTime,pitWindows,raceTimeline,resultLabel,filteredLaps,paceTable,pairedGap,stintsOf,stopsOf,compoundChange,stopGaps} from '../data/race.js';
import {action,button,card,compounds,esc,id,options,team} from '../components/ui.js';
import {replay} from './replay.js';

const cell = (value,cls='') => `<td class="${cls}">${value}</td>`;
const headings = labels => `<thead><tr>${labels.map(([name,align])=>`<th class="${align??''}">${name}</th>`).join('')}</tr></thead>`;
const viewNames=['overview','pace','strategy','replay'];
const cap=s=>s[0].toUpperCase()+s.slice(1);
const fact=(key,label,value,meta,view) => {
 const content=`<small>${label}</small><strong>${value}</strong><span class="muted">${meta}</span>`;
 return view?`<button ${id(key)} ${action('scene',view)}>${content}</button>`:`<article ${id(key)}>${content}</article>`;
};
export function explorer(scene,race,state){
 const date=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(race.fetchedAt));
 const body = state.status==='loading' ? '<p role="status" class="muted">Downloading race data…</p>'
 : state.status==='empty' ? '<p role="status" class="muted">No race data is available yet.</p>'
 : {overview,pace,strategy,replay}[scene](race,state);
 return `<main class="explorer" ${id('explorer')}><div class="explorer-inner">
  <header class="race-head row between" ${id('race-header')}><div><label class="row muted">Race <select ${action('round')}>${options([...rounds].reverse().map(r=>[r[0],`R${r[0]} · ${r[1]}`]),race.round)}</select></label><h1>${esc(raceName(race.round))}</h1><p class="muted">2026 · Round ${race.round} · ${esc(raceCircuit(race.round)?.name)} · Race session</p></div>
  <div class="right stack" style="justify-items:end;gap:4px"><small>Fetched ${date} · saved for offline use</small>${button('Refresh','refresh','','outline')}</div></header>
  <nav class="tabs" aria-label="Race views" ${id('race-tabs')}>${viewNames.map(view=>`<button ${id('tab-'+view)} aria-pressed="${view===scene}" ${action('scene',view)}>${cap(view)}</button>`).join('')}</nav>
  ${body}</div></main>`;
}
function overview(race,state){
 const drivers=driverMap(race), best=fastestLap(race), windows=pitWindows(race), winner=race.classification[0];
 const followed=state.driver??winner.number;
 const facts=card('race-facts','',[
  fact('race-winner','Race winner',esc(drivers.get(winner.number)?.name),race.grid[winner.number]?`Started P${race.grid[winner.number]}`:esc(drivers.get(winner.number)?.team)),
  fact('fastest-lap','Fastest race lap',formatLapTime(best?.time),best?`${esc(drivers.get(best.number)?.name)} · Lap ${best.lap} · Open Pace`:'No timed laps','pace'),
  fact('pit-windows','Observed pit windows',windows.map(w=>w.from===w.to?`L${w.from}`:`L${w.from}–${w.to}`).join(', ')||'—','Middle half of each round of stops · Open Strategy','strategy')
 ].join(''),'','facts');
 const rows=race.classification.map(r=>{
  const d=drivers.get(r.number), grid=race.grid[r.number], change=grid?grid-r.position:0;
  return `<tr tabindex="0" data-lit="${r.number===followed}" ${id('classification-'+r.number)} ${action('driver',r.number)}>${cell('<i class="selected-kerb"></i>'+r.position)}${cell(team(d)+esc(d?.name)+`<small class="team-name">${esc(d?.team)}</small>`)}${cell((grid??'—')+(change?` <small class="${change>0?'gain':''}">${change>0?'+':''}${change}</small>`:''))}${cell(resultLabel(r),'right')}${cell(r.points||'','right')}</tr>`;
 }).join('');
 const timeline=raceTimeline(race).map((event,i)=>`<li ${id('race-event-'+i)}><small>Lap ${event.lap}</small>${event.view?button(esc(event.text),'scene',event.view):`<span>${esc(event.text)}</span>`}</li>`).join('');
 return facts+`<div class="columns">${card('classification','Classification',`<table>${headings([['Pos.'],['Driver'],['Grid'],['Result','right'],['Pts','right']])}<tbody>${rows}</tbody></table>`,'Pick a driver to follow them in Replay')}${card('race-timeline','Race timeline',`<ul class="race-timeline">${timeline}</ul>`)}</div>`;
}

function pace(race,state){
 const drivers=driverMap(race), pair=state.pair??race.classification.slice(0,2).map(row=>row.number);
 const filter=state.filter, series=pair.map(n=>filteredLaps(race,n,filter));
 const lookup=n=>esc(drivers.get(n)?.name);
 const chart=paceChart(race,series);
 const selectors=pair.map((n,i)=>`<label ${id('pace-driver-'+i)}>Driver ${i+1}<select ${action('pair',i)}>${options(race.classification.filter(r=>r.number!==pair[1-i]).map(r=>[r.number,drivers.get(r.number)?.name]),n)}</select></label>`).join('');
 const stats=pairedGap(race,...pair,filter);
 const rows=paceTable(race).map(r=>`<tr ${id('pace-row-'+r.number)} ${pair.includes(r.number)?'data-lit="true"':''}>${cell(team(drivers.get(r.number))+esc(drivers.get(r.number)?.name))}${cell(formatLapTime(r.fastest?.time),'right')}${cell(formatLapTime(r.medianPace),'right')}${cell(r.comparableLaps,'right muted')}</tr>`).join('');
 const content=`<div class="picker-row">${selectors}<label>Lap filter<select ${action('filter')}>${options([['comparable','Comparable laps'],['green','Green-flag laps'],['all','All timed laps']],filter)}</select></label></div>
 <div class="legend" ${id('pace-legend')}>${pair.map((n,i)=>`<span><i style="display:inline-block;width:16px;border-top:2px ${i?'dashed':'solid'} currentColor;vertical-align:middle"></i> ${lookup(n)}</span>`).join('')}<span class="muted"><i class="dot"></i>Neutralised</span></div>
 <div class="chart-wrap" ${id('pace-chart')}>${chart.html}</div><label class="row"><span data-pace-lap></span><input class="fill" aria-label="Inspect a lap" type="range" min="1" max="${race.totalLaps}" ${action('chartLap')}></label><p class="readout muted" data-pace-readout></p>
 <p style="margin-top:12px">${stats.median==null?`Insufficient comparable laps (${stats.laps} shared)`:`Median paired gap <strong>${stats.median>=0?'+':''}${stats.median.toFixed(3)} s</strong> <span class="muted">· Driver 1 minus Driver 2 · ${stats.laps} laps with a time for both, ${stats.excluded} excluded by the filter</span>`}</p>
 <p class="faint" style="margin-top:8px">Comparable laps leave out the opening lap, pit-in and pit-out laps, neutralised laps, laps without a time and laps deleted by race control. Green-flag laps also leave out deleted laps. Tyre compounds may differ between the two drivers on the same lap.</p>`;
 return `<div class="columns">${card('lap-comparison','Lap time comparison',content)}${card('all-drivers','All drivers',`<div class="table-scroll"><table>${headings([['Driver'],['Fastest','right'],['Median','right'],['Laps','right']])}<tbody>${rows}</tbody></table></div>`,'Comparable-lap median')}</div>`;
}
const graph = {left:52,right:648,top:12,bottom:250};
function paceChart(race,series){
 const {x,y,steps}=chartAxes(race,series);
 const lines=steps.map(n=>`<path d="M52 ${y(n)}H648" stroke="#2a2e34"/><text x="2" y="${y(n)+4}">${formatLapTime(n).replace(/\.\d+$/, d=>Number(d)===0?'':d.slice(0,2))}</text>`).join('');
 const n=race.totalLaps;
 const ticks=[1,Math.round(n/4),Math.round(n/2),Math.round(n*3/4),n];
 const dx=(graph.right-graph.left)/Math.max(1,n-1);
 const bands=race.neutralised.map((v,i)=>`<rect ${id('neutralised-'+i)} x="${x(v.startLap)-3}" y="12" width="${dx*(v.endLap-v.startLap)+6}" height="238" fill="${v.kind==='RED'?'#e2231a':'#ffb547'}" opacity=".16"><title>${v.kind} · laps ${v.startLap}–${v.endLap}</title></rect>`).join('');
 const paths=series.map((values,i)=>{
  const d=values.map((v,j)=>v==null?'':`${values[j-1]==null?'M':'L'}${x(j+1).toFixed(2)} ${y(v).toFixed(2)}`).join('');
  const dots=values.map((v,j)=>v!=null&&values[j-1]==null&&values[j+1]==null?`<circle cx="${x(j+1)}" cy="${y(v)}" r="2" fill="#edeff2"/>`: '').join('');
  return `<path ${id('pace-series-'+i)} d="${d}" fill="none" stroke="#edeff2" stroke-width="1.7" ${i?'stroke-dasharray="5 4"':''}/>${dots}`;
 }).join('');
 return {html:`<svg class="chart" viewBox="0 0 660 280" preserveAspectRatio="none" role="img" aria-label="Lap times in seconds by lap" data-chart-total="${race.totalLaps}">${lines}${bands}<g data-chart-lines>${paths}</g>${ticks.map(l=>`<text x="${x(l)}" y="269" text-anchor="middle">${l}</text>`).join('')}
 <path data-pace-cursor stroke="#edeff280" stroke-dasharray="3 4"/><g data-pace-points>${series.map(()=>'<circle r="4" fill="#edeff2" stroke="#15171a" stroke-width="1.5"/>').join('')}</g></svg>`,x,y};
}
export function updatePace(root,race,state){
 const el=root.querySelector('[data-pace-lap]'); if(!el)return;
 const pair=state.pair??race.classification.slice(0,2).map(r=>r.number);
 const lap=Math.max(1,Math.min(race.totalLaps,Math.round(state.chartLap??race.totalLaps/2)));
 const drivers=driverMap(race), series=pair.map(n=>filteredLaps(race,n,state.filter)), {x,y}=chartAxes(race,series);
 el.textContent='Lap '+lap;
 root.querySelector('[data-action=chartLap]').value=lap;
 root.querySelector('[data-pace-cursor]').setAttribute('d',`M${x(lap)} 12V250`);
 root.querySelectorAll('[data-pace-points] circle').forEach((dot,i)=>{
  const value=series[i][lap-1];dot.style.display=value==null?'none':'';
  dot.setAttribute('cx',x(lap));dot.setAttribute('cy',value==null?0:y(value));
 });
 root.querySelector('[data-pace-readout]').textContent=pair.map((n,i)=>`${drivers.get(n)?.name} ${formatLapTime(series[i][lap-1])}`).join(' · ');
}
function chartAxes(race,series){
 const values=series.flat().filter(Number.isFinite);
 const min=values.length?Math.min(...values):80,max=values.length?Math.max(...values):100;
 const step=[.5,1,2,5,10,20].find(n=>(max-min)/n<=6)??30;
 const lo=Math.floor(min/step)*step,hi=Math.max(lo+step,Math.ceil(max/step)*step);
 const steps=Array.from({length:Math.round((hi-lo)/step)+1},(_,i)=>lo+i*step);
 return {steps,x:lap=>graph.left+(lap-1)*(graph.right-graph.left)/Math.max(1,race.totalLaps-1),y:t=>graph.bottom-(t-lo)/(hi-lo)*(graph.bottom-graph.top)};
}

function strategy(race,state){
 const drivers=driverMap(race);
 const stops=race.pits;
 const first=stops.find(p=>p.number===race.classification[0]?.number)??stops[0];
 const selected=stops.find((p,i)=>{
  const duplicate=stops.slice(0,i).filter(s=>s.number===p.number&&s.lap===p.lap).length;
  return `${p.number}-${p.lap}${duplicate?'-'+duplicate:''}`===state.pit;
 })??first;
 const pc=n=>100*n/race.totalLaps;
 const rows=race.classification.map(r=>{
  const d=drivers.get(r.number);
  const stints=stintsOf(race,r.number).map(s=>`<span class="stint" ${id('stint-'+r.number+'-'+s.stint)} style="left:${pc(s.lapStart-1)}%;width:${pc(s.lapEnd-s.lapStart+1)}%;background:${compounds[s.compound]??compounds.UNKNOWN}" title="${s.compound} · L${s.lapStart}–${s.lapEnd}">${s.compound==='UNKNOWN'?'?':s.compound[0]}</span>`).join('');
  const pits=stopsOf(race,r.number).map((p,i,stops)=>{
   const duplicate=stops.slice(0,i).filter(s=>s.lap===p.lap).length;
   const key=`${p.number}-${p.lap}${duplicate?'-'+duplicate:''}`;
   const next=stops[i+1]?.lap-p.lap,previous=p.lap-stops[i-1]?.lap;
   const shift=next>0&&next<=2?'-100%':previous>0&&previous<=2?'0':'-50%';
   return `<button class="pit" ${id('pit-'+key)} ${action('pit',key)} aria-pressed="${p===selected}" style="left:calc(${pc(p.lap)}% + ${duplicate*25}px);translate:${shift}" title="${esc(d?.code)} · stop ${i+1} · lap ${p.lap}">${p.lap}</button>`;
  }).join('');
  return `<div class="stint-row" ${id('strategy-row-'+r.number)}><span data-lit="${selected?.number===r.number}" title="${esc(d?.name)}">${esc(d?.code)}</span><div class="lane">${stints}${r.status!=='finished'?`<small class="retired" style="left:${pc(r.laps)}%">${r.status.toUpperCase()}</small>`:''}${pits}</div></div>`;
 }).join('');
 const body=`<p class="muted">Select a numbered pit marker to inspect the stop.</p><div class="stints" ${id('tyre-stints')}>${rows}</div>
 <div class="stint-row"><span class="muted">Lap</span><div class="lap-scale">${[1,10,20,30,40,50,race.totalLaps].filter((n,i,a)=>n<=race.totalLaps&&a.indexOf(n)===i).map(n=>`<span style="left:${pc(n)}%">${n}</span>`).join('')}</div></div>
 <div class="legend" style="margin-top:16px">${Object.entries(compounds).map(([key,color])=>`<span><i class="dot" style="--dot:${color}"></i>${cap(key.toLowerCase())}</span>`).join('')}</div>`;
 let details='<p class="muted">No stops recorded.</p>';
 if(selected){
  const d=drivers.get(selected.number), {from,to}=compoundChange(race,selected), gaps=stopGaps(race,selected);
  const sec=s=>s!=null?`${s.toFixed(3)} s`:'—';
  const signed=s=>s!=null?(s>=0?'+':'−')+Math.abs(s).toFixed(1)+' s':'—';
  details=`<h3>${esc(d?.name)} · Lap ${selected.lap}</h3><dl class="stop-data">${[['Compound change',`${cap(from.toLowerCase())} → ${cap(to.toLowerCase())}`],['Stationary time',selected.stationary!=null?selected.stationary.toFixed(1)+' s':'—'],['Pit-lane time',sec(selected.lane)]].map(([label,value])=>`<div class="row between"><dt>${label}</dt><dd>${value}</dd></div>`).join('')}</dl>`;
  if(gaps?.rows.length) details+=`<h4>Gaps to the same cars</h4><table>${headings([['Car'],['End of lap '+gaps.beforeLap,'right'],['End of lap '+gaps.afterLap,'right']])}<tbody>${gaps.rows.map(g=>`<tr>${cell(esc(drivers.get(g.opponent)?.code)+` <small>(${g.side})</small>`)}${cell(signed(g.before),'right')}${cell(signed(g.after)+(g.note?`<br><small>${g.note}</small>`:''),'right')}</tr>`).join('')}</tbody></table><p class="faint" style="margin-top:8px">Time from the stopping driver to each car at the line. Positive means that car is ahead.</p>`;
 }
 const windows=pitWindows(race);
 if(windows.length)details+=`<p class="muted" style="margin-top:12px">Observed windows (middle half of each round of stops): ${windows.map(w=>`stop ${w.stop}, laps ${w.from}–${w.to} (${w.drivers} drivers)`).join(' · ')}.</p>`;
 return `<div class="columns strategy">${card('strategy-stints','Tyre stints and pit stops',body,`${race.drivers.length} drivers`)}${card('pit-details','Pit stop details',details)}</div>`;
}
