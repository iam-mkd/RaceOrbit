import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { F1_2026 } from '../data/calendar2026';
import { startCalendarClock, useCalendar } from './calendarStore';

describe('calendar clock', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    useCalendar.setState({ rounds: [], focus: null });
  });
  afterEach(() => vi.useRealTimers());

  it('Qatar live -> Abu Dhabi next -> live -> season over, changing the store only on boundaries', () => {
    let t = Date.UTC(2026, 10, 28, 12); // Sat 28 Nov 2026
    const stop = startCalendarClock(F1_2026, useCalendar, () => t);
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

    unsub();
    stop();
  });
});
