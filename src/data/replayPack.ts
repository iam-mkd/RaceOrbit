/**
 * Packed replay files: a race's replay (and every car's telemetry) built once from OpenF1 by
 * scripts/build-replay-pack.mjs and hosted as static files, so a user downloads ~2.5 MB instead of
 * making ~50 OpenF1 requests. Layout: "RORP", u32 header length (LE), header JSON, padding to 4 bytes,
 * then each typed array 4-byte aligned; the header holds every other value and the arrays' offsets.
 * Hosts serve the files with Content-Encoding br/gzip; fetch decompresses them.
 */
import type { RaceFixture } from '../domain/race';
import type { CarTrace, ReplayData } from '../domain/replay';
import type { OpenF1Get } from './openf1';

const MAGIC = 'RORP';
const TYPES = { Float32Array, Int16Array, Uint16Array, Uint8Array } as const;
type TypeName = keyof typeof TYPES;

const align4 = (n: number) => (4 - (n % 4)) % 4;

/** Packs a value holding typed arrays (Float32, Int16, Uint16, Uint8) into one file. */
export function packReplay(value: unknown): Uint8Array {
  const chunks: Uint8Array[] = [];
  let offset = 0;
  const header = JSON.stringify(value, (_k, v: unknown) => {
    if (typeof v === 'number' && !Number.isFinite(v)) return { $num: String(v) };
    if (!ArrayBuffer.isView(v)) return v;
    const name = v.constructor.name;
    if (!(name in TYPES)) throw new Error(`packReplay: unsupported ${name}`);
    const ref = { $array: name, offset, length: (v as Uint8Array).length };
    chunks.push(new Uint8Array(v.buffer, v.byteOffset, v.byteLength));
    offset += v.byteLength;
    const pad = align4(offset);
    if (pad) chunks.push(new Uint8Array(pad));
    offset += pad;
    return ref;
  });
  const head = new TextEncoder().encode(header);
  const dataStart = 8 + head.length + align4(8 + head.length);
  const out = new Uint8Array(dataStart + offset);
  out.set(new TextEncoder().encode(MAGIC));
  new DataView(out.buffer).setUint32(4, head.length, true);
  out.set(head, 8);
  let at = dataStart;
  for (const c of chunks) {
    out.set(c, at);
    at += c.length;
  }
  return out;
}

/** Inverse of packReplay. Each array is copied out, so it owns its buffer (IndexedDB stores it alone). */
export function unpackReplay(buffer: ArrayBuffer): unknown {
  const bytes = new Uint8Array(buffer);
  if (bytes.length < 8 || new TextDecoder().decode(bytes.subarray(0, 4)) !== MAGIC) throw new Error('Not a packed replay file.');
  const len = new DataView(buffer).getUint32(4, true);
  if (8 + len > bytes.length) throw new Error('Packed replay file is cut short.');
  const dataStart = 8 + len + align4(8 + len);
  return JSON.parse(new TextDecoder().decode(bytes.subarray(8, 8 + len)), (_k, v: unknown) => {
    if (!v || typeof v !== 'object') return v;
    if ('$num' in v) return Number((v as { $num: string }).$num);
    if (!('$array' in v)) return v;
    const ref = v as { $array: TypeName; offset: number; length: number };
    const T = TYPES[ref.$array];
    if (!T) throw new Error(`Packed replay file: unknown array ${String(ref.$array)}`);
    const start = dataStart + ref.offset;
    const end = start + ref.length * T.BYTES_PER_ELEMENT;
    if (end > bytes.length) throw new Error('Packed replay file is cut short.');
    return new T(buffer.slice(start, end));
  });
}

export interface PackedTelemetry {
  season: number;
  round: number;
  /** OpenF1 session the cars come from. Files built before 2026-12-07 lack it (all from current sessions). */
  providerSessionKey?: number;
  cars: Record<string, CarTrace>;
}

export interface ReplayDownloads {
  replay: (get: OpenF1Get, race: RaceFixture, onProgress?: (done: number, total: number) => void) => Promise<ReplayData>;
  car: (get: OpenF1Get, race: RaceFixture, driver: number) => Promise<CarTrace>;
}

type FetchFn = (url: string) => Promise<Pick<Response, 'ok' | 'arrayBuffer'>>;

type ArrayType = Float32ArrayConstructor | Int16ArrayConstructor | Uint16ArrayConstructor | Uint8ArrayConstructor;

/** An object whose `fields` are typed arrays of the given types, all as long as its `t`. */
function isTrace(v: unknown, fields: Record<string, ArrayType>): boolean {
  if (!v || typeof v !== 'object') return false;
  const o = v as Record<string, unknown>;
  const t = o.t;
  if (!(t instanceof Float32Array)) return false;
  return Object.entries(fields).every(([k, T]) => o[k] instanceof T && (o[k] as Float32Array).length === t.length);
}

const isTraces = (v: unknown, fields: Record<string, ArrayType>) =>
  !!v && typeof v === 'object' && !Array.isArray(v) && Object.values(v).every((x) => isTrace(x, fields));

/** An array of objects whose `fields` have the given `typeof` (NaN counts as a number). */
const isRecords = (v: unknown, fields: Record<string, 'number' | 'boolean' | 'string'>) =>
  Array.isArray(v) &&
  v.every((x) => !!x && typeof x === 'object' && Object.entries(fields).every(([k, type]) => typeof (x as Record<string, unknown>)[k] === type));

const WEATHER_FIELDS = { t: 'number', air: 'number', track: 'number', humidity: 'number', rainfall: 'boolean', windSpeed: 'number', windDirection: 'number' } as const;
const RADIO_FIELDS = { t: 'number', driver: 'number', url: 'string' } as const;

const CAR_FIELDS = { speed: Uint16Array, throttle: Uint8Array, brake: Uint8Array, gear: Uint8Array, rpm: Uint16Array, drs: Uint8Array };

/** A complete replay for `sessionKey`: every collection present, every trace's arrays matching. */
export function isPackedReplay(v: unknown, sessionKey: number): v is ReplayData {
  const r = v as Partial<ReplayData> | null;
  return (
    !!r &&
    r.schemaVersion === 1 &&
    r.providerSessionKey === sessionKey &&
    isTraces(r.location, { x: Int16Array, y: Int16Array }) &&
    isTraces(r.positions, { position: Uint8Array }) &&
    isTraces(r.intervals, { gap: Float32Array, interval: Float32Array, lapsDown: Uint8Array }) &&
    isRecords(r.weather, WEATHER_FIELDS) &&
    isRecords(r.radio, RADIO_FIELDS)
  );
}

/** One car's complete telemetry: all channels, as long as its times. */
export const isCarTrace = (v: unknown): v is CarTrace => isTrace(v, CAR_FIELDS);

/** A stalled CDN request (or body) gives up after this, so the OpenF1 fallback can start. */
const CDN_TIMEOUT_MS = 30_000;
/** The signal also aborts reading the body, so a stall anywhere ends in the fallback. */
const timedFetch: FetchFn = (url) => fetch(url, { signal: AbortSignal.timeout(CDN_TIMEOUT_MS) });

/**
 * Downloads that read the race's packed files under `base` first and fall back to OpenF1 when a file
 * is missing, unreadable, incomplete or for another session. No `base`: OpenF1 only.
 */
export function packedReplayDownloads(base: string | undefined, fallback: ReplayDownloads, fetchFn: FetchFn = timedFetch): ReplayDownloads {
  if (!base) return fallback;
  const root = base.replace(/\/+$/, '');
  const file = async (name: string) => {
    const res = await fetchFn(`${root}/${name}`);
    if (!res.ok) throw new Error(`${name}: not hosted`);
    return unpackReplay(await res.arrayBuffer());
  };
  /** One telemetry file per race holds every car: fetch it once (a failed fetch is retried next time). */
  const telemetry = new Map<string, Promise<PackedTelemetry>>();
  return {
    replay: async (get, race, onProgress) => {
      try {
        onProgress?.(0, 1);
        const v = await file(`${race.season}-${race.round}-replay.bin`);
        if (isPackedReplay(v, race.providerSessionKey)) {
          onProgress?.(1, 1);
          return v;
        }
      } catch {
        // Not hosted or unreadable: OpenF1 below.
      }
      return fallback.replay(get, race, onProgress);
    },
    car: async (get, race, driver) => {
      const key = `${race.season}-${race.round}`;
      let pending = telemetry.get(key);
      if (!pending) {
        pending = file(`${key}-telemetry.bin`) as Promise<PackedTelemetry>;
        telemetry.set(key, pending);
        pending.catch(() => telemetry.delete(key));
      }
      try {
        const v = await pending;
        const sameSession = v.providerSessionKey === undefined || v.providerSessionKey === race.providerSessionKey;
        const car = v.season === race.season && v.round === race.round && sameSession ? v.cars[driver] : undefined;
        if (isCarTrace(car)) return car;
      } catch {
        // Not hosted or unreadable: OpenF1 below.
      }
      return fallback.car(get, race, driver);
    },
  };
}
