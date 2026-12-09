import {circuits,headlines,next,qatar,races,rounds,venues,raceName} from '../data/fixtures.js';
import {driverMap,resultLabel} from '../data/race.js';
import {action,button,esc,iconButton,id,options} from '../components/ui.js';

export const widgetNames={countdown:'Next race',news:'News',results:'Race results',standings:'Standings'};
const widget = (key,title,meta,body,cls='') => `<section class="widget ${cls}" ${id(key)} data-widget="${key}">
 <header class="row between" tabindex="0" title="Drag or use arrow keys to move"><h2>${title}</h2><div class="row"><small class="widget-meta">${meta}</small>
 ${iconButton('minus',`Compact ${title}`,'compact',key)}${iconButton('close',`Hide ${title}`,'hide',key)}</div></header>
 <div class="widget-body">${body}</div></section>`;
export const rank = (key,rows) => `<ol class="rank" tabindex="0" aria-label="${key}">${rows.map(([name,detail,value,share],i)=>`<li class="row" ${id(key+'-'+(i+1))}><span class="faint">${i+1}</span><span class="ellipsis fill" title="${esc(name+' '+detail)}">${esc(name)} <small>${detail?'· '+esc(detail):''}</small></span><span class="faint">${esc(value)}</span>${share?`<b class="bar" style="width:calc((100% - 32px) * ${share})"></b>`:''}</li>`).join('')}</ol>`;
export const earthHost=()=>`<div class="earth" ${id('globe')}><p class="earth-status muted" role="status"></p><div class="earth-markers">${circuits.map(c=>`<button hidden type="button" title="${esc(c.name)}" aria-label="${esc(c.name)}" ${id('circuit-marker-'+c.id)} ${action('circuit',c.id)}></button>`).join('')}</div></div>`;
export function home(state) {
 const race=races.get(state.round), drivers=driverMap(race);
 const resultRows=race.classification.slice(0,10).map(r=>[drivers.get(r.number)?.name,drivers.get(r.number)?.team,resultLabel(r)]);
 const constructors=state.standings==='constructors';
 const raw=constructors?qatar.standings.co:qatar.standings.dr;
 const standingRows=constructors ? raw.map(([name,points])=>[name,'',points,points/raw[0][1]]) : raw.map(([,name,team,,points])=>[name,team,points,points/raw[0][4]]);
 const updates='<small class="extra">Updated 8 Dec, 08:17 pm</small>';
 return `<main class="home" ${id('home')}>
   ${earthHost()}
   <div class="home-panels">
    <div class="stack">
     ${widget('countdown','Next race','R23',`<p class="muted">Starts in</p><strong class="count" ${id('countdown-value')}></strong><p class="count-title">${next.name}</p><p class="muted extra">Yas Marina Circuit · ${next.dates}</p>`,'flood')}
     ${widget('news','News','Autosport',`<ul class="news">${headlines.map(([title,venue,date],i)=>`<li ${id('news-'+i)}>${button(esc(title)+' <small>'+date+'</small>','news',i,state.news===i?'flood':'')}${state.news===i?`<div class="story-open">${venue?'On the globe · '+esc(venues.get(venue)?.name):'Autosport · archived headline'}</div>`:''}</li>`).join('')}</ul><small class="extra">Headlines: Autosport RSS</small>`)}
    </div>
    <div class="stack">
     ${widget('results','Race results','Top 10',`<div class="row">${iconButton('left','Previous race','round',Math.max(1,state.round-1))}<select aria-label="Result race" class="fill" ${action('round')}>${options([...rounds].reverse().map(r=>[r[0],`R${r[0]} · ${r[1]}`]),state.round)}</select>${iconButton('right','Next race','round',Math.min(23,state.round+1))}</div>${rank('results-row',resultRows)}${button('Explore race','scene','overview','primary extra')}${updates}`)}
     ${widget('standings','Standings','2026 · After R23',`<div class="tabs mini-tabs">${['drivers','constructors'].map(s=>`<button aria-pressed="${state.standings===s}" ${action('standings',s)}>${s[0].toUpperCase()+s.slice(1)}</button>`).join('')}</div>${rank('standings-row',standingRows)}<small class="extra">Race points · bundled fixtures</small>`)}
    </div>
   </div>
   ${widget('circuit','Circuit','Formula 1','<div data-circuit-content></div>','circuit')}
 </main>`;
}
export function updateCircuit(root,circuitId){
 const node=root.querySelector('[data-circuit-content]');
 const panel=node.closest('.widget'), circuit=venues.get(circuitId);
 panel.hidden=!circuit;
 if(!circuit||node.dataset.circuit===circuitId)return;
 node.dataset.circuit=circuitId;
 const round=rounds.find(row=>row[2]===circuitId);
 node.innerHTML=`<h3>${esc(circuit.name)}</h3><p class="muted">${esc(circuit.locality)} · ${esc(circuit.country)}</p><p>${round?`R${round[0]} · ${esc(raceName(round[0]))}`:'Former or relocated venue'}</p><span class="chip extra">Formula 1</span><p class="faint extra">${circuit.lat.toFixed(3)}° · ${circuit.lon.toFixed(3)}°</p>`;
}
