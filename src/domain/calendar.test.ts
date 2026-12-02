import { describe, expect, it } from 'vitest';
import {
  dataSeason,
  displaySeason,
  findFocusRound,
  formatRoundDates,
  lastFinishedRound,
  localMidnightUtc,
  roundWindow,
  type CalendarRound,
} from './calendar';

const round = (n: number, circuitId: string, startDate: string, endDate: string): CalendarRound => ({
  id: `t-r${n}`,
  championshipId: 'formula1',
  season: 2026,
  round: n,
  name: `Round ${n}`,
  circuitId,
  startDate,
  endDate,
});

describe('calendar dates', () => {
  it('local midnight in a zone, including across DST', () => {
    expect(localMidnightUtc('2026-12-04', 'Asia/Dubai')).toBe(Date.UTC(2026, 11, 3, 20)); // UTC+4
    expect(localMidnightUtc('2026-11-19', 'America/Los_Angeles')).toBe(Date.UTC(2026, 10, 19, 8)); // PST
    expect(localMidnightUtc('2026-07-03', 'Europe/London')).toBe(Date.UTC(2026, 6, 2, 23)); // BST
    expect(localMidnightUtc('2026-03-06', 'Australia/Melbourne')).toBe(Date.UTC(2026, 2, 5, 13)); // AEDT
    // Europe: DST starts 2026-03-29, so the 29th starts in CET and the 30th in CEST.
    expect(localMidnightUtc('2026-03-29', 'Europe/Madrid')).toBe(Date.UTC(2026, 2, 28, 23));
    expect(localMidnightUtc('2026-03-30', 'Europe/Madrid')).toBe(Date.UTC(2026, 2, 29, 22));
  });

  it('a weekend runs from 00:00 on the first day to 24:00 on the last, circuit time', () => {
    const w = roundWindow(round(1, 'x', '2026-12-04', '2026-12-06'), 'Asia/Dubai');
    expect(w).toEqual({ startsAt: Date.UTC(2026, 11, 3, 20), endsAt: Date.UTC(2026, 11, 6, 20) });
  });

  it('formats date ranges', () => {
    expect(formatRoundDates({ startDate: '2026-11-27', endDate: '2026-11-29' })).toBe('27–29 Nov');
    expect(formatRoundDates({ startDate: '2026-10-30', endDate: '2026-11-01' })).toBe('30 Oct – 1 Nov');
    expect(formatRoundDates({ startDate: '2026-12-06', endDate: '2026-12-06' })).toBe('6 Dec');
  });
});

describe('lastFinishedRound', () => {
  const rounds = [1, 2, 3].map((n) => round(n, 'x', '2026-03-06', '2026-03-08'));
  const focus = { round: rounds[1]!, live: true, startsAt: 0, endsAt: 1 };

  it('is the round before the focus round, or all when the season is over', () => {
    expect(lastFinishedRound(rounds, focus, 0)).toBe(1);
    expect(lastFinishedRound(rounds, null, 0)).toBe(3);
    expect(lastFinishedRound([], null, 0)).toBe(0);
  });

  it('includes the focus round once the standings count it, never beyond the calendar', () => {
    expect(lastFinishedRound(rounds, focus, 2)).toBe(2);
    expect(lastFinishedRound(rounds, focus, 9)).toBe(3);
  });

  it('is the whole season when the focus round is in the next season', () => {
    const next = { ...focus, round: { ...rounds[0]!, season: 2027, round: 1 } };
    expect(lastFinishedRound(rounds, next, 0)).toBe(3);
  });
});

describe('displaySeason / dataSeason', () => {
  const s26 = { season: 2026, rounds: [round(23, 'x', '2026-12-04', '2026-12-06')], dropped: [] };
  const r27 = (n: number) => ({ ...round(n, 'x', '2027-03-12', '2027-03-14'), season: 2027 });
  const s27 = { season: 2027, rounds: [r27(1), r27(2)], dropped: [] };
  const seasons = [s26, s27];
  const at = (r: CalendarRound) => ({ round: r, live: false, startsAt: 0, endsAt: 1 });

  it('shows the focus season, or the last one when all are over', () => {
    expect(displaySeason(seasons, at(s26.rounds[0]!))).toBe(s26);
    expect(displaySeason(seasons, at(r27(1)))).toBe(s27);
    expect(displaySeason(seasons, null)).toBe(s27);
    expect(displaySeason([], null)).toBeUndefined();
  });

  it("keeps the previous season's data until the next season's opener is over", () => {
    expect(dataSeason(seasons, at(r27(1)))).toBe(s26);
    expect(dataSeason(seasons, at(r27(2)))).toBe(s27);
    expect(dataSeason(seasons, at(s26.rounds[0]!))).toBe(s26);
    expect(dataSeason([s27], at(r27(1)))).toBe(s27);
  });
});

describe('findFocusRound', () => {
  const tz = (id: string) => (id === 'dubai' ? 'Asia/Dubai' : id === 'qatar' ? 'Asia/Qatar' : undefined);
  const qatar = round(22, 'qatar', '2026-11-27', '2026-11-29');
  const abuDhabi = round(23, 'dubai', '2026-12-04', '2026-12-06');
  const rounds = [abuDhabi, qatar];

  it('features the weekend under way', () => {
    expect(findFocusRound(rounds, Date.UTC(2026, 10, 28, 12), tz)).toMatchObject({ round: { id: qatar.id }, live: true });
  });

  it('otherwise the next weekend to start, whatever the list order', () => {
    expect(findFocusRound(rounds, Date.UTC(2026, 10, 20), tz)).toMatchObject({ round: { id: qatar.id }, live: false });
    // Qatar ends at 24:00 on the 29th local (21:00 UTC).
    expect(findFocusRound(rounds, Date.UTC(2026, 10, 29, 21), tz)).toMatchObject({ round: { id: abuDhabi.id }, live: false });
  });

  it('is null after the last weekend (season over) and skips unknown circuits', () => {
    expect(findFocusRound(rounds, Date.UTC(2026, 11, 6, 20), tz)).toBeNull();
    expect(findFocusRound([round(1, 'nowhere', '2026-12-10', '2026-12-12')], Date.UTC(2026, 11, 1), tz)).toBeNull();
  });
});
