import { create } from 'zustand';

export type SuitePage = 'home' | 'race';
export type RaceView = 'overview' | 'pace' | 'strategy' | 'replay';

interface SuiteState {
  page: SuitePage;
  /** Race open in Race Explorer; null = the newest bundled or downloaded race. */
  race: { season: number; round: number } | null;
  view: RaceView;
  setPage: (page: SuitePage) => void;
  setView: (view: RaceView) => void;
  /** Opens a race on its Overview. */
  openRace: (season: number, round: number) => void;
  /** Switches Race Explorer to another race, keeping the current view. */
  pickRace: (season: number, round: number) => void;
}

/** Main-window navigation. Not persisted: the app opens on Home. */
export const useSuite = create<SuiteState>()((set) => ({
  page: 'home',
  race: null,
  view: 'overview',
  setPage: (page) => set({ page }),
  setView: (view) => set({ view }),
  openRace: (season, round) => set({ page: 'race', race: { season, round }, view: 'overview' }),
  pickRace: (season, round) => set({ race: { season, round } }),
}));
