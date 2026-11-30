import { describe, expect, it } from 'vitest';
import { F1_2026, F1_2026_DROPPED } from './calendar2026';
import { CIRCUITS, findCircuit } from './circuits';

describe('2026 Formula 1 calendar', () => {
  it('has 23 rounds numbered 1..23 in date order with unique ids', () => {
    expect(F1_2026.map((r) => r.round)).toEqual(Array.from({ length: 23 }, (_, i) => i + 1));
    expect(new Set(F1_2026.map((r) => r.id)).size).toBe(23);
    const starts = F1_2026.map((r) => r.startDate);
    expect([...starts].sort()).toEqual(starts);
  });

  it.each(F1_2026.map((r) => [r.round, r] as const))('round %i: known F1 circuit, valid 2026 weekend', (_n, r) => {
    const c = findCircuit(r.circuitId);
    expect(c?.categories).toContain('formula1');
    expect(r.startDate).toMatch(/^2026-\d\d-\d\d$/);
    expect(r.endDate).toMatch(/^2026-\d\d-\d\d$/);
    const days = (Date.parse(r.endDate) - Date.parse(r.startDate)) / 86_400_000;
    expect(days).toBe(2); // every 2026 weekend spans three days
    expect(r.name).toMatch(/Grand Prix$/);
  });

  it('lists the dropped venues, which hold no round', () => {
    expect(F1_2026_DROPPED.map((d) => [d.circuitId, d.status])).toEqual([
      ['sakhir', 'relocated'],
      ['jeddah', 'cancelled'],
    ]);
    for (const d of F1_2026_DROPPED) {
      expect(findCircuit(d.circuitId)).toBeDefined();
      expect(F1_2026.some((r) => r.circuitId === d.circuitId)).toBe(false);
    }
  });

  it('every circuit marked Formula 1 hosts a 2026 round or had one dropped', () => {
    const hosts = new Set([...F1_2026, ...F1_2026_DROPPED].map((r) => r.circuitId));
    for (const c of CIRCUITS.filter((x) => x.categories.includes('formula1'))) expect(hosts).toContain(c.id);
  });

  it('records the in-season changes', () => {
    expect(F1_2026.find((r) => r.round === 16)).toMatchObject({ name: 'Bahrain Grand Prix', circuitId: 'sepang' });
    expect(F1_2026.some((r) => /Saudi/.test(r.name))).toBe(false);
    expect(F1_2026.at(-1)).toMatchObject({ circuitId: 'yas-marina', startDate: '2026-12-04', endDate: '2026-12-06' });
  });
});
