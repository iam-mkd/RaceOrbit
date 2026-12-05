import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';
import { OpenF1Error, type OpenF1ErrorKind } from '../data/openf1';
import { downloadCalendarRace } from '../data/races/download';
import { parseRaceFixture, type RaceFixture } from '../domain/race';

/** Key of a race, e.g. "2026-22". */
export const raceKey = (season: number, round: number) => `${season}-${round}`;

/** 'loading', or why the latest download failed (the last good copy stays). */
export type RaceStatus = 'loading' | OpenF1ErrorKind;

export interface RaceCacheState {
  /** Downloaded races by `raceKey`, kept for offline use. */
  races: Record<string, RaceFixture>;
  status: Record<string, RaceStatus | undefined>;
  /** Message of the latest failure, by `raceKey`. */
  errors: Record<string, string | undefined>;
  download: (season: number, round: number) => Promise<void>;
}

export type RaceDownloader = (season: number, round: number) => Promise<RaceFixture>;

export const RACE_STORAGE_KEY = 'raceorbit.races';

type Persisted = Pick<RaceCacheState, 'races'>;

/** Stored races this build can read; others (an older schema) are dropped and download again. */
export function readableRaces(stored: unknown): Record<string, RaceFixture> {
  const races: Record<string, RaceFixture> = {};
  const all = (stored as Partial<Persisted> | undefined)?.races;
  for (const [key, raw] of Object.entries(all ?? {})) {
    try {
      const race = parseRaceFixture(raw);
      if (raceKey(race.season, race.round) === key) races[key] = race;
    } catch {
      // Unreadable: skip.
    }
  }
  return races;
}

/** The newer of a downloaded and a bundled copy. */
export function newerRace(a: RaceFixture | null | undefined, b: RaceFixture | null | undefined): RaceFixture | null {
  if (!a || !b) return a ?? b ?? null;
  return Date.parse(a.fetchedAt) >= Date.parse(b.fetchedAt) ? a : b;
}

/** Factory so tests can inject storage and the downloader. */
export function createRaceStore(storage: () => StateStorage, downloader: RaceDownloader) {
  const inFlight = new Set<string>();
  return create<RaceCacheState>()(
    persist(
      (set) => ({
        races: {},
        status: {},
        errors: {},
        download: async (season, round) => {
          const key = raceKey(season, round);
          if (inFlight.has(key)) return;
          inFlight.add(key);
          const mark = (status: RaceStatus | undefined, error?: string) =>
            set((s) => ({ status: { ...s.status, [key]: status }, errors: { ...s.errors, [key]: error } }));
          mark('loading');
          try {
            const race = await downloader(season, round);
            if (race.season !== season || race.round !== round) throw new OpenF1Error('failed', 'OpenF1 returned a different race');
            set((s) => ({ races: { ...s.races, [key]: race } }));
            mark(undefined);
          } catch (e) {
            mark(e instanceof OpenF1Error ? e.kind : 'failed', e instanceof Error ? e.message : String(e));
          } finally {
            inFlight.delete(key);
          }
        },
      }),
      {
        name: RACE_STORAGE_KEY,
        version: 1,
        storage: createJSONStorage(storage),
        merge: (persisted, current) => ({ ...current, races: readableRaces(persisted) }),
        partialize: (s): Persisted => ({ races: s.races }),
      },
    ),
  );
}

export const useRaceCache = createRaceStore(() => window.localStorage, downloadCalendarRace);
