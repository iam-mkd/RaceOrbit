import { describe, expect, it, vi } from 'vitest';
import type { StateStorage } from 'zustand/middleware';
import { OpenF1Error } from '../data/openf1';
import type { RaceFixture } from '../domain/race';
import { createRaceStore, newerRace, RACE_STORAGE_KEY, readableRaces, type RaceDownloader } from './raceStore';

vi.mock('../data/races/download', () => ({ downloadCalendarRace: vi.fn() }));

function memory(): StateStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

const race = (fetchedAt: string, round = 22): RaceFixture => ({
  schemaVersion: 3,
  provider: 'openf1',
  providerSessionKey: 1,
  season: 2026,
  round,
  session: 'race',
  startsAt: '2026-11-29T16:00:00Z',
  fetchedAt,
  totalLaps: 1,
  drivers: [],
  classification: [],
  grid: {},
  laps: {},
  stints: [],
  pits: [],
  neutralised: [],
});

describe('race cache', () => {
  it('saves a download and reads it back offline', async () => {
    const storage = memory();
    const store = createRaceStore(() => storage, vi.fn<RaceDownloader>().mockResolvedValue(race('2026-12-01T00:00:00Z')));
    await store.getState().download(2026, 22);
    expect(store.getState().races['2026-22']?.fetchedAt).toBe('2026-12-01T00:00:00Z');
    expect(store.getState().status['2026-22']).toBeUndefined();

    const offline = vi.fn<RaceDownloader>().mockRejectedValue(new TypeError('Failed to fetch'));
    const reopened = createRaceStore(() => storage, offline);
    await reopened.persist.rehydrate();
    expect(reopened.getState().races['2026-22']?.fetchedAt).toBe('2026-12-01T00:00:00Z');
    expect(offline).not.toHaveBeenCalled();
  });

  it('keeps the last good copy when a refresh fails, and says why', async () => {
    const storage = memory();
    const downloader = vi.fn<RaceDownloader>().mockResolvedValueOnce(race('2026-12-01T00:00:00Z'));
    const store = createRaceStore(() => storage, downloader);
    await store.getState().download(2026, 22);
    downloader.mockRejectedValueOnce(new OpenF1Error('busy', 'live session'));
    await store.getState().download(2026, 22);
    expect(store.getState().races['2026-22']?.fetchedAt).toBe('2026-12-01T00:00:00Z');
    expect(store.getState().status['2026-22']).toBe('busy');
    expect(store.getState().errors['2026-22']).toBe('live session');
  });

  it('refuses a reply for another round', async () => {
    const store = createRaceStore(() => memory(), vi.fn<RaceDownloader>().mockResolvedValue(race('2026-12-01T00:00:00Z', 21)));
    await store.getState().download(2026, 22);
    expect(store.getState().races).toEqual({});
    expect(store.getState().status['2026-22']).toBe('failed');
  });

  it('drops stored races of an older schema or under the wrong key', () => {
    const stored = { races: { '2026-22': { ...race('x'), schemaVersion: 2 }, '2026-21': race('y'), '2026-20': race('z', 20) } };
    expect(Object.keys(readableRaces(stored))).toEqual(['2026-20']);
    expect(RACE_STORAGE_KEY).toBe('raceorbit.races');
  });

  it('prefers the newer of two copies', () => {
    const a = race('2026-12-01T00:00:00Z');
    const b = race('2026-12-02T00:00:00Z');
    expect(newerRace(a, b)).toBe(b);
    expect(newerRace(null, a)).toBe(a);
  });
});
