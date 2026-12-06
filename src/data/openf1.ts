/**
 * OpenF1 provider adapter (https://openf1.org, historical tier: personal use): finds a race session
 * for a calendar weekend, downloads it and builds a RaceFixture. Shared by the app and by
 * scripts/build-race-fixture.mjs, which runs this file under Node's type stripping, so it has
 * no value imports: callers pass the fetch function and the weekend's time window.
 */
import type { ClassifiedRow, FinishStatus, Neutralised, RaceFixture } from '../domain/race';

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
        if (e instanceof Error && (e.name === 'TimeoutError' || e.name === 'AbortError')) throw new OpenF1Error('failed', 'OpenF1 took too long to answer. Try again.');
        // OpenF1's live-session 401 carries no CORS header, so a browser sees it only as a failed
        // request, the same as being offline: name both causes.
        throw new OpenF1Error('unreachable', 'OpenF1 could not be reached. It refuses requests while a live F1 session is running (on race weekends); otherwise check the internet connection.');
      }
      if (res.status === 429) {
        if (attempt === BACKOFF_S.length) break;
        const after = Number(res.headers?.get('retry-after'));
        await wait((Number.isFinite(after) && after > 0 ? Math.min(after, 120) : BACKOFF_S[attempt]!) * 1000 * backoffScale);
        continue;
      }
      if (res.status === 401) throw new OpenF1Error('busy', 'OpenF1 limits access while a live session is running. Try again after it ends.');
      // OpenF1 answers an empty result (e.g. a race without team radio) with 404 "No results found."
      if (res.status === 404) {
        const detail: unknown = await res.json().then((b) => (b as { detail?: unknown } | null)?.detail, () => undefined);
        if (typeof detail === 'string' && /no results/i.test(detail)) return [];
      }
      if (!res.ok) throw new OpenF1Error('failed', `OpenF1 ${path.split('?')[0]}: HTTP ${res.status}`);
      const body = await res.json();
      return Array.isArray(body) ? (body as Row[]) : [];
    }
    throw new OpenF1Error('failed', 'OpenF1 is rate limiting requests. Try again in a minute.');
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
  if (hits.length === 0) throw new OpenF1Error('unavailable', 'OpenF1 has no race session for this weekend yet.');
  if (hits.length > 1) throw new OpenF1Error('failed', `OpenF1 lists ${hits.length} race sessions for this weekend.`);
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
  if (!Number.isInteger(sessionKey)) throw new OpenF1Error('failed', 'Invalid OpenF1 session key');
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
    throw new OpenF1Error('unavailable', 'OpenF1 has not published this race’s results and laps yet.');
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
    // Raw times stay for the all-laps view; deleted laps are listed so metrics can exclude them.
    const deleted = [...(deletedLaps.get(driver) ?? [])].sort((a, b) => a - b);
    laps[driver] = { times, starts, sectors, pitOut: pitOut.sort((a, b) => a - b), deleted };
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
    stints: raw.stints.map((s) => ({
      number: num(s.driver_number) ?? 0,
      stint: num(s.stint_number) ?? 0,
      lapStart: num(s.lap_start) ?? 0,
      lapEnd: num(s.lap_end) ?? 0,
      compound: str(s.compound) ?? 'UNKNOWN',
      tyreAge: num(s.tyre_age_at_start),
    })),
    pits: raw.pits.map((p) => ({
      number: num(p.driver_number) ?? 0,
      lap: num(p.lap_number) ?? 0,
      stationary: num(p.stop_duration),
      lane: num(p.lane_duration) ?? num(p.pit_duration),
    })),
    neutralised: neutralisedPeriods(raw.control, totalLaps),
  };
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
