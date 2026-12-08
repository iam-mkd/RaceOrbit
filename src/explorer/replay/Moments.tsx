import { useMemo } from 'react';
import { driverMap, type RaceFixture } from '../../domain/race';
import { raceMoments, type RaceMoment } from '../../domain/moments';
import { useReplayClock } from '../../state/replayStore';
import { useReplayTime } from './ui';

const jump = (m: RaceMoment) => useReplayClock.setState({ time: m.time, focus: m.driver, playing: false });

/** Clickable moments of the race: each jumps the replay there and follows the driver involved. */
export function Moments({ race }: { race: RaceFixture }) {
  const moments = useMemo(() => raceMoments(race), [race]);
  const drivers = useMemo(() => driverMap(race), [race]);
  const time = useReplayTime();
  if (moments.length === 0) return null;
  // The moment the replay is at: the latest one whose time has passed.
  const current = moments.reduce<RaceMoment | null>((at, m) => (m.time <= time && (!at || m.time >= at.time) ? m : at), null);
  return (
    <div role="group" aria-label="Race moments" className="flex flex-wrap items-center gap-2">
      <span className="text-[12px] text-ink-muted">Moments</span>
      {moments.map((m) => (
        <button
          key={`${m.kind}-${m.lap}-${m.driver}`}
          type="button"
          onClick={() => jump(m)}
          aria-current={m === current || undefined}
          className="flex items-center gap-1.5 rounded-md border border-line bg-surface px-2 py-1 text-[12px] text-ink-muted transition-colors duration-150 ease-out-strong hover:bg-surface-raised hover:text-ink active:scale-[0.97] aria-[current]:flood aria-[current]:flood-edge aria-[current]:border-line-strong aria-[current]:text-ink"
        >
          <span aria-hidden className="h-2 w-2 rounded-full" style={{ background: m.kind === 'restart' ? 'var(--color-sodium)' : drivers.get(m.driver)?.colour }} />
          <span className="font-mono text-ink-faint">L{m.lap}</span>
          {m.label}
        </button>
      ))}
    </div>
  );
}

/** Tick marks for the moments on the replay scrubber. */
export function MomentTicks({ race, range }: { race: RaceFixture; range: { start: number; end: number } }) {
  const moments = useMemo(() => raceMoments(race), [race]);
  const pct = (t: number) => `${((t - range.start) * 100) / Math.max(1, range.end - range.start)}%`;
  return (
    <>
      {moments.map((m) => (
        <button
          key={`${m.kind}-${m.lap}-${m.driver}`}
          type="button"
          tabIndex={-1}
          title={`Lap ${m.lap}: ${m.label}`}
          aria-label={`Jump to lap ${m.lap}: ${m.label}`}
          onClick={() => jump(m)}
          className="absolute -bottom-1.5 z-10 h-2 w-[3px] -translate-x-1/2 rounded-sm bg-ink-muted hover:bg-ink"
          style={{ left: pct(m.time) }}
        />
      ))}
    </>
  );
}
