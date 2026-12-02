import { describe, expect, it, vi } from 'vitest';
import type { StateStorage } from 'zustand/middleware';
import { F1_2026 } from '../data/calendar2026';
import { F1_2027 } from '../data/calendar2027';
import { RaceMismatchError } from '../data/jolpica';
import { createF1DataStore, F1_DATA_STORAGE_KEY, migrateF1Data, STALE_MS, type F1Api } from './f1DataStore';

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
});
