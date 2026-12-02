import { describe, expect, it, vi } from 'vitest';
import type { StateStorage } from 'zustand/middleware';
import { F1_2026 } from '../data/calendar2026';
import { F1_2027 } from '../data/calendar2027';
import { RaceMismatchError } from '../data/jolpica';
import {
  createF1DataStore,
  F1_DATA_STORAGE_KEY,
  mergeF1Data,
  migrateF1Data,
  STALE_MS,
  syncF1DataFromStorage,
  type F1Api,
} from './f1DataStore';

const r = (n: number) => F1_2026[n - 1]!;

function memory(): StateStorage {
  const data = new Map<string, string>();
  return {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

const table = { round: 21, drivers: [], constructors: [] };
const rows = [{ position: '1', name: 'A B', team: 'T', time: '1:00.000' }];

function setup() {
  let time = 1_000_000;
  const storage = memory();
  const api = {
    fetchStandings: vi.fn<F1Api['fetchStandings']>().mockResolvedValue(table),
    fetchResults: vi.fn<F1Api['fetchResults']>().mockResolvedValue(rows),
  };
  const create = () => createF1DataStore(() => storage, api, () => time);
  return { api, create, store: create(), advance: (ms: number) => (time += ms) };
}

describe('f1 data store', () => {
  it('requests standings again only once stale', async () => {
    const { api, store, advance } = setup();
    await Promise.all([store.getState().refreshStandings(2026), store.getState().refreshStandings(2026)]);
    await store.getState().refreshStandings(2026);
    expect(api.fetchStandings).toHaveBeenCalledTimes(1);
    advance(STALE_MS);
    await store.getState().refreshStandings(2026);
    expect(api.fetchStandings).toHaveBeenCalledTimes(2);
  });

  it('keeps cached data when a refresh fails, and restores it after a restart', async () => {
    const { api, create, store, advance } = setup();
    await store.getState().refreshStandings(2026);
    await store.getState().loadResults(r(21));
    api.fetchStandings.mockRejectedValue(new Error('offline'));
    api.fetchResults.mockRejectedValue(new Error('offline'));
    advance(STALE_MS);
    await store.getState().refreshStandings(2026);
    await store.getState().loadResults(r(21));
    expect(store.getState().standingsFailed).toBe(true);
    expect(store.getState().resultStatus['2026-21']).toBe('failed');
    expect(store.getState().standings?.round).toBe(21);
    const restarted = create();
    expect(restarted.getState().standings?.round).toBe(21);
    expect(restarted.getState().results['2026-21']?.rows).toEqual(rows);
  });

  it("passes the calendar round's weekend and flags a different race as a mismatch", async () => {
    const { api, store } = setup();
    api.fetchResults.mockRejectedValueOnce(new RaceMismatchError('other race'));
    await store.getState().loadResults(r(22));
    expect(api.fetchResults).toHaveBeenCalledWith(2026, 22, expect.objectContaining({ startDate: '2026-11-27', endDate: '2026-11-29' }));
    expect(store.getState().resultStatus['2026-22']).toBe('mismatch');
    expect(store.getState().results['2026-22']).toBeUndefined();
  });

  it('marks empty results as unpublished and does not cache them', async () => {
    const { api, store } = setup();
    api.fetchResults.mockResolvedValueOnce([]);
    await store.getState().loadResults(r(22));
    expect(store.getState().resultStatus['2026-22']).toBe('unpublished');
    expect(store.getState().results['2026-22']).toBeUndefined();
    await store.getState().loadResults(r(22));
    expect(store.getState().results['2026-22']?.rows).toEqual(rows);
    expect(store.getState().resultStatus['2026-22']).toBeUndefined();
  });

  it('keeps seasons apart: a new season refetches, and an unpublished one keeps the old standings', async () => {
    const { api, store } = setup();
    await store.getState().refreshStandings(2026);
    api.fetchStandings.mockResolvedValueOnce(null);
    await store.getState().refreshStandings(2027);
    expect(api.fetchStandings).toHaveBeenLastCalledWith(2027);
    expect(store.getState().standings).toMatchObject({ season: 2026, round: 21 });
    await store.getState().refreshStandings(2027);
    expect(store.getState().standings).toMatchObject({ season: 2027, round: 21 });

    await store.getState().loadResults(F1_2027[0]!);
    expect(api.fetchResults).toHaveBeenLastCalledWith(2027, 1, expect.objectContaining({ startDate: '2027-03-12' }));
    expect(Object.keys(store.getState().results)).toEqual(['2027-1']);
  });

  it('migrates a v1 (2026-only) cache to season keys', () => {
    expect(migrateF1Data({ standings: { ...table, fetchedAt: 5 }, results: { 21: { rows, fetchedAt: 5 } } }, 1)).toEqual({
      standings: { ...table, fetchedAt: 5, season: 2026 },
      results: { '2026-21': { rows, fetchedAt: 5 } },
    });
  });

  it('reads a v1 cache from storage after the upgrade', () => {
    const storage = new Map<string, string>([
      [F1_DATA_STORAGE_KEY, JSON.stringify({ state: { standings: { ...table, fetchedAt: 5 }, results: { 23: { rows, fetchedAt: 5 } } }, version: 1 })],
    ]);
    const store = createF1DataStore(() => ({
      getItem: (k) => storage.get(k) ?? null,
      setItem: (k, v) => void storage.set(k, v),
      removeItem: (k) => void storage.delete(k),
    }));
    expect(store.getState().standings?.season).toBe(2026);
    expect(store.getState().results['2026-23']?.rows).toEqual(rows);
  });

  it("drops a superseded season's standings reply", async () => {
    const { api, store } = setup();
    let finish2026: (v: typeof table) => void = () => {};
    api.fetchStandings.mockImplementationOnce(() => new Promise((r) => (finish2026 = r)));
    const old = store.getState().refreshStandings(2026);
    await store.getState().refreshStandings(2027);
    finish2026({ ...table, round: 23 });
    await old;
    expect(store.getState().standings).toMatchObject({ season: 2027 });
  });

  it("merges another window's cache without losing either side's results", () => {
    const row = (fetchedAt: number) => ({ rows, fetchedAt });
    const s26 = (fetchedAt: number) => ({ ...table, season: 2026, fetchedAt });
    const merged = mergeF1Data(
      { standings: s26(10), results: { '2026-22': row(5), '2026-3': row(9) } },
      { standings: s26(20), results: { '2026-22': row(7), '2026-21': row(1) } },
    );
    expect(merged.standings?.fetchedAt).toBe(20);
    expect(merged.results).toEqual({ '2026-21': row(1), '2026-22': row(7), '2026-3': row(9) });
    expect(Object.keys(merged.results)).toEqual(['2026-21', '2026-22', '2026-3']);
    // A later season wins over a newer fetch of the earlier one.
    expect(mergeF1Data({ standings: { ...s26(1), season: 2027 }, results: {} }, { standings: s26(99), results: {} }).standings?.season).toBe(2027);
    expect(mergeF1Data(undefined, { standings: null, results: {} })).toEqual({ standings: null, results: {} });
  });

  it('takes in results another window stored', async () => {
    const shared = memory();
    const api = {
      fetchStandings: vi.fn<F1Api['fetchStandings']>().mockResolvedValue(table),
      fetchResults: vi.fn<F1Api['fetchResults']>().mockResolvedValue(rows),
    };
    const appWindow = createF1DataStore(() => shared, api);
    const wallpaper = createF1DataStore(() => shared, api);
    await appWindow.getState().loadResults(r(15));
    await wallpaper.getState().loadResults(r(22));
    // The wallpaper's write replaced the stored copy; the app window takes it in without losing
    // round 15 and saves the combined cache straight away.
    const stored = () => Object.keys(JSON.parse(shared.getItem(F1_DATA_STORAGE_KEY) as string).state.results);
    expect(stored()).toEqual(['2026-22']);
    await syncF1DataFromStorage(appWindow);
    expect(Object.keys(appWindow.getState().results)).toEqual(['2026-15', '2026-22']);
    expect(stored()).toEqual(['2026-15', '2026-22']);
    // The wallpaper then takes it in and has nothing new to save: no further write.
    const setItem = vi.spyOn(shared, 'setItem');
    await syncF1DataFromStorage(wallpaper);
    expect(Object.keys(wallpaper.getState().results)).toEqual(['2026-15', '2026-22']);
    expect(setItem).not.toHaveBeenCalled();
  });

  it("clears this window's failure when the other window stored newer data, not for the same cache", async () => {
    const shared = memory();
    const api = {
      fetchStandings: vi.fn<F1Api['fetchStandings']>().mockResolvedValue(table),
      fetchResults: vi.fn<F1Api['fetchResults']>().mockResolvedValue(rows),
    };
    let time = 1_000_000;
    const clock = () => time;
    const wallpaper = createF1DataStore(() => shared, api, clock);
    const appWindow = createF1DataStore(() => shared, api, clock);

    api.fetchResults.mockRejectedValueOnce(new Error('offline'));
    api.fetchStandings.mockRejectedValueOnce(new Error('offline'));
    await wallpaper.getState().loadResults(r(22));
    await wallpaper.getState().refreshStandings(2026);
    // Reloading the unchanged cache keeps the failures.
    await syncF1DataFromStorage(wallpaper);
    expect(wallpaper.getState().resultStatus['2026-22']).toBe('failed');
    expect(wallpaper.getState().standingsFailed).toBe(true);

    time += 1000;
    await appWindow.getState().loadResults(r(22));
    await appWindow.getState().refreshStandings(2026);
    await syncF1DataFromStorage(wallpaper);
    expect(wallpaper.getState().results['2026-22']?.rows).toEqual(rows);
    expect(wallpaper.getState().resultStatus['2026-22']).toBeUndefined();
    expect(wallpaper.getState().standingsFailed).toBe(false);
  });

  it('keeps failures when an unchanged, populated cache is reloaded', async () => {
    const { api, store, advance } = setup();
    await store.getState().loadResults(r(22));
    await store.getState().refreshStandings(2026);
    advance(STALE_MS + 1);
    api.fetchResults.mockRejectedValueOnce(new Error('offline'));
    api.fetchStandings.mockRejectedValueOnce(new Error('offline'));
    await store.getState().loadResults(r(22));
    await store.getState().refreshStandings(2026);
    await syncF1DataFromStorage(store);
    expect(store.getState().resultStatus['2026-22']).toBe('failed');
    expect(store.getState().standingsFailed).toBe(true);
  });

  it('merges in a round the other window stores during a sync', async () => {
    const shared = memory();
    const api = {
      fetchStandings: vi.fn<F1Api['fetchStandings']>().mockResolvedValue(table),
      fetchResults: vi.fn<F1Api['fetchResults']>().mockResolvedValue(rows),
    };
    // What the wallpaper stores right after the app window's reload: round 22 only.
    const later = memory();
    await createF1DataStore(() => later, api).getState().loadResults(r(22));
    let reads: number | undefined;
    const racing: StateStorage = {
      ...shared,
      getItem: (k) => {
        if (reads !== undefined && ++reads === 2) shared.setItem(k, later.getItem(k) as string);
        return shared.getItem(k);
      },
    };
    const appWindow = createF1DataStore(() => racing, api);
    await appWindow.getState().loadResults(r(15));
    reads = 0;
    await syncF1DataFromStorage(appWindow);
    expect(Object.keys(appWindow.getState().results)).toEqual(['2026-15', '2026-22']);
    expect(Object.keys(JSON.parse(shared.getItem(F1_DATA_STORAGE_KEY) as string).state.results)).toEqual(['2026-15', '2026-22']);
  });
});
