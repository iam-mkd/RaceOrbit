import { describe, expect, it, vi } from 'vitest';
import type { ReplayCache } from '../data/replayCache';
import type { RaceFixture } from '../domain/race';
import type { ReplayData } from '../domain/replay';
import { OpenF1Error } from '../data/openf1';
import { createReplayStore, type ReplaySource } from './replayStore';

vi.mock('../data/races/download', () => ({ appOpenF1Get: () => async () => [], downloadCalendarRace: vi.fn() }));
vi.mock('../data/replayCache', () => ({ indexedDbReplayCache: { get: async () => undefined, put: async () => undefined } }));

const race = { season: 2026, round: 22, providerSessionKey: 7 } as RaceFixture;
const replay = { schemaVersion: 1, providerSessionKey: 7 } as ReplayData;

function memoryCache(): ReplayCache & { data: Map<string, unknown> } {
  const data = new Map<string, unknown>();
  return { data, get: async <T,>(k: string) => data.get(k) as T | undefined, put: async (k, v) => void data.set(k, v) };
}

describe('replay data', () => {
  it('downloads once, saves, and reads the saved copy later', async () => {
    const cache = memoryCache();
    const source: ReplaySource = { replay: vi.fn().mockResolvedValue(replay), car: vi.fn() };
    await createReplayStore(cache, source).getState().load(race);
    expect(cache.data.get('2026-22')).toBe(replay);
    const again = { replay: vi.fn(), car: vi.fn() };
    const store = createReplayStore(cache, again);
    await store.getState().load(race);
    expect(again.replay).not.toHaveBeenCalled();
    expect(store.getState().replays['2026-22']).toBe(replay);
  });

  it('downloads again when the saved copy is for another session, and reports failures', async () => {
    const cache = memoryCache();
    cache.data.set('2026-22', { ...replay, providerSessionKey: 1 });
    const source: ReplaySource = { replay: vi.fn().mockRejectedValue(new OpenF1Error('busy', 'live')), car: vi.fn() };
    const store = createReplayStore(cache, source);
    await store.getState().load(race);
    expect(source.replay).toHaveBeenCalled();
    expect(store.getState().status['2026-22']).toBe('busy');
  });
});
