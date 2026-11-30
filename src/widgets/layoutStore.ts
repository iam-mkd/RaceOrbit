import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';
import { clampOpacity, defaultLayout, sanitizeLayout, type Layout, type Point, type WidgetId, type WidgetLayout } from './layout';

export interface LayoutState {
  widgets: Layout;
}

export interface LayoutActions {
  setPos: (id: WidgetId, pos: Point | null) => void;
  setVisible: (id: WidgetId, visible: boolean) => void;
  setCompact: (id: WidgetId, compact: boolean) => void;
  setOpacity: (id: WidgetId, opacity: number) => void;
  /** Every widget back to its default place, shown, expanded, default opacity. */
  resetLayout: () => void;
}

export const LAYOUT_STORAGE_KEY = 'raceorbit.layout';
export const LAYOUT_VERSION = 1;

/** Separate factory so tests can inject an in-memory storage. */
export function createLayoutStore(storage: () => StateStorage) {
  return create<LayoutState & LayoutActions>()(
    persist(
      (set) => {
        const patch = (id: WidgetId, p: Partial<WidgetLayout>) =>
          set((s) => ({ widgets: { ...s.widgets, [id]: { ...s.widgets[id], ...p } } }));
        return {
          widgets: defaultLayout(),
          setPos: (id, pos) => patch(id, { pos }),
          setVisible: (id, visible) => patch(id, { visible }),
          setCompact: (id, compact) => patch(id, { compact }),
          setOpacity: (id, opacity) => patch(id, { opacity: clampOpacity(opacity) }),
          resetLayout: () => set({ widgets: defaultLayout() }),
        };
      },
      {
        name: LAYOUT_STORAGE_KEY,
        version: LAYOUT_VERSION,
        storage: createJSONStorage(storage),
        // v0 = any unversioned/foreign shape (e.g. a hand-edited or pre-release
        // entry). Keep what is valid, default the rest.
        migrate: (persisted) => ({ widgets: sanitizeLayout((persisted as Partial<LayoutState> | null)?.widgets) }) as LayoutState & LayoutActions,
        // Also sanitise current-version data, so widgets added later get defaults.
        merge: (persisted, current) => ({
          ...current,
          widgets: sanitizeLayout((persisted as Partial<LayoutState> | undefined)?.widgets),
        }),
        partialize: (s) => ({ widgets: s.widgets }),
      },
    ),
  );
}

export const useLayout = createLayoutStore(() => window.localStorage);
