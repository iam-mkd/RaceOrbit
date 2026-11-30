import { describe, expect, it } from 'vitest';
import { findFocusSession, findLastFinished, sessionState, type RaceWeekend, type Session } from './schedule';

const H = 3_600_000;
const s = (id: string, startsAt: number, durationMin = 60): Session => ({
  id,
  kind: 'practice',
  name: id,
  startsAt,
  durationMin,
});
const weekend = (id: string, sessions: Session[]): RaceWeekend => ({
  id,
  championshipId: 'formula1',
  circuitId: 'monza',
  name: id,
  round: 1,
  sessions,
  isDemo: true,
});

const weekends = [weekend('a', [s('a1', 0), s('a2', 10 * H)]), weekend('b', [s('b1', 5 * H, 600)])];

describe('schedule queries', () => {
  it('session state boundaries: start is live, end is finished', () => {
    expect(sessionState(s('x', 100), 99)).toBe('upcoming');
    expect(sessionState(s('x', 100), 100)).toBe('live');
    expect(sessionState(s('x', 100), 100 + H - 1)).toBe('live');
    expect(sessionState(s('x', 100), 100 + H)).toBe('finished');
  });

  it('focus is the next session when nothing is live', () => {
    const f = findFocusSession(weekends, -1);
    expect(f?.session.id).toBe('a1');
    expect(f?.live).toBe(false);
  });

  it('a live session beats an earlier-starting upcoming one; overlaps pick the earliest start', () => {
    expect(findFocusSession(weekends, 30 * 60_000)).toMatchObject({ session: { id: 'a1' }, live: true });
    // b1 (5h..15h) is live and a2 (10h) starts during it: b1 stays the focus.
    expect(findFocusSession(weekends, 10.5 * H)).toMatchObject({ session: { id: 'b1' }, live: true });
    expect(findFocusSession(weekends, 2 * H)).toMatchObject({ session: { id: 'b1' }, live: false });
  });

  it('returns null after the last session', () => {
    expect(findFocusSession(weekends, 100 * H)).toBeNull();
    expect(findFocusSession([], 0)).toBeNull();
  });

  it('last finished is the one that ended most recently', () => {
    expect(findLastFinished(weekends, 0)).toBeNull();
    expect(findLastFinished(weekends, 2 * H)?.session.id).toBe('a1');
    expect(findLastFinished(weekends, 100 * H)?.session.id).toBe('b1');
  });
});
