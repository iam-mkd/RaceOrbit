/**
 * Championship standings and race results from the Jolpica-F1 API
 * (https://api.jolpi.ca, successor to Ergast). Data licensed CC BY-NC-SA 4.0,
 * free for non-commercial use (terms: github.com/jolpica/jolpica-f1/TERMS.md).
 * The parsers throw on a shape they do not understand.
 */
const BASE = 'https://api.jolpi.ca/ergast/f1';
const TIMEOUT_MS = 15_000;
export const RESULT_ROWS = 10;

export interface StandingRow {
  position: string;
  name: string;
  /** Team of a driver; absent for constructors. */
  team?: string;
  points: string;
}

export interface Standings {
  /** Last round counted. */
  round: number;
  drivers: StandingRow[];
  constructors: StandingRow[];
}

export interface ResultRow {
  position: string;
  name: string;
  team: string;
  /** Race time or gap for lead-lap finishers; otherwise the status, e.g. "Lapped". */
  time: string;
}

type Json = Record<string, unknown>;

function obj(v: unknown): Json {
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Error('Unexpected data from Jolpica');
  return v as Json;
}

function arr(v: unknown): unknown[] {
  if (!Array.isArray(v)) throw new Error('Unexpected data from Jolpica');
  return v;
}

function str(v: unknown): string {
  if (typeof v !== 'string') throw new Error('Unexpected data from Jolpica');
  return v;
}

const driverName = (driver: unknown) => `${str(obj(driver).givenName)} ${str(obj(driver).familyName)}`;

function standingsList(body: unknown): Json | undefined {
  const list = arr(obj(obj(obj(body).MRData).StandingsTable).StandingsLists)[0];
  return list === undefined ? undefined : obj(list);
}

/** Null before the season's first standings are published. */
export function parseStandings(driversBody: unknown, constructorsBody: unknown): Standings | null {
  const d = standingsList(driversBody);
  const c = standingsList(constructorsBody);
  if (!d || !c) return null;
  const round = Number(str(d.round));
  if (!Number.isInteger(round)) throw new Error('Unexpected data from Jolpica');
  return {
    round,
    drivers: arr(d.DriverStandings).map((raw) => {
      const r = obj(raw);
      // A mid-season move lists several teams; the last is the current one.
      const team = arr(r.Constructors).at(-1);
      return {
        // Unclassified entries have no numeric position, only positionText.
        position: str(r.position ?? r.positionText),
        name: driverName(r.Driver),
        ...(team ? { team: str(obj(team).name) } : {}),
        points: str(r.points),
      };
    }),
    constructors: arr(c.ConstructorStandings).map((raw) => {
      const r = obj(raw);
      return { position: str(r.position ?? r.positionText), name: str(obj(r.Constructor).name), points: str(r.points) };
    }),
  };
}

/** Thrown when the race Jolpica returns for a round is not our calendar's round (numbering differs). */
export class RaceMismatchError extends Error {}

/** Weekend days of the calendar round a result must belong to ("YYYY-MM-DD"). */
export interface RaceWindow {
  startDate: string;
  endDate: string;
}

function dayAfter(date: string): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
}

/**
 * The top finishers; empty while the round's results are not published.
 * With `expected`, the race date must fall on that weekend, or on the day
 * after (Jolpica dates are UTC; Las Vegas races late on Saturday, local time).
 */
export function parseResults(body: unknown, expected?: RaceWindow): ResultRow[] {
  const race = arr(obj(obj(obj(body).MRData).RaceTable).Races)[0];
  if (race === undefined) return [];
  if (expected) {
    const date = obj(race).date;
    if (typeof date !== 'string' || date < expected.startDate || date > dayAfter(expected.endDate)) {
      throw new RaceMismatchError(`Jolpica race on ${String(date)} is not the ${expected.startDate}..${expected.endDate} weekend`);
    }
  }
  return arr(obj(race).Results)
    .slice(0, RESULT_ROWS)
    .map((raw) => {
      const r = obj(raw);
      return {
        position: str(r.position),
        name: driverName(r.Driver),
        team: str(obj(r.Constructor).name),
        // Lapped finishers also carry a Time, but it is not a gap to the winner.
        time: r.status === 'Finished' && r.Time ? str(obj(r.Time).time) : str(r.status),
      };
    });
}

async function getJson(path: string): Promise<unknown> {
  const res = await fetch(`${BASE}/${path}`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) throw new Error(`Jolpica returned HTTP ${res.status}`);
  return res.json();
}

export async function fetchStandings(season: number): Promise<Standings | null> {
  const [drivers, constructors] = await Promise.all([
    getJson(`${season}/driverstandings.json?limit=100`),
    getJson(`${season}/constructorstandings.json?limit=100`),
  ]);
  return parseStandings(drivers, constructors);
}

export async function fetchResults(season: number, round: number, expected?: RaceWindow): Promise<ResultRow[]> {
  return parseResults(await getJson(`${season}/${round}/results.json?limit=${RESULT_ROWS}`), expected);
}
