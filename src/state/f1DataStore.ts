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
  // The season last asked for: a reply for an earlier one (superseded at a season switch) is dropped.
  let wantedSeason: number | undefined;

  return create<F1DataState & F1DataActions>()(
    persist(
      (set, get) => ({
        standings: null,
        results: {},
        standingsFailed: false,
        resultStatus: {},
        refreshStandings: (season) => {
          wantedSeason = season;
          return once(`standings-${season}`, async () => {
            const cached = get().standings;
            if (cached?.season === season && fresh(cached.fetchedAt)) return;
            try {
              // Null before the season's first standings: the previous season's stay on screen.
              const next = await api.fetchStandings(season);
              if (season !== wantedSeason) return;
              set({ standingsFailed: false, ...(next ? { standings: { ...next, season, fetchedAt: now() } } : {}) });
            } catch {
              if (season === wantedSeason) set({ standingsFailed: true });
            }
          });
        },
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
        merge: (persisted, current) => absorbF1Data(persisted as Persisted | undefined, current),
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

/**
 * Combines the stored cache with this window's data. The app window and the wallpaper both write
 * the same key, so neither may drop the other's results: results are united (newer fetch wins per
 * round) and the standings of the later season, then the newer fetch, are kept. Results are
 * key-sorted so both windows hold them in the same order.
 */
export function mergeF1Data(stored: Persisted | undefined, current: Persisted): Persisted {
  const a = stored?.standings ?? null;
  const b = current.standings;
  const standings = !a || !b ? (a ?? b) : a.season !== b.season ? (a.season > b.season ? a : b) : a.fetchedAt >= b.fetchedAt ? a : b;
  const results: Persisted['results'] = {};
  const all = { ...stored?.results };
  for (const [key, value] of Object.entries(current.results)) {
    const other = all[key];
    if (!other || value.fetchedAt > other.fetchedAt) all[key] = value;
  }
  for (const key of Object.keys(all).sort()) results[key] = all[key]!;
  return { standings, results };
}

/**
 * This window's state with the stored cache merged in. Newer data the other window stored replaces
 * this window's failure for it; the same cache reloaded (same season and fetch time, even as a new
 * object) keeps the failure shown.
 */
function absorbF1Data<S extends F1DataState>(stored: Persisted | undefined, current: S): S {
  const merged = mergeF1Data(stored, current);
  const resultStatus = { ...current.resultStatus };
  for (const [key, value] of Object.entries(merged.results)) {
    const had = current.results[key];
    if (!had || value.fetchedAt > had.fetchedAt) delete resultStatus[key];
  }
  const a = merged.standings;
  const b = current.standings;
  const newerStandings = !!a && (!b || a.season !== b.season || a.fetchedAt > b.fetchedAt);
  return { ...current, ...merged, resultStatus, standingsFailed: current.standingsFailed && !newerStandings };
}

export const useF1Data = createF1DataStore(() => window.localStorage);

type F1DataStore = ReturnType<typeof createF1DataStore>;

const canonical = (p: Persisted | undefined) => JSON.stringify(mergeF1Data(undefined, p ?? { standings: null, results: {} }));

/**
 * Takes in what the other window stored, then saves the combined cache if it holds more than the
 * stored copy (Zustand does not save after a reload). Identical content is not saved again, so the
 * two windows stop notifying each other once they agree.
 */
export async function syncF1DataFromStorage(store: F1DataStore = useF1Data): Promise<void> {
  await store.persist.rehydrate();
  // Read, merge and write in one synchronous step (localStorage is synchronous), so a round the
  // other window stores meanwhile is merged in rather than overwritten.
  const raw = store.persist.getOptions().storage?.getItem(F1_DATA_STORAGE_KEY);
  const stored = (raw instanceof Promise ? await raw : raw)?.state as Persisted | undefined;
  const local = store.getState();
  const next = absorbF1Data(stored, local);
  const merged = canonical(next);
  if (merged !== canonical(stored) || merged !== canonical(local)) store.setState(next);
}

/**
 * Refreshes `season`'s standings now and then every STALE_MS, and takes in what the other
 * window (app or wallpaper) stores meanwhile. Returns a stop function.
 */
export function startF1DataRefresh(season: number): () => void {
  const refresh = () => void useF1Data.getState().refreshStandings(season);
  refresh();
  // A little over STALE_MS, so each tick finds the cache stale.
  const timer = setInterval(refresh, STALE_MS + 1000);
  const onStorage = (e: StorageEvent) => {
    if (e.key === F1_DATA_STORAGE_KEY) void syncF1DataFromStorage();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    clearInterval(timer);
    window.removeEventListener('storage', onStorage);
  };
}
