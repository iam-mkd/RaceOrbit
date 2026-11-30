import { useEffect, useMemo, useState } from 'react';
import { findCircuit } from '../data/circuits';
import { CATEGORY_LABEL } from '../domain/circuit';
import { sessionEndsAt } from '../domain/schedule';
import { createTimingSimulation, formatLap } from '../sim/timingSimulator';
import { useSchedule } from '../state/scheduleStore';
import { useLayout } from '../widgets/layoutStore';
import { WidgetFrame } from '../widgets/WidgetFrame';

const ROWS = 10;
const COMPACT_ROWS = 3;

/**
 * Demo timing tower with fictional drivers: the live session while one runs,
 * otherwise the result of the last finished session. Live rows refresh once a second.
 */
export function TimingPanel() {
  const focus = useSchedule((s) => s.focus);
  const last = useSchedule((s) => s.last);
  const ref = focus?.live ? focus : last;
  const live = !!focus?.live;
  const compact = useLayout((s) => s.widgets.timing.compact);

  const sim = useMemo(
    () =>
      ref
        ? createTimingSimulation(ref.session.id, ref.session.kind, sessionEndsAt(ref.session) - ref.session.startsAt)
        : null,
    [ref],
  );
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!live) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [live]);

  if (!ref || !sim) return null;
  const rows = sim.at((live ? now : Infinity) - ref.session.startsAt).slice(0, compact ? COMPACT_ROWS : ROWS);
  const circuit = findCircuit(ref.weekend.circuitId);

  return (
    <WidgetFrame
      id="timing"
      title={live ? 'Demo timing' : 'Demo result'}
      meta="Fictional drivers"
      // Below the countdown pill (20..54 px): side by side they overlap under ~1200 px width.
      anchorClassName="right-7 top-17"
      className="w-[300px] px-4 py-3"
    >
      <p className="mt-1 text-[12px] text-ink">
        {CATEGORY_LABEL[ref.weekend.championshipId]} · {ref.session.name}
        <span className="text-ink-muted"> · {circuit?.name}</span>
      </p>
      <ol className="mt-2 font-mono text-[11.5px] leading-[1.75]">
        {rows.map((r) => (
          <li key={r.code} className="grid grid-cols-[1.5rem_2.5rem_1fr_auto] gap-2 text-ink-muted">
            <span className="text-right text-ink-faint">{r.position}</span>
            <span className="text-ink" title={r.name}>
              {r.code}
            </span>
            <span>{r.bestLapMs !== null ? formatLap(r.bestLapMs) : '—'}</span>
            <span className="text-right">{r.gap}</span>
          </li>
        ))}
      </ol>
    </WidgetFrame>
  );
}
