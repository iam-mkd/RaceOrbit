import { CIRCUITS } from '../circuits';
import { CATEGORY_LABEL, type Circuit } from '../../domain/circuit';
import type { Championship, ChampionshipId, RaceWeekend, Session, SessionKind } from '../../domain/schedule';
import { sessionEndsAt } from '../../domain/schedule';
import type { ScheduleProvider } from './ScheduleProvider';

const DAY = 86_400_000;
const WEEK = 7 * DAY;
/** Monday 2026-01-05 00:00 UTC: week 0 of the invented calendar. */
export const DEMO_EPOCH = Date.UTC(2026, 0, 5);

interface SessionTemplate {
  kind: SessionKind;
  name: string;
  /** Days after the week's Monday. */
  day: number;
  /** Local (circuit solar) start hour. */
  localHour: number;
  durationMin: number;
}

const TEMPLATES: Record<ChampionshipId, readonly SessionTemplate[]> = {
  formula1: [
    { kind: 'practice', name: 'Practice', day: 4, localHour: 13.5, durationMin: 60 },
    { kind: 'qualifying', name: 'Qualifying', day: 5, localHour: 15, durationMin: 60 },
    { kind: 'race', name: 'Race', day: 6, localHour: 14, durationMin: 120 },
  ],
  motogp: [
    { kind: 'practice', name: 'Practice', day: 4, localHour: 14, durationMin: 45 },
    { kind: 'qualifying', name: 'Qualifying', day: 5, localHour: 15, durationMin: 30 },
    { kind: 'race', name: 'Race', day: 6, localHour: 14, durationMin: 45 },
  ],
};

const ROTATION: Record<ChampionshipId, readonly Circuit[]> = {
  formula1: CIRCUITS.filter((c) => c.categories.includes('formula1')),
  motogp: CIRCUITS.filter((c) => c.categories.includes('motogp')),
};

/** Local solar time to UTC, rounded to 15 minutes. */
function utcOffsetMs(localHour: number, lon: number): number {
  const utcHour = localHour - lon / 15;
  return Math.round(utcHour * 4) * 15 * 60_000;
}

/**
 * Invented calendar, labelled DEMO everywhere it is shown. It is generated,
 * not taken from any official schedule: one weekend per week, alternating
 * championships, rotating through the circuits that host each championship.
 * Deterministic, so the same time always yields the same schedule.
 */
export function demoWeekend(week: number): RaceWeekend {
  const championshipId: ChampionshipId = week % 2 === 0 ? 'formula1' : 'motogp';
  const index = Math.floor(week / 2);
  const rotation = ROTATION[championshipId];
  const circuit = rotation[index % rotation.length]!;
  const monday = DEMO_EPOCH + week * WEEK;
  const id = `demo-${week}`;
  const sessions: Session[] = TEMPLATES[championshipId].map((t) => ({
    id: `${id}-${t.kind}`,
    kind: t.kind,
    name: t.name,
    startsAt: monday + t.day * DAY + utcOffsetMs(t.localHour, circuit.lon),
    durationMin: t.durationMin,
  }));
  return {
    id,
    championshipId,
    circuitId: circuit.id,
    name: `Demo Round ${index + 1} · ${circuit.name}`,
    round: index + 1,
    sessions,
    isDemo: true,
  };
}

export class DemoScheduleProvider implements ScheduleProvider {
  readonly id = 'demo';
  readonly badge = 'DEMO';
  readonly isDemo = true;

  championships(): readonly Championship[] {
    return (['formula1', 'motogp'] as const).map((id) => ({ id, name: CATEGORY_LABEL[id] }));
  }

  async weekendsBetween(fromMs: number, toMs: number): Promise<readonly RaceWeekend[]> {
    // Sessions sit within days 3..7 of their week, so one week of slack each side is enough.
    const first = Math.max(0, Math.floor((fromMs - DEMO_EPOCH) / WEEK) - 1);
    const last = Math.floor((toMs - DEMO_EPOCH) / WEEK) + 1;
    const out: RaceWeekend[] = [];
    for (let week = first; week <= last; week++) {
      const w = demoWeekend(week);
      if (w.sessions.some((s) => s.startsAt < toMs && sessionEndsAt(s) > fromMs)) out.push(w);
    }
    return out;
  }
}

/** The provider the app uses. Swap for a licensed provider later. */
export const scheduleProvider: ScheduleProvider = new DemoScheduleProvider();
