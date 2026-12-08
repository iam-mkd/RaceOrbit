import { useMemo } from 'react';
import { useFloodlight } from './Floodlight';
import { driverMap, fastestLap, formatLapTime, pitWindows, raceTimeline, resultLabel, type RaceFixture } from '../domain/race';
import { useSuite } from '../state/suiteStore';
import { Card, LABEL } from './RaceExplorer';

const FACT = 'grid content-start gap-1 px-5 py-4 text-left';
const TH = 'border-b border-line px-1.5 py-2 text-[12px] font-semibold text-ink-muted';
const TD = 'border-b border-line px-1.5 py-2';
const ROW = 'cursor-pointer transition-colors duration-150 ease-out-strong hover:bg-ink/[0.03] focus-visible:outline-offset-[-2px]';

export function Overview({ race }: { race: RaceFixture }) {
  const setView = useSuite((s) => s.setView);
  const picked = useSuite((s) => s.driver);
  const setDriver = useSuite((s) => s.setDriver);
  const drivers = useMemo(() => driverMap(race), [race]);
  const best = useMemo(() => fastestLap(race), [race]);
  const windows = useMemo(() => pitWindows(race), [race]);
  const timeline = useMemo(() => raceTimeline(race), [race]);
  const winner = race.classification.find((r) => r.position === 1);
  const winnerGrid = winner ? race.grid[winner.number] : undefined;
  const hasGrid = Object.keys(race.grid).length > 0;
  const followed = picked ?? winner?.number ?? null;
  const { ref: tableRef, lamp } = useFloodlight<HTMLDivElement>(followed);

  return (
    <>
      <div className="grid grid-cols-3 divide-x divide-line rounded-panel border border-line bg-surface shadow-panel">
        <article className={FACT}>
          <span className={LABEL}>Race winner</span>
          <strong className="text-[22px] font-bold [font-stretch:87.5%]">{winner ? drivers.get(winner.number)?.name : '—'}</strong>
          <span className="text-ink-muted">{winnerGrid ? `Started P${winnerGrid}` : drivers.get(winner?.number ?? -1)?.team}</span>
        </article>
        <button type="button" className={`${FACT} transition-colors duration-150 ease-out-strong hover:bg-surface-raised`} onClick={() => setView('pace')}>
          <span className={LABEL}>Fastest race lap</span>
          <strong className="text-[22px] font-bold [font-stretch:87.5%]">{formatLapTime(best?.time)}</strong>
          <span className="text-ink-muted">{best ? `${drivers.get(best.number)?.name} · Lap ${best.lap} · Open Pace` : 'No timed laps'}</span>
        </button>
        <button type="button" className={`${FACT} transition-colors duration-150 ease-out-strong hover:bg-surface-raised`} onClick={() => setView('strategy')}>
          <span className={LABEL}>Observed pit windows</span>
          <strong className="text-[22px] font-bold [font-stretch:87.5%]">
            {windows.length ? windows.map((w) => (w.from === w.to ? `L${w.from}` : `L${w.from}–${w.to}`)).join(', ') : '—'}
          </strong>
          <span className="text-ink-muted">Middle half of each round of stops · Open Strategy</span>
        </button>
      </div>

      <div className="mt-4 grid grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] gap-4 max-[900px]:grid-cols-1">
        <Card title="Classification" meta="Pick a driver to follow them in Replay">
          <div ref={tableRef} className="relative">
          {lamp}
          <table className="relative w-full border-collapse text-left">
            <thead>
              <tr>
                <th className={TH}>Pos.</th>
                <th className={TH}>Driver</th>
                {hasGrid && <th className={TH}>Grid</th>}
                <th className={`${TH} text-right`}>Result</th>
                <th className={`${TH} text-right`}>Pts</th>
              </tr>
            </thead>
            <tbody>
              {race.classification.map((row) => {
                const d = drivers.get(row.number);
                const grid = race.grid[row.number];
                const change = grid && row.position ? grid - row.position : 0;
                return (
                  <tr
                    key={row.number}
                    tabIndex={0}
                    aria-current={row.number === followed ? 'true' : undefined}
                    data-lit={row.number === followed || undefined}
                    onClick={() => setDriver(row.number)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setDriver(row.number);
                      }
                    }}
                    className={ROW}
                  >
                    <td className={`${TD} font-semibold`}>
                      {row.number === followed && <span aria-hidden className="kerb-y mr-2 inline-block h-4 w-1.5 align-[-3px]" />}
                      {row.position ?? '—'}
                    </td>
                    <td className={TD}>
                      <span className="mr-2 inline-block h-2.5 w-[3px] rounded-sm align-middle" style={{ background: d?.colour }} />
                      {d?.name ?? `Car ${row.number}`}
                      <span className="ml-2 text-[12px] text-ink-faint">{d?.team}</span>
                    </td>
                    {hasGrid && (
                      <td className={`${TD} font-mono`}>
                        {grid ?? '—'}
                        {change !== 0 && (
                          <span className={`ml-1.5 text-[12px] ${change > 0 ? 'text-live' : 'text-ink-faint'}`}>
                            {change > 0 ? `+${change}` : `−${-change}`}
                          </span>
                        )}
                      </td>
                    )}
                    <td className={`${TD} text-right font-mono ${row.status === 'finished' ? '' : 'text-ink-muted'}`}>{resultLabel(row)}</td>
                    <td className={`${TD} text-right font-mono`}>{row.points || ''}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          </div>
        </Card>

        <Card title="Race timeline" className="self-start">
          <ul className="grid gap-2.5">
            {timeline.map((e, i) => (
              <li key={i} className="grid grid-cols-[56px_minmax(0,1fr)] gap-2.5">
                <span className="text-[13px] font-semibold text-ink-faint">Lap {e.lap}</span>
                {e.view ? (
                  <button type="button" onClick={() => setView(e.view!)} className="-mx-1.5 -my-0.5 rounded-md px-1.5 py-0.5 text-left underline decoration-line-strong underline-offset-4 transition-colors duration-150 ease-out-strong hover:bg-surface-raised hover:decoration-ink">
                    {e.text}
                  </button>
                ) : (
                  <span>{e.text}</span>
                )}
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  );
}
