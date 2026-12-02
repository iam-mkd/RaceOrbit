import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { F1_2026, F1_2026_DROPPED } from '../data/calendar2026';
import { F1_SEASONS } from '../data/calendars';
import { startCalendarClock, useCalendar } from './calendarStore';

describe('calendar clock', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    useCalendar.setState({ seasons: [], focus: null, season: null, rounds: [] });
  });
  afterEach(() => vi.useRealTimers());

  it('Qatar live -> Abu Dhabi next -> live -> season over, changing the store only on boundaries', () => {
    let t = Date.UTC(2026, 10, 28, 12); // Sat 28 Nov 2026
    const stop = startCalendarClock([{ season: 2026, rounds: F1_2026, dropped: F1_2026_DROPPED }], useCalendar, () => t);
    expect(useCalendar.getState().focus).toMatchObject({ round: { round: 22 }, live: true });

    const listener = vi.fn();
    const unsub = useCalendar.subscribe(listener);
    vi.advanceTimersByTime(5000);
    expect(listener).not.toHaveBeenCalled();

    t = Date.UTC(2026, 10, 29, 21); // 24:00 in Lusail
    vi.advanceTimersByTime(1000);
    expect(useCalendar.getState().focus).toMatchObject({ round: { round: 23 }, live: false });

    t = Date.UTC(2026, 11, 3, 20); // 00:00 on 4 Dec in Abu Dhabi
    vi.advanceTimersByTime(1000);
    expect(useCalendar.getState().focus).toMatchObject({ round: { round: 23 }, live: true });

    t = Date.UTC(2026, 11, 6, 20); // 24:00 on 6 Dec
    vi.advanceTimersByTime(1000);
    expect(useCalendar.getState().focus).toBeNull();
    expect(listener).toHaveBeenCalledTimes(3);
    // Without a next calendar: season complete, final 2026 rounds still shown.
    expect(useCalendar.getState().season?.season).toBe(2026);
    expect(useCalendar.getState().rounds).toBe(F1_2026);

    unsub();
    stop();
  });

  it('rolls over after Abu Dhabi: 2027 countdown, 2026 results until the 2027 opener ends', () => {
    let t = Date.UTC(2026, 11, 7, 12); // Mon 7 Dec 2026
    const stop = startCalendarClock(F1_SEASONS, useCalendar, () => t);
    let s = useCalendar.getState();
    expect(s.focus).toMatchObject({ round: { season: 2027, round: 1, circuitId: 'sakhir' }, live: false });
    expect(s.season?.season).toBe(2027);
    expect(s.rounds[0]?.season).toBe(2026);

    t = Date.UTC(2027, 2, 13, 12); // 2027 opener under way
    vi.advanceTimersByTime(1000);
    expect(useCalendar.getState().rounds[0]?.season).toBe(2026);

    t = Date.UTC(2027, 2, 20, 12); // Bahrain over, Saudi Arabia under way
    vi.advanceTimersByTime(1000);
    s = useCalendar.getState();
    expect(s.focus).toMatchObject({ round: { season: 2027, round: 2 }, live: true });
    expect(s.rounds[0]?.season).toBe(2027);
    stop();
  });
});
