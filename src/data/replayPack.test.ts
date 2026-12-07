import { describe, expect, it, vi } from 'vitest';
import type { RaceFixture } from '../domain/race';
import type { CarTrace, ReplayData } from '../domain/replay';
import { packedReplayDownloads, packReplay, unpackReplay, type ReplayDownloads } from './replayPack';

const race = { season: 2026, round: 22, providerSessionKey: 7 } as RaceFixture;
const car: CarTrace = {
  t: Float32Array.of(0, 0.25),
  speed: Uint16Array.of(280, 290),
  throttle: Uint8Array.of(100, 99),
  brake: Uint8Array.of(0, 0),
  gear: Uint8Array.of(7, 8),
  rpm: Uint16Array.of(11000, 11200),
  drs: Uint8Array.of(0, 12),
};
const replay = {
  schemaVersion: 1,
  season: 2026,
  round: 22,
  providerSessionKey: 7,
  fetchedAt: '',
  location: { 1: { t: Float32Array.of(0.5, 1), x: Int16Array.of(-300, 12), y: Int16Array.of(5, -7) } },
  positions: { 1: { t: Float32Array.of(0), position: Uint8Array.of(1) } },
  intervals: { 1: { t: Float32Array.of(3), gap: Float32Array.of(NaN), interval: Float32Array.of(0.4), lapsDown: Uint8Array.of(0) } },
  weather: [{ t: 0, air: 24, track: NaN, humidity: 50, rainfall: false, windSpeed: 1, windDirection: 90 }],
  radio: [{ t: 60, driver: 1, url: 'https://example.org/a.mp3' }],
} as unknown as ReplayData;

const buffer = (bytes: Uint8Array) => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
const hosted = (files: Record<string, unknown>) =>
  vi.fn(async (url: string) => {
    const v = files[url.split('/').pop()!];
    return v === undefined ? { ok: false, arrayBuffer: async () => new ArrayBuffer(0) } : { ok: true, arrayBuffer: async () => buffer(packReplay(v)) };
  });
const openF1 = (): ReplayDownloads => ({ replay: vi.fn().mockResolvedValue({ from: 'openf1' }), car: vi.fn().mockResolvedValue({ from: 'openf1' }) });
const get = async () => [];

describe('packed replay files', () => {
  it('round-trips typed arrays, NaN and plain values', () => {
    const back = unpackReplay(buffer(packReplay(replay))) as ReplayData;
    expect(back).toEqual(replay);
    expect(back.location[1]!.x).toBeInstanceOf(Int16Array);
    expect(Number.isNaN(back.weather[0]!.track)).toBe(true);
    // Each array owns its buffer, so IndexedDB stores it alone, not the whole file.
    expect(back.location[1]!.t.buffer.byteLength).toBe(8);
  });

  it('rejects files that are not packed replays or are cut short', () => {
    expect(() => unpackReplay(new TextEncoder().encode('<html>').buffer as ArrayBuffer)).toThrow(/Not a packed replay/);
    const bytes = packReplay(replay);
    expect(() => unpackReplay(buffer(bytes.subarray(0, bytes.length - 4)))).toThrow(/cut short/);
  });

  it('reads the hosted replay and telemetry, fetching the telemetry file once per race', async () => {
    const fetchFn = hosted({ '2026-22-replay.bin': replay, '2026-22-telemetry.bin': { season: 2026, round: 22, cars: { 1: car, 4: car } } });
    const fallback = openF1();
    const d = packedReplayDownloads('https://cdn.example/replays/', fallback, fetchFn);
    expect(await d.replay(get, race)).toEqual(replay);
    expect(fetchFn).toHaveBeenCalledWith('https://cdn.example/replays/2026-22-replay.bin');
    expect(await d.car(get, race, 1)).toEqual(car);
    expect(await d.car(get, race, 4)).toEqual(car);
    expect(fetchFn).toHaveBeenCalledTimes(2);
    expect(fallback.replay).not.toHaveBeenCalled();
    expect(fallback.car).not.toHaveBeenCalled();
  });

  it('falls back to OpenF1 when a file is missing, for another session, or lacks the car', async () => {
    const fallback = openF1();
    const d = packedReplayDownloads('https://cdn.example', fallback, hosted({ '2026-22-telemetry.bin': { season: 2026, round: 22, cars: {} } }));
    expect(await d.replay(get, race)).toEqual({ from: 'openf1' });
    expect(await d.car(get, race, 1)).toEqual({ from: 'openf1' });
    const other = packedReplayDownloads('https://cdn.example', fallback, hosted({ '2026-22-replay.bin': { ...replay, providerSessionKey: 99 } }));
    expect(await other.replay(get, race)).toEqual({ from: 'openf1' });
    const offline = packedReplayDownloads('https://cdn.example', fallback, () => Promise.reject(new TypeError('Failed to fetch')));
    expect(await offline.replay(get, race)).toEqual({ from: 'openf1' });
    expect(fallback.replay).toHaveBeenCalledTimes(3);
  });

  it('uses hosted telemetry only for the same session (files without a session key still count)', async () => {
    const tel = (providerSessionKey?: number) => ({ season: 2026, round: 22, ...(providerSessionKey ? { providerSessionKey } : {}), cars: { 1: car } });
    for (const [key, hostedCar] of [[7, true], [undefined, true], [99, false]] as const) {
      const fallback = openF1();
      const d = packedReplayDownloads('https://cdn.example', fallback, hosted({ '2026-22-telemetry.bin': tel(key) }));
      expect(await d.car(get, race, 1)).toEqual(hostedCar ? car : { from: 'openf1' });
    }
  });

  it('gives the CDN request a deadline and falls back to OpenF1 when it runs out', async () => {
    const fetchSpy = vi.fn((_url: string, init?: RequestInit) => {
      expect(init?.signal).toBeInstanceOf(AbortSignal);
      return Promise.reject(new DOMException('The operation timed out.', 'TimeoutError'));
    });
    vi.stubGlobal('fetch', fetchSpy);
    try {
      const fallback = openF1();
      expect(await packedReplayDownloads('https://cdn.example', fallback).replay(get, race)).toEqual({ from: 'openf1' });
      expect(fetchSpy).toHaveBeenCalledOnce();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('falls back to OpenF1 for a readable file that is incomplete', async () => {
    const fallback = openF1();
    const d = packedReplayDownloads(
      'https://cdn.example',
      fallback,
      hosted({
        '2026-22-replay.bin': { schemaVersion: 1, providerSessionKey: 7 },
        '2026-22-telemetry.bin': { season: 2026, round: 22, cars: { 1: { t: Float32Array.of(0) }, 4: { ...car, rpm: Uint16Array.of(1) } } },
      }),
    );
    expect(await d.replay(get, race)).toEqual({ from: 'openf1' });
    expect(await d.car(get, race, 1)).toEqual({ from: 'openf1' });
    expect(await d.car(get, race, 4)).toEqual({ from: 'openf1' });
    expect(fallback.car).toHaveBeenCalledTimes(2);
  });

  it('falls back to OpenF1 for malformed weather or radio samples', async () => {
    const { t: _t, ...noTime } = replay.radio[0]!;
    for (const bad of [{ weather: [null] }, { weather: [{ ...replay.weather[0], rainfall: 0 }] }, { radio: [null] }, { radio: [noTime] }]) {
      const fallback = openF1();
      const d = packedReplayDownloads('https://cdn.example', fallback, hosted({ '2026-22-replay.bin': { ...replay, ...bad } }));
      expect(await d.replay(get, race)).toEqual({ from: 'openf1' });
    }
  });

  it('uses OpenF1 only when no host is configured', () => {
    const fallback = openF1();
    expect(packedReplayDownloads(undefined, fallback)).toBe(fallback);
    expect(packedReplayDownloads('', fallback)).toBe(fallback);
  });
});
