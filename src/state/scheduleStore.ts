import { create } from 'zustand';
import type { ScheduleProvider } from '../data/providers/ScheduleProvider';
import { findFocusSession, findLastFinished, type RaceWeekend, type SessionRef } from '../domain/schedule';

const DAY = 86_400_000;
const LOOK_BACK = 7 * DAY;
const LOOK_AHEAD = 35 * DAY;

export interface ScheduleState {
  weekends: readonly RaceWeekend[];
  /** Live session, or the next one to start. */
  focus: (SessionRef & { live: boolean }) | null;
  /** Most recently finished session. */
  last: SessionRef | null;
}

export const useSchedule = create<ScheduleState>()(() => ({ weekends: [], focus: null, last: null }));

type Store = Pick<typeof useSchedule, 'getState' | 'setState'>;

function sameFocus(a: ScheduleState['focus'], b: ScheduleState['focus']): boolean {
  return a?.session.id === b?.session.id && a?.live === b?.live;
}

/**
 * Loads weekends from `provider` and re-evaluates the live/next session once a
 * second. The store changes only when the focus or last session changes, so
 * React re-renders on session boundaries, not every tick. Returns a stop function.
 */
export function startScheduleClock(
  provider: ScheduleProvider,
  store: Store = useSchedule,
  now: () => number = Date.now,
): () => void {
  let loadedUntil = -Infinity;
  let loading = false;
  let stopped = false;

  const evaluate = () => {
    const t = now();
    const { weekends, focus, last } = store.getState();
    const nextFocus = findFocusSession(weekends, t);
    const nextLast = findLastFinished(weekends, t);
    if (!sameFocus(focus, nextFocus) || last?.session.id !== nextLast?.session.id) {
      store.setState({ focus: nextFocus, last: nextLast });
    }
    if (!loading && t > loadedUntil - LOOK_BACK) void load(t);
  };

  const load = async (t: number) => {
    loading = true;
    try {
      const weekends = await provider.weekendsBetween(t - LOOK_BACK, t + LOOK_AHEAD);
      if (stopped) return;
      loadedUntil = t + LOOK_AHEAD;
      store.setState({ weekends });
    } catch (e) {
      console.error('Schedule load failed; retrying in 60 s', e);
      loadedUntil = t + LOOK_BACK + 60_000;
    } finally {
      loading = false;
    }
    if (!stopped) evaluate();
  };

  evaluate();
  const timer = setInterval(evaluate, 1000);
  return () => {
    stopped = true;
    clearInterval(timer);
  };
}
