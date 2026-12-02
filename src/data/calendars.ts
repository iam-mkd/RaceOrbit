import type { SeasonCalendar } from '../domain/calendar';
import { F1_2026, F1_2026_DROPPED } from './calendar2026';
import { F1_2027 } from './calendar2027';

/** Loaded Formula 1 seasons, oldest first. Add a season here once its calendar is published. */
export const F1_SEASONS: readonly SeasonCalendar[] = [
  { season: 2026, rounds: F1_2026, dropped: F1_2026_DROPPED },
  { season: 2027, rounds: F1_2027, dropped: [] },
];
