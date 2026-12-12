import { apiClient } from './api';
import { extractEnvelopeData, extractEnvelopeList, extractSuccess } from '../utils/apiHelpers';
import type { Playlist, Song } from '../types/music';

export interface PlaylistsApiResponse {
  success: boolean;
  data?: Playlist[];
  message?: string;
}

export interface PlaylistApiResponse {
  success: boolean;
  data?: Playlist;
  message?: string;
}

export interface CreatePlaylistParams {
  name: string;
  description?: string;
  coverImage?: string;
  visibility?: 'public' | 'private';
  isCollaborative?: boolean;
  songs?: string[];
}

export interface GeneratedPlaylistTrackDTO {
  song: Song;
  score: number;
  matchScore: number;
  noveltyScore?: number;
  genre: string;
  artist: string;
  durationSeconds: number;
  durationFormatted: string;
}

export interface DurationOptimizationDiagnosticsDTO {
  targetDurationSeconds: number;
  achievedDurationSeconds: number;
  durationVarianceSeconds: number;
  durationToleranceSeconds: number;
  isWithinTolerance: boolean;
  isDurationGoalMet: boolean;
  duplicateTracksPrevented: number;
}

export interface PlaylistDiversityDiagnosticsDTO {
  uniqueArtistsCount: number;
  uniqueGenresCount: number;
  artistDistribution: Record<string, number>;
  genreDistribution: Record<string, number>;
  discoveryPercentage: number;
  recentSkipsFiltered: number;
}

export interface SequencingDiagnosticsDTO {
  strategy: string;
  trackCount: number;
  averageTransitionDelta: number;
  maxTransitionDelta: number;
  smoothnessScore: number;
  sameArtistAdjacentCount: number;
}

export interface DedicatedAIPlaylistResponseData {
  title: string;
  description: string;
  tracks: GeneratedPlaylistTrackDTO[];
  songs?: Song[];
  totalDurationSeconds: number;
  totalDurationFormatted: string;
  trackCount: number;
  candidateCountEvaluated: number;
  durationDiagnostics?: DurationOptimizationDiagnosticsDTO;
  diversityDiagnostics?: PlaylistDiversityDiagnosticsDTO;
  sequencingDiagnostics?: SequencingDiagnosticsDTO;
  preferences?: any;
  metadata?: {
    generatedAt: string;
    requestedBy: string;
    strategy: string;
    promptUsed?: string | null;
  };
}

export interface GenerateAIPlaylistRequestParams {
  prompt?: string;
  duration?: number;
  targetDurationMinutes?: number;
  mood?: string;
  activity?: string;
  genre?: string;
  genres?: string[];
  artist?: string;
  artists?: string[];
  discoveryLevel?: string | number;
  discoveryPercentage?: number;
  sequencingStrategy?: 'balanced' | 'energetic' | 'gradual' | 'discovery';
  count?: number;
  targetSongCount?: number;
}

export interface AIPlaylistApiResponse {
  success: boolean;
  message?: string;
  data?: DedicatedAIPlaylistResponseData;
}

export const fetchUserPlaylistsApi = async (): Promise<{ playlists: Playlist[] | null; error: string | null }> => {
  const response = await apiClient<PlaylistsApiResponse>('/playlists');
  const result = extractEnvelopeList(response, "Couldn't load playlists. Try again.");
  return { playlists: result.items, error: result.error };
};

export const fetchPlaylistByIdApi = async (
  id: string
): Promise<{ playlist: Playlist | null; error: string | null }> => {
  const response = await apiClient<PlaylistApiResponse>(`/playlists/${id}`);
  const res = extractEnvelopeData<Playlist>(response, "Couldn't load playlist. Try again.");
  return { playlist: res.data, error: res.error };
};

export const createPlaylistApi = async (
  params: CreatePlaylistParams
): Promise<{ playlist: Playlist | null; error: string | null }> => {
  const response = await apiClient<PlaylistApiResponse>('/playlists', {
    method: 'POST',
    body: JSON.stringify(params),
  });
  const res = extractEnvelopeData<Playlist>(response, "Couldn't create playlist. Try again.");
  return { playlist: res.data, error: res.error };
};

export const updatePlaylistApi = async (
  id: string,
  params: Partial<CreatePlaylistParams>
): Promise<{ playlist: Playlist | null; error: string | null }> => {
  const response = await apiClient<PlaylistApiResponse>(`/playlists/${id}`, {
    method: 'PUT',
    body: JSON.stringify(params),
  });
  const res = extractEnvelopeData<Playlist>(response, "Couldn't update playlist. Try again.");
  return { playlist: res.data, error: res.error };
};

export const deletePlaylistApi = async (id: string): Promise<{ success: boolean; error: string | null }> => {
  const response = await apiClient<{ success: boolean; message?: string }>(`/playlists/${id}`, {
    method: 'DELETE',
  });
  return extractSuccess(response, "Couldn't delete playlist. Try again.");
};

export const addSongToPlaylistApi = async (
  playlistId: string,
  songId: string
): Promise<{ playlist: Playlist | null; error: string | null }> => {
  const response = await apiClient<PlaylistApiResponse>(`/playlists/${playlistId}/songs`, {
    method: 'POST',
    body: JSON.stringify({ songId }),
  });
  const res = extractEnvelopeData<Playlist>(response, "Couldn't add song to playlist. Try again.");
  return { playlist: res.data, error: res.error };
};

export const removeSongFromPlaylistApi = async (
  playlistId: string,
  songId: string
): Promise<{ playlist: Playlist | null; error: string | null }> => {
  const response = await apiClient<PlaylistApiResponse>(`/playlists/${playlistId}/songs/${songId}`, {
    method: 'DELETE',
  });
  const res = extractEnvelopeData<Playlist>(response, "Couldn't remove song from playlist. Try again.");
  return { playlist: res.data, error: res.error };
};

export const createCollaboratorInviteApi = async (
  playlistId: string
): Promise<{ token: string | null; error: string | null }> => {
  const response = await apiClient<{ success: boolean; data?: { token: string } }>(
    `/playlists/${playlistId}/collaborators/invite`,
    { method: 'POST' }
  );
  const res = extractEnvelopeData<{ token: string }>(response, "Couldn't create an invite link. Try again.");
  return { token: res.data?.token ?? null, error: res.error };
};

export const joinPlaylistApi = async (
  token: string
): Promise<{ playlist: Playlist | null; error: string | null }> => {
  const response = await apiClient<PlaylistApiResponse>('/playlists/join', {
    method: 'POST',
    body: JSON.stringify({ token }),
  });
  const res = extractEnvelopeData<Playlist>(response, "Couldn't join the playlist. Try again.");
  return { playlist: res.data, error: res.error };
};

/** Returns playlist null when the caller removed themselves from a private playlist. */
export const removeCollaboratorApi = async (
  playlistId: string,
  userId: string
): Promise<{ playlist: Playlist | null; error: string | null }> => {
  const response = await apiClient<PlaylistApiResponse>(
    `/playlists/${playlistId}/collaborators/${encodeURIComponent(userId)}`,
    { method: 'DELETE' }
  );
  const res = extractEnvelopeData<Playlist | null>(response, "Couldn't remove the collaborator. Try again.");
  return { playlist: res.data, error: res.error };
};

export const generateAIPlaylistApi = async (
  params: string | GenerateAIPlaylistRequestParams,
  count?: number
): Promise<{ result: DedicatedAIPlaylistResponseData | null; error: string | null }> => {
  const payload = typeof params === 'string' ? { prompt: params, count } : params;
  const response = await apiClient<AIPlaylistApiResponse>('/playlists/ai-generate', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  const res = extractEnvelopeData<DedicatedAIPlaylistResponseData>(response, "Couldn't generate AI playlist. Try again.");
  return { result: res.data, error: res.error };
};
