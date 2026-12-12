import { apiClient } from './api';
import { extractEnvelopeData } from '../utils/apiHelpers';
import type { Song } from '../types/music';

export interface TasteComparison {
  friendName: string;
  matchPercent: number;
  sharedArtists: string[];
  sharedGenres: string[];
  sharedSongCount: number;
}

export interface RoomState {
  songId: string | null;
  positionSec: number;
  isPlaying: boolean;
  playbackRate: number;
}

export interface RoomView {
  code: string;
  isHost: boolean;
  hostName: string;
  listeners: string[];
  state: RoomState;
  song: Song | null;
}

export interface IntegrationStatus {
  connections: { provider: 'listenbrainz' | 'lastfm'; username: string }[];
  lastfmAvailable: boolean;
}

const call = async <T>(path: string, method = 'GET', body?: unknown) =>
  extractEnvelopeData<T>(
    await apiClient(`/social${path}`, { method, ...(body ? { body: JSON.stringify(body) } : {}) }),
    "That didn't work. Try again."
  );

export const createTasteInviteApi = () => call<{ token: string }>('/taste-invite', 'POST');
export const compareTasteApi = (token: string) => call<TasteComparison>(`/taste-compare/${encodeURIComponent(token)}`);

export const createRoomApi = () => call<RoomView>('/rooms', 'POST');
export const joinRoomApi = (code: string) => call<RoomView>(`/rooms/${encodeURIComponent(code)}/join`, 'POST');
export const readRoomApi = (code: string) => call<RoomView>(`/rooms/${encodeURIComponent(code)}`);
export const updateRoomApi = (code: string, state: RoomState) => call<RoomView>(`/rooms/${code}`, 'PUT', state);
export const leaveRoomApi = (code: string) => call<{ ok: boolean }>(`/rooms/${code}`, 'DELETE');

export const fetchIntegrationsApi = () => call<IntegrationStatus>('/integrations');
export const connectListenBrainzApi = (token: string) =>
  call<{ username: string }>('/integrations/listenbrainz', 'POST', { token });
export const startLastfmApi = () => call<{ token: string; authUrl: string }>('/integrations/lastfm/start', 'POST');
export const completeLastfmApi = (token: string) =>
  call<{ username: string }>('/integrations/lastfm/complete', 'POST', { token });
export const disconnectIntegrationApi = (provider: string) =>
  call<{ ok: boolean }>(`/integrations/${provider}`, 'DELETE');
export const scrobbleApi = (songId: string, playedSeconds: number) =>
  call<{ sent: string[] }>('/scrobble', 'POST', { songId, playedSeconds });
