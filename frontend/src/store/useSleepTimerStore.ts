import { create } from 'zustand';
import { usePlayerStore } from './usePlayerStore';
import { toast } from './useToastStore';

/** 'track' means "pause when the current track finishes". */
export type SleepTimerOption = number | 'track';

interface SleepTimerState {
  /** Epoch ms when playback will pause, for minute-based timers. */
  endsAt: number | null;
  endOfTrack: boolean;
  start: (option: SleepTimerOption) => void;
  cancel: () => void;
  /** Called by the player when a track ends. Returns true if playback should stop here. */
  consumeEndOfTrack: () => boolean;
}

let timeoutId: number | null = null;

const clearPending = () => {
  if (timeoutId !== null) window.clearTimeout(timeoutId);
  timeoutId = null;
};

export const useSleepTimerStore = create<SleepTimerState>((set, get) => ({
  endsAt: null,
  endOfTrack: false,

  start: (option) => {
    clearPending();
    if (option === 'track') {
      set({ endsAt: null, endOfTrack: true });
      return;
    }
    const ms = option * 60_000;
    timeoutId = window.setTimeout(() => {
      usePlayerStore.getState().pause();
      timeoutId = null;
      set({ endsAt: null });
      toast.info('Sleep timer finished. Playback paused.');
    }, ms);
    set({ endsAt: Date.now() + ms, endOfTrack: false });
  },

  cancel: () => {
    clearPending();
    set({ endsAt: null, endOfTrack: false });
  },

  consumeEndOfTrack: () => {
    if (!get().endOfTrack) return false;
    set({ endOfTrack: false });
    return true;
  },
}));
