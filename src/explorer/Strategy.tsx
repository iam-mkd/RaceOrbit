import { useMemo, useState } from 'react';
import {
  COMPOUND_LABEL,
  compoundChange,
  driverMap,
  pitWindows,
  stintsOf,
  stopGaps,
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
export const tyre = (compound: string) => TYRE[compound] ?? ['?', '#858c96'];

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
                <span className={`-ml-1.5 rounded-md py-1 pl-1.5 font-mono text-[13px] ${selected?.number === num ? 'flood flood-edge text-ink' : ''}`} title={d?.name}>
                  {d?.code ?? num}
                </span>
                <div className="relative h-6 min-w-0 rounded-md bg-surface-raised">
                  {stintsOf(race, num).map((s) => {
                    const [letter, colour] = tyre(s.compound);
                    return (
                      <span
                        key={s.stint}
                        title={`${COMPOUND_LABEL[s.compound] ?? s.compound}, laps ${s.lapStart}–${s.lapEnd}${s.tyreAge ? ` (${s.tyreAge} laps old)` : ''}`}
                        className="absolute top-0 grid h-full place-items-center overflow-hidden whitespace-nowrap border-r border-surface text-[12px] font-semibold text-void"
                        style={{ left: pct(s.lapStart - 1), width: pct(s.lapEnd - s.lapStart + 1), background: colour }}
                      >
                        {letter}
                      </span>
                    );
                  })}
                  {result && result.status !== 'finished' && (
                    <span className="absolute top-0 grid h-full place-items-center pl-1.5 text-[12px] text-ink-muted" style={{ left: pct(result.laps) }}>
                      {result.status.toUpperCase()}
                    </span>
                  )}
                  {stopsOf(race, num).map((stop, i, stops) => {
                    // Records are compared by identity: one lap can carry two (e.g. a penalty and a stop).
                    const on = selected === stop;
                    const sameLapBefore = stops.slice(0, i).filter((s) => s.lap === stop.lap).length;
                    // Stops a lap or two apart would cover each other: the earlier one moves left of its lap, the later right.
                    const close = (a?: PitStop, b?: PitStop) => !!a && !!b && b.lap > a.lap && b.lap - a.lap <= 2;
                    const shift = close(stop, stops[i + 1]) ? '-translate-x-full' : close(stops[i - 1], stop) ? 'translate-x-0' : '-translate-x-1/2';
                    return (
                      <button
                        key={i}
                        type="button"
                        aria-pressed={on}
                        aria-label={`${d?.name ?? num} pit stop on lap ${stop.lap}`}
                        title={`Lap ${stop.lap}`}
                        onClick={() => setSelected(stop)}
                        className={`absolute top-0 h-6 w-6 ${shift} rounded-md border border-ink-muted bg-void p-0 font-mono text-[12px] font-bold text-ink transition-[background-color,color,transform] duration-150 ease-out-strong hover:bg-surface-raised active:scale-[0.94] aria-pressed:z-[1] aria-pressed:border-2 aria-pressed:border-select aria-pressed:bg-void aria-pressed:text-select`}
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
          <div className="relative h-4 text-[12px] text-ink-muted">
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
        {selected ? <StopDetails race={race} stop={selected} drivers={drivers} /> : <p className="text-ink-muted">No stops recorded.</p>}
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

const signed = (s: number) => `${s >= 0 ? '+' : '−'}${Math.abs(s).toFixed(1)} s`;

function StopDetails({ race, stop, drivers }: { race: RaceFixture; stop: PitStop; drivers: ReturnType<typeof driverMap> }) {
  const name = drivers.get(stop.number)?.name ?? `Car ${stop.number}`;
  const change = compoundChange(race, stop);
  const gaps = stopGaps(race, stop);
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
      <h4 className="mb-1.5 mt-4 text-[13px] font-semibold">Gaps to the same cars</h4>
      {gaps && gaps.rows.length > 0 ? (
        <>
          <table className="w-full text-[13px]">
            <thead className="text-left text-ink-muted">
              <tr>
                <th className="font-normal">Car</th>
                <th className="text-right font-normal">End of lap {gaps.beforeLap}</th>
                <th className="text-right font-normal">End of lap {gaps.afterLap}</th>
              </tr>
            </thead>
            <tbody className="font-mono">
              {gaps.rows.map((g) => (
                <tr key={g.opponent} className="border-b border-line align-top">
                  <td className="py-1 font-sans">
                    {drivers.get(g.opponent)?.code ?? g.opponent} <span className="text-ink-muted">({g.side})</span>
                  </td>
                  <td className="py-1 text-right">{signed(g.before)}</td>
                  <td className="py-1 text-right">
                    {g.after != null ? signed(g.after) : '—'}
                    {g.note && <span className="block font-sans text-[12px] text-ink-muted">{g.note}</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-[12px] text-ink-muted">
            Time from {drivers.get(stop.number)?.code ?? stop.number} to each car at the line; + means that car is ahead. Observed gaps, not the gain or loss caused by the strategy.
          </p>
        </>
      ) : (
        <p className="text-[13px] text-ink-muted">No timed laps before this stop to compare against.</p>
      )}
    </>
  );
}
