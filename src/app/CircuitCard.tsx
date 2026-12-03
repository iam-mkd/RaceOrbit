import { useEffect } from 'react';
import { findCircuit } from '../data/circuits';
import { formatRoundDates } from '../domain/calendar';
import { useCalendar } from '../state/calendarStore';
import { CATEGORY_LABEL } from '../domain/circuit';
import { useSelectedCircuit } from '../state/selectedCircuitStore';
import { useLayout } from '../widgets/layoutStore';
import { WidgetFrame } from '../widgets/WidgetFrame';

/** Info card for the circuit selected on the globe. Esc or × closes it. */
export function CircuitCard() {
  const circuit = findCircuit(useSelectedCircuit((s) => s.selectedId));
  const select = useSelectedCircuit((s) => s.select);
  const compact = useLayout((s) => s.widgets.circuit.compact);
  const season = useCalendar((s) => s.season);

  useEffect(() => {
    if (!circuit) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') select(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [circuit, select]);

  if (!circuit) return null;
  const round = season?.rounds.find((r) => r.circuitId === circuit.id);
  const dropped = season?.dropped.find((r) => r.circuitId === circuit.id);

  return (
    <WidgetFrame
      id="circuit"
      title="Circuit"
      anchorClassName="bottom-7 left-7"
      className="w-[320px] px-5 py-4"
      onClose={() => select(null)}
      closeLabel="Close circuit details"
    >
      <h3 className="mt-2 font-display text-[17px] font-semibold leading-tight text-ink">{circuit.name}</h3>
      <p className="mt-1 text-[13px] text-ink-muted">
        {circuit.locality} · {circuit.country}
      </p>
      {round && (
        <p className="mt-2 text-[12.5px] text-ink">
          F1 {round.season} · Round {round.round} · {round.name}
          <span className="text-ink-muted"> · {formatRoundDates(round)}</span>
          {round.note && !compact && <span className="mt-0.5 block text-[11.5px] text-ink-faint">{round.note}</span>}
        </p>
      )}
      {dropped && (
        <p className="mt-2 text-[12.5px] text-ink">
          <span className="mr-2 rounded-full border border-accent px-2 py-px text-[10.5px] font-semibold uppercase tracking-[0.12em] text-accent">
            {dropped.status === 'cancelled' ? 'Cancelled' : 'Relocated'}
          </span>
          F1 {season?.season} · {dropped.name}
          <span className="text-ink-muted"> · was {formatRoundDates(dropped)}</span>
          {!compact && <span className="mt-0.5 block text-[11.5px] text-ink-faint">{dropped.detail}</span>}
        </p>
      )}
      {!compact && (
        <>
          <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Championships">
            {circuit.categories.map((c) => (
              <li
                key={c}
                className="rounded-full border border-line-strong px-2.5 py-0.5 text-[11px] uppercase tracking-[0.12em] text-ink-muted"
              >
                {CATEGORY_LABEL[c]}
              </li>
            ))}
          </ul>
          <p className="mt-3 font-mono text-[11px] text-ink-faint">
            {Math.abs(circuit.lat).toFixed(4)}° {circuit.lat >= 0 ? 'N' : 'S'}, {Math.abs(circuit.lon).toFixed(4)}°{' '}
            {circuit.lon >= 0 ? 'E' : 'W'}
          </p>
        </>
      )}
    </WidgetFrame>
  );
}
