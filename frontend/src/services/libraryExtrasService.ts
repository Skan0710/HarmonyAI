import { apiClient } from './api';
import { extractEnvelopeData } from '../utils/apiHelpers';
import type { CsvTrack } from '../utils/csvTracks';

export interface RankedItem {
  name: string;
  plays: number;
  artist?: string | null;
}

export interface YearInReview {
  year: number;
  totalPlays: number;
  skippedPlays: number;
  estimatedMinutes: number;
  uniqueSongs: number;
  uniqueArtists: number;
  topSongs: RankedItem[];
  topArtists: RankedItem[];
  topGenres: RankedItem[];
  playsByMonth: number[];
  busiestDay: { date: string; plays: number } | null;
}

export interface ImportResult {
  playlistId: string | null;
  matchedCount: number;
  unmatched: CsvTrack[];
}

export const fetchYearInReviewApi = async (year: number) =>
  extractEnvelopeData<YearInReview>(
    await apiClient(`/users/me/year-in-review?year=${year}`),
    "Couldn't load your year in review. Try again."
  );

export const importPlaylistApi = async (name: string, tracks: CsvTrack[]) =>
  extractEnvelopeData<ImportResult>(
    await apiClient('/playlists/import', { method: 'POST', body: JSON.stringify({ name, tracks }) }),
    "Couldn't import playlist. Try again."
  );
