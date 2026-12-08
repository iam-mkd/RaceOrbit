// Shared drawing kit for the three RaceOrbit redesign drafts. Each draft styles these
// pieces through CSS custom properties; the data is window.RO (data.js).
(() => {
  const RO = window.RO;
  const NS = 'http://www.w3.org/2000/svg';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const fmt = {
    lap(s) {
      if (s == null) return '—';
      const m = Math.floor(s / 60);
      return `${m}:${(s - m * 60).toFixed(3).padStart(6, '0')}`;
    },
    gap(g) {
      if (g === 0) return 'Winner';
      if (typeof g === 'string') return g.toLowerCase().replace('laps', 'laps').replace('+', '+');
      return g == null ? '—' : `+${g.toFixed(3)}`;
    },
    dur(s) {
      const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = (s % 60).toFixed(3).padStart(6, '0');
      return `${h}:${String(m).padStart(2, '0')}:${r}`;
    },
  };
  const css = (name, el = document.documentElement) => getComputedStyle(el).getPropertyValue(name).trim();
  const byCode = Object.fromEntries(RO.cls.map((c) => [c.code, c]));
  const byNum = Object.fromEntries(RO.cls.map((c) => [c.n, c]));
  const svgEl = (tag, attrs = {}) => {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    return e;
  };

  /* ---------- Globe: orthographic projection of the NASA textures, lit by the real sun ---------- */
  const textures = {};
  function loadTex(src) {
    if (textures[src]) return textures[src];
    textures[src] = new Promise((res) => {
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas');
        c.width = img.width; c.height = img.height;
        const g = c.getContext('2d');
        g.drawImage(img, 0, 0);
        res({ w: img.width, h: img.height, d: g.getImageData(0, 0, img.width, img.height).data });
      };
      img.src = src;
    });
    return textures[src];
  }
  function subsolar(date) {
    const d = (date - Date.UTC(2000, 0, 1, 12)) / 864e5;
    const L = (280.46 + 0.9856474 * d) * Math.PI / 180, gA = (357.528 + 0.9856003 * d) * Math.PI / 180;
    const lam = L + (1.915 * Math.sin(gA) + 0.02 * Math.sin(2 * gA)) * Math.PI / 180;
    const dec = Math.asin(Math.sin(23.439 * Math.PI / 180) * Math.sin(lam));
    const utcH = date.getUTCHours() + date.getUTCMinutes() / 60;
    return { lat: dec, lon: ((12 - utcH) * 15) * Math.PI / 180 };
  }

  async function globe(canvas, o = {}) {
    const root = o.root || '../../public/textures/low/';
    const [day, night] = await Promise.all([loadTex(root + 'day.jpg'), loadTex(root + 'night.jpg')]);
    const g = canvas.getContext('2d');
    const S = canvas.width;
    const sun = subsolar(o.date || new Date());
    const sx = Math.cos(sun.lat) * Math.cos(sun.lon), sy = Math.sin(sun.lat), sz = Math.cos(sun.lat) * Math.sin(sun.lon);
    const tint = o.tint || [1, 1, 1];
    const nightTint = o.nightTint || [1, 0.85, 0.6];
    let state = { lat: (o.from || o.to).lat, lon: (o.from || o.to).lon };

    function draw(lat0, lon0, step = 1) {
      const img = g.createImageData(S, S);
      const D = img.data, R = S / 2;
      const c0 = Math.cos(lat0 * Math.PI / 180), s0 = Math.sin(lat0 * Math.PI / 180), L0 = lon0 * Math.PI / 180;
      for (let py = 0; py < S; py += step) {
        for (let px = 0; px < S; px += step) {
          const x = (px - R) / R, y = (R - py) / R, rr = x * x + y * y;
          if (rr > 1) continue;
          const z = Math.sqrt(1 - rr);
          const lat = Math.asin(y * c0 + z * s0);
          const lon = L0 + Math.atan2(x, z * c0 - y * s0);
          const cl = Math.cos(lat);
          const light = cl * Math.cos(lon) * sx + Math.sin(lat) * sy + cl * Math.sin(lon) * sz;
          let u = ((lon / (2 * Math.PI)) + 0.5) % 1; if (u < 0) u += 1;
          const v = 0.5 - lat / Math.PI;
          const ti = ((Math.min(day.h - 1, (v * day.h) | 0) * day.w) + ((u * day.w) | 0)) * 4;
          const ni = ((Math.min(night.h - 1, (v * night.h) | 0) * night.w) + ((u * night.w) | 0)) * 4;
          const k = Math.min(1, Math.max(0, (light + 0.08) / 0.22));
          const limb = 0.55 + 0.45 * z;
          for (let ch = 0; ch < 3; ch++) {
            const dv = day.d[ti + ch] * tint[ch] * (0.35 + 0.65 * Math.max(0, light)) ;
            const nv = night.d[ni + ch] * nightTint[ch] * 0.9;
            const val = (dv * k + nv * (1 - k)) * limb;
            for (let yy = 0; yy < step; yy++) for (let xx = 0; xx < step; xx++) {
              const idx = ((py + yy) * S + (px + xx)) * 4;
              if (idx < D.length) D[idx + ch] = val;
            }
          }
          for (let yy = 0; yy < step; yy++) for (let xx = 0; xx < step; xx++) {
            const idx = ((py + yy) * S + (px + xx)) * 4 + 3;
            if (idx < D.length) D[idx] = 255;
          }
        }
      }
      g.putImageData(img, 0, 0);
      if (o.graticule) drawGraticule(lat0, lon0);
      if (o.onFrame) o.onFrame(project.bind(null, lat0, lon0));
    }
    function project(lat0, lon0, lat, lon) {
      const p = lat * Math.PI / 180, l = (lon - lon0) * Math.PI / 180, p0 = lat0 * Math.PI / 180;
      const cosc = Math.sin(p0) * Math.sin(p) + Math.cos(p0) * Math.cos(p) * Math.cos(l);
      const x = Math.cos(p) * Math.sin(l);
      const y = Math.cos(p0) * Math.sin(p) - Math.sin(p0) * Math.cos(p) * Math.cos(l);
      return { x: (x + 1) / 2, y: (1 - y) / 2, visible: cosc > 0.05 };
    }
    function drawGraticule(lat0, lon0) {
      g.save();
      g.strokeStyle = o.graticule;
      g.lineWidth = 1;
      const line = (pts) => {
        g.beginPath(); let pen = false;
        for (const [la, lo] of pts) {
          const q = project(lat0, lon0, la, lo);
          if (!q.visible) { pen = false; continue; }
          pen ? g.lineTo(q.x * S, q.y * S) : g.moveTo(q.x * S, q.y * S); pen = true;
        }
        g.stroke();
      };
      for (let lo = -180; lo < 180; lo += 15) line(Array.from({ length: 61 }, (_, i) => [-90 + i * 3, lo]));
      for (let la = -75; la <= 75; la += 15) line(Array.from({ length: 121 }, (_, i) => [la, -180 + i * 3]));
      g.restore();
    }

    function glideTo(to, ms = 1100) {
      const from = { ...state };
      if (reduce || ms === 0) { state = { ...to }; draw(to.lat, to.lon, 1); return; }
      const t0 = performance.now();
      let dl = to.lon - from.lon; if (dl > 180) dl -= 360; if (dl < -180) dl += 360;
      const ease = (t) => 1 - Math.pow(1 - t, 4);
      const tick = (now) => {
        const t = Math.min(1, (now - t0) / ms), e = ease(t);
        state = { lat: from.lat + (to.lat - from.lat) * e, lon: from.lon + dl * e };
        draw(state.lat, state.lon, t < 1 ? 3 : 1);
        if (t < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }
    draw(state.lat, state.lon, 1);
    if (o.from && o.to) setTimeout(() => glideTo(o.to), 300);
    return { glideTo, project: (la, lo) => project(state.lat, state.lon, la, lo) };
  }

  /* ---------- Track map: the Lusail outline from the race's own location stream ---------- */
  function track(svg, o = {}) {
    svg.setAttribute('viewBox', RO.trackBox.join(' '));
    svg.innerHTML = '';
    const under = svgEl('path', { d: RO.track, class: 'trk-under' });
    const line = svgEl('path', { d: RO.track, class: 'trk-line' });
    svg.append(under, line);
    const len = line.getTotalLength();
    const order = o.order || RO.order[30];
    const cars = order.map((code, i) => {
      const gEl = svgEl('g', { class: 'car' + (o.focus === code ? ' is-focus' : ''), 'data-code': code });
      gEl.append(svgEl('circle', { r: o.focus === code ? 15 : 10, fill: byCode[code]?.col || '#888' }));
      if (o.labels === true || (Array.isArray(o.labels) && o.labels.includes(code))) {
        const t = svgEl('text', { x: 18, y: 6, class: 'car-label' });
        t.textContent = code;
        gEl.append(t);
      }
      svg.append(gEl);
      return { el: gEl, base: 1 - i * 0.021 };
    });
    let f = o.start ?? 0.2;
    const place = () => cars.forEach((c) => {
      const p = line.getPointAtLength((((c.base + f) % 1) + 1) % 1 * len);
      c.el.setAttribute('transform', `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`);
    });
    place();
    let playing = false, raf;
    const loop = () => { f = (f + 0.0009 * (o.speed || 1)) % 1; place(); if (playing) raf = requestAnimationFrame(loop); };
    return {
      play() { if (reduce || playing) return; playing = true; raf = requestAnimationFrame(loop); },
      pause() { playing = false; cancelAnimationFrame(raf); },
      get playing() { return playing; },
    };
  }

  /* ---------- Lap chart braid: running order on every lap ---------- */
  function lapChart(svg, o = {}) {
    const ORDER = o.order || RO.order;
    const W = o.w || 1000, H = o.h || 440, laps = ORDER.length - 1, n = o.n || 22;
    const colour = o.colour || ((c) => byCode[c]?.col);
    const pad = { l: 8, r: 8, t: 10, b: 10 };
    const X = (l) => pad.l + (l / laps) * (W - pad.l - pad.r);
    const Y = (p) => pad.t + (p / (n - 1)) * (H - pad.t - pad.b);
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.innerHTML = '';
    const grid = svgEl('g', { class: 'lc-grid' });
    for (let l = 0; l <= laps; l += o.every || 5) grid.append(svgEl('line', { x1: X(l), x2: X(l), y1: pad.t, y2: H - pad.b }));
    if (!o.order) {
      const vsc = RO.race.neutralised[0];
      grid.append(svgEl('rect', { x: X(vsc.startLap - 1), width: X(vsc.endLap) - X(vsc.startLap - 1), y: pad.t, height: H - pad.t - pad.b, class: 'lc-vsc' }));
    }
    svg.append(grid);
    const codes = o.codes || ORDER[0];
    const focus = new Set(o.focus || []);
    const lines = [];
    for (const code of codes) {
      let d = '', pen = false;
      ORDER.forEach((ord, l) => {
        const p = ord.indexOf(code);
        if (p < 0 || p >= n) { pen = false; return; }
        d += (pen ? 'L' : 'M') + X(l).toFixed(1) + ' ' + Y(p).toFixed(1);
        pen = true;
      });
      const path = svgEl('path', { d, stroke: colour(code) || '#888', class: 'lc-line' + (focus.has(code) ? ' is-focus' : focus.size ? ' is-dim' : ''), 'data-code': code, 'vector-effect': 'non-scaling-stroke' });
      svg.append(path);
      lines.push(path);
    }
    const cursor = svgEl('line', { class: 'lc-cursor', y1: 0, y2: H, 'vector-effect': 'non-scaling-stroke' });
    svg.append(cursor);
    const setLap = (l) => { cursor.setAttribute('x1', X(l)); cursor.setAttribute('x2', X(l)); };
    setLap(o.lap ?? 30);
    return { setLap, X, Y, lines };
  }

  /* ---------- Pace: lap times of two drivers ---------- */
  function pace(svg, codes, o = {}) {
    const W = o.w || 900, H = o.h || 300;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.innerHTML = '';
    const lo = 84, hi = 92;
    const X = (i) => (i / 56) * W, Y = (t) => H - ((Math.min(hi, t) - lo) / (hi - lo)) * H;
    const g = svgEl('g', { class: 'pc-grid' });
    for (let t = lo; t <= hi; t += 1) g.append(svgEl('line', { x1: 0, x2: W, y1: Y(t), y2: Y(t) }));
    svg.append(g);
    codes.forEach((code, k) => {
      const times = RO.laps[byCode[code].n];
      let d = '', pen = false;
      times.forEach((t, i) => {
        if (!t || i === 0 || t > 91.5) { pen = false; return; }
        d += (pen ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(t).toFixed(1);
        pen = true;
      });
      svg.append(svgEl('path', { d, class: 'pc-line pc-' + k, 'vector-effect': 'non-scaling-stroke' }));
    });
  }

  /* ---------- Speed trace for one lap ---------- */
  function speed(svg, o = {}) {
    const W = o.w || 900, H = o.h || 160, T = RO.tel;
    const t1 = T[T.length - 1][0];
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.setAttribute('preserveAspectRatio', 'none');
    const X = (t) => (t / t1) * W, Y = (v) => H - (v / 340) * H;
    const d = T.map((s, i) => (i ? 'L' : 'M') + X(s[0]).toFixed(1) + ' ' + Y(s[1]).toFixed(1)).join('');
    svg.innerHTML = '';
    svg.append(svgEl('path', { d: d + `L${W} ${H}L0 ${H}Z`, class: 'sp-area' }), svgEl('path', { d, class: 'sp-line', 'vector-effect': 'non-scaling-stroke' }));
    const brake = T.map((s, i) => (s[3] > 0 ? `M${X(s[0]).toFixed(1)} ${H - 4}h${(W / T.length).toFixed(1)}` : '')).join('');
    svg.append(svgEl('path', { d: brake, class: 'sp-brake', 'vector-effect': 'non-scaling-stroke' }));
  }

  /* ---------- Stints for the field ---------- */
  function stintRows(limit = 22) {
    return RO.cls.slice(0, limit).map((c) => {
      const st = RO.stints.filter((s) => s[0] === c.n).sort((a, b) => a[1] - b[1]);
      const stops = RO.pits.filter((p) => p[0] === c.n);
      return { c, st, stops };
    });
  }

  window.KIT = { fmt, css, byCode, byNum, svgEl, globe, track, lapChart, pace, speed, stintRows, reduce };
})();
