import { create } from 'zustand';
import { usePlayerStore } from './usePlayerStore';
import { toast } from './useToastStore';
import {
  createRoomApi,
  joinRoomApi,
  leaveRoomApi,
  readRoomApi,
  updateRoomApi,
  type RoomView,
} from '../services/socialService';

// Polling interval is deliberately modest to stay inside the API's global rate limit.
const SYNC_MS = 5000;
const MAX_DRIFT_SEC = 4;

interface ListenRoomState {
  room: RoomView | null;
  busy: boolean;
  create: () => Promise<void>;
  join: (code: string) => Promise<void>;
  leave: () => Promise<void>;
}

let timer: number | null = null;
let unsubscribe: (() => void) | null = null;

const stopSync = () => {
  if (timer !== null) window.clearInterval(timer);
  timer = null;
  unsubscribe?.();
  unsubscribe = null;
};

const applyHostState = (room: RoomView) => {
  const player = usePlayerStore.getState();
  const { state, song } = room;
  if (!song) return;

  if (player.currentSong?._id !== song._id) {
    player.setAutoplayEnabled(false);
    player.playSong(song, [song]);
    if (!state.isPlaying) usePlayerStore.getState().pause();
    // The new track needs a moment to load; the next tick corrects the position.
    return;
  }
  if (state.playbackRate !== player.playbackRate) player.setPlaybackRate(state.playbackRate);
  if (state.isPlaying !== player.isPlaying) {
    if (state.isPlaying) player.play();
    else player.pause();
  }
  if (Math.abs(player.currentTime - state.positionSec) > MAX_DRIFT_SEC) player.seekTo(state.positionSec);
};

export const useListenRoomStore = create<ListenRoomState>((set, get) => {
  const publish = async (code: string) => {
    const { currentSong, currentTime, isPlaying, playbackRate } = usePlayerStore.getState();
    return updateRoomApi(code, {
      songId: currentSong?._id ?? null,
      positionSec: currentTime,
      isPlaying,
      playbackRate,
    });
  };

  const tick = async () => {
    const room = get().room;
    if (!room) return;
    const { data, error } = room.isHost ? await publish(room.code) : await readRoomApi(room.code);
    if (get().room?.code !== room.code) return;
    if (!data) {
      if (error && /not found|expired/i.test(error)) {
        stopSync();
        set({ room: null });
        toast.info('The listening room has ended.');
      }
      return;
    }
    set({ room: data });
    if (!data.isHost) applyHostState(data);
  };

  const start = (room: RoomView) => {
    stopSync();
    set({ room });
    timer = window.setInterval(tick, SYNC_MS);
    if (room.isHost) {
      // Push track changes and play/pause immediately rather than on the next tick.
      unsubscribe = usePlayerStore.subscribe((now, before) => {
        if (now.currentSong?._id !== before.currentSong?._id || now.isPlaying !== before.isPlaying) {
          publish(room.code);
        }
      });
    }
    tick();
  };

  const enter = async (request: ReturnType<typeof createRoomApi>) => {
    set({ busy: true });
    const { data, error } = await request;
    set({ busy: false });
    if (data) start(data);
    else toast.error(error || "Couldn't enter the room. Try again.");
  };

  return {
    room: null,
    busy: false,
    create: () => enter(createRoomApi()),
    join: (code) => enter(joinRoomApi(code.trim().toUpperCase())),
    leave: async () => {
      const code = get().room?.code;
      stopSync();
      set({ room: null });
      if (code) await leaveRoomApi(code);
    },
  };
});
