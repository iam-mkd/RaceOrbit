import { lastFinishedRound, type CalendarRound, type RoundFocus } from '../domain/calendar';

/**
 * The latest finished round of the data season, or undefined before the first
 * one. A round the standings already count is finished even if its weekend
 * window is still open (results are published before it closes).
 */
export function latestFinishedRound(
  rounds: readonly CalendarRound[],
  focus: RoundFocus | null,
  standings: { season: number; round: number } | null,
): CalendarRound | undefined {
  const season = rounds[0]?.season;
  const n = lastFinishedRound(rounds, focus, standings && standings.season === season ? standings.round : 0);
  return rounds.find((r) => r.round === n);
}

const timeOfDay = (ms: number) => new Date(ms).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

/**
 * The freshness line under the widgets: "Updated 14:05" from the newest fetch
 * shown, or "Offline — showing cached" when offline or the last update failed.
 */
export function freshnessLabel(
  fetchedAts: readonly (number | undefined)[],
  offline: boolean,
  formatTime: (ms: number) => string = timeOfDay,
): string {
  const times = fetchedAts.filter((t): t is number => t !== undefined);
  if (times.length === 0) return offline ? 'Offline — no saved data yet' : 'Loading…';
  if (offline) return 'Offline — showing cached';
  return `Updated ${formatTime(Math.max(...times))}`;
}
