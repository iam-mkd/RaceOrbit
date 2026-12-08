import { useEffect, useMemo, useRef, useState } from 'react';
import {
  MIN_PAIRED_LAPS,
  driverMap,
  filteredLaps,
  formatLapTime,
  paceTable,
  pairedGap,
  type LapFilter,
  type RaceFixture,
} from '../domain/race';
import { Card } from './RaceExplorer';

const FILTERS: { id: LapFilter; label: string }[] = [
  { id: 'comparable', label: 'Comparable laps' },
  { id: 'green', label: 'Green-flag laps' },
  { id: 'all', label: 'All timed laps' },
];
const SERIES = ['#edeff2', '#edeff2'] as const;
/** Line style per series: driver 1 solid, driver 2 dashed (amber stays for neutralised laps). */
const DASH = [[], [5, 4]] as const;
const SELECT = 'min-w-[150px] rounded-lg border border-line-strong bg-surface-raised px-2.5 py-1.5 text-[13px] text-ink';
const TH = 'sticky top-0 border-b border-line bg-surface px-1.5 py-2 text-[12px] font-semibold text-ink-muted';
const TD = 'border-b border-line px-1.5 py-1.5';

export function Pace({ race }: { race: RaceFixture }) {
  const drivers = useMemo(() => driverMap(race), [race]);
  const order = race.classification.map((r) => r.number);
  const [pair, setPair] = useState<[number, number]>([order[0] ?? 0, order[1] ?? 0]);
  const [filter, setFilter] = useState<LapFilter>('comparable');
  const [lap, setLap] = useState(Math.round(race.totalLaps / 2));
  const table = useMemo(() => paceTable(race), [race]);
  const series = useMemo(() => pair.map((n) => filteredLaps(race, n, filter)), [race, pair, filter]);
  const gap = useMemo(() => pairedGap(race, pair[0], pair[1], filter), [race, pair, filter]);
  const name = (n: number) => drivers.get(n)?.name ?? `Car ${n}`;

  const choose = (slot: 0 | 1, n: number) => setPair((p) => (slot === 0 ? [n, p[1]] : [p[0], n]));

  return (
    <div className="grid grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] gap-4 max-[900px]:grid-cols-1">
      <Card title="Lap time comparison">
        <div className="mb-4 flex flex-wrap gap-x-3.5 gap-y-2.5">
          {([0, 1] as const).map((slot) => (
            <label key={slot} className="grid gap-1 text-[12px] text-ink-muted">
              Driver {slot + 1}
              <select className={SELECT} value={pair[slot]} onChange={(e) => choose(slot, Number(e.target.value))}>
                {order.map((n) => (
                  <option key={n} value={n} disabled={n === pair[1 - slot]}>
                    {name(n)}
                  </option>
                ))}
              </select>
            </label>
          ))}
          <label className="grid gap-1 text-[12px] text-ink-muted">
            Lap filter
            <select className={SELECT} value={filter} onChange={(e) => setFilter(e.target.value as LapFilter)}>
              {FILTERS.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="mb-1 flex flex-wrap gap-x-4.5 gap-y-2 text-[13px]">
          {pair.map((n, i) => (
            <span key={n}>
              <i
                className="mr-1.5 inline-block h-0 w-4 align-middle"
                style={{ borderTop: `2px ${i ? 'dashed' : 'solid'} ${SERIES[i]}` }}
              />
              {name(n)}
            </span>
          ))}
          {race.neutralised.length > 0 && (
            <span className="text-ink-muted">
              <i className="mr-1.5 inline-block h-2 w-3 rounded-sm bg-[#ffb54726]" />
              Neutralised
            </span>
          )}
        </div>
        <LapChart race={race} series={series} lap={lap} />
        <label className="grid grid-cols-[auto_minmax(65px,1fr)] items-center gap-2.5 py-1">
          <span className="w-[52px] font-mono text-[13px]">Lap {lap}</span>
          <input
            type="range"
            min={1}
            max={race.totalLaps}
            value={lap}
            onChange={(e) => setLap(Number(e.target.value))}
            aria-label="Inspect a lap"
            className="w-full accent-ink"
          />
        </label>
        <p className="min-h-6 font-mono text-[13px] text-ink-muted" aria-live="polite">
          {pair.map((n, i) => `${name(n)} ${formatLapTime(series[i]?.[lap - 1])}`).join(' · ')}
        </p>
        <p className="mt-3 text-[13px]">
          {gap.median == null ? (
            <span className="text-ink-muted">Insufficient comparable laps ({gap.laps} shared, at least {MIN_PAIRED_LAPS} needed).</span>
          ) : (
            <>
              Median paired gap{' '}
              <strong className="font-mono">
                {gap.median >= 0 ? '+' : '−'}
                {Math.abs(gap.median).toFixed(3)} s
              </strong>
              <span className="text-ink-muted">
                {' '}
                · Driver 1 minus Driver 2 · {gap.laps} laps with a time for both, {gap.excluded} excluded by the filter
              </span>
            </>
          )}
        </p>
        <p className="mt-2 text-[12px] text-ink-faint">
          Comparable laps leave out the opening lap, pit-in and pit-out laps, neutralised laps, laps without a time and laps deleted by race control. Green-flag laps also leave out deleted laps. Tyre
          compounds may differ between the two drivers on the same lap.
        </p>
      </Card>

      <Card title="All drivers" meta="Comparable-lap median" className="self-start">
        <div className="max-h-[560px] overflow-y-auto">
          <table className="w-full border-collapse text-left text-[13px]">
            <thead>
              <tr>
                <th className={TH}>Driver</th>
                <th className={`${TH} text-right`}>Fastest</th>
                <th className={`${TH} text-right`}>Median</th>
                <th className={`${TH} text-right`}>Laps</th>
              </tr>
            </thead>
            <tbody>
              {table.map((row) => (
                <tr key={row.number} className={pair.includes(row.number) ? 'bg-surface-raised' : ''}>
                  <td className={TD}>
                    <span className="mr-2 inline-block h-2.5 w-[3px] rounded-sm align-middle" style={{ background: drivers.get(row.number)?.colour }} />
                    {name(row.number)}
                  </td>
                  <td className={`${TD} text-right font-mono`}>{formatLapTime(row.fastest?.time)}</td>
                  <td className={`${TD} text-right font-mono`}>{formatLapTime(row.medianPace)}</td>
                  <td className={`${TD} text-right font-mono text-ink-muted`}>{row.comparableLaps}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

/** Lap time against lap number for up to two drivers; gaps where a lap is filtered out. */
function LapChart({ race, series, lap }: { race: RaceFixture; series: (number | null)[][]; lap: number }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const draw = () => {
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (!width) return;
      const scale = window.devicePixelRatio || 1;
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.scale(scale, scale);

      const times = series.flat().filter((t): t is number => t != null);
      if (times.length === 0) {
        ctx.fillStyle = '#a9afb8';
        ctx.font = '13px "Segoe UI", sans-serif';
        ctx.fillText('No laps pass this filter.', 12, height / 2);
        return;
      }
      const step = niceStep(Math.max(...times) - Math.min(...times));
      const lo = Math.floor(Math.min(...times) / step) * step;
      const hi = Math.ceil(Math.max(...times) / step) * step || lo + step;
      const n = race.totalLaps;
      const x = (l: number) => 52 + ((l - 1) * (width - 64)) / Math.max(1, n - 1);
      const y = (t: number) => 12 + ((hi - t) * (height - 42)) / (hi - lo || 1);

      ctx.fillStyle = '#ffb54726';
      for (const s of race.neutralised) ctx.fillRect(x(s.startLap) - 3, 12, x(s.endLap) - x(s.startLap) + 6, height - 42);

      ctx.font = '11px Consolas, monospace';
      ctx.lineWidth = 1;
      for (let t = lo; t <= hi + 1e-9; t += step) {
        ctx.strokeStyle = '#2a2e34';
        ctx.beginPath();
        ctx.moveTo(x(1), y(t));
        ctx.lineTo(x(n), y(t));
        ctx.stroke();
        ctx.fillStyle = '#a9afb8';
        ctx.fillText(formatAxis(t), 2, y(t) + 4);
      }
      for (const l of [1, Math.round(n / 4), Math.round(n / 2), Math.round((3 * n) / 4), n]) {
        ctx.fillText(String(l), x(l) - 5, height - 10);
      }
      ctx.strokeStyle = '#858c96';
      ctx.beginPath();
      ctx.moveTo(x(lap), 12);
      ctx.lineTo(x(lap), height - 30);
      ctx.stroke();

      series.forEach((laps, i) => {
        ctx.strokeStyle = ctx.fillStyle = SERIES[i] ?? '#fff';
        ctx.lineWidth = 2;
        ctx.setLineDash([...(DASH[i] ?? [])]);
        ctx.beginPath();
        let joined = false;
        laps.forEach((t, j) => {
          if (t == null) {
            joined = false;
            return;
          }
          if (joined) ctx.lineTo(x(j + 1), y(t));
          else ctx.moveTo(x(j + 1), y(t));
          joined = true;
        });
        ctx.stroke();
        // Isolated laps (no neighbour to join) still show as dots.
        laps.forEach((t, j) => {
          if (t != null && laps[j - 1] == null && laps[j + 1] == null) {
            ctx.beginPath();
            ctx.arc(x(j + 1), y(t), 2, 0, 2 * Math.PI);
            ctx.fill();
          }
        });
        const sampled = laps[lap - 1];
        if (sampled != null) {
          ctx.beginPath();
          ctx.arc(x(lap), y(sampled), 3.5, 0, 2 * Math.PI);
          ctx.fill();
        }
      });
    };
    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(canvas);
    return () => ro.disconnect();
  }, [race, series, lap]);

  return <canvas ref={ref} role="img" aria-label="Lap times in seconds by lap for the selected drivers" className="block h-[280px] w-full" />;
}

function niceStep(range: number): number {
  for (const s of [0.5, 1, 2, 5, 10, 20]) if (range / s <= 6) return s;
  return 30;
}

function formatAxis(t: number): string {
  return formatLapTime(t).replace(/\.\d+$/, (d) => (Number(d) === 0 ? '' : d.slice(0, 2)));
}
