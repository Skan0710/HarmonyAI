import { create } from 'zustand';

interface KeyboardShortcutsModalState {
  isOpen: boolean;
  open: () => void;
  close: () => void;
  toggle: () => void;
  setOpen: (value: boolean) => void;
  singleKeys: boolean;
  setSingleKeys: (value: boolean) => void;
}

const SINGLE_KEYS = 'harmony.singleKeyShortcuts';

export const useKeyboardShortcutsModalStore = create<KeyboardShortcutsModalState>((set) => ({
  isOpen: false,
  open: () => set({ isOpen: true }),
  close: () => set({ isOpen: false }),
  toggle: () => set((state) => ({ isOpen: !state.isOpen })),
  setOpen: (value) => set({ isOpen: value }),
  singleKeys: localStorage.getItem(SINGLE_KEYS) !== 'off',
  setSingleKeys: (value) => {
    localStorage.setItem(SINGLE_KEYS, value ? 'on' : 'off');
    set({ singleKeys: value });
  },
}));
