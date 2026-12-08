import { describe, expect, it } from 'vitest';
import { lineCrossing, parseRaceFixture, pitWindows, stopsOf, type RaceFixture } from './race';
import { leaderAfterLap, raceMoments } from './moments';
import { replayRange } from './replay';

const fixtures = import.meta.glob<{ default: unknown }>('../data/races/*-race.json', { eager: true });
const races = Object.entries(fixtures).map(([path, mod]) => [path.match(/(\d{4}-\d+)-race/)![1]!, parseRaceFixture(mod.default)] as const);
const race = (key: string): RaceFixture => races.find(([k]) => k === key)![1];

describe('raceMoments', () => {
  it('Qatar 2026: fastest lap, first pit cycle and the VSC restart', () => {
    const qatar = race('2026-22');
    const moments = raceMoments(qatar);
    expect(moments.find((m) => m.kind === 'fastest')).toMatchObject({ driver: 12, lap: 37 });
    expect(moments.filter((m) => m.kind === 'pit')).toHaveLength(1);
    expect(moments.filter((m) => m.kind === 'restart').map((m) => m.lap)).toEqual([12]);
  });

  it('chains periods that run into each other into one restart', () => {
    // Monaco R6: SC 60-65, SC 66-68, RED 68-71 (finish lap 78).
    expect(raceMoments(race('2026-6')).filter((m) => m.kind === 'restart').map((m) => m.lap)).toEqual([65, 71]);
    // Mexico R19: SC 44-45 then RED 45-47 -> one restart after the red flag.
    expect(raceMoments(race('2026-19')).filter((m) => m.kind === 'restart').map((m) => m.lap)).toContain(47);
    expect(raceMoments(race('2026-19')).filter((m) => m.kind === 'restart').map((m) => m.lap)).not.toContain(45);
  });

  it.each(races)('%s: bounded, sorted, finite and inside the replay', (_, r) => {
    const moments = raceMoments(r);
    const range = replayRange(r);
    expect(moments.length).toBeLessThanOrEqual(8);
    expect(moments.filter((m) => m.kind === 'lead').length).toBeLessThanOrEqual(3);
    expect(moments.filter((m) => m.kind === 'fastest')).toHaveLength(1);
    for (const m of moments) {
      expect(Number.isFinite(m.time)).toBe(true);
      expect(m.time).toBeGreaterThanOrEqual(range.start);
      expect(m.time).toBeLessThanOrEqual(range.end);
      expect(r.drivers.some((d) => d.number === m.driver)).toBe(true);
      expect(m.label).not.toBe('');
      if (m.kind === 'restart') expect(m.lap).toBeLessThan(r.totalLaps);
    }
    expect(moments.map((m) => m.time)).toEqual([...moments.map((m) => m.time)].sort((a, b) => a - b));
  });

  it.each(races)('%s: a lead change is never the old leader pitting', (_, r) => {
    for (const m of raceMoments(r).filter((m) => m.kind === 'lead')) {
      const old = leaderAfterLap(r, m.lap - 1)!;
      expect(m.driver).toBe(leaderAfterLap(r, m.lap));
      expect(m.driver).not.toBe(old);
      expect(stopsOf(r, old).some((s) => s.lap === m.lap)).toBe(false);
      expect(r.laps[old]?.pitOut.includes(m.lap)).toBe(false);
    }
  });

  it.each(races)('%s: the first pit stop is inside the first pit window', (_, r) => {
    const window = pitWindows(r).find((w) => w.stop === 1);
    for (const m of raceMoments(r).filter((m) => m.kind === 'pit')) {
      expect(m.lap).toBeGreaterThanOrEqual(window!.from);
      expect(m.lap).toBeLessThanOrEqual(window!.to);
    }
  });

  it('leaves out the pit moment when no stop inside the window has a line crossing', () => {
    const qatar = race('2026-22');
    const window = pitWindows(qatar).find((w) => w.stop === 1)!;
    const laps = structuredClone(qatar.laps);
    for (const d of qatar.drivers) {
      const stop = stopsOf(qatar, d.number)[0];
      if (stop && stop.lap >= window.from && stop.lap <= window.to) laps[d.number]!.starts.fill(null);
    }
    expect(raceMoments({ ...qatar, laps }).filter((m) => m.kind === 'pit')).toEqual([]);
  });

  it('leaderAfterLap is the first car across the line', () => {
    const qatar = race('2026-22');
    const leader = leaderAfterLap(qatar, 30)!;
    const t = lineCrossing(qatar, leader, 30)!;
    for (const d of qatar.drivers) {
      const other = lineCrossing(qatar, d.number, 30);
      if (other != null) expect(other).toBeGreaterThanOrEqual(t);
    }
  });
});
