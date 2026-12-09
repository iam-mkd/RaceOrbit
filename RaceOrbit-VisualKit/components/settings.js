import {widgetNames} from '../scenes/home.js';
import {action,button,esc,iconButton,id} from './ui.js';

const choices=[['clouds','Clouds','Show the moving cloud layer'],['ambient','Ambient animation','Drift clouds and pulse the featured marker'],['halfRate','Half frame rate','Limit interactive playback updates'],['reduced','Reduced motion','Keep the globe steady in scene preview']];
export function settings(state) {
 const toggles=choices.map(([key,name,hint])=>`<label class="setting row between"><span>${name}<br><small>${hint}</small></span><input type="checkbox" aria-label="${name}" ${action('setting',key)} ${state[key]?'checked':''}></label>`).join('');
 const widgets=Object.entries(widgetNames).map(([key,label])=>{
  const props=state.widgets[key]??{};
  return `<span>${label}</span><input type="checkbox" aria-label="Show ${label}" ${action('widget-show',key)} ${props.hidden?'':'checked'}>
  <input type="checkbox" aria-label="Compact ${label}" ${action('widget-compact',key)} ${props.compact?'checked':''}>
  <input type="range" min=".15" max="1" step=".05" value="${props.opacity??1}" aria-label="${label} opacity" ${action('widget-opacity',key)}>`;
 }).join('');
 return `<section class="settings" aria-label="Settings" ${id('settings')}><header class="row between"><h2>Settings</h2>${iconButton('close','Close settings','settings')}</header>
 <h3>Globe</h3><div class="row between"><span>Quality</span><div class="speed-group" aria-label="Globe quality">${['low','medium','high'].map(tier=>`<button ${action('setting-quality',tier)} aria-pressed="${state.quality===tier}">${tier[0].toUpperCase()+tier.slice(1)}</button>`).join('')}</div></div>${toggles}
 <h3>Panels</h3><div class="settings-grid"><span></span><small>Show</small><small>Compact</small><small>Opacity</small>${widgets}</div><small>Drag a widget by its header to move it.</small>
 <div class="actions row">${button('Reset layout','reset-layout','','outline')}${button('Reset settings','reset-settings','','outline')}</div><footer class="faint">RaceOrbit · Earth imagery by NASA Earth Observatory</footer></section>`;
}
export function wallpaperDialog(active){
 return `<dialog ${id('wallpaper-dialog')} aria-labelledby="wallpaper-title"><div class="stack"><h2 id="wallpaper-title">Live wallpaper</h2><p class="muted">Preview the animated Earth as a wallpaper in this browser.</p><div class="row" style="justify-content:end">${button('Cancel','wallpaper-dialog','','outline')}${button(active?'Turn off wallpaper':'Apply live wallpaper','wallpaper-toggle','','primary')}</div></div></dialog>`;
}
