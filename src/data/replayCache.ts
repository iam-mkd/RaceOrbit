/**
 * Replay data on this computer (IndexedDB: several MB per race, too large for localStorage).
 * Values are structured-cloned, so typed arrays are stored as they are.
 */
const DB = 'raceorbit-replays';
const STORE = 'replays';

export interface ReplayCache {
  get: <T>(key: string) => Promise<T | undefined>;
  put: (key: string, value: unknown) => Promise<void>;
}

let opened: Promise<IDBDatabase> | null = null;

function db(): Promise<IDBDatabase> {
  opened ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      opened = null;
      reject(req.error ?? new Error('IndexedDB unavailable'));
    };
  });
  return opened;
}

function run<T>(mode: IDBTransactionMode, act: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  return db().then(
    (d) =>
      new Promise<T>((resolve, reject) => {
        const req = act(d.transaction(STORE, mode).objectStore(STORE));
        req.onsuccess = () => resolve(req.result as T);
        req.onerror = () => reject(req.error ?? new Error('IndexedDB request failed'));
      }),
  );
}

export const indexedDbReplayCache: ReplayCache = {
  get: (key) => run('readonly', (s) => s.get(key)),
  put: (key, value) => run<unknown>('readwrite', (s) => s.put(value, key)).then(() => undefined),
};
