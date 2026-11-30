import { create } from 'zustand';

interface SelectedCircuitState {
  selectedId: string | null;
  select: (id: string | null) => void;
}

/** The circuit the user clicked: highlighted on the globe, shown in the card. */
export const useSelectedCircuit = create<SelectedCircuitState>()((set) => ({
  selectedId: null,
  select: (selectedId) => set({ selectedId }),
}));
