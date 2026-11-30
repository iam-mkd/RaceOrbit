import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';
import { F1_2026 } from '../data/calendar2026';
import { fetchResults, fetchStandings, RaceMismatchError, type ResultRow, type Standings } from '../data/jolpica';

export const SEASON = 2026;
/** Cached data younger than this is not re-requested (the API caches for 10 min). */
export const STALE_MS = 10 * 60_000;

export interface F1DataState {
  standings: (Standings & { fetchedAt: number }) | null;
  /** Keyed by round number. Only published (non-empty) results are kept. */
  results: Record<number, { rows: ResultRow[]; fetchedAt: number }>;
  /** True if the latest request failed; cached data stays on screen. */
  standingsFailed: boolean;
  /** Per round: 'failed' request, 'unpublished' (no results yet), or 'mismatch' (another race came back). */
  resultStatus: Record<number, ResultStatus | undefined>;
}

export type ResultStatus = 'failed' | 'unpublished' | 'mismatch';

export interface F1DataActions {
  refreshStandings: () => Promise<void>;
  loadResults: (round: number) => Promise<void>;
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
        refreshStandings: () =>
          once('standings', async () => {
            if (fresh(get().standings?.fetchedAt)) return;
            try {
              const next = await api.fetchStandings(SEASON);
              set({ standingsFailed: false, ...(next ? { standings: { ...next, fetchedAt: now() } } : {}) });
            } catch {
              set({ standingsFailed: true });
            }
          }),
        loadResults: (round) =>
          once(`results-${round}`, async () => {
            if (fresh(get().results[round]?.fetchedAt)) return;
            const status = (value: ResultStatus | undefined) => {
              set((s) => ({ resultStatus: { ...s.resultStatus, [round]: value } }));
            };
            try {
              // Our calendar's weekend for this round: guards against Jolpica numbering rounds differently.
              const rows = await api.fetchResults(SEASON, round, F1_2026.find((r) => r.round === round));
              if (rows.length === 0) return status('unpublished');
              set((s) => ({ results: { ...s.results, [round]: { rows, fetchedAt: now() } } }));
              status(undefined);
            } catch (e) {
              status(e instanceof RaceMismatchError ? 'mismatch' : 'failed');
            }
          }),
      }),
      {
        name: F1_DATA_STORAGE_KEY,
        version: 1,
        storage: createJSONStorage(storage),
        partialize: (s) => ({ standings: s.standings, results: s.results }),
      },
    ),
  );
}

export const useF1Data = createF1DataStore(() => window.localStorage);

/** Refreshes the standings now and then every STALE_MS. Returns a stop function. */
export function startF1DataRefresh(): () => void {
  const refresh = () => void useF1Data.getState().refreshStandings();
  refresh();
  // A little over STALE_MS, so each tick finds the cache stale.
  const timer = setInterval(refresh, STALE_MS + 1000);
  return () => clearInterval(timer);
}
