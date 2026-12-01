import { describe, expect, it, vi } from 'vitest';
import type { StateStorage } from 'zustand/middleware';
import type { NewsItem } from '../data/news';
import { createNewsStore, NEWS_STALE_MS } from './newsStore';

const memory = (): StateStorage => {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) };
};
const item: NewsItem = { id: '1', headline: 'H', url: 'https://example.com', circuitId: null };

describe('news store', () => {
  it('fetches, skips while fresh, refetches when stale, keeps items on failure', async () => {
    let t = 1000;
    const fetcher = vi.fn<() => Promise<NewsItem[]>>().mockResolvedValueOnce([item]);
    const store = createNewsStore(memory, fetcher, () => t);
    await store.getState().refresh();
    expect(store.getState()).toMatchObject({ items: [item], fetchedAt: 1000, failed: false });

    await store.getState().refresh();
    expect(fetcher).toHaveBeenCalledTimes(1);

    t += NEWS_STALE_MS;
    fetcher.mockRejectedValueOnce(new Error('offline'));
    await store.getState().refresh();
    expect(store.getState()).toMatchObject({ items: [item], fetchedAt: 1000, failed: true });
  });
});
