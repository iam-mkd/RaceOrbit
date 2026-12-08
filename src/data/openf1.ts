/**
 * OpenF1 provider adapter (https://openf1.org, historical tier: personal use): finds a race session
 * for a calendar weekend, downloads it and builds a RaceFixture. Shared by the app and by
 * scripts/build-race-fixture.mjs, which runs this file under Node's type stripping, so it has
 * no value imports: callers pass the fetch function and the weekend's time window.
 */
import type { ClassifiedRow, FinishStatus, Neutralised, PitStop, RaceFixture, Stint } from '../domain/race';

export const OPENF1_BASE = 'https://api.openf1.org/v1';

export type OpenF1ErrorKind = 'busy' | 'unreachable' | 'unavailable' | 'failed';

export class OpenF1Error extends Error {
  readonly kind: OpenF1ErrorKind;
  constructor(kind: OpenF1ErrorKind, message: string) {
    super(message);
    this.kind = kind;
  }
}

type Row = Record<string, unknown>;
export type OpenF1Get = (path: string) => Promise<Row[]>;
type FetchLike = (url: string) => Promise<{ status: number; ok: boolean; json: () => Promise<unknown>; headers?: { get: (name: string) => string | null } }>;

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Waits after an HTTP 429 when the reply names none: the free tier also limits requests a minute. */
const BACKOFF_S = [5, 10, 20, 40, 60];

/**
 * GET with retries on HTTP 429 (honouring Retry-After). While a live session runs, OpenF1 answers 401 to unauthenticated
 * requests for any session: that is reported as 'busy' so the caller can say why and keep its copy.
 */
export function openF1Getter(fetchFn: FetchLike, base: string = OPENF1_BASE, pauseMs = 400, backoffScale = 1): OpenF1Get {
  /** Earliest start of the next request; reserved synchronously, so concurrent calls are spaced too. */
  let next = 0;
  return async (path) => {
    for (let attempt = 0; attempt <= BACKOFF_S.length; attempt++) {
      // The free tier allows a few requests a second: space them out.
      const start = Math.max(Date.now(), next);
      next = start + pauseMs;
      if (start > Date.now()) await wait(start - Date.now());
      let res: Awaited<ReturnType<FetchLike>>;
      try {
        res = await fetchFn(`${base}/${path}`);
      } catch (e) {
        if (e instanceof Error && (e.name === 'TimeoutError' || e.name === 'AbortError')) throw new OpenF1Error('failed', 'The race data service took too long to answer. Try again.');
        // OpenF1's live-session 401 carries no CORS header, so a browser sees it only as a failed
        // request, the same as being offline: name both causes.
        throw new OpenF1Error('unreachable', 'The race data service could not be reached. It refuses requests while a live F1 session is running (on race weekends); otherwise check the internet connection.');
      }
      if (res.status === 429) {
        if (attempt === BACKOFF_S.length) break;
        const after = Number(res.headers?.get('retry-after'));
        await wait((Number.isFinite(after) && after > 0 ? Math.min(after, 120) : BACKOFF_S[attempt]!) * 1000 * backoffScale);
        continue;
      }
      if (res.status === 401) throw new OpenF1Error('busy', 'The race data service limits access while a live session is running. Try again after it ends.');
      // OpenF1 answers an empty result with 404 "No results found." Only team radio may really be
      // empty (races without clips); for any other stream it means data is missing, so it fails.
      if (res.status === 404 && path.startsWith('team_radio?')) {
        const detail: unknown = await res.json().then((b) => (b as { detail?: unknown } | null)?.detail, () => undefined);
        if (typeof detail === 'string' && /no results/i.test(detail)) return [];
      }
      if (!res.ok) throw new OpenF1Error('failed', `Race data ${path.split('?')[0]}: HTTP ${res.status}`);
      const body = await res.json();
      return Array.isArray(body) ? (body as Row[]) : [];
    }
    throw new OpenF1Error('failed', 'The race data service is busy. Try again in a minute.');
  };
}

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const str = (v: unknown): string | null => (typeof v === 'string' ? v : null);
const time = (v: unknown) => {
  const t = typeof v === 'string' ? Date.parse(v) : NaN;
  return Number.isFinite(t) ? t : null;
};

/** The one race session starting inside the weekend window (UTC ms); errors if none or several. */
export function pickRaceSession(sessions: Row[], window: { startsAt: number; endsAt: number }): Row {
  const hits = sessions.filter((s) => {
    const t = time(s.date_start);
    return s.session_name === 'Race' && t != null && t >= window.startsAt && t < window.endsAt;
  });
  if (hits.length === 0) throw new OpenF1Error('unavailable', 'There is no race session for this weekend yet.');
  if (hits.length > 1) throw new OpenF1Error('failed', `The race data lists ${hits.length} race sessions for this weekend.`);
  return hits[0]!;
}

/** Finds the weekend's race session and downloads it. */
export async function downloadRace(
  get: OpenF1Get,
  season: number,
  round: number,
  window: { startsAt: number; endsAt: number },
): Promise<RaceFixture> {
  const session = pickRaceSession(await get(`sessions?year=${season}&session_name=Race`), window);
  return downloadRaceSession(get, num(session.session_key) ?? NaN, round);
}

/** Downloads one race session by its OpenF1 key (the key names the event exactly). */
export async function downloadRaceSession(get: OpenF1Get, sessionKey: number, round: number): Promise<RaceFixture> {
  if (!Number.isInteger(sessionKey)) throw new OpenF1Error('failed', 'Invalid race session key');
  const [race] = await get(`sessions?session_key=${sessionKey}`);
  if (!race || race.session_name !== 'Race') throw new OpenF1Error('failed', `Session ${sessionKey} is not a race session`);
  // Qualifying from the same meeting (event), never matched by country. OpenF1 keys the grid to it.
  const qualis = await get(`sessions?meeting_key=${num(race.meeting_key)}&session_name=Qualifying`);
  if (qualis.length > 1) throw new OpenF1Error('failed', `Meeting ${num(race.meeting_key)} has ${qualis.length} qualifying sessions`);
  const quali = qualis[0];
  const key = sessionKey;
  const raw: RawRace = {
    race,
    drivers: await get(`drivers?session_key=${key}`),
    results: await get(`session_result?session_key=${key}`),
    grid: quali ? await get(`starting_grid?session_key=${num(quali.session_key)}`) : [],
    laps: await get(`laps?session_key=${key}`),
    stints: await get(`stints?session_key=${key}`),
    pits: await get(`pit?session_key=${key}`),
    control: await get(`race_control?session_key=${key}`),
  };
  if (raw.results.length === 0 || raw.laps.length === 0) {
    throw new OpenF1Error('unavailable', 'This race’s results and laps are not published yet.');
  }
  return buildRaceFixture(raw, round, new Date().toISOString());
}

export interface RawRace {
  race: Row;
  drivers: Row[];
  results: Row[];
  grid: Row[];
  laps: Row[];
  stints: Row[];
  pits: Row[];
  control: Row[];
}

/** Pure: OpenF1 rows -> RaceFixture. */
export function buildRaceFixture(raw: RawRace, round: number, fetchedAt: string): RaceFixture {
  const season = num(raw.race.year);
  if (season == null || !Number.isInteger(season) || season < 1950 || season > 2100) throw new OpenF1Error('failed', `Unexpected season ${String(raw.race.year)}`);
  const startsAt = str(raw.race.date_start) ?? '';
  const start = time(startsAt);
  const totalLaps = Math.max(0, ...raw.results.map((r) => num(r.number_of_laps) ?? 0));
  const deletedLaps = deletedLapsFrom(raw.control);

  const laps: RaceFixture['laps'] = {};
  for (const d of raw.drivers) {
    const driver = num(d.driver_number);
    if (driver == null) continue;
    const own = raw.laps.filter((l) => l.driver_number === driver && num(l.lap_number) != null);
    const last = Math.max(0, ...own.map((l) => num(l.lap_number)!));
    const times: (number | null)[] = Array.from({ length: last }, () => null);
    const starts: (number | null)[] = Array.from({ length: last }, () => null);
    const sectors: [number | null, number | null, number | null][] = Array.from({ length: last }, () => [null, null, null]);
    const pitOut: number[] = [];
    for (const l of own) {
      const i = num(l.lap_number)! - 1;
      times[i] = num(l.lap_duration);
      const t = time(l.date_start);
      starts[i] = t != null && start != null ? Math.round(t - start) / 1000 : null;
      sectors[i] = [num(l.duration_sector_1), num(l.duration_sector_2), num(l.duration_sector_3)];
      if (l.is_pit_out_lap === true) pitOut.push(i + 1);
    }
    // OpenF1 sometimes fills a lap 1 without a start with a copy of a later lap's time: drop it.
    if (times.length && starts[0] == null) times[0] = null;
    // Raw times stay for the all-laps view; deleted laps are listed so metrics can exclude them.
    const deleted = [...(deletedLaps.get(driver) ?? [])].sort((a, b) => a - b);
    laps[driver] = { times, starts: repairLapStarts(starts, times), sectors, pitOut: pitOut.sort((a, b) => a - b), deleted };
  }

  const status = (r: Row): FinishStatus => (r.dsq === true ? 'dsq' : r.dns === true ? 'dns' : r.dnf === true ? 'dnf' : 'finished');
  const classification: ClassifiedRow[] = raw.results
    .filter((r) => num(r.driver_number) != null)
    .map((r) => ({
      number: num(r.driver_number)!,
      position: num(r.position),
      status: status(r),
      laps: num(r.number_of_laps) ?? 0,
      duration: num(r.duration),
      gap: num(r.gap_to_leader) ?? str(r.gap_to_leader),
      points: num(r.points) ?? 0,
    }))
    .sort((a, b) => (a.position ?? 99) - (b.position ?? 99) || b.laps - a.laps);

  const pits = reconcilePits(
    laps,
    raw.pits.map((p) => {
      const t = time(p.date);
      return {
        number: num(p.driver_number) ?? 0,
        lap: num(p.lap_number) ?? 0,
        stationary: num(p.stop_duration),
        lane: num(p.lane_duration) ?? num(p.pit_duration),
        t: t != null && start != null ? (t - start) / 1000 : null,
      };
    }),
  );
  const completed = new Map(classification.map((c) => [c.number, c.laps]));
  const stints = clipStints(alignStints(
    raw.stints.map((s) => ({
      number: num(s.driver_number) ?? 0,
      stint: num(s.stint_number) ?? 0,
      lapStart: num(s.lap_start) ?? 0,
      lapEnd: num(s.lap_end) ?? 0,
      compound: str(s.compound) ?? 'UNKNOWN',
      tyreAge: num(s.tyre_age_at_start),
    })),
    pits,
  ), completed);

  return {
    schemaVersion: 3,
    provider: 'openf1',
    providerSessionKey: num(raw.race.session_key) ?? 0,
    season,
    round,
    session: 'race',
    startsAt,
    fetchedAt,
    totalLaps,
    drivers: raw.drivers
      .filter((d) => num(d.driver_number) != null)
      .map((d) => ({
        number: num(d.driver_number)!,
        code: str(d.name_acronym) ?? String(d.driver_number),
        name: `${str(d.first_name) ?? ''} ${str(d.last_name) ?? ''}`.trim(),
        team: str(d.team_name) ?? '',
        colour: `#${str(d.team_colour) ?? '5f6977'}`,
      })),
    classification,
    grid: Object.fromEntries(raw.grid.filter((g) => num(g.position) != null).map((g) => [String(g.driver_number), num(g.position)!])),
    laps,
    stints,
    pits,
    neutralised: neutralisedPeriods(raw.control, totalLaps),
  };
}

// --- Repairs for OpenF1 lap, pit and stint rows that contradict each other (seen in 2026 races). ---

/** Seconds a lap start may differ from the previous start plus its lap time before it counts as wrong. */
const START_SLACK_S = 1;

/**
 * Lap starts (s after the session start) made consistent with the lap times where OpenF1 is off:
 * - one start off by a little, with the next lap back in line: that start is recomputed;
 * - a run stamped one lap late (a missed line crossing: a jump of one lap time) that lines up again
 *   at a repeated start: the run is recomputed from the lap times.
 * Any other jump is kept: there the lap time is the odd one (e.g. a red-flag stoppage left out of it).
 */
export function repairLapStarts(starts: (number | null)[], times: (number | null)[]): (number | null)[] {
  const s = [...starts];
  /** Start of lap i+1 minus (start + time of lap i), or null if any is unknown. */
  const gap = (i: number) => {
    const a = s[i - 1], b = s[i], t = times[i - 1];
    return a != null && b != null && t != null ? b - a - t : null;
  };
  const chain = (i: number) => Math.round((s[i - 1]! + times[i - 1]!) * 1000) / 1000;
  for (let i = 1; i < s.length; i++) {
    const g = gap(i);
    if (g == null || Math.abs(g) <= START_SLACK_S) continue;
    const next = i + 1 < s.length ? gap(i + 1) : null;
    if (next != null && Math.abs(g + next) <= 2 * START_SLACK_S) {
      s[i] = chain(i);
      continue;
    }
    const lapTime = times[i];
    if (lapTime == null || Math.abs(g - lapTime) > 3) continue;
    // A missed crossing: find where the run lines up again (a start repeated from the lap before).
    let end = -1;
    for (let j = i + 1; j < s.length; j++) {
      if (s[j] != null && s[j] === s[j - 1]) {
        end = j;
        break;
      }
      const inRun = gap(j);
      if (inRun != null && Math.abs(inRun) > START_SLACK_S) break;
    }
    if (end < 0) continue;
    // Recompute the run from the lap times, else shift the reported start; if neither is known for
    // some lap, leave the whole run as reported.
    const fixed: number[] = [];
    for (let k = i; k < end; k++) {
      const prev = k === i ? s[k - 1] : fixed[k - i - 1];
      const t = times[k - 1];
      const own = s[k];
      if (prev != null && t != null) fixed.push(Math.round((prev + t) * 1000) / 1000);
      else if (own != null) fixed.push(Math.round((own - g) * 1000) / 1000);
      else break;
    }
    if (fixed.length < end - i) continue;
    fixed.forEach((v, k) => (s[i + k] = v));
    i = end;
  }
  return s;
}

/** Seconds between a stop's time and its pit-out lap's start for the two to be matched. */
const PIT_MATCH_S = 90;
/**
 * Longest believable pit-lane time. Longer ones include a red-flag stoppage or a long stay in the
 * garage, which the replay would show as minutes in the pit lane: they are kept as unknown.
 */
const MAX_LANE_S = 120;

/** A pit row as read, with its time (s after the session start) when known. */
export interface PitRow extends PitStop {
  t: number | null;
}

/**
 * Pit stops checked against the laps: a stop's lap is kept when the next lap is a pit-out lap; one
 * numbered by its pit-out lap moves back a lap; any other is matched by its time (OpenF1 has numbered
 * some stops with a wrong lap). Stops a pit-out lap
 * implies but OpenF1 does not list are added without durations; one stop per car and lap.
 * A pit-out lap 1 is a pit-lane start, not a stop. Pit-lane times over MAX_LANE_S become unknown.
 */
export function reconcilePits(laps: RaceFixture['laps'], rows: PitRow[]): PitStop[] {
  const byKey = new Map<string, PitStop>();
  const add = (stop: PitStop) => {
    const key = `${stop.number}-${stop.lap}`;
    const had = byKey.get(key);
    if (!had || (had.stationary == null && stop.stationary != null)) byKey.set(key, stop);
  };
  for (const { t, ...row } of rows) {
    if (row.lap < 1) continue; // "lap 0": a pit-lane start, not a stop
    const own = laps[row.number];
    let lap = row.lap;
    if (own && !own.pitOut.includes(lap + 1)) {
      if (own.pitOut.includes(lap)) lap -= 1; // numbered by its pit-out lap
      else if (t != null) {
        // Wrong lap number: the pit-out lap that starts nearest the stop's time (the line is in the
        // pit lane, so the pit-out lap starts during the stop), else the lap the time falls in.
        let best: { out: number; off: number } | null = null;
        for (const out of own.pitOut) {
          const start = own.starts[out - 1];
          const off = start != null ? Math.abs(start - t) : Infinity;
          if (out > 1 && off <= PIT_MATCH_S && (!best || off < best.off)) best = { out, off };
        }
        const inLap = own.starts.reduce<number | null>((found, start, i) => (start != null && start <= t ? i + 1 : found), null);
        if (best) lap = best.out - 1;
        else if (inLap != null) lap = inLap;
      }
    }
    if (lap < 1) continue; // e.g. a pit-lane start numbered by its pit-out lap 1
    add({ ...row, lap, lane: row.lane != null && row.lane > MAX_LANE_S ? null : row.lane });
  }
  for (const [number, own] of Object.entries(laps)) {
    for (const out of own.pitOut) {
      if (out > 1 && !byKey.has(`${number}-${out - 1}`)) add({ number: Number(number), lap: out - 1, stationary: null, lane: null });
    }
  }
  return [...byKey.values()].sort((a, b) => a.number - b.number || a.lap - b.lap);
}

/**
 * Stints lined up with the stops: with one more stint than stops, each stint after a stop starts on
 * the lap after it (the pit-out lap, as most OpenF1 stints do) and the one before ends on the stop's
 * lap. Otherwise (e.g. a drive-through) overlapping stints are only trimmed.
 */
export function alignStints(stints: Stint[], pits: PitStop[]): Stint[] {
  const out: Stint[] = [];
  for (const number of new Set(stints.map((s) => s.number))) {
    const own = stints.filter((s) => s.number === number).sort((a, b) => a.stint - b.stint).map((s) => ({ ...s }));
    const stops = pits.filter((p) => p.number === number).sort((a, b) => a.lap - b.lap);
    if (own.length === stops.length + 1) {
      stops.forEach((stop, k) => {
        own[k]!.lapEnd = stop.lap;
        own[k + 1]!.lapStart = stop.lap + 1;
      });
      const last = own[own.length - 1]!;
      last.lapEnd = Math.max(last.lapEnd, last.lapStart);
    } else {
      for (let k = 1; k < own.length; k++) if (own[k]!.lapStart <= own[k - 1]!.lapEnd) own[k - 1]!.lapEnd = own[k]!.lapStart - 1;
    }
    out.push(...own);
  }
  return out;
}

/**
 * Stints within the laps each car completed (classified laps): OpenF1 can add a stint on the lap
 * after the flag (the in-lap). Cars without classified laps keep their stints.
 */
export function clipStints(stints: Stint[], completed: Map<number, number>): Stint[] {
  return stints.flatMap((s) => {
    const last = completed.get(s.number);
    if (!last) return [s];
    if (s.lapStart > last) return [];
    return [{ ...s, lapEnd: Math.min(s.lapEnd, last) }];
  });
}

// --- race_control parsers. The API does not promise a chronological array: apply in time order. ---

const inTimeOrder = (control: Row[]) => [...control].sort((x, y) => (time(x.date) ?? 0) - (time(y.date) ?? 0));

/**
 * Driver number -> set of laps whose time race control deleted (and did not reinstate), e.g.
 * "CAR 6 (HAD) TIME 1:28.157 DELETED - TRACK LIMITS AT TURN 10 LAP 19 19:32:00".
 */
export function deletedLapsFrom(control: Row[]): Map<number, Set<number>> {
  const deleted = new Map<number, Set<number>>();
  for (const m of inTimeOrder(control)) {
    const hit = (str(m.message) ?? '').match(/^CAR (\d+) \(\w+\) (?:TIME \S+ |LAP )(DELETED|REINSTATED)\b.* LAP (\d+)\b/);
    if (!hit) continue;
    const [, car, action, lap] = hit;
    const set = deleted.get(Number(car)) ?? new Set<number>();
    if (action === 'DELETED') set.add(Number(lap));
    else set.delete(Number(lap));
    deleted.set(Number(car), set);
  }
  return deleted;
}

/**
 * Neutralised periods: VSC / safety car from DEPLOYED to ENDING / IN THIS LAP; red flag until the
 * race resumes. A VSC that becomes a safety car, or a red flag under a safety car, closes the open
 * period on its lap. A safety car deployed during a red flag (a safety-car restart) does not end
 * the red period: it takes over when the race resumes.
 *
 * Two formats are read. Up to 2025 a red flag is a Flag RED message and the race resumes at the
 * next track GREEN. From 2026 the red flag is "RED FLAG - RACE SUSPENDED" (category Other) and the
 * restart is SessionStatus "SESSION STARTED": a safety-car restart takes over there; a standing
 * restart stays red through the restart laps until "OVERTAKE ENABLED".
 */
export function neutralisedPeriods(control: Row[], totalLaps: number): Neutralised[] {
  const periods: Neutralised[] = [];
  let open: { kind: Neutralised['kind']; startLap: number } | null = null;
  /** Safety car announced while the race is red-flagged; it takes over when the race resumes. */
  let restartBehind: 'SC' | 'VSC' | null = null;
  /** Lap of a 2026 "SESSION STARTED" during a red flag (a standing restart is pending). */
  let resumedLap: number | null = null;
  const close = (lap: number) => {
    if (open) periods.push({ ...open, endLap: Math.max(open.startLap, lap) });
    open = null;
    resumedLap = null;
  };
  const resume = (lap: number) => {
    close(lap);
    if (restartBehind) open = { kind: restartBehind, startLap: lap };
    restartBehind = null;
  };
  // Some messages carry no lap number: use the last lap seen, so every boundary is numeric.
  let lap = 1;
  for (const m of inTimeOrder(control)) {
    lap = Number.isInteger(m.lap_number) ? (m.lap_number as number) : lap;
    const msg = (str(m.message) ?? '').toUpperCase();
    const red = (open as { kind: Neutralised['kind'] } | null)?.kind === 'RED';
    if (m.category === 'SafetyCar') {
      const kind = msg.includes('VIRTUAL') || msg.startsWith('VSC') ? 'VSC' : 'SC';
      if (msg.includes('DEPLOYED')) {
        if (red) restartBehind = kind;
        else {
          close(lap);
          open = { kind, startLap: lap };
        }
      } else if (msg.includes('ENDING') || msg.includes('IN THIS LAP')) {
        if (red) restartBehind = null;
        else close(lap);
      }
    } else if ((m.category === 'Flag' && m.flag === 'RED') || (m.category === 'Other' && msg.startsWith('RED FLAG'))) {
      if (red) continue;
      close(lap);
      restartBehind = null;
      open = { kind: 'RED', startLap: lap };
    } else if (red && m.category === 'Flag' && m.flag === 'GREEN' && m.scope === 'Track') {
      resume(lap);
    } else if (red && m.category === 'SessionStatus' && msg === 'SESSION STARTED') {
      if (restartBehind) resume(lap);
      else resumedLap = lap;
    } else if (red && resumedLap != null && msg === 'OVERTAKE ENABLED') {
      close(lap);
    }
  }
  close(resumedLap ?? totalLaps);
  return periods;
}
