/**
 * A completed race session as stored in a local fixture, and the metrics derived from it.
 * Pure: no DOM, no fetching. Definitions follow docs/SUITE-MILESTONES.md.
 */

export type Compound = 'SOFT' | 'MEDIUM' | 'HARD' | 'INTERMEDIATE' | 'WET' | 'UNKNOWN';
export type FinishStatus = 'finished' | 'dnf' | 'dns' | 'dsq';
export type LapFilter = 'comparable' | 'green' | 'all';
export type LapExclusion = 'no time' | 'deleted' | 'opening lap' | 'pit lap' | 'neutralised';

export interface RaceDriver {
  number: number;
  code: string;
  name: string;
  team: string;
  colour: string;
}

export interface ClassifiedRow {
  number: number;
  position: number | null;
  status: FinishStatus;
  laps: number;
  /** Race time in seconds (classified finishers). */
  duration: number | null;
  /** Seconds behind the winner, or a lapped label such as "+1 LAP". */
  gap: number | string | null;
  points: number;
}

export interface Stint {
  number: number;
  stint: number;
  lapStart: number;
  lapEnd: number;
  compound: string;
  tyreAge: number | null;
}

export interface PitStop {
  number: number;
  /** Lap on which the car entered the pit lane. */
  lap: number;
  stationary: number | null;
  lane: number | null;
}

export interface Neutralised {
  kind: 'SC' | 'VSC' | 'RED';
  startLap: number;
  endLap: number;
}

export interface RaceFixture {
  schemaVersion: 2;
  provider: string;
  providerSessionKey: number;
  season: number;
  round: number;
  session: 'race';
  startsAt: string;
  fetchedAt: string;
  totalLaps: number;
  drivers: RaceDriver[];
  classification: ClassifiedRow[];
  /** Driver number -> starting position. Empty when the grid is not published. */
  grid: Record<string, number>;
  /**
   * Driver number -> raw lap times (index 0 = lap 1, null = no time), pit-out laps and laps whose
   * time race control deleted (e.g. track limits). Deleted times stay for the all-laps view.
   */
  laps: Record<string, { times: (number | null)[]; pitOut: number[]; deleted: number[] }>;
  stints: Stint[];
  pits: PitStop[];
  neutralised: Neutralised[];
}

/** Throws on a fixture this build cannot read. */
export function parseRaceFixture(raw: unknown): RaceFixture {
  const f = raw as Partial<RaceFixture> | null;
  const laps = f?.laps;
  if (
    !f ||
    f.schemaVersion !== 2 ||
    f.session !== 'race' ||
    !Array.isArray(f.drivers) ||
    !Array.isArray(f.classification) ||
    !Array.isArray(f.stints) ||
    !Array.isArray(f.pits) ||
    !Array.isArray(f.neutralised) ||
    !laps ||
    typeof laps !== 'object' ||
    !Object.values(laps).every((l) => Array.isArray(l?.times) && Array.isArray(l.pitOut) && Array.isArray(l.deleted))
  ) {
    throw new Error('Unsupported race data');
  }
  return f as RaceFixture;
}

export const COMPOUND_LABEL: Record<string, string> = {
  SOFT: 'Soft',
  MEDIUM: 'Medium',
  HARD: 'Hard',
  INTERMEDIATE: 'Intermediate',
  WET: 'Wet',
  UNKNOWN: 'Unknown',
};

export function formatLapTime(seconds: number | null | undefined): string {
  if (seconds == null || !Number.isFinite(seconds)) return '—';
  const m = Math.floor(seconds / 60);
  return `${m}:${(seconds - m * 60).toFixed(3).padStart(6, '0')}`;
}

export function formatRaceTime(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const rest = seconds - h * 3600;
  const m = Math.floor(rest / 60);
  return `${h}:${String(m).padStart(2, '0')}:${(rest - m * 60).toFixed(3).padStart(6, '0')}`;
}

/** The result column: winner's time, gap, lapped label, or the retirement state. */
export function resultLabel(row: ClassifiedRow): string {
  if (row.status === 'dsq') return 'DSQ';
  if (row.status === 'dns') return 'DNS';
  if (row.status === 'dnf') return `DNF · ${row.laps} laps`;
  if (row.gap === 0 && row.duration != null) return formatRaceTime(row.duration);
  if (typeof row.gap === 'number') return `+${row.gap.toFixed(3)} s`;
  return row.gap ? row.gap.replace(/LAPS?$/, (s) => s.toLowerCase()) : '—';
}

export function driverMap(race: RaceFixture): Map<number, RaceDriver> {
  return new Map(race.drivers.map((d) => [d.number, d]));
}

export function isNeutralised(race: RaceFixture, lap: number): boolean {
  return race.neutralised.some((n) => lap >= n.startLap && lap <= n.endLap);
}

/** Why a lap is left out of comparable pace, or null when it counts. */
export function lapExclusion(race: RaceFixture, driver: number, lap: number): LapExclusion | null {
  const own = race.laps[driver];
  if (own?.times[lap - 1] == null) return 'no time';
  if (own.deleted.includes(lap)) return 'deleted';
  if (lap === 1) return 'opening lap';
  if (own.pitOut.includes(lap) || race.pits.some((p) => p.number === driver && p.lap === lap)) return 'pit lap';
  if (isNeutralised(race, lap)) return 'neutralised';
  return null;
}

/** Lap time when it passes the filter, else null. Index 0 = lap 1, over the full race distance. */
export function filteredLaps(race: RaceFixture, driver: number, filter: LapFilter): (number | null)[] {
  return Array.from({ length: race.totalLaps }, (_, i) => {
    const lap = i + 1;
    const time = race.laps[driver]?.times[i] ?? null;
    if (time == null) return null;
    if (filter === 'all') return time;
    if (filter === 'green') return isNeutralised(race, lap) || isDeleted(race, driver, lap) ? null : time;
    return lapExclusion(race, driver, lap) ? null : time;
  });
}

export function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const s = [...values].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}

export interface FastestLap {
  number: number;
  lap: number;
  time: number;
}

const isDeleted = (race: RaceFixture, driver: number, lap: number) => race.laps[driver]?.deleted.includes(lap) ?? false;

/** A driver's quickest valid lap: timed and not deleted by race control. */
export function fastestLapOf(race: RaceFixture, driver: number): FastestLap | null {
  let best: FastestLap | null = null;
  race.laps[driver]?.times.forEach((t, i) => {
    if (t != null && !isDeleted(race, driver, i + 1) && (!best || t < best.time)) best = { number: driver, lap: i + 1, time: t };
  });
  return best;
}

/** Quickest single valid lap of the race. */
export function fastestLap(race: RaceFixture): FastestLap | null {
  return race.drivers.reduce<FastestLap | null>((best, d) => {
    const own = fastestLapOf(race, d.number);
    return own && (!best || own.time < best.time) ? own : best;
  }, null);
}

export interface PaceRow {
  number: number;
  fastest: FastestLap | null;
  /** Median of the driver's comparable laps. */
  medianPace: number | null;
  comparableLaps: number;
}

/** All drivers, ordered by fastest lap (drivers without a time last). */
export function paceTable(race: RaceFixture): PaceRow[] {
  return race.drivers
    .map((d) => {
      const comparable = filteredLaps(race, d.number, 'comparable').filter((t): t is number => t != null);
      return { number: d.number, fastest: fastestLapOf(race, d.number), medianPace: median(comparable), comparableLaps: comparable.length };
    })
    .sort((a, b) => (a.fastest?.time ?? Infinity) - (b.fastest?.time ?? Infinity));
}

export const MIN_PAIRED_LAPS = 5;

export interface PairedGap {
  /** Median of driver A minus driver B over laps both have under the filter; null when too few. */
  median: number | null;
  laps: number;
  excluded: number;
}

export function pairedGap(race: RaceFixture, a: number, b: number, filter: LapFilter): PairedGap {
  const la = filteredLaps(race, a, filter);
  const lb = filteredLaps(race, b, filter);
  const diffs: number[] = [];
  let bothRan = 0;
  for (let i = 0; i < race.totalLaps; i++) {
    if (race.laps[a]?.times[i] != null && race.laps[b]?.times[i] != null) bothRan++;
    const x = la[i];
    const y = lb[i];
    if (x != null && y != null) diffs.push(x - y);
  }
  return { median: diffs.length < MIN_PAIRED_LAPS ? null : median(diffs), laps: diffs.length, excluded: bothRan - diffs.length };
}

export function stintsOf(race: RaceFixture, driver: number): Stint[] {
  return race.stints.filter((s) => s.number === driver).sort((a, b) => a.stint - b.stint);
}

export function stopsOf(race: RaceFixture, driver: number): PitStop[] {
  return race.pits.filter((p) => p.number === driver).sort((a, b) => a.lap - b.lap);
}

/** Compounds either side of a stop, from the stints that end on / start after its lap. */
export function compoundChange(race: RaceFixture, stop: PitStop): { from: string; to: string } {
  const stints = stintsOf(race, stop.number);
  const before = [...stints].reverse().find((s) => s.lapStart <= stop.lap);
  const after = stints.find((s) => s.lapStart > stop.lap);
  return { from: before?.compound ?? 'UNKNOWN', to: after?.compound ?? 'UNKNOWN' };
}

export interface PitWindow {
  /** 1 = each driver's first stop, 2 = second, ... */
  stop: number;
  /** Middle half of the laps on which that stop was made (nearest-rank quartiles). */
  from: number;
  to: number;
  drivers: number;
}

/** Observed window of each round of stops made by at least `min` drivers. */
export function pitWindows(race: RaceFixture, min = 3): PitWindow[] {
  const byRound: number[][] = [];
  for (const d of race.drivers) {
    stopsOf(race, d.number).forEach((s, i) => (byRound[i] ??= []).push(s.lap));
  }
  const rank = (sorted: number[], q: number) => sorted[Math.max(0, Math.ceil(q * sorted.length) - 1)]!;
  return byRound
    .map((laps, i) => {
      const s = [...laps].sort((a, b) => a - b);
      return { stop: i + 1, from: rank(s, 0.25), to: rank(s, 0.75), drivers: s.length };
    })
    .filter((w) => w.drivers >= min);
}

export interface TimelineEvent {
  lap: number;
  text: string;
  view?: 'pace' | 'strategy';
}

export function raceTimeline(race: RaceFixture): TimelineEvent[] {
  const name = (n: number) => driverMap(race).get(n)?.name ?? `Car ${n}`;
  const events: TimelineEvent[] = [];
  const firstStop = [...race.pits].sort((a, b) => a.lap - b.lap)[0];
  if (firstStop) events.push({ lap: firstStop.lap, text: `First pit stop: ${name(firstStop.number)}`, view: 'strategy' });
  for (const n of race.neutralised) {
    const label = n.kind === 'VSC' ? 'Virtual safety car' : n.kind === 'RED' ? 'Red flag' : 'Safety car';
    events.push({ lap: n.startLap, text: n.endLap > n.startLap ? `${label}, laps ${n.startLap}–${n.endLap}` : `${label}, lap ${n.startLap}` });
  }
  for (const row of race.classification) {
    if (row.status === 'dnf') events.push({ lap: row.laps + 1, text: `${name(row.number)} retires after ${row.laps} laps` });
  }
  const best = fastestLap(race);
  if (best) events.push({ lap: best.lap, text: `${name(best.number)} sets the fastest lap, ${formatLapTime(best.time)}`, view: 'pace' });
  const winner = race.classification.find((r) => r.position === 1);
  if (winner) events.push({ lap: race.totalLaps, text: `${name(winner.number)} takes the chequered flag` });
  return events.sort((a, b) => a.lap - b.lap);
}
