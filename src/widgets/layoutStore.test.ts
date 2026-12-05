import { describe, expect, it } from 'vitest';
import type { StateStorage } from 'zustand/middleware';
import { defaultLayout, MIN_OPACITY } from './layout';
import { createLayoutStore, LAYOUT_STORAGE_KEY, LAYOUT_VERSION } from './layoutStore';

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

describe('layout persistence', () => {
  it('persists position, visibility, compact and opacity, and restores them in a new store', () => {
    const storage = memoryStorage();
    const a = createLayoutStore(() => storage);
    a.getState().setPos('timing', { x: 120, y: 80 });
    a.getState().setVisible('news', false);
    a.getState().setCompact('countdown', true);
    a.getState().setOpacity('circuit', 0.5);

    const saved = JSON.parse(storage.data[LAYOUT_STORAGE_KEY]!);
    expect(saved.version).toBe(LAYOUT_VERSION);

    const b = createLayoutStore(() => storage).getState().widgets;
    expect(b.timing.pos).toEqual({ x: 120, y: 80 });
    expect(b.news.visible).toBe(false);
    expect(b.countdown.compact).toBe(true);
    expect(b.circuit.opacity).toBe(0.5);
  });

  it('stores only data, not actions', () => {
    const storage = memoryStorage();
    createLayoutStore(() => storage).getState().setCompact('news', true);
    expect(Object.keys(JSON.parse(storage.data[LAYOUT_STORAGE_KEY]!).state)).toEqual(['widgets']);
  });

  it('setOpacity clamps', () => {
    const s = createLayoutStore(() => memoryStorage());
    s.getState().setOpacity('news', 0);
    expect(s.getState().widgets.news.opacity).toBe(MIN_OPACITY);
  });

  it('resetLayout restores every widget and persists the reset', () => {
    const storage = memoryStorage();
    const a = createLayoutStore(() => storage);
    a.getState().setPos('news', { x: 1, y: 2 });
    a.getState().setVisible('timing', false);
    a.getState().setOpacity('countdown', 0.4);
    a.getState().resetLayout();
    expect(a.getState().widgets).toEqual(defaultLayout());
    expect(createLayoutStore(() => storage).getState().widgets).toEqual(defaultLayout());
  });

  it('migrates an unversioned (v0) entry: keeps valid fields, defaults the rest', () => {
    const v0 = JSON.stringify({
      state: { widgets: { timing: { pos: { x: 5, y: 6 }, visible: false, opacity: 9 }, legacy: { visible: false } } },
      version: 0,
    });
    const s = createLayoutStore(() => memoryStorage({ [LAYOUT_STORAGE_KEY]: v0 }));
    const w = s.getState().widgets;
    expect(w.timing).toEqual({ pos: { x: 5, y: 6 }, visible: false, compact: false, opacity: 1 });
    expect(w.news).toEqual(defaultLayout().news);
    expect('legacy' in w).toBe(false);
  });

  it('migrates v1 window coordinates to the globe area beside the suite sidebar and toolbar', () => {
    const v1 = JSON.stringify({
      state: { widgets: { news: { pos: { x: 1200, y: 600 }, visible: true, compact: false, opacity: 1 }, results: { pos: { x: 40, y: 20 }, visible: true, compact: false, opacity: 1 } } },
      version: 1,
    });
    const w = createLayoutStore(() => memoryStorage({ [LAYOUT_STORAGE_KEY]: v1 })).getState().widgets;
    expect(w.news.pos).toEqual({ x: 1012, y: 544 });
    expect(w.results.pos).toEqual({ x: 0, y: 0 });
    expect(w.standings.pos).toBeNull();
  });

  it('fills in widgets missing from current-version data (added in a later release)', () => {
    const partial = JSON.stringify({ state: { widgets: { news: { pos: null, visible: false, compact: false, opacity: 1 } } }, version: LAYOUT_VERSION });
    const w = createLayoutStore(() => memoryStorage({ [LAYOUT_STORAGE_KEY]: partial })).getState().widgets;
    expect(w.news.visible).toBe(false);
    expect(w.timing).toEqual(defaultLayout().timing);
  });

  it('ignores corrupt JSON and starts from defaults', () => {
    const s = createLayoutStore(() => memoryStorage({ [LAYOUT_STORAGE_KEY]: '{not json' }));
    expect(s.getState().widgets).toEqual(defaultLayout());
  });
});
