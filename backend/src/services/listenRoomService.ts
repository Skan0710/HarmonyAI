import crypto from 'node:crypto';

export interface RoomState {
  songId: string | null;
  positionSec: number;
  isPlaying: boolean;
  playbackRate: number;
}

interface Room {
  code: string;
  hostId: string;
  members: Map<string, { name: string; seenAt: number }>;
  state: RoomState;
  stateAt: number;
  touchedAt: number;
}

export interface RoomView {
  code: string;
  isHost: boolean;
  hostName: string;
  listeners: string[];
  state: RoomState;
}

const ROOM_TTL_MS = 4 * 60 * 60 * 1000;
const PRESENCE_MS = 30 * 1000;
const MAX_ROOMS = 500;
const MAX_MEMBERS = 20;
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export class RoomError extends Error {
  constructor(public statusCode: number, message: string) {
    super(message);
  }
}

/**
 * Rooms live in process memory: they are short-lived and need no history. This
 * assumes a single backend instance; scaling out would need a shared store.
 */
export class ListenRoomStore {
  private rooms = new Map<string, Room>();

  constructor(private now: () => number = Date.now) {}

  private prune(): void {
    for (const [code, room] of this.rooms) {
      if (this.now() - room.touchedAt > ROOM_TTL_MS) this.rooms.delete(code);
    }
  }

  private get(code: string): Room {
    this.prune();
    const room = this.rooms.get(code.toUpperCase());
    if (!room) throw new RoomError(404, 'Room not found or expired');
    return room;
  }

  private view(room: Room, userId: string): RoomView {
    const now = this.now();
    const elapsed = room.state.isPlaying ? ((now - room.stateAt) / 1000) * room.state.playbackRate : 0;
    return {
      code: room.code,
      isHost: room.hostId === userId,
      hostName: room.members.get(room.hostId)?.name || 'Host',
      listeners: [...room.members.values()].filter((m) => now - m.seenAt <= PRESENCE_MS).map((m) => m.name),
      state: { ...room.state, positionSec: room.state.positionSec + elapsed },
    };
  }

  create(userId: string, name: string): RoomView {
    this.prune();
    // One room per host keeps a single account from filling the store.
    for (const [code, room] of this.rooms) if (room.hostId === userId) this.rooms.delete(code);
    if (this.rooms.size >= MAX_ROOMS) throw new RoomError(503, 'Too many active rooms, try again later');

    let code = '';
    do {
      code = Array.from({ length: 8 }, () => ALPHABET[crypto.randomInt(ALPHABET.length)]).join('');
    } while (this.rooms.has(code));

    const now = this.now();
    const room: Room = {
      code,
      hostId: userId,
      members: new Map([[userId, { name, seenAt: now }]]),
      state: { songId: null, positionSec: 0, isPlaying: false, playbackRate: 1 },
      stateAt: now,
      touchedAt: now,
    };
    this.rooms.set(code, room);
    return this.view(room, userId);
  }

  join(code: string, userId: string, name: string): RoomView {
    const room = this.get(code);
    if (!room.members.has(userId) && room.members.size >= MAX_MEMBERS) {
      throw new RoomError(403, 'This room is full');
    }
    room.members.set(userId, { name, seenAt: this.now() });
    return this.view(room, userId);
  }

  read(code: string, userId: string): RoomView {
    const room = this.get(code);
    const member = room.members.get(userId);
    if (!member) throw new RoomError(403, 'Join the room first');
    member.seenAt = this.now();
    return this.view(room, userId);
  }

  update(code: string, userId: string, state: RoomState): RoomView {
    const room = this.get(code);
    if (room.hostId !== userId) throw new RoomError(403, 'Only the host controls playback');
    room.state = state;
    room.stateAt = room.touchedAt = this.now();
    const host = room.members.get(userId);
    if (host) host.seenAt = this.now();
    return this.view(room, userId);
  }

  leave(code: string, userId: string): void {
    const room = this.rooms.get(code.toUpperCase());
    if (!room) return;
    if (room.hostId === userId) this.rooms.delete(room.code);
    else room.members.delete(userId);
  }
}

export const listenRooms = new ListenRoomStore();
