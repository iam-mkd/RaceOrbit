// Content blocks shared by the three drafts. Each block is semantic HTML with neutral class
// names; every draft arranges the blocks in its own shell and styles them in its own world.
(() => {
  const RO = window.RO, K = window.KIT, f = K.fmt;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const COMP = { SOFT: 'S', MEDIUM: 'M', HARD: 'H', INTERMEDIATE: 'I', WET: 'W' };
  const daysTo = (iso) => Math.max(0, Math.ceil((Date.parse(iso + 'T00:00:00Z') - Date.now()) / 864e5));
  const stops = RO.pits.length;

  const V = {
    COMP,
    tyre(c) {
      const k = COMP[c] || '?';
      return `<span class="tyre tyre-${k}" title="${esc(c || 'Unknown')}">${k}</span>`;
    },
    teamDot(c) { return `<span class="team-dot" style="--team:${c.col}"></span>`; },

    nextRace() {
      const n = RO.next;
      return `<div class="nx">
        <p class="nx-when"><span class="nx-days">${daysTo(n.start)}</span> days</p>
        <h3 class="nx-name">${n.name}</h3>
        <p class="nx-meta">Round ${n.round} of the ${n.season} season · ${n.circuit}</p>
        <p class="nx-date">Practice starts Fri 12 March</p>
      </div>`;
    },

    lastPodium() {
      return `<ol class="pod">${RO.cls.slice(0, 3).map((c) => `
        <li><span class="pod-p">${c.p}</span>${V.teamDot(c)}<span class="pod-name">${c.name}</span><span class="pod-gap">${c.p === 1 ? f.dur(c.dur) : f.gap(c.gap)}</span></li>`).join('')}
      </ol>
      <p class="pod-foot">${RO.race.name} · ${RO.race.date}</p>
      <button class="btn btn-primary" data-go="overview">Explore race</button>`;
    },

    standings(n = 5) {
      const top = RO.standings.dr[0][4];
      return `<ol class="std">${RO.standings.dr.slice(0, n).map((d, i) => `
        <li style="--team:${d[3]};--share:${(d[4] / top).toFixed(3)}"><span class="std-p">${i + 1}</span><span class="std-name">${d[1]}</span><span class="std-team">${d[2]}</span><span class="std-pts">${d[4]}</span><span class="std-bar"></span></li>`).join('')}
      </ol><p class="fine">Grand Prix points from the 23 race replays; sprint points not included.</p>`;
    },

    newsOffline() {
      return `<div class="state state-error" role="status">
        <p><strong>Headlines didn't load.</strong> Autosport's feed didn't answer. Standings and results come from the local cache.</p>
        <button class="btn btn-quiet">Try again</button>
      </div>`;
    },

    raceSelect() {
      return `<label class="field field-inline"><span class="sr">Race</span>
        <select><option>R23 Abu Dhabi Grand Prix</option><option selected>R22 Qatar Grand Prix</option><option>R21 Las Vegas Grand Prix</option><option>R20 São Paulo Grand Prix</option></select></label>`;
    },

    tabs(active) {
      return `<nav class="tabs" role="tablist" aria-label="Race views">${['overview', 'pace', 'strategy', 'replay'].map((t) =>
        `<a role="tab" href="#${t}" class="tab${t === active ? ' is-active' : ''}" aria-selected="${t === active}">${t[0].toUpperCase() + t.slice(1)}</a>`).join('')}</nav>`;
    },

    classification(sel = 'ANT') {
      return `<table class="tbl cls"><thead><tr><th class="num">Pos</th><th>Driver</th><th>Team</th><th class="num">Grid</th><th class="num">Laps</th><th class="num">Gap</th><th class="num">Pts</th></tr></thead><tbody>
      ${RO.cls.map((c) => {
        const delta = c.p ? c.grid - c.p : null;
        return `<tr class="${c.code === sel ? 'is-selected' : ''}${c.st === 'dnf' ? ' is-out' : ''}" tabindex="0">
          <td class="num pos">${c.p ?? 'DNF'}</td>
          <td>${V.teamDot(c)}<span class="drv">${c.name}</span></td>
          <td class="muted">${c.team}</td>
          <td class="num">${c.grid}${delta ? `<span class="delta ${delta > 0 ? 'up' : 'down'}">${delta > 0 ? '+' : '−'}${Math.abs(delta)}</span>` : ''}</td>
          <td class="num">${c.laps}</td>
          <td class="num">${c.st === 'dnf' ? '<span class="muted">Retired</span>' : f.gap(c.gap)}</td>
          <td class="num">${c.pts || ''}</td></tr>`;
      }).join('')}</tbody></table>`;
    },

    facts() {
      const w = RO.cls[0];
      return `<dl class="facts">
        <div><dt>Winner</dt><dd>${w.name} <span class="muted">from P${w.grid}</span></dd></div>
        <div><dt>Race time</dt><dd>${f.dur(w.dur)}</dd></div>
        <div><dt>Fastest lap</dt><dd>${RO.fastest.code} ${f.lap(RO.fastest.time)} <span class="muted">lap ${RO.fastest.lap}</span></dd></div>
        <div><dt>Neutralised</dt><dd>VSC, laps 11–12</dd></div>
        <div><dt>Pit stops</dt><dd>${stops}</dd></div>
        <div><dt>Retirements</dt><dd>3</dd></div>
      </dl>`;
    },

    moments(active = 3, visited = [0]) {
      return `<ol class="moments">${RO.moments.map((m, i) => `
        <li><button class="moment${i === active ? ' is-active' : ''}${visited.includes(i) ? ' is-visited' : ''}" data-lap="${m.lap}">
          <span class="m-lap">Lap ${m.lap}</span><span class="m-label">${m.label}</span><span class="m-detail">${m.detail}</span></button></li>`).join('')}</ol>`;
    },

    driverPick(id, sel) {
      return `<label class="field"><span class="label">${id}</span><select>${RO.cls.map((c) => `<option ${c.code === sel ? 'selected' : ''}>${c.name}</option>`).join('')}</select></label>`;
    },

    paceTable(n = 10) {
      const rows = RO.cls.filter((c) => c.p).slice(0, n).map((c) => {
        const t = (RO.laps[c.n] || []).filter((x, i) => x && i > 0 && x < 95);
        const best = Math.min(...t);
        const sorted = [...t].sort((a, b) => a - b);
        const med = sorted[Math.floor(sorted.length / 2)];
        return { c, best, med, n: t.length };
      });
      const top = Math.min(...rows.map((r) => r.med));
      return `<table class="tbl pace"><thead><tr><th>Driver</th><th class="num">Fastest</th><th class="num">Median</th><th class="num">To best</th><th class="num">Laps</th></tr></thead><tbody>
      ${rows.map((r) => `<tr class="${['ANT', 'RUS'].includes(r.c.code) ? 'is-compared' : ''}"><td>${V.teamDot(r.c)}${r.c.name}</td><td class="num">${f.lap(r.best)}</td><td class="num">${f.lap(r.med)}</td><td class="num">${r.med === top ? '—' : '+' + (r.med - top).toFixed(3)}</td><td class="num">${r.n}</td></tr>`).join('')}
      </tbody></table><p class="fine">Laps 2–57, excluding pit laps over 95 s. Median of each driver's own laps.</p>`;
    },

    stints(limit = 22) {
      const L = RO.race.totalLaps;
      return `<div class="stints" role="table" aria-label="Tyre stints">
        <div class="st-axis" aria-hidden="true">${[1, 10, 20, 30, 40, 50, 57].map((l) => `<span style="--x:${(l - 1) / (L - 1)}">${l}</span>`).join('')}</div>
        ${K.stintRows(limit).map(({ c, st, stops }) => `
        <div class="st-row${c.code === 'RUS' ? ' is-selected' : ''}" role="row">
          <span class="st-name" role="rowheader">${V.teamDot(c)}${c.code}</span>
          <span class="st-track" role="cell">${st.map((s) => `<span class="st-bar comp-${COMP[s[4]] || 'U'}" style="--a:${(s[2] - 1) / L};--b:${s[3] / L}" title="${s[4]} laps ${s[2]}–${s[3]}">${COMP[s[4]] || '?'}</span>`).join('')}
          ${stops.map((p) => `<button class="st-stop${c.code === 'RUS' && p[1] === 34 ? ' is-active' : ''}" style="--x:${p[1] / L}" aria-label="${c.code} stop lap ${p[1]}, ${p[2]} s"></button>`).join('')}</span>
          <span class="st-count num">${stops.length}</span>
        </div>`).join('')}
      </div>`;
    },

    stopDetail() {
      return `<div class="stop-detail">
        <h3>Russell, lap 34</h3>
        <dl class="facts facts-tight">
          <div><dt>Stationary</dt><dd class="warn">10.3 s</dd></div>
          <div><dt>Change</dt><dd>${V.tyre('MEDIUM')} to ${V.tyre('HARD')}</dd></div>
          <div><dt>Position</dt><dd>P1 in, P2 out</dd></div>
          <div><dt>Field median stop</dt><dd>3.0 s</dd></div>
        </dl>
        <p>Russell rejoined second. Antonelli, who inherited the lead, stopped on lap 35 in 2.3 s and led from lap 38 to the flag.</p>
        <button class="btn btn-quiet" data-go="replay">Watch in replay</button>
      </div>`;
    },

    tower(lap = 30) {
      const ord = RO.order[lap];
      return `<ol class="tower">${ord.map((code, i) => {
        const c = K.byCode[code];
        const st = RO.stints.filter((s) => s[0] === c.n && s[2] <= lap && s[3] >= lap)[0];
        return `<li class="${code === 'ANT' ? 'is-focus' : ''}" style="--team:${c.col}"><span class="tw-p">${i + 1}</span><span class="tw-bar"></span><span class="tw-code">${code}</span>${V.tyre(st?.[4])}<span class="tw-gap">${i === 0 ? 'Leader' : RO.gaps30[i] != null ? '+' + RO.gaps30[i].toFixed(1) : '—'}</span></li>`;
      }).join('')}</ol>`;
    },

    weather() {
      const w = RO.weather;
      return `<dl class="facts facts-tight wx"><div><dt>Air</dt><dd>${w.air} °C</dd></div><div><dt>Track</dt><dd>${w.track} °C</dd></div><div><dt>Humidity</dt><dd>${w.humidity}%</dd></div><div><dt>Wind</dt><dd>${w.wind} m/s</dd></div></dl>`;
    },

    scrubber(lap = 30) {
      const L = RO.race.totalLaps;
      return `<div class="scrub">
        <button class="btn btn-icon" data-play aria-label="Play replay"><i data-lucide="play"></i></button>
        <div class="scrub-track"><input type="range" min="1" max="${L}" value="${lap}" aria-label="Replay lap" class="range">
          <div class="scrub-marks" aria-hidden="true">${RO.moments.map((m) => `<span class="mk mk-${m.kind}" style="--x:${(m.lap - 1) / (L - 1)}"></span>`).join('')}<span class="mk-vsc" style="--a:${10 / (L - 1)};--b:${11 / (L - 1)}"></span></div></div>
        <span class="scrub-lap"><strong>Lap ${lap}</strong> / ${L}</span>
        <label class="field field-inline"><span class="sr">Speed</span><select><option>1×</option><option selected>4×</option><option>16×</option></select></label>
      </div>`;
    },

    settings() {
      return `<form class="settings" onsubmit="return false">
        <section><h3>Globe</h3>
          <label class="row"><span>Texture quality<small>High is sharper up close and uses more memory.</small></span><select><option>Low</option><option selected>High</option></select></label>
          <label class="row"><span>Half frame rate<small>72 fps on a 144 Hz screen. About half the GPU load.</small></span><input type="checkbox" class="switch" checked></label>
          <label class="row"><span>Animation<small>Marker strobe and globe glides. Off follows Windows reduced motion.</small></span><input type="checkbox" class="switch" checked></label>
        </section>
        <section><h3>Live wallpaper</h3>
          <label class="row"><span>Show RaceOrbit behind desktop icons<small>Primary monitor. Pauses while a window covers the desktop.</small></span><input type="checkbox" class="switch"></label>
          <label class="row"><span>Start with Windows</span><input type="checkbox" class="switch" checked></label>
        </section>
        <section><h3>Widgets on Home</h3>
          ${['Next race', 'Last result', 'Drivers’ standings', 'Constructors’ standings', 'Headlines'].map((w, i) => `<label class="row"><span>${w}</span><input type="checkbox" class="switch" ${i !== 3 ? 'checked' : ''}></label>`).join('')}
          <div class="row"><span>Panel opacity</span><input type="range" class="range" min="40" max="100" value="88" aria-label="Panel opacity"></div>
        </section>
        <section><h3>Data</h3>
          <p class="fine">Replays: OpenF1, packed on the RaceOrbit CDN. Standings and results: Jolpica-F1 (CC BY-NC-SA 4.0). Headlines: Autosport. Earth: NASA Blue Marble and Black Marble.</p>
          <div class="row"><span>Downloaded replays<small>Kept so races reopen offline.</small></span><button class="btn btn-danger" type="button">Delete downloads</button></div>
        </section>
      </form>`;
    },
  };
  window.VIEWS = V;
})();
