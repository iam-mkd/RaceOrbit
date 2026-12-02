import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';
import { fetchResults, fetchStandings, RaceMismatchError, type ResultRow, type Standings } from '../data/jolpica';
import type { CalendarRound } from '../domain/calendar';
/** Cached data younger than this is not re-requested (the API caches for 10 min). */
export const STALE_MS = 10 * 60_000;

/** Key of a round in `results` and `resultStatus`, e.g. "2026-23". */
export const resultKey = (season: number, round: number) => `${season}-${round}`;

export interface F1DataState {
  /** The latest standings fetched, of `season`. */
  standings: (Standings & { season: number; fetchedAt: number }) | null;
  /** Keyed by `resultKey`. Only published (non-empty) results are kept. */
  results: Record<string, { rows: ResultRow[]; fetchedAt: number }>;
  /** True if the latest request failed; cached data stays on screen. */
  standingsFailed: boolean;
  /** Per round: 'failed' request, 'unpublished' (no results yet), or 'mismatch' (another race came back). */
  resultStatus: Record<string, ResultStatus | undefined>;
}

export type ResultStatus = 'failed' | 'unpublished' | 'mismatch';

export interface F1DataActions {
  refreshStandings: (season: number) => Promise<void>;
  loadResults: (round: CalendarRound) => Promise<void>;
}

export interface F1Api {
  fetchStandings: typeof fetchStandings;
  fetchResults: typeof fetchResults;
}

export const F1_DATA_STORAGE_KEY = 'raceorbit.f1data';

/** Factory so tests can inject storage, API and clock. */
export function createF1DataStore(
  storage: () => StateStorage,
  api: F1Api = { fetchStandings, fetchResults },
  now: () => number = Date.now,
) {
  const inFlight = new Set<string>();
  const once = async (key: string, run: () => Promise<void>) => {
    if (inFlight.has(key)) return;
    inFlight.add(key);
    try {
      await run();
    } finally {
      inFlight.delete(key);
    }
  };
  const fresh = (fetchedAt: number | undefined) => fetchedAt !== undefined && now() - fetchedAt < STALE_MS;

  return create<F1DataState & F1DataActions>()(
    persist(
      (set, get) => ({
        standings: null,
        results: {},
        standingsFailed: false,
        resultStatus: {},
        refreshStandings: (season) =>
          once(`standings-${season}`, async () => {
            const cached = get().standings;
            if (cached?.season === season && fresh(cached.fetchedAt)) return;
            try {
              // Null before the season's first standings: the previous season's stay on screen.
              const next = await api.fetchStandings(season);
              set({ standingsFailed: false, ...(next ? { standings: { ...next, season, fetchedAt: now() } } : {}) });
            } catch {
              set({ standingsFailed: true });
            }
          }),
        loadResults: (round) => {
          const key = resultKey(round.season, round.round);
          return once(`results-${key}`, async () => {
            if (fresh(get().results[key]?.fetchedAt)) return;
            const status = (value: ResultStatus | undefined) => {
              set((s) => ({ resultStatus: { ...s.resultStatus, [key]: value } }));
            };
            try {
              // Our calendar's weekend for this round: guards against Jolpica numbering rounds differently.
              const rows = await api.fetchResults(round.season, round.round, round);
              if (rows.length === 0) return status('unpublished');
              set((s) => ({ results: { ...s.results, [key]: { rows, fetchedAt: now() } } }));
              status(undefined);
            } catch (e) {
              status(e instanceof RaceMismatchError ? 'mismatch' : 'failed');
            }
          });
        },
      }),
      {
        name: F1_DATA_STORAGE_KEY,
        version: 2,
        storage: createJSONStorage(storage),
        migrate: migrateF1Data,
        partialize: (s) => ({ standings: s.standings, results: s.results }),
      },
    ),
  );
}

type Persisted = Pick<F1DataState, 'standings' | 'results'>;

/** v1 (2026 only) had no season: standings gain `season: 2026`, results are re-keyed "2026-<round>". */
export function migrateF1Data(persisted: unknown, version: number): Persisted {
  const p = (persisted ?? {}) as Partial<Persisted>;
  if (version >= 2) return { standings: p.standings ?? null, results: p.results ?? {} };
  const results: Persisted['results'] = {};
  for (const [round, value] of Object.entries(p.results ?? {})) results[resultKey(2026, Number(round))] = value;
  return { standings: p.standings ? { ...p.standings, season: 2026 } : null, results };
}

export const useF1Data = createF1DataStore(() => window.localStorage);

/** Refreshes `season`'s standings now and then every STALE_MS. Returns a stop function. */
export function startF1DataRefresh(season: number): () => void {
  const refresh = () => void useF1Data.getState().refreshStandings(season);
  refresh();
  // A little over STALE_MS, so each tick finds the cache stale.
  const timer = setInterval(refresh, STALE_MS + 1000);
  return () => clearInterval(timer);
}
