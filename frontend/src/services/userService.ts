import { apiClient } from './api';
import { extractEnvelopeData } from '../utils/apiHelpers';
import type { Song } from '../types/music';

export interface LikedSongsResponse {
  success: boolean;
  data?: Song[];
  message?: string;
}

export interface ToggleLikeResponse {
  success: boolean;
  data?: {
    likedSongs: string[];
  };
  message?: string;
}

export const fetchLikedSongsApi = async (): Promise<{ songs: Song[] | null; error: string | null }> => {
  const response = await apiClient<LikedSongsResponse>('/users/liked-songs');
  const res = extractEnvelopeData<Song[]>(response, "Couldn't load liked songs. Try again.");
  return { songs: res.data, error: res.error };
};

export const likeSongApi = async (songId: string): Promise<{ likedSongs: string[] | null; error: string | null }> => {
  const response = await apiClient<ToggleLikeResponse>(`/users/liked-songs/${songId}`, {
    method: 'POST',
  });
  const result = extractEnvelopeData<{ likedSongs: string[] }>(response, "Couldn't like song. Try again.");
  return { likedSongs: result.data?.likedSongs ?? null, error: result.error };
};

export const unlikeSongApi = async (songId: string): Promise<{ likedSongs: string[] | null; error: string | null }> => {
  const response = await apiClient<ToggleLikeResponse>(`/users/liked-songs/${songId}`, {
    method: 'DELETE',
  });
  const result = extractEnvelopeData<{ likedSongs: string[] }>(response, "Couldn't unlike song. Try again.");
  return { likedSongs: result.data?.likedSongs ?? null, error: result.error };
};
