import { useEffect, useMemo, useRef } from 'react';
import { driverMap, fastestLapOf, lineCrossing, type RaceFixture } from '../../domain/race';
import { locationAt, type LocationTrace, type ReplayData } from '../../domain/replay';
import { useReplayClock } from '../../state/replayStore';
import { useAppVisible } from '../../platform/windowVisibility';
import { Panel } from './ui';

/** Circuit outline: one clean lap of a car's position trace (the winner's fastest, else any timed lap). */
export function circuitOutline(race: RaceFixture, data: ReplayData): { x: number; y: number }[] {
  const tryLap = (driver: number, lap: number) => {
    const trace = data.location[driver];
    const from = race.laps[driver]?.starts[lap - 1];
    const to = lineCrossing(race, driver, lap);
    if (!trace || from == null || to == null) return [];
    const points: { x: number; y: number }[] = [];
    for (let i = 0; i < trace.t.length; i++) if (trace.t[i]! >= from && trace.t[i]! <= to) points.push({ x: trace.x[i]!, y: trace.y[i]! });
    return points;
  };
  const order = race.classification.map((r) => r.number);
  for (const n of order) {
    const best = fastestLapOf(race, n);
    const points = best ? tryLap(n, best.lap) : [];
    if (points.length > 50) return points;
  }
  return [];
}

function bounds(points: { x: number; y: number }[], traces: LocationTrace[]) {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  const add = (x: number, y: number) => {
    minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y);
  };
  points.forEach((p) => add(p.x, p.y));
  // No outline: fit every position instead (includes the pit lane).
  if (points.length === 0) traces.forEach((t) => t.x.forEach((x, i) => add(x, t.y[i]!)));
  return { minX, maxX, minY, maxY };
}

/** Map of the circuit with every car at the replay time; click a car to follow it. */
export function TrackMap({ race, data }: { race: RaceFixture; data: ReplayData }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const outline = useMemo(() => circuitOutline(race, data), [race, data]);
  const box = useMemo(() => bounds(outline, Object.values(data.location)), [outline, data]);
  const drivers = useMemo(() => driverMap(race), [race]);
  // Projected car positions of the last frame, for clicks.
  const drawn = useRef<{ number: number; x: number; y: number }[]>([]);
  // The draw loop stops while the window is minimised or hidden, and redraws on return.
  const visible = useAppVisible();

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!visible || !canvas || !ctx || !Number.isFinite(box.minX)) return;
    let frame = 0;
    let lastTime = NaN;
    let lastFocus: number | null = null;
    let lastSize = '';
    const draw = () => {
      frame = requestAnimationFrame(draw);
      const { time, focus } = useReplayClock.getState();
      const dpr = window.devicePixelRatio || 1;
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      const size = `${width}x${height}x${dpr}`;
      if (time === lastTime && focus === lastFocus && size === lastSize) return;
      lastTime = time;
      lastFocus = focus;
      if (size !== lastSize) {
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
        lastSize = size;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      const pad = 24;
      const scale = Math.min((width - 2 * pad) / (box.maxX - box.minX || 1), (height - 2 * pad) / (box.maxY - box.minY || 1));
      const ox = (width - (box.maxX - box.minX) * scale) / 2;
      const oy = (height - (box.maxY - box.minY) * scale) / 2;
      // Provider y points up; the canvas's down.
      const px = (x: number) => ox + (x - box.minX) * scale;
      const py = (y: number) => height - (oy + (y - box.minY) * scale);

      if (outline.length) {
        ctx.strokeStyle = 'rgba(232, 237, 242, 0.85)';
        ctx.lineWidth = 3;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        outline.forEach((p, i) => (i ? ctx.lineTo(px(p.x), py(p.y)) : ctx.moveTo(px(p.x), py(p.y))));
        ctx.closePath();
        ctx.stroke();
        // Start / finish: where the outline lap begins.
        const [a, b] = [outline[0]!, outline[Math.min(3, outline.length - 1)]!];
        const angle = Math.atan2(py(b.y) - py(a.y), px(b.x) - px(a.x)) + Math.PI / 2;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(px(a.x) - Math.cos(angle) * 9, py(a.y) - Math.sin(angle) * 9);
        ctx.lineTo(px(a.x) + Math.cos(angle) * 9, py(a.y) + Math.sin(angle) * 9);
        ctx.stroke();
      }

      const cars: { number: number; x: number; y: number }[] = [];
      for (const d of race.drivers) {
        const at = locationAt(data.location[d.number], time);
        if (at) cars.push({ number: d.number, x: px(at.x), y: py(at.y) });
      }
      drawn.current = cars;
      // Followed car last, so it is on top.
      cars.sort((a, b) => Number(a.number === focus) - Number(b.number === focus));
      ctx.font = '600 11px "Segoe UI Variable Text", "Segoe UI", sans-serif';
      for (const c of cars) {
        const d = drivers.get(c.number);
        const on = c.number === focus;
        ctx.fillStyle = d?.colour ?? '#a9afb8';
        ctx.beginPath();
        ctx.arc(c.x, c.y, on ? 7 : 5, 0, 2 * Math.PI);
        ctx.fill();
        ctx.lineWidth = on ? 2.5 : 1;
        ctx.strokeStyle = on ? '#ffffff' : 'rgba(21, 23, 26, 0.9)';
        ctx.stroke();
        if (on) {
          const label = d?.code ?? String(c.number);
          const w = ctx.measureText(label).width + 10;
          ctx.fillStyle = 'rgba(13, 17, 23, 0.92)';
          ctx.fillRect(c.x + 10, c.y - 20, w, 18);
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
          ctx.lineWidth = 1;
          ctx.strokeRect(c.x + 10, c.y - 20, w, 18);
          ctx.fillStyle = '#edeff2';
          ctx.fillText(label, c.x + 15, c.y - 7);
        }
      }
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [race, data, outline, box, drivers, visible]);

  const onClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const near = drawn.current
      .map((c) => ({ c, d: Math.hypot(c.x - x, c.y - y) }))
      .sort((a, b) => a.d - b.d)[0];
    if (near && near.d < 16) useReplayClock.getState().setFocus(near.c.number);
  };

  return (
    <Panel title="Circuit" meta={`${Object.keys(data.location).length} cars`}>
      {Number.isFinite(box.minX) ? (
        <canvas
          ref={ref}
          onClick={onClick}
          role="img"
          aria-label="Circuit map with each car's position at the replay time; select a car to follow it"
          className="block h-[440px] w-full cursor-pointer max-[880px]:h-[320px]"
        />
      ) : (
        <p className="text-ink-muted">No car positions were recorded for this race.</p>
      )}
    </Panel>
  );
}
