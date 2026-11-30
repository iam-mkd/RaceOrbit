import { useEffect, useRef } from 'react';
import { findCircuit } from '../data/circuits';
import { formatRoundDates } from '../domain/calendar';
import { useCalendar } from '../state/calendarStore';
import { useLayout } from '../widgets/layoutStore';
import { WidgetFrame } from '../widgets/WidgetFrame';
import { formatCountdown } from './countdown';

/**
 * Pill for the Formula 1 round under way or next, from the official calendar
 * (weekend dates only). The countdown runs to the weekend's start (00:00 circuit
 * time) or, during it, to its end; the text is written to the DOM once a second
 * without re-rendering. Featuring the circuit lives in App, so hiding this
 * widget does not move the globe. After the last round it says the season is over.
 */
export function CountdownPill() {
  const focus = useCalendar((s) => s.focus);
  const season = useCalendar((s) => s.rounds[0]?.season);
  const compact = useLayout((s) => s.widgets.countdown.compact);
  const timeRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!focus) return;
    const target = focus.live ? focus.endsAt : focus.startsAt;
    const tick = () => {
      if (timeRef.current) timeRef.current.textContent = formatCountdown(target - Date.now());
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [focus]);

  if (season === undefined) return null;
  const pillClass = 'flex max-w-[calc(100vw-464px)] items-center gap-3 whitespace-nowrap py-1.5 pl-2 pr-4 text-[13px]';
  const anchor = 'left-1/2 top-5 -translate-x-1/2';

  if (!focus) {
    return (
      <WidgetFrame id="countdown" variant="pill" role="status" title="Season over" anchorClassName={anchor} className={pillClass}>
        <span className="shrink-0 pl-2 text-[11px] uppercase tracking-[0.14em] text-ink-faint">F1 {season}</span>
        <span className="min-w-0 truncate text-ink">Season complete</span>
      </WidgetFrame>
    );
  }

  const { round, live } = focus;
  const circuit = findCircuit(round.circuitId);
  return (
    <WidgetFrame
      id="countdown"
      variant="pill"
      role="status"
      title={live ? 'Race weekend under way' : 'Next race weekend'}
      anchorClassName={anchor}
      // Max width keeps 17 px clear of the wordmark (right edge 215 px) on both sides; the event text truncates.
      className={pillClass}
    >
      {live ? (
        <span className="flex shrink-0 items-center gap-1.5 pl-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-live">
          <span className="h-1.5 w-1.5 rounded-full bg-live" aria-hidden />
          This weekend
        </span>
      ) : (
        <span className="shrink-0 pl-2 text-[11px] uppercase tracking-[0.14em] text-ink-faint">Next</span>
      )}
      {!compact && (
        <span className="min-w-0 truncate text-ink" title={`${round.name} · ${circuit?.name ?? round.circuitId}`}>
          F1 · R{round.round} {round.name}
          <span className="text-ink-muted">
            {' '}
            · {circuit?.name ?? round.circuitId} · {formatRoundDates(round)}
          </span>
        </span>
      )}
      <span className="shrink-0 text-ink-faint">{live ? 'ends in' : 'in'}</span>
      <span ref={timeRef} className="shrink-0 font-mono text-ink" />
    </WidgetFrame>
  );
}
