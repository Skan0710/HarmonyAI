import { apiClient } from './api';
import { extractEnvelopeData } from '../utils/apiHelpers';
import type { Song, Artist, Album } from '../types/music';

export interface GroupedSearchResults {
  songs: Song[];
  artists: Artist[];
  albums: Album[];
  total: number;
}

export interface SearchApiResponse {
  success: boolean;
  data?: GroupedSearchResults;
  message?: string;
}

export type DiscoverySourceType = 'keyword_search' | 'semantic_search' | 'recommendation' | 'trending' | 'hybrid';

export interface NormalizedArtistSummary {
  id: string;
  name: string;
  avatar?: string;
  profileImage?: string;
  verified?: boolean;
}

export interface NormalizedAlbumSummary {
  id: string;
  title: string;
  coverImage?: string;
  releaseYear?: number;
}

export interface NormalizedGenreSummary {
  id: string;
  name: string;
  slug?: string;
}

export interface NormalizedSongItem {
  type: 'song';
  id: string;
  title: string;
  artist: NormalizedArtistSummary | null;
  album: NormalizedAlbumSummary | null;
  genre: NormalizedGenreSummary | null;
  duration: number;
  durationFormatted: string;
  coverImage?: string;
  audioUrl?: string;
  score: number;
  matchReason?: string;
  source: DiscoverySourceType;
  sources: DiscoverySourceType[];
}

export interface NormalizedArtistItem {
  type: 'artist';
  id: string;
  name: string;
  bio?: string;
  profileImage?: string;
  avatar?: string;
  verified?: boolean;
  genres: string[];
  monthlyListeners?: number;
  score: number;
  matchReason?: string;
  source: DiscoverySourceType;
  sources: DiscoverySourceType[];
}

export interface NormalizedAlbumItem {
  type: 'album';
  id: string;
  title: string;
  artist: NormalizedArtistSummary | null;
  genre: NormalizedGenreSummary | null;
  coverImage?: string;
  releaseYear?: number;
  trackCount?: number;
  score: number;
  matchReason?: string;
  source: DiscoverySourceType;
  sources: DiscoverySourceType[];
}

export interface UnifiedDiscoveryResults {
  artists: NormalizedArtistItem[];
  similarArtists?: NormalizedArtistItem[];
  albums: NormalizedAlbumItem[];
  songs: NormalizedSongItem[];
  recommendedSongs: NormalizedSongItem[];
}

export interface UnifiedDiscoveryPagination {
  page: number;
  limit: number;
  totalPages: {
    artists: number;
    albums: number;
    songs: number;
    recommendedSongs: number;
  };
  hasMore: {
    artists: boolean;
    albums: boolean;
    songs: boolean;
    recommendedSongs: boolean;
  };
}

export interface UnifiedDiscoveryResponse {
  query: string;
  mode: 'all' | 'keyword' | 'semantic' | 'recommendations' | 'hybrid';
  results: UnifiedDiscoveryResults;
  counts: {
    artists: number;
    albums: number;
    songs: number;
    recommendedSongs: number;
    total: number;
  };
  pagination: UnifiedDiscoveryPagination;
  metadata: {
    executedAt: string;
    sourcesUsed: DiscoverySourceType[];
    tookMs: number;
    hasResults: boolean;
    fallbackApplied: boolean;
    userState?: string;
    isAuthenticated: boolean;
  };
}

export interface UnifiedDiscoveryApiResponse {
  success: boolean;
  data?: UnifiedDiscoveryResponse;
  message?: string;
}

export type SuggestionEntityType = 'artist' | 'song' | 'album';
export type SuggestionMatchType = 'exact_prefix' | 'word_prefix' | 'substring';

export interface SearchSuggestionItem {
  id: string;
  title: string;
  type: SuggestionEntityType;
  subtitle?: string;
  coverImage?: string;
  avatar?: string;
  score: number;
  matchType: SuggestionMatchType;
}

export interface SearchSuggestionResponse {
  query: string;
  suggestions: SearchSuggestionItem[];
  total: number;
}

export interface SearchSuggestionApiResponse {
  success: boolean;
  data?: SearchSuggestionResponse;
  message?: string;
}

export const searchGlobal = async (
  query: string,
  limit: number = 10
): Promise<{ results: GroupedSearchResults | null; error: string | null }> => {
  const trimmed = query.trim();
  if (!trimmed) {
    return {
      results: { songs: [], artists: [], albums: [], total: 0 },
      error: null,
    };
  }

  const response = await apiClient<SearchApiResponse>(
    `/search?q=${encodeURIComponent(trimmed)}&limit=${limit}`
  );

  const res = extractEnvelopeData<GroupedSearchResults>(response, "Couldn't search catalog. Try again.");
  return { results: res.data, error: res.error };
};

export const searchUnifiedDiscovery = async (
  options: {
    query?: string;
    mode?: 'all' | 'keyword' | 'semantic' | 'recommendations' | 'hybrid';
    seedSongId?: string;
    page?: number;
    limit?: number;
  } = {}
): Promise<{ discovery: UnifiedDiscoveryResponse | null; error: string | null }> => {
  const queryParams = new URLSearchParams();
  if (options.query) queryParams.append('q', options.query.trim());
  if (options.mode) queryParams.append('mode', options.mode);
  if (options.seedSongId) queryParams.append('seedSongId', options.seedSongId);
  if (options.page) queryParams.append('page', String(options.page));
  if (options.limit) queryParams.append('limit', String(options.limit));

  const endpoint = `/search/discover?${queryParams.toString()}`;
  const response = await apiClient<UnifiedDiscoveryApiResponse>(endpoint);

  const res = extractEnvelopeData<UnifiedDiscoveryResponse>(response, "Couldn't discover music. Try again.");
  return { discovery: res.data, error: res.error };
};

export const getSearchSuggestions = async (
  query: string,
  limit: number = 6
): Promise<{ suggestions: SearchSuggestionItem[]; error: string | null }> => {
  const trimmed = query.trim();
  if (!trimmed) {
    return { suggestions: [], error: null };
  }

  const response = await apiClient<SearchSuggestionApiResponse>(
    `/search/suggestions?q=${encodeURIComponent(trimmed)}&limit=${limit}`
  );

  const res = extractEnvelopeData<SearchSuggestionResponse>(response, "Couldn't get suggestions. Try again.");
  return { suggestions: res.data?.suggestions || [], error: res.error };
};
