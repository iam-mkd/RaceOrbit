import { useEffect, useRef } from 'react';
import { findCircuit } from '../data/circuits';
import { formatRoundDates } from '../domain/calendar';
import { useCalendar } from '../state/calendarStore';
import { useLayout } from '../widgets/layoutStore';
import { WidgetFrame } from '../widgets/WidgetFrame';
import { formatCountdown } from './countdown';

/**
 * Panel for the Formula 1 round under way or next, from the official calendar
 * (weekend dates only). The countdown runs to the weekend's start (00:00 circuit
 * time) or, during it, to its end; the text is written to the DOM once a second
 * without re-rendering. Featuring the circuit lives in App, so hiding this
 * widget does not move the globe. After the last round it says the season is over.
 */
export function CountdownPill() {
  const focus = useCalendar((s) => s.focus);
  const season = useCalendar((s) => s.season?.season);
  const compact = useLayout((s) => s.widgets.countdown.compact);
  const timeRef = useRef<HTMLParagraphElement>(null);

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

  if (!focus) {
    return (
      <WidgetFrame id="countdown" role="status" title="Next race" meta={`F1 ${season}`} anchorClassName="relative" className="w-[300px] px-4 py-3">
        <p className="mt-2 text-[15px] text-ink">Season complete</p>
      </WidgetFrame>
    );
  }

  const { round, live } = focus;
  const circuit = findCircuit(round.circuitId);
  return (
    <WidgetFrame
      id="countdown"
      role="status"
      title={live ? 'This weekend' : 'Next race'}
      meta={`R${round.round}`}
      anchorClassName="relative"
      className="flood flood-edge w-[300px] px-4 py-3"
    >
      <p className="mt-2 flex items-baseline gap-2">
        {live && <span className="h-1.5 w-1.5 self-center rounded-full bg-live" aria-hidden />}
        <span className="text-[13px] text-ink-muted">{live ? 'Ends in' : 'Starts in'}</span>
      </p>
      <p ref={timeRef} className="font-display text-[34px] font-bold leading-tight tabular-nums text-ink [font-stretch:87.5%]" />
      <p className={`${compact ? 'mt-1 text-[14px]' : 'mt-2 text-[17px]'} truncate font-semibold text-ink`} title={round.name}>
        {round.name}
      </p>
      {!compact && (
        <p className="truncate text-[13px] text-ink-muted" title={circuit?.name ?? round.circuitId}>
          {circuit?.name ?? round.circuitId} · {formatRoundDates(round)}
        </p>
      )}
    </WidgetFrame>
  );
}
