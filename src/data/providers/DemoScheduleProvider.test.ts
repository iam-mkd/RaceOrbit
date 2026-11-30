import { describe, expect, it } from 'vitest';
import { CIRCUITS } from '../circuits';
import { sessionEndsAt } from '../../domain/schedule';
import { DEMO_EPOCH, DemoScheduleProvider, demoWeekend } from './DemoScheduleProvider';

const DAY = 86_400_000;
const provider = new DemoScheduleProvider();

describe('DemoScheduleProvider', () => {
  it('is labelled DEMO and marks every weekend as demo', async () => {
    expect(provider.isDemo).toBe(true);
    expect(provider.badge).toBe('DEMO');
    const weekends = await provider.weekendsBetween(DEMO_EPOCH, DEMO_EPOCH + 120 * DAY);
    expect(weekends.length).toBeGreaterThan(10);
    for (const w of weekends) {
      expect(w.isDemo).toBe(true);
      expect(w.name.startsWith('Demo Round')).toBe(true);
    }
  });

  it('uses plain-text championship names', () => {
    expect(provider.championships().map((c) => c.name)).toEqual(['Formula 1', 'MotoGP']);
  });

  it('only uses circuits that host the championship', () => {
    for (let week = 0; week < 60; week++) {
      const w = demoWeekend(week);
      const circuit = CIRCUITS.find((c) => c.id === w.circuitId);
      expect(circuit?.categories).toContain(w.championshipId);
    }
  });

  it('is deterministic and has sorted, unique, non-overlapping sessions', () => {
    const ids = new Set<string>();
    for (let week = 0; week < 60; week++) {
      const w = demoWeekend(week);
      expect(demoWeekend(week)).toEqual(w);
      w.sessions.forEach((s, i) => {
        expect(ids.has(s.id)).toBe(false);
        ids.add(s.id);
        if (i > 0) expect(s.startsAt).toBeGreaterThanOrEqual(sessionEndsAt(w.sessions[i - 1]!));
      });
    }
  });

  it('starts sessions at local afternoon (UTC shifted by longitude)', () => {
    for (let week = 0; week < 22; week++) {
      const w = demoWeekend(week);
      const lon = CIRCUITS.find((c) => c.id === w.circuitId)!.lon;
      for (const s of w.sessions) {
        const localHour = (((s.startsAt / 3_600_000 + lon / 15) % 24) + 24) % 24;
        expect(localHour).toBeGreaterThanOrEqual(13);
        expect(localHour).toBeLessThanOrEqual(15.5);
      }
    }
  });

  it('returns exactly the weekends overlapping the range', async () => {
    const from = Date.UTC(2026, 10, 27, 12);
    const to = from + 21 * DAY;
    const weekends = await provider.weekendsBetween(from, to);
    expect(weekends.length).toBeGreaterThanOrEqual(3);
    for (const w of weekends) expect(w.sessions.some((s) => s.startsAt < to && sessionEndsAt(s) > from)).toBe(true);
    for (let week = 0; week < 100; week++) {
      const w = demoWeekend(week);
      const overlaps = w.sessions.some((s) => s.startsAt < to && sessionEndsAt(s) > from);
      expect(weekends.some((x) => x.id === w.id)).toBe(overlaps);
    }
  });

  it('has nothing before the demo epoch', async () => {
    expect(await provider.weekendsBetween(DEMO_EPOCH - 60 * DAY, DEMO_EPOCH)).toEqual([]);
  });
});
