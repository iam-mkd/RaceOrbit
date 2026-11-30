import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';
import type { QualityLevel } from '../globe/quality';

export interface Settings {
  quality: QualityLevel;
  showClouds: boolean;
  /** Ambient motion (cloud drift). Off = render on demand only. */
  animationEnabled: boolean;
  /** Idle ambient frames on every 2nd display refresh (input and glides stay at full rate). */
  halfRefresh: boolean;
  /** Shortens camera transitions and removes inertia. */
  reducedMotion: boolean;
  showPerfOverlay: boolean;
}

export interface SettingsActions {
  set: <K extends keyof Settings>(key: K, value: Settings[K]) => void;
  reset: () => void;
}

export const SETTINGS_STORAGE_KEY = 'raceorbit.settings';

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

export function defaultSettings(): Settings {
  return {
    quality: 'medium',
    showClouds: true,
    animationEnabled: true,
    halfRefresh: false,
    reducedMotion: prefersReducedMotion(),
    showPerfOverlay: import.meta.env.DEV,
  };
}

/** Separate factory so tests can inject an in-memory storage. */
export function createSettingsStore(storage: () => StateStorage) {
  return create<Settings & SettingsActions>()(
    persist(
      (set) => ({
        ...defaultSettings(),
        set: (key, value) => set({ [key]: value } as Pick<Settings, typeof key>),
        reset: () => set(defaultSettings()),
      }),
      {
        name: SETTINGS_STORAGE_KEY,
        version: 2,
        storage: createJSONStorage(storage),
        // v2: ambient auto-rotation (and `rotationSpeed`) replaced by
        // travel-to-featured-event. Keep only keys that still exist.
        migrate: (persisted) => {
          const defaults = defaultSettings();
          const old = (persisted ?? {}) as Record<string, unknown>;
          const out: Record<string, unknown> = {};
          for (const key of Object.keys(defaults)) if (key in old) out[key] = old[key];
          return { ...defaults, ...out } as Settings & SettingsActions;
        },
        partialize: ({ set: _s, reset: _r, ...data }) => data,
      },
    ),
  );
}

export const useSettings = createSettingsStore(() => window.localStorage);
