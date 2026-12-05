import { describe, expect, it } from 'vitest';
import raw from '../data/races/2026-22-race.json';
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
    laps: { '1': { times: [90, 89, 89.5, 89.2], pitOut: [], deleted: [] }, '2': { times: [91, 90, null, 89.9], pitOut: [], deleted: [] } },
  };

  it('reports insufficient comparable laps', () => {
    expect(pairedGap(tiny, 1, 2, 'comparable')).toEqual({ median: null, laps: 2, excluded: 1 });
  });

  it('rejects an unknown schema', () => {
    expect(() => parseRaceFixture({ ...qatar, schemaVersion: 1 })).toThrow();
    expect(() => parseRaceFixture({ ...qatar, laps: undefined })).toThrow();
  });
});
