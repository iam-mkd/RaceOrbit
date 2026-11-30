import { create } from 'zustand';
import { findCircuit } from '../data/circuits';
import { findFocusRound, type CalendarRound, type RoundFocus } from '../domain/calendar';

export interface CalendarState {
  rounds: readonly CalendarRound[];
  /** The weekend under way, or the next one. Null when the season is over. */
  focus: RoundFocus | null;
}

export const useCalendar = create<CalendarState>()(() => ({ rounds: [], focus: null }));

type Store = Pick<typeof useCalendar, 'getState' | 'setState'>;

const timeZoneOf = (circuitId: string) => findCircuit(circuitId)?.timeZone;

/**
 * Loads `rounds` and re-evaluates the focus round once a second. The store
 * changes only when the focus round or its live state changes, so React
 * re-renders on weekend boundaries. Returns a stop function.
 */
export function startCalendarClock(
  rounds: readonly CalendarRound[],
  store: Store = useCalendar,
  now: () => number = Date.now,
): () => void {
  store.setState({ rounds });
  const evaluate = () => {
    const next = findFocusRound(rounds, now(), timeZoneOf);
    const cur = store.getState().focus;
    if (cur?.round.id !== next?.round.id || cur?.live !== next?.live) store.setState({ focus: next });
  };
  evaluate();
  const timer = setInterval(evaluate, 1000);
  return () => clearInterval(timer);
}
