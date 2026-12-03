import { create } from 'zustand';
import { findCircuit } from '../data/circuits';
import {
  dataSeason,
  displaySeason,
  findFocusRound,
  type CalendarRound,
  type RoundFocus,
  type SeasonCalendar,
} from '../domain/calendar';

export interface CalendarState {
  /** Every loaded season, oldest first. */
  seasons: readonly SeasonCalendar[];
  /** The weekend under way, or the next one in any loaded season. Null when all are over. */
  focus: RoundFocus | null;
  /** The focus round's season, or the last one once every round is over. */
  season: SeasonCalendar | null;
  /** Rounds of the season whose standings and results are shown (see `dataSeason`). */
  rounds: readonly CalendarRound[];
}

export const useCalendar = create<CalendarState>()(() => ({ seasons: [], focus: null, season: null, rounds: [] }));

type Store = Pick<typeof useCalendar, 'getState' | 'setState'>;

const timeZoneOf = (circuitId: string) => findCircuit(circuitId)?.timeZone;

/**
 * Loads `seasons` and re-evaluates the focus round once a second, across all
 * seasons, so the next season's opener is featured once the last round ends.
 * The store changes only when the focus round or its live state changes, so
 * React re-renders on weekend boundaries. Returns a stop function.
 */
export function startCalendarClock(
  seasons: readonly SeasonCalendar[],
  store: Store = useCalendar,
  now: () => number = Date.now,
): () => void {
  const all = seasons.flatMap((s) => s.rounds);
  const derive = (focus: RoundFocus | null) => ({
    focus,
    season: displaySeason(seasons, focus) ?? null,
    rounds: dataSeason(seasons, focus)?.rounds ?? [],
  });
  store.setState({ seasons, ...derive(null) });
  const evaluate = () => {
    const next = findFocusRound(all, now(), timeZoneOf);
    const cur = store.getState().focus;
    if (cur?.round.id !== next?.round.id || cur?.live !== next?.live) store.setState(derive(next));
  };
  evaluate();
  const timer = setInterval(evaluate, 1000);
  return () => clearInterval(timer);
}
