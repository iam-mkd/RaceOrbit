import type { CircuitCategory } from './circuit';

/** Championship ids match circuit categories. Plain-text names only (no logos or marks). */
export type ChampionshipId = CircuitCategory;

export interface Championship {
  id: ChampionshipId;
  name: string;
}

export type SessionKind = 'practice' | 'qualifying' | 'race';

export interface Session {
  /** Unique across all weekends. */
  id: string;
  kind: SessionKind;
  name: string;
  /** UTC epoch milliseconds. */
  startsAt: number;
  durationMin: number;
}

export interface RaceWeekend {
  id: string;
  championshipId: ChampionshipId;
  circuitId: string;
  name: string;
  round: number;
  /** Sorted by start time. */
  sessions: readonly Session[];
  /** True for invented data that must be labelled DEMO in the UI. */
  isDemo: boolean;
}

export interface SessionRef {
  weekend: RaceWeekend;
  session: Session;
}

export type SessionState = 'upcoming' | 'live' | 'finished';

export function sessionEndsAt(s: Session): number {
  return s.startsAt + s.durationMin * 60_000;
}

export function sessionState(s: Session, now: number): SessionState {
  if (now < s.startsAt) return 'upcoming';
  return now < sessionEndsAt(s) ? 'live' : 'finished';
}

function allSessions(weekends: readonly RaceWeekend[]): SessionRef[] {
  return weekends.flatMap((weekend) => weekend.sessions.map((session) => ({ weekend, session })));
}

/**
 * The session to feature: a live one (the earliest started, if several overlap),
 * otherwise the next one to start. Null if there is none in `weekends`.
 */
export function findFocusSession(
  weekends: readonly RaceWeekend[],
  now: number,
): (SessionRef & { live: boolean }) | null {
  let live: SessionRef | null = null;
  let next: SessionRef | null = null;
  for (const ref of allSessions(weekends)) {
    const state = sessionState(ref.session, now);
    if (state === 'live' && (!live || ref.session.startsAt < live.session.startsAt)) live = ref;
    if (state === 'upcoming' && (!next || ref.session.startsAt < next.session.startsAt)) next = ref;
  }
  if (live) return { ...live, live: true };
  return next ? { ...next, live: false } : null;
}

/** The session that finished most recently, or null. */
export function findLastFinished(weekends: readonly RaceWeekend[], now: number): SessionRef | null {
  let last: SessionRef | null = null;
  for (const ref of allSessions(weekends)) {
    if (sessionState(ref.session, now) !== 'finished') continue;
    if (!last || sessionEndsAt(ref.session) > sessionEndsAt(last.session)) last = ref;
  }
  return last;
}
