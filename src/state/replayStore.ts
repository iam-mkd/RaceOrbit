import { create } from 'zustand';
import { OpenF1Error, type OpenF1ErrorKind } from '../data/openf1';
import { downloadCarData, downloadReplay } from '../data/openf1Replay';
import { appOpenF1Get } from '../data/races/download';
import { indexedDbReplayCache, type ReplayCache } from '../data/replayCache';
import { packedReplayDownloads } from '../data/replayPack';
import type { RaceFixture } from '../domain/race';
import type { CarTrace, ReplayData } from '../domain/replay';
import { raceKey } from './raceStore';

export type ReplayStatus = 'loading' | OpenF1ErrorKind;

export interface ReplayDataState {
  /** Replays by `raceKey`, and one car's telemetry by `carKey`. */
  replays: Record<string, ReplayData>;
  cars: Record<string, CarTrace>;
  status: Record<string, ReplayStatus | undefined>;
  errors: Record<string, string | undefined>;
  /** Download progress of a replay: requests done / total. */
  progress: Record<string, [number, number] | undefined>;
  /** From this computer, else from OpenF1 (then saved). */
  load: (race: RaceFixture) => Promise<void>;
  loadCar: (race: RaceFixture, driver: number) => Promise<void>;
}

export const carKey = (race: Pick<RaceFixture, 'season' | 'round'>, driver: number) => `${raceKey(race.season, race.round)}-car-${driver}`;

export interface ReplaySource {
  replay: typeof downloadReplay;
  car: typeof downloadCarData;
}

/** Factory so tests can inject the cache and the downloads. */
export function createReplayStore(cache: ReplayCache, source: ReplaySource, makeGet = appOpenF1Get) {
  const inFlight = new Set<string>();
  // One getter for every download of this store, so their requests share one pace.
  let shared: ReturnType<typeof makeGet> | undefined;
  const get = () => (shared ??= makeGet());
  return create<ReplayDataState>()((set, getState) => {
    const mark = (key: string, status: ReplayStatus | undefined, error?: string) =>
      set((s) => ({ status: { ...s.status, [key]: status }, errors: { ...s.errors, [key]: error } }));
    /** Cached copy if readable, else download and save. Saving failures are not fatal. */
    const fetchOnce = async <T>(key: string, valid: (v: T) => boolean, download: () => Promise<T>, keep: (v: T) => void) => {
      if (inFlight.has(key)) return;
      inFlight.add(key);
      mark(key, 'loading');
      try {
        const cached = await cache.get<T>(key).catch(() => undefined);
        if (cached !== undefined && valid(cached)) keep(cached);
        else {
          const fresh = await download();
          keep(fresh);
          await cache.put(key, fresh).catch(() => undefined);
        }
        mark(key, undefined);
      } catch (e) {
        mark(key, e instanceof OpenF1Error ? e.kind : 'failed', e instanceof Error ? e.message : String(e));
      } finally {
        inFlight.delete(key);
      }
    };
    return {
      replays: {},
      cars: {},
      status: {},
      errors: {},
      progress: {},
      load: async (race) => {
        const key = raceKey(race.season, race.round);
        if (getState().replays[key]) return;
        await fetchOnce<ReplayData>(
          key,
          (v) => v?.schemaVersion === 1 && v.providerSessionKey === race.providerSessionKey,
          () => source.replay(get(), race, (done, total) => set((s) => ({ progress: { ...s.progress, [key]: [done, total] } }))),
          (v) => set((s) => ({ replays: { ...s.replays, [key]: v } })),
        );
      },
      loadCar: async (race, driver) => {
        const key = carKey(race, driver);
        if (getState().cars[key]) return;
        await fetchOnce<CarTrace>(
          key,
          (v) => v?.t instanceof Float32Array,
          () => source.car(get(), race, driver),
          (v) => set((s) => ({ cars: { ...s.cars, [key]: v } })),
        );
      },
    };
  });
}

/** Packed files from VITE_REPLAY_PACK_BASE when set (see data/replayPack.ts), else OpenF1. */
export const useReplayData = createReplayStore(
  indexedDbReplayCache,
  packedReplayDownloads(import.meta.env.VITE_REPLAY_PACK_BASE, { replay: downloadReplay, car: downloadCarData }),
);

export const REPLAY_SPEEDS = [1, 4, 16, 64] as const;

interface ClockState {
  /** Replay time: seconds after the session start. */
  time: number;
  playing: boolean;
  speed: (typeof REPLAY_SPEEDS)[number];
  /** Driver the dashboard follows. */
  focus: number | null;
  setTime: (time: number) => void;
  setPlaying: (playing: boolean) => void;
  setSpeed: (speed: ClockState['speed']) => void;
  setFocus: (focus: number | null) => void;
}

/** Replay clock, shared by the dashboard panels. Not persisted. */
export const useReplayClock = create<ClockState>()((set) => ({
  time: 0,
  playing: false,
  speed: 4,
  focus: null,
  setTime: (time) => set({ time }),
  setPlaying: (playing) => set({ playing }),
  setSpeed: (speed) => set({ speed }),
  setFocus: (focus) => set({ focus }),
}));
