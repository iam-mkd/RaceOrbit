import art from '../assets/icons/art.js';
export const icon = name => `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${art[name] ?? ''}</svg>`;
export const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const id = name => `data-target="${name}"`;
export const action = (type,value='') => `data-action="${type}" data-value="${esc(value)}"`;
export const button = (label,type,value='',cls='') => `<button type="button" class="${cls}" ${action(type,value)}>${label}</button>`;
export const iconButton = (glyph,label,type,value='') => `<button type="button" class="icon-button" title="${esc(label)}" aria-label="${esc(label)}" ${action(type,value)}>${icon(glyph)}</button>`;
export const card = (name,title,body,meta='',cls='') => `<section class="card ${cls}" ${id(name)}>${title ? `<header class="row between"><h2>${title}</h2><small>${meta}</small></header>`:''}${body}</section>`;
export const team = driver => `<i class="team" style="--team:${driver?.colour ?? '#858c96'}"></i>`;
export const clock = seconds => {
  const s=Math.max(0,Math.floor(seconds));
  return [Math.floor(s/3600),Math.floor(s/60)%60,s%60].map(n=>String(n).padStart(2,'0')).join(':');
};
export function options(items, current) {
  return items.map(([value,name])=>`<option value="${esc(value)}"${String(value)===String(current)?' selected':''}>${esc(name)}</option>`).join('');
}
export const compounds = {SOFT:'#ef4a3c',MEDIUM:'#f2c230',HARD:'#bfc5cd',INTERMEDIATE:'#2fae5e',WET:'#2f7fe0',UNKNOWN:'#858c96'};
