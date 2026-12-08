import { driverMap, fastestLap, formatLapTime, lineCrossing, pitWindows, stopsOf, type Neutralised, type RaceFixture } from './race';
import { replayRange } from './replay';

export type MomentKind = 'fastest' | 'pit' | 'restart' | 'lead';

/** A point of the race worth jumping to: replay time (seconds after the session start) and the driver to follow. */
export interface RaceMoment {
  kind: MomentKind;
  lap: number;
  time: number;
  driver: number;
  label: string;
}

export const MAX_MOMENTS = 8;
export const MAX_LEAD_CHANGES = 3;

/** First car across the line at the end of `lap`, or null when no car has a crossing. */
export function leaderAfterLap(race: RaceFixture, lap: number): number | null {
  let best: { n: number; t: number } | null = null;
  for (const d of race.drivers) {
    const t = lineCrossing(race, d.number, lap);
    if (t != null && (!best || t < best.t)) best = { n: d.number, t };
  }
  return best?.n ?? null;
}

const RESTART_LABEL: Record<Neutralised['kind'], string> = { SC: 'Safety car restart', VSC: 'VSC ends', RED: 'Red flag restart' };

/** Fastest lap, first pit cycle, restarts and lead changes, in race order (at most MAX_MOMENTS). */
export function raceMoments(race: RaceFixture): RaceMoment[] {
  const range = replayRange(race);
  const clamp = (t: number) => Math.min(range.end, Math.max(range.start, t));
  const drivers = driverMap(race);
  const code = (n: number) => drivers.get(n)?.code ?? `#${n}`;
  const moments: RaceMoment[] = [];

  const best = fastestLap(race);
  if (best) {
    const own = race.laps[best.number];
    const end = lineCrossing(race, best.number, best.lap);
    const start = own?.starts[best.lap - 1] ?? (end != null ? end - best.time : null);
    if (start != null) {
      moments.push({ kind: 'fastest', lap: best.lap, time: clamp(start - 3), driver: best.number, label: `Fastest lap · ${code(best.number)} ${formatLapTime(best.time)}` });
    }
  }

  // First pit cycle: the first car to make its first stop inside the first window (early damage stops and
  // late stops left out); none when no stop in the window has a line crossing.
  const window = pitWindows(race).find((w) => w.stop === 1);
  if (window) {
    let first: { n: number; lap: number; t: number } | null = null;
    for (const d of race.drivers) {
      const stop = stopsOf(race, d.number)[0];
      const t = stop && stop.lap >= window.from && stop.lap <= window.to ? lineCrossing(race, d.number, stop.lap) : null;
      if (stop && t != null && (!first || t < first.t)) first = { n: d.number, lap: stop.lap, t };
    }
    if (first) moments.push({ kind: 'pit', lap: first.lap, time: clamp(first.t - 20), driver: first.n, label: `First pit stop · ${code(first.n)}` });
  }

  // Restarts: periods that run into each other (SC -> red flag) end once; none when the race finishes neutralised.
  const restarts: RaceMoment[] = [];
  const periods = [...race.neutralised].sort((a, b) => a.startLap - b.startLap);
  for (let i = 0; i < periods.length; i++) {
    let last = periods[i]!;
    while (periods[i + 1] && periods[i + 1]!.startLap <= last.endLap) last = periods[++i]!;
    if (last.endLap >= race.totalLaps) continue;
    const leader = leaderAfterLap(race, last.endLap);
    const t = leader != null ? lineCrossing(race, leader, last.endLap) : null;
    if (leader != null && t != null) restarts.push({ kind: 'restart', lap: last.endLap, time: clamp(t - 10), driver: leader, label: RESTART_LABEL[last.kind] });
  }

  // Lead changes at the line, not caused by the old leader pitting; the latest few.
  const leads: RaceMoment[] = [];
  let prev = leaderAfterLap(race, 1);
  for (let lap = 2; lap <= race.totalLaps; lap++) {
    const cur = leaderAfterLap(race, lap);
    if (cur == null) continue;
    if (prev != null && cur !== prev && lineCrossing(race, prev, lap) != null) {
      const pitted = stopsOf(race, prev).some((s) => s.lap === lap) || (race.laps[prev]?.pitOut.includes(lap) ?? false);
      const t = lineCrossing(race, cur, lap - 1);
      if (!pitted && t != null) leads.push({ kind: 'lead', lap, time: clamp(t - 5), driver: cur, label: `Lead change · ${code(cur)}` });
    }
    prev = cur;
  }

  moments.push(...leads.slice(-MAX_LEAD_CHANGES));
  // Over the limit: drop the earliest restarts first.
  moments.push(...restarts.slice(Math.max(0, restarts.length - (MAX_MOMENTS - moments.length))));
  return moments.sort((a, b) => a.time - b.time);
}
