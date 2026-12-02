import type { ChampionshipId } from './schedule';

/**
 * One round of an official championship calendar: venue and weekend dates
 * only (no session times). Dates are calendar days local to the circuit.
 */
export interface CalendarRound {
  /** Unique, e.g. "f1-2026-r23". */
  id: string;
  championshipId: ChampionshipId;
  season: number;
  round: number;
  /** Plain-text event name without sponsor titles, e.g. "Abu Dhabi Grand Prix". */
  name: string;
  circuitId: string;
  /** First and last day of the weekend, "YYYY-MM-DD", local to the circuit. */
  startDate: string;
  endDate: string;
  /** e.g. a relocation. */
  note?: string;
}

/** A round from the original calendar that was not held at its planned venue. */
export interface DroppedRound {
  circuitId: string;
  name: string;
  /** Originally planned weekend, "YYYY-MM-DD". */
  startDate: string;
  endDate: string;
  status: 'cancelled' | 'relocated';
  detail: string;
}

/** One season's calendar: the rounds held and any original rounds dropped. */
export interface SeasonCalendar {
  season: number;
  rounds: readonly CalendarRound[];
  dropped: readonly DroppedRound[];
}

const DAY = 86_400_000;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function parseDate(date: string): { y: number; m: number; d: number } {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  return { y, m, d };
}

/** Offset of `timeZone` from UTC at instant `utcMs`, in ms (east positive). */
function zoneOffsetMs(utcMs: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
  }).formatToParts(new Date(utcMs));
  const get = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((p) => p.type === type)!.value);
  return Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second')) - utcMs;
}

/** UTC instant of 00:00 on `date` ("YYYY-MM-DD") in `timeZone`. */
export function localMidnightUtc(date: string, timeZone: string): number {
  const { y, m, d } = parseDate(date);
  const wall = Date.UTC(y, m - 1, d);
  // Second pass corrects for a DST change between the guess and the answer.
  const first = wall - zoneOffsetMs(wall, timeZone);
  return wall - zoneOffsetMs(first, timeZone);
}

/** [start, end) of the weekend: from 00:00 on the first day to 24:00 on the last, circuit time. */
export function roundWindow(round: CalendarRound, timeZone: string): { startsAt: number; endsAt: number } {
  const { y, m, d } = parseDate(round.endDate);
  const dayAfter = new Date(Date.UTC(y, m - 1, d) + DAY).toISOString().slice(0, 10);
  return { startsAt: localMidnightUtc(round.startDate, timeZone), endsAt: localMidnightUtc(dayAfter, timeZone) };
}

export interface RoundFocus {
  round: CalendarRound;
  /** True while the weekend is under way. */
  live: boolean;
  startsAt: number;
  endsAt: number;
}

/**
 * The round to feature: the weekend under way (the earliest, if several
 * overlap), otherwise the next to start. Null when the calendar is over.
 */
export function findFocusRound(
  rounds: readonly CalendarRound[],
  now: number,
  timeZoneOf: (circuitId: string) => string | undefined,
): RoundFocus | null {
  let best: RoundFocus | null = null;
  for (const round of rounds) {
    const tz = timeZoneOf(round.circuitId);
    if (!tz) continue;
    const { startsAt, endsAt } = roundWindow(round, tz);
    if (now >= endsAt) continue;
    const live = now >= startsAt;
    if (!best || (live && !best.live) || (live === best.live && startsAt < best.startsAt)) {
      best = { round, live, startsAt, endsAt };
    }
  }
  return best;
}

/**
 * Number of the latest round that has finished (0 if none): every round before
 * the focus round, or a later one already counted in the standings (results are
 * published before the weekend window closes).
 */
export function lastFinishedRound(rounds: readonly CalendarRound[], focus: RoundFocus | null, countedRound: number): number {
  // A focus round in a later season means every round of `rounds` is over.
  const byCalendar = focus && focus.round.season === rounds[0]?.season ? focus.round.round - 1 : rounds.length;
  return Math.min(rounds.length, Math.max(byCalendar, countedRound));
}

/** The focus round's season, or the last one once every round is over (countdown, markers, circuit card). */
export function displaySeason(seasons: readonly SeasonCalendar[], focus: RoundFocus | null): SeasonCalendar | undefined {
  return focus ? seasons.find((s) => s.season === focus.round.season) : seasons.at(-1);
}

/**
 * The season whose standings and results are shown: the display season once
 * its first round has finished, otherwise the season before it (e.g. the final
 * 2026 standings until the 2027 opener is over).
 */
export function dataSeason(seasons: readonly SeasonCalendar[], focus: RoundFocus | null): SeasonCalendar | undefined {
  const shown = displaySeason(seasons, focus);
  if (!shown || focus?.round.round !== 1) return shown;
  return seasons.filter((s) => s.season < shown.season).at(-1) ?? shown;
}

/** "27–29 Nov", "30 Oct – 1 Nov", "29 Dec – 2 Jan". */
export function formatRoundDates(round: Pick<CalendarRound, 'startDate' | 'endDate'>): string {
  const a = parseDate(round.startDate);
  const b = parseDate(round.endDate);
  const end = `${b.d} ${MONTHS[b.m - 1]}`;
  if (a.y === b.y && a.m === b.m) return a.d === b.d ? end : `${a.d}–${end}`;
  return `${a.d} ${MONTHS[a.m - 1]} – ${end}`;
}
