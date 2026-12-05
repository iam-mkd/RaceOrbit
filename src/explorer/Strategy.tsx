import { useMemo, useState } from 'react';
import {
  COMPOUND_LABEL,
  compoundChange,
  driverMap,
  pitWindows,
  stintsOf,
  stopsOf,
  type PitStop,
  type RaceFixture,
} from '../domain/race';
import { Card } from './RaceExplorer';

const TYRE: Record<string, [letter: string, colour: string]> = {
  SOFT: ['S', 'var(--color-soft)'],
  MEDIUM: ['M', 'var(--color-medium)'],
  HARD: ['H', 'var(--color-hard)'],
  INTERMEDIATE: ['I', 'var(--color-inter)'],
  WET: ['W', 'var(--color-wet)'],
};
const tyre = (compound: string) => TYRE[compound] ?? ['?', '#5f6977'];

export function Strategy({ race }: { race: RaceFixture }) {
  const drivers = useMemo(() => driverMap(race), [race]);
  const order = race.classification.map((r) => r.number);
  const windows = useMemo(() => pitWindows(race), [race]);
  const [selected, setSelected] = useState<PitStop | null>(() => (order[0] == null ? null : (stopsOf(race, order[0])[0] ?? null)));
  const n = race.totalLaps;
  const pct = (lap: number) => `${(lap * 100) / n}%`;
  const ticks = [1, Math.round(n / 4), Math.round(n / 2), Math.round((3 * n) / 4), n];

  return (
    <div className="grid grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)] gap-4 max-[1010px]:grid-cols-1">
      <Card title="Tyre stints and pit stops" meta={`${order.length} drivers`}>
        <p className="text-ink-muted">Select a numbered pit marker to inspect the stop.</p>
        <div className="mb-2 mt-4 grid gap-2.5">
          {order.map((num) => {
            const d = drivers.get(num);
            const result = race.classification.find((r) => r.number === num);
            return (
              <div key={num} className="grid grid-cols-[50px_minmax(0,1fr)] items-center gap-2">
                <span className="font-mono text-[13px]" title={d?.name}>
                  {d?.code ?? num}
                </span>
                <div className="relative h-[26px] min-w-0 rounded-[5px] bg-[#202838]">
                  {stintsOf(race, num).map((s) => {
                    const [letter, colour] = tyre(s.compound);
                    return (
                      <span
                        key={s.stint}
                        title={`${COMPOUND_LABEL[s.compound] ?? s.compound}, laps ${s.lapStart}–${s.lapEnd}${s.tyreAge ? ` (${s.tyreAge} laps old)` : ''}`}
                        className="absolute top-0 grid h-full place-items-center overflow-hidden whitespace-nowrap border-r border-surface text-[11px] font-extrabold text-[#161722]"
                        style={{ left: pct(s.lapStart - 1), width: pct(s.lapEnd - s.lapStart + 1), background: colour }}
                      >
                        {letter}
                      </span>
                    );
                  })}
                  {result && result.status !== 'finished' && (
                    <span className="absolute top-0 grid h-full place-items-center pl-1.5 text-[11px] text-ink-muted" style={{ left: pct(result.laps) }}>
                      {result.status.toUpperCase()}
                    </span>
                  )}
                  {stopsOf(race, num).map((stop, i, stops) => {
                    // Records are compared by identity: one lap can carry two (e.g. a penalty and a stop).
                    const on = selected === stop;
                    const sameLapBefore = stops.slice(0, i).filter((s) => s.lap === stop.lap).length;
                    return (
                      <button
                        key={i}
                        type="button"
                        aria-pressed={on}
                        aria-label={`${d?.name ?? num} pit stop on lap ${stop.lap}`}
                        title={`Lap ${stop.lap}`}
                        onClick={() => setSelected(stop)}
                        className="absolute top-0 h-[26px] w-[23px] -translate-x-1/2 rounded-[5px] border border-ink-muted bg-[#141924] p-0 font-mono text-[11px] font-bold text-white hover:bg-[#303d51] aria-pressed:z-[1] aria-pressed:outline-2 aria-pressed:outline-select"
                        style={{ left: sameLapBefore ? `calc(${pct(stop.lap)} + ${sameLapBefore * 25}px)` : pct(stop.lap) }}
                      >
                        {stop.lap}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
        <div className="grid grid-cols-[50px_minmax(0,1fr)] items-center gap-2">
          <span className="text-ink-muted">Lap</span>
          <div className="relative h-4 text-[11px] text-ink-muted">
            {ticks.map((t) => (
              <span key={t} className="absolute -translate-x-1/2" style={{ left: pct(t) }}>
                {t}
              </span>
            ))}
          </div>
        </div>
        <p className="mt-4 text-[12px] text-ink-muted">
          {[...new Set(race.stints.map((s) => s.compound))]
            .map((c) => `${tyre(c)[0]} · ${COMPOUND_LABEL[c] ?? c}`)
            .join('   ')}
        </p>
      </Card>

      <Card title="Pit stop details" className="sticky top-4 self-start">
        {selected ? <StopDetails race={race} stop={selected} name={drivers.get(selected.number)?.name ?? `Car ${selected.number}`} /> : <p className="text-ink-muted">No stops recorded.</p>}
        {windows.length > 0 && (
          <p className="mt-4 text-[13px] text-ink-muted">
            Observed windows (middle half of each round of stops):{' '}
            {windows.map((w) => `stop ${w.stop}, laps ${w.from}–${w.to} (${w.drivers} drivers)`).join('; ')}.
          </p>
        )}
      </Card>
    </div>
  );
}

function StopDetails({ race, stop, name }: { race: RaceFixture; stop: PitStop; name: string }) {
  const change = compoundChange(race, stop);
  const label = (c: string) => COMPOUND_LABEL[c] ?? c;
  const fields: [string, string][] = [
    ['Compound change', `${label(change.from)} → ${label(change.to)}`],
    ['Stationary time', stop.stationary != null ? `${stop.stationary.toFixed(1)} s` : 'Not available'],
    ['Pit-lane time', stop.lane != null ? `${stop.lane.toFixed(3)} s` : 'Not available'],
  ];
  return (
    <>
      <h3 className="text-[15px] font-semibold">
        {name} · Lap {stop.lap}
      </h3>
      <dl className="my-3.5 grid gap-2">
        {fields.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-2 border-b border-line pb-1.5">
            <dt className="text-ink-muted">{k}</dt>
            <dd className="m-0 text-right font-mono">{v}</dd>
          </div>
        ))}
      </dl>
      <p className="text-[13px] text-ink-muted">Gap comparison requires timed samples against the same opponent before and after the stop.</p>
    </>
  );
}
