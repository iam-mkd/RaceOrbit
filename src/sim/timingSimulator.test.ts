import { describe, expect, it } from 'vitest';
import { createTimingSimulation, FICTIONAL_DRIVERS, formatLap } from './timingSimulator';

const MIN = 60_000;

describe('demo timing simulator', () => {
  it('is deterministic per seed and differs between seeds', () => {
    const a = createTimingSimulation('s1', 'race', 120 * MIN).at(30 * MIN);
    expect(createTimingSimulation('s1', 'race', 120 * MIN).at(30 * MIN)).toEqual(a);
    expect(createTimingSimulation('s2', 'race', 120 * MIN).at(30 * MIN)).not.toEqual(a);
  });

  it('starts with no times and every driver listed', () => {
    const rows = createTimingSimulation('s', 'practice', 60 * MIN).at(0);
    expect(rows).toHaveLength(FICTIONAL_DRIVERS.length);
    expect(rows.every((r) => r.laps === 0 && r.bestLapMs === null && r.gap === 'No time')).toBe(true);
  });

  it('race order: more laps first, gaps grow down the order', () => {
    const rows = createTimingSimulation('race-seed', 'race', 120 * MIN).at(60 * MIN);
    expect(rows[0]!.gap).toBe('Leader');
    for (let i = 1; i < rows.length; i++) expect(rows[i]!.laps).toBeLessThanOrEqual(rows[i - 1]!.laps);
    const numeric = rows.slice(1).filter((r) => r.laps === rows[0]!.laps).map((r) => parseFloat(r.gap));
    expect(numeric.every((g) => g > 0)).toBe(true);
    expect([...numeric].sort((x, y) => x - y)).toEqual(numeric);
  });

  it('practice order: best lap ascending', () => {
    const rows = createTimingSimulation('p', 'qualifying', 60 * MIN).at(40 * MIN);
    const best = rows.map((r) => r.bestLapMs!);
    expect([...best].sort((x, y) => x - y)).toEqual(best);
  });

  it('laps never decrease over time and freeze after the end', () => {
    const sim = createTimingSimulation('mono', 'race', 45 * MIN);
    let prev = new Map<string, number>();
    for (let t = 0; t <= 45 * MIN; t += 3 * MIN) {
      const now = new Map(sim.at(t).map((r) => [r.code, r.laps]));
      for (const [code, laps] of prev) expect(now.get(code)!).toBeGreaterThanOrEqual(laps);
      prev = now;
    }
    expect(sim.at(Infinity)).toEqual(sim.at(45 * MIN));
  });

  it('formats lap times', () => {
    expect(formatLap(83_456)).toBe('1:23.456');
    expect(formatLap(65_007)).toBe('1:05.007');
  });
});
