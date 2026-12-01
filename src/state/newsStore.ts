import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';
import { fetchNews, type NewsItem } from '../data/news';

/** Cached news younger than this is not re-requested (the feed's ttl is 100 min; headlines move faster). */
export const NEWS_STALE_MS = 10 * 60_000;
export const NEWS_STORAGE_KEY = 'raceorbit.news';

export interface NewsState {
  items: NewsItem[];
  fetchedAt: number | undefined;
  /** True if the latest request failed; cached items stay on screen. */
  failed: boolean;
  refresh: () => Promise<void>;
}

/** Factory so tests can inject storage, fetch and clock. */
export function createNewsStore(storage: () => StateStorage, fetcher: () => Promise<NewsItem[]> = fetchNews, now: () => number = Date.now) {
  let inFlight = false;
  return create<NewsState>()(
    persist(
      (set, get) => ({
        items: [],
        fetchedAt: undefined,
        failed: false,
        refresh: async () => {
          const { fetchedAt } = get();
          if (inFlight || (fetchedAt !== undefined && now() - fetchedAt < NEWS_STALE_MS)) return;
          inFlight = true;
          try {
            set({ items: await fetcher(), fetchedAt: now(), failed: false });
          } catch {
            set({ failed: true });
          } finally {
            inFlight = false;
          }
        },
      }),
      {
        name: NEWS_STORAGE_KEY,
        version: 1,
        storage: createJSONStorage(storage),
        partialize: (s) => ({ items: s.items, fetchedAt: s.fetchedAt }),
      },
    ),
  );
}

export const useNews = createNewsStore(() => window.localStorage);

/** How often to check; refresh() itself only fetches once the cache is NEWS_STALE_MS old. */
export const NEWS_POLL_MS = 60_000;

/**
 * Refreshes the news now and then checks every NEWS_POLL_MS, so a fetch
 * happens within a minute of the cache going stale (whenever it was fetched)
 * and a failed request is retried a minute later. Returns a stop function.
 */
export function startNewsRefresh(): () => void {
  const refresh = () => void useNews.getState().refresh();
  refresh();
  const timer = setInterval(refresh, NEWS_POLL_MS);
  return () => clearInterval(timer);
}
