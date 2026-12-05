import { describe, expect, it } from 'vitest';
import raw from '../data/races/2026-22-race.json';
import mexicoRaw from '../data/races/2026-19-race.json';
import {
  compoundChange,
  fastestLap,
  filteredLaps,
  formatLapTime,
  lapExclusion,
  paceTable,
  pairedGap,
  parseRaceFixture,
  pitWindows,
  raceTimeline,
  resultLabel,
  stopGaps,
  stopsOf,
  type RaceFixture,
} from './race';

// Checked against the OpenF1 session_result / laps / pit records for session 11428 (2026 Qatar GP race).
const qatar = parseRaceFixture(raw);

describe('Qatar 2026 race fixture', () => {
  it('classifies the full field with retirements last', () => {
    expect(qatar.classification).toHaveLength(22);
    expect(qatar.classification[0]).toMatchObject({ number: 12, position: 1, laps: 57 });
    expect(resultLabel(qatar.classification[0]!)).toBe('1:23:58.209');
    expect(resultLabel(qatar.classification[1]!)).toBe('+31.476 s');
    expect(resultLabel(qatar.classification[8]!)).toBe('+1 lap');
    expect(qatar.classification.slice(-3).map((r) => [r.number, r.status, r.laps])).toEqual([
      [14, 'dnf', 34],
      [18, 'dnf', 25],
      [41, 'dnf', 12],
    ]);
    expect(resultLabel(qatar.classification[21]!)).toBe('DNF · 12 laps');
  });

  it('finds the fastest lap', () => {
    expect(fastestLap(qatar)).toEqual({ number: 12, lap: 37, time: 85.407 });
    expect(formatLapTime(85.407)).toBe('1:25.407');
  });

  it('reads the stops and compound changes', () => {
    const stops = stopsOf(qatar, 12);
    expect(stops.map((s) => [s.lap, s.stationary, s.lane])).toEqual([
      [11, 4.2, 34.214],
      [35, 2.3, 27.95],
    ]);
    expect(stops.map((s) => compoundChange(qatar, s))).toEqual([
      { from: 'MEDIUM', to: 'HARD' },
      { from: 'HARD', to: 'HARD' },
    ]);
  });

  it('excludes opening, pit and neutralised laps from comparable pace', () => {
    expect(qatar.neutralised).toEqual([{ kind: 'VSC', startLap: 11, endLap: 12 }]);
    expect(lapExclusion(qatar, 12, 1)).toBe('opening lap');
    expect(lapExclusion(qatar, 12, 11)).toBe('pit lap');
    expect(lapExclusion(qatar, 44, 12)).toBe('neutralised');
    expect(lapExclusion(qatar, 12, 20)).toBeNull();
    expect(lapExclusion(qatar, 41, 30)).toBe('no time');
    // Race control deleted car 6's laps 19, 22 and 28 (track limits): raw times stay for "all laps".
    expect(qatar.laps['6']?.deleted).toEqual([19, 22, 28]);
    expect(lapExclusion(qatar, 6, 19)).toBe('deleted');
    expect(filteredLaps(qatar, 6, 'green')[18]).toBeNull();
    expect(filteredLaps(qatar, 6, 'all')[18]).toBe(88.157);
    const comparable = filteredLaps(qatar, 12, 'comparable');
    expect(comparable).toHaveLength(57);
    expect(comparable[0]).toBeNull();
    expect(filteredLaps(qatar, 12, 'all')[0]).not.toBeNull();
  });

  it('compares two drivers on laps both have', () => {
    const gap = pairedGap(qatar, 12, 63, 'comparable');
    expect(gap.laps).toBe(50); // Russell's lap 52 was deleted
    expect(gap.median).toBeCloseTo(-0.529, 3);
    expect(gap.laps + gap.excluded).toBe(57);
  });

  it('ranks every driver by fastest lap', () => {
    const table = paceTable(qatar);
    expect(table).toHaveLength(22);
    expect(table[0]?.number).toBe(12);
    expect(table.find((r) => r.number === 63)?.fastest?.lap).not.toBe(52);
  });

  it('builds the timeline in lap order', () => {
    const laps = raceTimeline(qatar).map((e) => e.lap);
    expect(laps).toEqual([...laps].sort((a, b) => a - b));
    expect(raceTimeline(qatar).at(-1)?.text).toMatch(/chequered flag/);
  });

  it('reports observed stop windows', () => {
    const windows = pitWindows(qatar);
    const first = windows[0]!;
    expect(first.stop).toBe(1);
    expect(first.from).toBeLessThanOrEqual(first.to);
  });
});

describe('small samples', () => {
  const tiny: RaceFixture = {
    ...qatar,
    totalLaps: 4,
    neutralised: [],
    pits: [],
    laps: { '1': { times: [90, 89, 89.5, 89.2], starts: [], sectors: [], pitOut: [], deleted: [] }, '2': { times: [91, 90, null, 89.9], starts: [], sectors: [], pitOut: [], deleted: [] } },
  };

  it('reports insufficient comparable laps', () => {
    expect(pairedGap(tiny, 1, 2, 'comparable')).toEqual({ median: null, laps: 2, excluded: 1 });
  });

  it('rejects an unknown schema', () => {
    expect(() => parseRaceFixture({ ...qatar, schemaVersion: 1 })).toThrow();
    expect(() => parseRaceFixture({ ...qatar, laps: undefined })).toThrow();
  });
});

describe('stopGaps', () => {
  // Car 2 runs between 1 (2 s ahead) and 3 (3 s behind), pits at the end of lap 2 and loses 20 s.
  const lapsFrom = (offset: number, times: number[]) => ({
    times,
    starts: times.map((_, i) => offset + times.slice(0, i).reduce((a, b) => a + b, 0)),
    sectors: [],
    pitOut: [],
    deleted: [],
  });
  const base: RaceFixture = {
    ...qatar,
    totalLaps: 5,
    neutralised: [],
    drivers: qatar.drivers.slice(0, 3).map((d, i) => ({ ...d, number: i + 1 })),
    laps: {
      '1': lapsFrom(0, [90, 90, 90, 90, 90]),
      '2': lapsFrom(2, [90, 100, 100, 90, 90]),
      '3': lapsFrom(5, [90, 90, 90, 90, 90]),
    },
    pits: [{ number: 2, lap: 2, stationary: 2.5, lane: 20 }],
  };
  const stop = base.pits[0]!;

  it('measures the cars ahead and behind before and after the stop', () => {
    expect(stopGaps(base, stop)).toEqual({
      beforeLap: 1,
      afterLap: 4,
      rows: [
        { opponent: 1, side: 'ahead', before: 2, after: 22 },
        { opponent: 3, side: 'behind', before: -3, after: 17 },
      ],
    });
  });

  it('flags an opponent that also pitted, a neutralised window, and a missing start', () => {
    const both = { ...base, pits: [...base.pits, { number: 3, lap: 3, stationary: null, lane: null }] };
    expect(stopGaps(both, stop)?.rows[1]).toMatchObject({ opponent: 3, note: 'opponent pitted' });
    const vsc = { ...base, neutralised: [{ kind: 'VSC' as const, startLap: 3, endLap: 3 }] };
    expect(stopGaps(vsc, stop)?.rows[0]).toMatchObject({ note: 'neutralised' });
    expect(stopGaps(base, { ...stop, lap: 1 })).toBeNull();
  });
});

// Checked against OpenF1 session 11404 and cross-checked with Jolpica (top 10, gaps, retirements, fastest lap).
describe('Mexico City 2026 race fixture (red flag)', () => {
  const mexico = parseRaceFixture(mexicoRaw);

  it('classifies the field and its retirements', () => {
    expect(mexico.classification.slice(0, 3).map((r) => [r.number, resultLabel(r)])).toEqual([
      [3, '2:20:28.772'],
      [44, '+0.799 s'],
      [12, '+4.006 s'],
    ]);
    expect(mexico.classification.filter((r) => r.status === 'dnf')).toHaveLength(5);
  });

  it('reads the 2026-format red flag between two safety cars', () => {
    expect(mexico.neutralised).toEqual([
      { kind: 'VSC', startLap: 7, endLap: 8 },
      { kind: 'SC', startLap: 44, endLap: 45 },
      { kind: 'RED', startLap: 45, endLap: 47 },
      { kind: 'SC', startLap: 59, endLap: 62 },
    ]);
  });

  it('finds the fastest lap', () => {
    expect(fastestLap(mexico)).toEqual({ number: 44, lap: 50, time: 79.268 });
  });
});
