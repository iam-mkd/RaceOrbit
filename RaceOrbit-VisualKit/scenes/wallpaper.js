import {earthHost,rank} from './home.js';
import {qatar,races,raceName,next} from '../data/fixtures.js';
import {driverMap,resultLabel} from '../data/race.js';
import {button,esc,id} from '../components/ui.js';

const card=(key,title,meta,content)=>`<section class="wall-card" ${id(key)}><header class="row between"><h2>${title}</h2><small>${meta}</small></header>${content}</section>`;
export function wallpaper(state){
 const race=races.get(state.round), drivers=driverMap(race), [winner,...rest]=race.classification.slice(0,3);
 const d=drivers.get(winner.number);
 const countdown=`<section class="wall-card" ${id('wallpaper-countdown')}><small>Next · R23</small><h2 class="wall-heading">${next.name}</h2><p class="faint">Yas Marina Circuit · ${next.dates}</p><p class="row"><small>Starts in</small><strong ${id('countdown-value')}></strong></p></section>`;
 const podium=card('wallpaper-results','Last race','R'+race.round,`<p class="muted">${esc(raceName(race.round))}</p><h3 class="wall-heading"><small class="accent">P1</small> ${esc(d?.name)}</h3><small>${esc(d?.team)}</small><ol>${rest.map(r=>`<li class="row between"><small>P${r.position}</small><span class="fill ellipsis">${esc(drivers.get(r.number)?.name)}</span><small>${resultLabel(r)}</small></li>`).join('')}</ol>`);
 const standings=card('wallpaper-standings','Standings','2026 · After R23',`<small>Drivers</small>${rank('wall-driver',qatar.standings.dr.slice(0,3).map(([,name,team,,points])=>[name,team,points]))}<small>Constructors</small>${rank('wall-constructor',qatar.standings.co.slice(0,3).map(([name,points])=>[name,'',points]))}`);
 return `<main class="wall-scene" aria-label="RaceOrbit live wallpaper" ${id('wallpaper')}>${earthHost()}<aside class="wall-cards stack">${countdown}${podium}${standings}<small>Cached race data · bundled fixtures</small></aside>${button('Exit wallpaper preview','wallpaper-exit','','outline wallpaper-exit')}</main>`;
}
