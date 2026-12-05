/**
 * Replay downloads from OpenF1 (historical tier): car positions on the map, running order,
 * intervals, weather and team radio for a race, and one car's telemetry on demand.
 * Rows are packed into typed arrays (see domain/replay.ts) with times relative to the session start.
 */
import type { RaceFixture } from '../domain/race';
import { replayRange, type CarTrace, type IntervalTrace, type LocationTrace, type PositionTrace, type RadioClip, type ReplayData, type WeatherSample } from '../domain/replay';
import type { OpenF1Get } from './openf1';

type Row = Record<string, unknown>;

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : NaN);

/** Rows with a parseable date, in time order, with `t` = seconds after `base` (ms). */
function timed(rows: Row[], base: number): { t: number; row: Row }[] {
  return rows
    .map((row) => ({ t: (Date.parse(String(row.date)) - base) / 1000, row }))
    .filter((r) => Number.isFinite(r.t))
    .sort((a, b) => a.t - b.t);
}

const byDriver = (rows: { t: number; row: Row }[]) => {
  const map = new Map<number, { t: number; row: Row }[]>();
  for (const r of rows) {
    const n = num(r.row.driver_number);
    if (!Number.isInteger(n)) continue;
    const list = map.get(n);
    if (list) list.push(r);
    else map.set(n, [r]);
  }
  return map;
};

export function packLocation(rows: Row[], base: number): LocationTrace {
  const s = timed(rows, base).filter((r) => Number.isFinite(num(r.row.x)) && Number.isFinite(num(r.row.y)));
  return { t: Float32Array.from(s, (r) => r.t), x: Int16Array.from(s, (r) => num(r.row.x)), y: Int16Array.from(s, (r) => num(r.row.y)) };
}

export function packCarData(rows: Row[], base: number): CarTrace {
  const s = timed(rows, base);
  const u = (r: { row: Row }, k: string) => Math.max(0, num(r.row[k]) || 0);
  return {
    t: Float32Array.from(s, (r) => r.t),
    speed: Uint16Array.from(s, (r) => u(r, 'speed')),
    throttle: Uint8Array.from(s, (r) => Math.min(100, u(r, 'throttle'))),
    brake: Uint8Array.from(s, (r) => Math.min(100, u(r, 'brake'))),
    gear: Uint8Array.from(s, (r) => u(r, 'n_gear')),
    rpm: Uint16Array.from(s, (r) => u(r, 'rpm')),
    drs: Uint8Array.from(s, (r) => u(r, 'drs')),
  };
}

/** "+1 LAP" / "+2 LAPS" -> 1 / 2; numbers and null -> 0. */
const lapsDown = (v: unknown) => (typeof v === 'string' ? Number(v.match(/(\d+)\s*LAP/i)?.[1] ?? 0) : 0);

export function packIntervals(rows: { t: number; row: Row }[]): IntervalTrace {
  return {
    t: Float32Array.from(rows, (r) => r.t),
    gap: Float32Array.from(rows, (r) => num(r.row.gap_to_leader)),
    interval: Float32Array.from(rows, (r) => num(r.row.interval)),
    lapsDown: Uint8Array.from(rows, (r) => lapsDown(r.row.gap_to_leader)),
  };
}

export function packPositions(rows: { t: number; row: Row }[]): PositionTrace {
  const s = rows.filter((r) => Number.isInteger(num(r.row.position)));
  return { t: Float32Array.from(s, (r) => r.t), position: Uint8Array.from(s, (r) => num(r.row.position)) };
}

/** Query part limiting a request to the replay's time range. */
function replayDateFilter(race: RaceFixture): string {
  const base = Date.parse(race.startsAt);
  const { start, end } = replayRange(race);
  const iso = (s: number) => encodeURIComponent(new Date(base + s * 1000).toISOString());
  return `&date%3E=${iso(start - 60)}&date%3C=${iso(end)}`;
}

/** Downloads everything a replay needs except telemetry (one request per car for the map). */
export async function downloadReplay(get: OpenF1Get, race: RaceFixture, onProgress?: (done: number, total: number) => void): Promise<ReplayData> {
  const key = race.providerSessionKey;
  const base = Date.parse(race.startsAt);
  const range = replayDateFilter(race);
  const total = race.drivers.length + 4;
  let done = 0;
  const step = <T>(v: T) => {
    onProgress?.(++done, total);
    return v;
  };
  onProgress?.(0, total);

  const location: ReplayData['location'] = {};
  for (const d of race.drivers) {
    location[d.number] = step(packLocation(await get(`location?session_key=${key}&driver_number=${d.number}${range}`), base));
  }
  const positions: ReplayData['positions'] = {};
  for (const [n, rows] of byDriver(timed(step(await get(`position?session_key=${key}`)), base))) positions[n] = packPositions(rows);
  const intervals: ReplayData['intervals'] = {};
  for (const [n, rows] of byDriver(timed(step(await get(`intervals?session_key=${key}`)), base))) intervals[n] = packIntervals(rows);
  const weather: WeatherSample[] = timed(step(await get(`weather?session_key=${key}`)), base).map(({ t, row }) => ({
    t,
    air: num(row.air_temperature),
    track: num(row.track_temperature),
    humidity: num(row.humidity),
    rainfall: num(row.rainfall) > 0,
    windSpeed: num(row.wind_speed),
    windDirection: num(row.wind_direction),
  }));
  const radio: RadioClip[] = timed(step(await get(`team_radio?session_key=${key}`)), base)
    .filter(({ row }) => typeof row.recording_url === 'string' && /^https:\/\//.test(row.recording_url))
    .map(({ t, row }) => ({ t, driver: num(row.driver_number), url: String(row.recording_url) }));

  return { schemaVersion: 1, season: race.season, round: race.round, providerSessionKey: key, fetchedAt: new Date().toISOString(), location, positions, intervals, weather, radio };
}

/** One car's telemetry over the replay range. */
export async function downloadCarData(get: OpenF1Get, race: RaceFixture, driver: number): Promise<CarTrace> {
  return packCarData(await get(`car_data?session_key=${race.providerSessionKey}&driver_number=${driver}${replayDateFilter(race)}`), Date.parse(race.startsAt));
}
