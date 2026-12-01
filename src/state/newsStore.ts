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

/** Refreshes the news now and then every NEWS_STALE_MS. Returns a stop function. */
export function startNewsRefresh(): () => void {
  const refresh = () => void useNews.getState().refresh();
  refresh();
  const timer = setInterval(refresh, NEWS_STALE_MS + 1000);
  return () => clearInterval(timer);
}
