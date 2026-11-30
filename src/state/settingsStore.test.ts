import { describe, expect, it } from 'vitest';
import type { StateStorage } from 'zustand/middleware';
import { createSettingsStore, defaultSettings, SETTINGS_STORAGE_KEY } from './settingsStore';

function memoryStorage(initial: Record<string, string> = {}): StateStorage & { data: Record<string, string> } {
  const data = { ...initial };
  return {
    data,
    getItem: (k) => data[k] ?? null,
    setItem: (k, v) => {
      data[k] = v;
    },
    removeItem: (k) => {
      delete data[k];
    },
  };
}

describe('settings persistence', () => {
  it('persists changes and restores them in a new store', () => {
    const storage = memoryStorage();
    const a = createSettingsStore(() => storage);
    a.getState().set('quality', 'high');
    a.getState().set('showClouds', false);
    const b = createSettingsStore(() => storage);
    expect(b.getState().quality).toBe('high');
    expect(b.getState().showClouds).toBe(false);
  });

  it('reset restores defaults', () => {
    const s = createSettingsStore(() => memoryStorage());
    s.getState().set('quality', 'low');
    s.getState().reset();
    expect(s.getState().quality).toBe(defaultSettings().quality);
  });

  it('migrates v1 data: keeps known keys, drops the removed rotationSpeed', () => {
    const v1 = JSON.stringify({
      state: { quality: 'low', rotationSpeed: 1.5, showClouds: false, animationEnabled: true, reducedMotion: false, showPerfOverlay: true },
      version: 1,
    });
    const storage = memoryStorage({ [SETTINGS_STORAGE_KEY]: v1 });
    const s = createSettingsStore(() => storage);
    const state = s.getState() as unknown as Record<string, unknown>;
    expect(state.quality).toBe('low');
    expect(state.showClouds).toBe(false);
    expect('rotationSpeed' in state).toBe(false);
    expect(state.halfRefresh).toBe(false);
  });

  it('persists every setting the settings panel edits', () => {
    const storage = memoryStorage();
    const a = createSettingsStore(() => storage);
    a.getState().set('quality', 'low');
    a.getState().set('showClouds', false);
    a.getState().set('animationEnabled', false);
    a.getState().set('halfRefresh', true);
    a.getState().set('reducedMotion', true);
    a.getState().set('showPerfOverlay', true);
    const { set: _s, reset: _r, ...restored } = createSettingsStore(() => storage).getState();
    expect(restored).toEqual({
      quality: 'low',
      showClouds: false,
      animationEnabled: false,
      halfRefresh: true,
      reducedMotion: true,
      showPerfOverlay: true,
    });
  });

  it('fills keys missing from stored v2 data with defaults', () => {
    const partial = JSON.stringify({ state: { quality: 'high' }, version: 2 });
    const s = createSettingsStore(() => memoryStorage({ [SETTINGS_STORAGE_KEY]: partial })).getState();
    expect(s.quality).toBe('high');
    expect(s.showClouds).toBe(defaultSettings().showClouds);
  });

  it('reset is persisted', () => {
    const storage = memoryStorage();
    const a = createSettingsStore(() => storage);
    a.getState().set('quality', 'high');
    a.getState().reset();
    expect(createSettingsStore(() => storage).getState().quality).toBe(defaultSettings().quality);
  });
});
