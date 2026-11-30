import { create } from 'zustand';

/** The place the globe rests on: the location of the current/next featured event. */
export interface FeaturedLocation {
  lat: number;
  lon: number;
  /** Human-readable reason, e.g. "F1 · Circuit of the Americas". */
  label: string;
}

interface FeaturedLocationState {
  featured: FeaturedLocation | null;
  setFeatured: (location: FeaturedLocation | null) => void;
}

/**
 * Set by the schedule/news layer (M4) while an event or post is being shown;
 * cleared afterwards. The camera glides there and returns there after user
 * exploration. Null = nothing featured: the globe rests on the user's country.
 */
export const useFeaturedLocation = create<FeaturedLocationState>()((set) => ({
  featured: null,
  setFeatured: (featured) => set({ featured }),
}));
