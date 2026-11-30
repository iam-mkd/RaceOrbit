import type { Championship, RaceWeekend } from '../../domain/schedule';

/**
 * Source of race schedules. The prototype ships only DemoScheduleProvider;
 * real schedules will come from a licensed provider behind this interface
 * (no scraping of official schedules).
 */
export interface ScheduleProvider {
  readonly id: string;
  /** Shown next to everything this provider supplies, e.g. "DEMO". Null for licensed data. */
  readonly badge: string | null;
  readonly isDemo: boolean;
  championships(): readonly Championship[];
  /** Weekends with at least one session overlapping [fromMs, toMs), sorted by start. */
  weekendsBetween(fromMs: number, toMs: number): Promise<readonly RaceWeekend[]>;
}
