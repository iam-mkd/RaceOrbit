import { describe, expect, it } from 'vitest';
import { F1_2026 } from '../data/calendar2026';
import type { RoundFocus } from '../domain/calendar';
import { freshnessLabel, latestFinishedRound } from './wallpaperView';

const focusOn = (round: number, live = false): RoundFocus => ({
  round: F1_2026[round - 1]!,
  live,
  startsAt: 0,
  endsAt: 1,
});

describe('latestFinishedRound', () => {
  it('is undefined before the first round has finished', () => {
    expect(latestFinishedRound(F1_2026, focusOn(1), null)).toBeUndefined();
  });

  it('is the round before the focus round', () => {
    expect(latestFinishedRound(F1_2026, focusOn(10), null)?.round).toBe(9);
  });

  it('is a round the standings already count, even while its weekend is open', () => {
    expect(latestFinishedRound(F1_2026, focusOn(10, true), { season: 2026, round: 10 })?.round).toBe(10);
  });

  it("ignores another season's standings", () => {
    expect(latestFinishedRound(F1_2026, focusOn(10, true), { season: 2025, round: 20 })?.round).toBe(9);
  });

  it('is the last round once the season is over', () => {
    expect(latestFinishedRound(F1_2026, null, null)).toBe(F1_2026.at(-1));
  });

  it('is undefined with no rounds', () => {
    expect(latestFinishedRound([], null, null)).toBeUndefined();
  });
});

describe('freshnessLabel', () => {
  const hhmm = (ms: number) => new Date(ms).toISOString().slice(11, 16);
  const at = (t: string) => Date.parse(`2026-12-02T${t}:00Z`);

  it('shows the newest fetch time', () => {
    expect(freshnessLabel([at('09:15'), undefined, at('10:42')], false, hhmm)).toBe('Updated 10:42');
  });

  it('says cached data is shown when offline', () => {
    expect(freshnessLabel([at('09:15')], true, hhmm)).toBe('Offline — showing cached');
  });

  it('without any data: loading, or offline with nothing saved', () => {
    expect(freshnessLabel([undefined], false, hhmm)).toBe('Loading…');
    expect(freshnessLabel([], true, hhmm)).toBe('Offline — no saved data yet');
  });
});
