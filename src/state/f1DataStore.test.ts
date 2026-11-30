import { describe, expect, it, vi } from 'vitest';
import type { StateStorage } from 'zustand/middleware';
import { RaceMismatchError } from '../data/jolpica';
import { createF1DataStore, STALE_MS, type F1Api } from './f1DataStore';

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
    await Promise.all([store.getState().refreshStandings(), store.getState().refreshStandings()]);
    await store.getState().refreshStandings();
    expect(api.fetchStandings).toHaveBeenCalledTimes(1);
    advance(STALE_MS);
    await store.getState().refreshStandings();
    expect(api.fetchStandings).toHaveBeenCalledTimes(2);
  });

  it('keeps cached data when a refresh fails, and restores it after a restart', async () => {
    const { api, create, store, advance } = setup();
    await store.getState().refreshStandings();
    await store.getState().loadResults(21);
    api.fetchStandings.mockRejectedValue(new Error('offline'));
    api.fetchResults.mockRejectedValue(new Error('offline'));
    advance(STALE_MS);
    await store.getState().refreshStandings();
    await store.getState().loadResults(21);
    expect(store.getState().standingsFailed).toBe(true);
    expect(store.getState().resultStatus[21]).toBe('failed');
    expect(store.getState().standings?.round).toBe(21);
    const restarted = create();
    expect(restarted.getState().standings?.round).toBe(21);
    expect(restarted.getState().results[21]?.rows).toEqual(rows);
  });

  it("passes the calendar round's weekend and flags a different race as a mismatch", async () => {
    const { api, store } = setup();
    api.fetchResults.mockRejectedValueOnce(new RaceMismatchError('other race'));
    await store.getState().loadResults(22);
    expect(api.fetchResults).toHaveBeenCalledWith(2026, 22, expect.objectContaining({ startDate: '2026-11-27', endDate: '2026-11-29' }));
    expect(store.getState().resultStatus[22]).toBe('mismatch');
    expect(store.getState().results[22]).toBeUndefined();
  });

  it('marks empty results as unpublished and does not cache them', async () => {
    const { api, store } = setup();
    api.fetchResults.mockResolvedValueOnce([]);
    await store.getState().loadResults(22);
    expect(store.getState().resultStatus[22]).toBe('unpublished');
    expect(store.getState().results[22]).toBeUndefined();
    await store.getState().loadResults(22);
    expect(store.getState().results[22]?.rows).toEqual(rows);
    expect(store.getState().resultStatus[22]).toBeUndefined();
  });
});
