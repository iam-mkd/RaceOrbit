import { describe, expect, it } from 'vitest';
import { F1_2027 } from './calendar2027';
import { F1_SEASONS } from './calendars';
import { CIRCUITS, findCircuit } from './circuits';

describe('2027 Formula 1 calendar', () => {
  it('has 24 rounds numbered 1..24 in date order with unique ids', () => {
    expect(F1_2027.map((r) => r.round)).toEqual(Array.from({ length: 24 }, (_, i) => i + 1));
    expect(new Set(F1_2027.map((r) => r.id)).size).toBe(24);
    const starts = F1_2027.map((r) => r.startDate);
    expect([...starts].sort()).toEqual(starts);
  });

  it.each(F1_2027.map((r) => [r.round, r] as const))('round %i: known F1 circuit, valid 2027 weekend', (_n, r) => {
    expect(findCircuit(r.circuitId)?.categories).toContain('formula1');
    expect(r.startDate).toMatch(/^2027-\d\d-\d\d$/);
    expect(r.endDate).toMatch(/^2027-\d\d-\d\d$/);
    expect((Date.parse(r.endDate) - Date.parse(r.startDate)) / 86_400_000).toBe(2);
    expect(r.name).toMatch(/Grand Prix$/);
  });

  it('opens in Bahrain and ends in Abu Dhabi', () => {
    expect(F1_2027[0]).toMatchObject({ circuitId: 'sakhir', startDate: '2027-03-12' });
    expect(F1_2027.at(-1)).toMatchObject({ circuitId: 'yas-marina', endDate: '2027-12-12' });
  });
});

describe('loaded seasons', () => {
  it('are in order, each with its own rounds', () => {
    expect(F1_SEASONS.map((s) => s.season)).toEqual([2026, 2027]);
    for (const s of F1_SEASONS) for (const r of s.rounds) expect(r.season).toBe(s.season);
  });

  it('every circuit marked Formula 1 hosts a round or had one dropped in some season', () => {
    const hosts = new Set(F1_SEASONS.flatMap((s) => [...s.rounds, ...s.dropped]).map((r) => r.circuitId));
    for (const c of CIRCUITS.filter((x) => x.categories.includes('formula1'))) expect(hosts).toContain(c.id);
  });
});
