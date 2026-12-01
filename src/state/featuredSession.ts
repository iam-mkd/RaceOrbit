import { findCircuit } from '../data/circuits';
import type { NewsItem } from '../data/news';
import { CATEGORY_LABEL } from '../domain/circuit';
import type { RaceWeekend } from '../domain/schedule';
import { useFeaturedLocation, type FeaturedLocation } from './featuredLocationStore';

/** Where the globe should rest for a weekend or calendar round: its circuit. Null if the circuit is unknown. */
export function featuredLocationFor(weekend: Pick<RaceWeekend, 'championshipId' | 'circuitId'>): FeaturedLocation | null {
  const circuit = findCircuit(weekend.circuitId);
  if (!circuit) return null;
  return { lat: circuit.lat, lon: circuit.lon, label: `${CATEGORY_LABEL[weekend.championshipId]} · ${circuit.name}` };
}

/** Where the globe should rest while a news post is open: its circuit, if it has one. */
export function featuredLocationForNews(item: Pick<NewsItem, 'circuitId'>): FeaturedLocation | null {
  const circuit = item.circuitId ? findCircuit(item.circuitId) : undefined;
  if (!circuit) return null;
  return { lat: circuit.lat, lon: circuit.lon, label: `News · ${circuit.name}` };
}

type Store = Pick<typeof useFeaturedLocation, 'getState'>;

/** Active holds per store, oldest first; the newest one is featured. */
const holdsByStore = new WeakMap<Store, { location: FeaturedLocation }[]>();

/**
 * Features `location` while it is shown. Returns the release function, which
 * removes this hold; the newest remaining hold (or nothing) is then featured.
 * So a news post shown over the next session hands the globe back to the
 * session when it closes, and an earlier owner never clears a later one.
 */
export function holdFeatured(location: FeaturedLocation, store: Store = useFeaturedLocation): () => void {
  const holds = holdsByStore.get(store) ?? [];
  holdsByStore.set(store, holds);
  const entry = { location };
  holds.push(entry);
  store.getState().setFeatured(location);
  return () => {
    const i = holds.indexOf(entry);
    if (i >= 0) holds.splice(i, 1);
    if (i === holds.length) store.getState().setFeatured(holds[holds.length - 1]?.location ?? null);
  };
}
