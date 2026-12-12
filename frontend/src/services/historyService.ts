import { apiClient } from './api';
import { extractEnvelopeData } from '../utils/apiHelpers';
import type { Song } from '../types/music';

export interface HistoryItem {
  _id: string;
  user: string;
  song: Song;
  playedAt: string;
}

export interface HistoryResponse {
  success: boolean;
  data?: HistoryItem[];
  message?: string;
}

export interface RecentlyPlayedResponse {
  success: boolean;
  data?: Song[];
  message?: string;
}

export const recordPlaybackApi = async (
  songId: string,
  details?: { completed?: boolean; skipped?: boolean; progressPercent?: number }
): Promise<void> => {
  try {
    await apiClient(`/history/record/${songId}`, {
      method: 'POST',
      body: details ? JSON.stringify(details) : undefined,
    });
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('harmony_history_updated', { detail: { songId, ...details } }));
    }
  } catch {}
};

export const fetchListeningHistoryApi = async (
  limit: number = 50
): Promise<{ history: HistoryItem[] | null; error: string | null }> => {
  const response = await apiClient<HistoryResponse>(`/history?limit=${limit}`);
  const res = extractEnvelopeData<HistoryItem[]>(response, "Couldn't load listening history. Try again.");
  return { history: res.data, error: res.error };
};

export const fetchRecentlyPlayedApi = async (
  limit: number = 20
): Promise<{ songs: Song[] | null; error: string | null }> => {
  const response = await apiClient<RecentlyPlayedResponse>(`/history/recently-played?limit=${limit}`);
  const res = extractEnvelopeData<Song[]>(response, "Couldn't load recently played songs. Try again.");
  return { songs: res.data, error: res.error };
};
