import { useMemo, useState } from 'react';
import { ArrowLeftRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { driverMap, formatLapTime, lineCrossing, type RaceFixture } from '../../domain/race';
import { battlesAt, raceStateAt, weatherAt, type CarState, type ReplayData } from '../../domain/replay';
import { useReplayClock } from '../../state/replayStore';
import { tyre } from '../Strategy';
import { useFloodlight } from '../Floodlight';
import { Panel, useReplayTime } from './ui';

function useFieldState(race: RaceFixture, data: ReplayData): CarState[] {
  const time = useReplayTime();
  return useMemo(() => raceStateAt(race, data, time), [race, data, time]);
}

const gapText = (c: CarState, mode: 'leader' | 'interval') => {
  if (c.retired) return 'OUT';
  if (c.position === 1) return 'Leader';
  if (c.lapsDown) return `+${c.lapsDown} lap${c.lapsDown > 1 ? 's' : ''}`;
  const v = mode === 'leader' ? c.gap : c.interval;
  return v == null ? '—' : `+${v.toFixed(3)}`;
};

function TyreChip({ state }: { state: CarState }) {
  if (!state.tyre) return <span className="text-ink-faint">—</span>;
  const [letter, colour] = tyre(state.tyre.compound);
  return (
    <span className="inline-flex items-center gap-1" title={`${state.tyre.compound.toLowerCase()} tyre${state.tyre.age != null ? `, ${state.tyre.age} laps old` : ''}`}>
      <span className="grid h-[18px] w-[18px] place-items-center rounded-full border-2 text-[12px] font-extrabold" style={{ borderColor: colour, color: colour }}>
        {letter}
      </span>
      {state.tyre.age != null && <span className="text-ink-faint">{state.tyre.age}</span>}
    </span>
  );
}

/** The followed driver: position, gaps, lap and tyre, with previous / next in running order. */
export function DriverHeader({ race, data }: { race: RaceFixture; data: ReplayData }) {
  const field = useFieldState(race, data);
  const focus = useReplayClock((s) => s.focus);
  const drivers = useMemo(() => driverMap(race), [race]);
  const at = field.findIndex((c) => c.number === focus);
  const car = field[at];
  const d = focus != null ? drivers.get(focus) : undefined;
  const step = (by: number) => {
    const next = field[(at + by + field.length) % field.length];
    if (next) useReplayClock.getState().setFocus(next.number);
  };
  const arrow = 'grid w-7 place-items-center rounded-md text-ink-muted transition-[color,background-color,transform] duration-150 ease-out-strong hover:bg-surface-raised hover:text-ink active:scale-[0.94] [&_svg]:size-4';
  return (
    <section aria-label="Followed driver" className="flex items-stretch gap-1 rounded-panel border border-line bg-surface p-2 shadow-panel">
      <button type="button" aria-label="Previous driver in running order" onClick={() => step(-1)} className={arrow}>
        <ChevronLeft aria-hidden />
      </button>
      <div className="grid min-w-0 flex-1 grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 px-1">
        <div className="row-span-2 text-center">
          <p className="font-display text-[34px] font-bold leading-none tabular-nums [font-stretch:87.5%]">P{car?.position ?? '–'}</p>
          <p className="mt-1 font-mono text-[12px] text-ink-muted">{car ? gapText(car, 'leader') : ''}</p>
        </div>
        <div className="min-w-0">
          <p className="truncate text-[12px] text-ink-muted" style={{ color: d?.colour }}>
            {d?.team}
          </p>
          <p className="text-[17px] font-semibold leading-tight tracking-[-0.01em] [overflow-wrap:anywhere]">{d?.name ?? '—'}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[12px] text-ink-muted">
          <span className="rounded border border-line px-1.5 py-0.5 font-mono">{focus}</span>
          <span className="rounded border border-line px-1.5 py-0.5">Lap {Math.max(1, car?.lap ?? 1)}</span>
          {car && <TyreChip state={car} />}
          {car?.inPit && <span className="rounded bg-medium/20 px-1.5 py-0.5 text-medium">Pit</span>}
        </div>
      </div>
      <button type="button" aria-label="Next driver in running order" onClick={() => step(1)} className={arrow}>
        <ChevronRight aria-hidden />
      </button>
    </section>
  );
}

/** Running order at the replay time. */
export function Tower({ race, data }: { race: RaceFixture; data: ReplayData }) {
  const field = useFieldState(race, data);
  const focus = useReplayClock((s) => s.focus);
  const drivers = useMemo(() => driverMap(race), [race]);
  const [mode, setMode] = useState<'leader' | 'interval'>('leader');
  const { ref, lamp } = useFloodlight<HTMLDivElement>(`${focus}:${field.findIndex((c) => c.number === focus)}`);
  return (
    <Panel
      title="Running order"
      meta={
        <button type="button" onClick={() => setMode((m) => (m === 'leader' ? 'interval' : 'leader'))} className="inline-flex items-center gap-1.5 rounded px-1 transition-colors duration-150 ease-out-strong hover:bg-surface hover:text-ink active:scale-[0.97]">
          {mode === 'leader' ? 'Gap to leader' : 'Interval'}
          <ArrowLeftRight aria-hidden className="size-3.5" />
        </button>
      }
    >
      <div ref={ref} className="relative -mx-1">
      {lamp}
      <ol className="relative grid gap-0.5">
        {field.map((c) => {
          const d = drivers.get(c.number);
          return (
            <li key={c.number} data-lit={c.number === focus || undefined} className="relative">
              <button
                type="button"
                aria-pressed={c.number === focus}
                title={d ? `${d.name} · ${d.team}` : undefined}
                onClick={() => useReplayClock.getState().setFocus(c.number)}
                className={`grid w-full grid-cols-[26px_4px_minmax(0,1fr)_auto_44px] items-center gap-2 rounded-md px-1 py-[3px] text-left text-[13px] transition-colors duration-150 ease-out-strong hover:bg-ink/[0.04] ${c.retired ? 'opacity-45' : ''}`}
              >
                <span className="font-mono text-ink-muted tabular-nums">
                  {c.number === focus && <span aria-hidden className="kerb-y mr-1 inline-block h-3 w-1 align-[-1px]" />}
                  {c.position ?? '–'}
                </span>
                <span className="h-3.5 rounded-sm" style={{ background: d?.colour }} />
                <span className="font-semibold">{d?.code ?? c.number}</span>
                <span className="text-right font-mono text-[12px] tabular-nums">{c.inPit ? <span className="text-medium">PIT</span> : gapText(c, mode)}</span>
                <span className="justify-self-end text-[12px]">
                  <TyreChip state={c} />
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      </div>
    </Panel>
  );
}

/** Cars within a second of the car ahead. */
export function Battles({ race, data }: { race: RaceFixture; data: ReplayData }) {
  const field = useFieldState(race, data);
  const battles = useMemo(() => battlesAt(field), [field]);
  const drivers = useMemo(() => driverMap(race), [race]);
  const code = (n: number) => drivers.get(n)?.code ?? String(n);
  return (
    <Panel title="Battles" meta={`Within 1 s · ${battles.length}`}>
      {battles.length === 0 ? (
        <p className="text-[13px] text-ink-muted">No car is within a second of the car ahead.</p>
      ) : (
        <table className="w-full text-[13px]">
          <thead className="text-[12px] text-ink-faint">
            <tr>
              <th className="text-left font-normal">Trailing</th>
              <th className="text-right font-normal">Gap</th>
              <th className="text-right font-normal">Leading</th>
            </tr>
          </thead>
          <tbody>
            {battles.map((b) => (
              <tr key={b.behind}>
                <td className="py-0.5 font-semibold">{code(b.behind)}</td>
                <td className="text-right font-mono tabular-nums text-accent">{b.interval.toFixed(3)}</td>
                <td className="text-right font-semibold">{code(b.ahead)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Panel>
  );
}

export function Weather({ data }: { data: ReplayData }) {
  const time = useReplayTime(1000);
  const w = weatherAt(data.weather, time);
  const value = (v: number | undefined, unit: string, digits = 1) => (v == null || Number.isNaN(v) ? '—' : `${v.toFixed(digits)}${unit}`);
  const rows: [string, string][] = w
    ? [
        ['Rain', w.rainfall ? 'Yes' : 'No'],
        ['Track', value(w.track, ' °C')],
        ['Air', value(w.air, ' °C')],
        ['Humidity', value(w.humidity, ' %', 0)],
        ['Wind', `${value(w.windSpeed, ' m/s')} · ${value(w.windDirection, '°', 0)}`],
      ]
    : [];
  return (
    <Panel title="Weather" meta={w?.rainfall ? 'Rain' : undefined}>
      {w ? (
        <dl className="grid gap-1 text-[13px]">
          {rows.map(([k, v]) => (
            <div key={k} className="flex justify-between gap-2">
              <dt className="text-ink-muted">{k}</dt>
              <dd className={`m-0 font-mono tabular-nums ${k === 'Rain' && w.rainfall ? 'text-series-a' : ''}`}>{v}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="text-[13px] text-ink-muted">No weather readings for this race.</p>
      )}
    </Panel>
  );
}

type Best = 'session' | 'personal' | null;

/** Sector and lap times of the followed driver's latest laps, against the bests set so far. */
export function Sectors({ race }: { race: RaceFixture }) {
  const time = useReplayTime(500);
  const focus = useReplayClock((s) => s.focus);
  const rows = useMemo(() => {
    if (focus == null) return [];
    // Laps completed by `time`, per driver: the last lap whose end is known and passed. A lap with
    // no known end counts once a later one is done, so one gap in the timing does not stop the count.
    const done = (n: number) => {
      const own = race.laps[n];
      let k = 0;
      for (let lap = 1; own && lap <= own.times.length; lap++) {
        const end = lineCrossing(race, n, lap);
        if (end != null && end <= time) k = lap;
      }
      return k;
    };
    const sessionBest: number[] = [Infinity, Infinity, Infinity, Infinity];
    for (const d of race.drivers) {
      const own = race.laps[d.number];
      for (let i = 0; i < done(d.number); i++) {
        own?.sectors[i]?.forEach((s, j) => s != null && (sessionBest[j] = Math.min(sessionBest[j]!, s)));
        const t = own?.times[i];
        if (t != null && !own?.deleted.includes(i + 1)) sessionBest[3] = Math.min(sessionBest[3]!, t);
      }
    }
    const own = race.laps[focus];
    const n = done(focus);
    const personal: number[] = [Infinity, Infinity, Infinity, Infinity];
    for (let i = 0; i < n; i++) {
      own?.sectors[i]?.forEach((s, j) => s != null && (personal[j] = Math.min(personal[j]!, s)));
      const t = own?.times[i];
      if (t != null && !own?.deleted.includes(i + 1)) personal[3] = Math.min(personal[3]!, t);
    }
    const mark = (v: number | null | undefined, j: number): Best => (v == null ? null : v <= sessionBest[j]! ? 'session' : v <= personal[j]! ? 'personal' : null);
    return Array.from({ length: Math.min(5, n) }, (_, k) => {
      const i = n - 1 - k;
      const sectors = own?.sectors[i] ?? [null, null, null];
      const lap = own?.times[i] ?? null;
      return { lap: i + 1, cells: [...sectors, lap].map((v, j) => ({ v, best: mark(v, j) })), deleted: own?.deleted.includes(i + 1) ?? false };
    });
  }, [race, focus, time]);

  const tone = (b: Best) => (b === 'session' ? 'text-best' : b === 'personal' ? 'text-live' : '');
  return (
    <Panel title="Sector analysis" meta="Latest laps">
      {rows.length === 0 ? (
        <p className="text-[13px] text-ink-muted">No completed laps yet.</p>
      ) : (
        <>
          <table className="w-full text-[12.5px]">
            <thead className="text-[12px] text-ink-faint">
              <tr>
                <th className="text-left font-normal">Lap</th>
                <th className="text-right font-normal">S1</th>
                <th className="text-right font-normal">S2</th>
                <th className="text-right font-normal">S3</th>
                <th className="text-right font-normal">Time</th>
              </tr>
            </thead>
            <tbody className="font-mono tabular-nums">
              {rows.map((r) => (
                <tr key={r.lap} className="border-b border-line">
                  <td className="py-1 font-sans text-ink-muted">{r.lap}</td>
                  {r.cells.map((c, j) => (
                    <td key={j} className={`text-right ${tone(c.best)} ${j === 3 && r.deleted ? 'line-through opacity-60' : ''}`}>
                      {c.v == null ? '—' : j === 3 ? formatLapTime(c.v) : c.v.toFixed(3)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-[12px] text-ink-faint">
            <span className="text-best">Purple</span> best of the race so far · <span className="text-live">green</span> personal best.
          </p>
        </>
      )}
    </Panel>
  );
}

/** Team radio of the followed driver, up to the replay time. */
export function Radio({ race, data }: { race: RaceFixture; data: ReplayData }) {
  const time = useReplayTime(1000);
  const focus = useReplayClock((s) => s.focus);
  const start = useMemo(() => Math.min(...race.drivers.map((d) => race.laps[d.number]?.starts.find((s) => s != null) ?? Infinity)), [race]);
  const clips = data.radio.filter((c) => c.driver === focus && c.t <= time).slice(-4).reverse();
  const [playing, setPlaying] = useState<string | null>(null);
  const at = (t: number) => {
    const s = Math.max(0, Math.round(t - (Number.isFinite(start) ? start : 0)));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  };
  return (
    <Panel title="Team radio" meta={clips.length ? `${clips.length} latest` : undefined}>
      {clips.length === 0 ? (
        <p className="text-[13px] text-ink-muted">No radio messages from this driver yet.</p>
      ) : (
        <ul className="grid gap-2">
          {clips.map((c) => (
            <li key={c.url} className="grid gap-1">
              <span className="text-[12px] text-ink-faint">{at(c.t)} into the race</span>
              {playing === c.url ? (
                <audio src={c.url} controls autoPlay className="h-8 w-full" onEnded={() => setPlaying(null)} />
              ) : (
                <button type="button" onClick={() => setPlaying(c.url)} className="justify-self-start rounded-md border border-line px-2.5 py-1 text-[12px] text-ink-muted hover:bg-surface-raised hover:text-ink">
                  ▶ Play message
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
