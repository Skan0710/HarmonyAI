import { supabase } from '../config/supabase.js';

export interface YearPlay {
  playedAt: string;
  skipped: boolean;
  song: {
    id: string;
    title: string;
    duration: number;
    artist: string | null;
    genre: string | null;
  };
}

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
  /** Plays per month, January first (UTC). */
  playsByMonth: number[];
  busiestDay: { date: string; plays: number } | null;
}

const rank = (counts: Map<string, RankedItem>, limit = 5): RankedItem[] =>
  [...counts.values()].sort((a, b) => b.plays - a.plays || a.name.localeCompare(b.name)).slice(0, limit);

const bump = (counts: Map<string, RankedItem>, key: string, item: Omit<RankedItem, 'plays'>) => {
  const existing = counts.get(key);
  if (existing) existing.plays += 1;
  else counts.set(key, { ...item, plays: 1 });
};

/** Skipped plays are counted separately and never feed the rankings. */
export function summarizeYear(year: number, plays: YearPlay[]): YearInReview {
  const songs = new Map<string, RankedItem>();
  const artists = new Map<string, RankedItem>();
  const genres = new Map<string, RankedItem>();
  const days = new Map<string, number>();
  const playsByMonth = new Array(12).fill(0);
  let totalPlays = 0;
  let skippedPlays = 0;
  let seconds = 0;

  for (const play of plays) {
    const date = new Date(play.playedAt);
    if (date.getUTCFullYear() !== year) continue;
    if (play.skipped) {
      skippedPlays += 1;
      continue;
    }
    totalPlays += 1;
    seconds += play.song.duration || 0;
    playsByMonth[date.getUTCMonth()] += 1;
    const day = date.toISOString().slice(0, 10);
    days.set(day, (days.get(day) || 0) + 1);
    bump(songs, play.song.id, { name: play.song.title, artist: play.song.artist });
    if (play.song.artist) bump(artists, play.song.artist, { name: play.song.artist });
    if (play.song.genre) bump(genres, play.song.genre, { name: play.song.genre });
  }

  const busiest = [...days.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];

  return {
    year,
    totalPlays,
    skippedPlays,
    estimatedMinutes: Math.round(seconds / 60),
    uniqueSongs: songs.size,
    uniqueArtists: artists.size,
    topSongs: rank(songs),
    topArtists: rank(artists),
    topGenres: rank(genres),
    playsByMonth,
    busiestDay: busiest ? { date: busiest[0], plays: busiest[1] } : null,
  };
}

const PAGE_SIZE = 1000;
const MAX_ROWS = 50_000;

export class YearInReviewService {
  static async getYearInReview(userId: string, year: number): Promise<YearInReview> {
    const plays: YearPlay[] = [];

    for (let from = 0; from < MAX_ROWS; from += PAGE_SIZE) {
      const { data, error } = await (supabase as any)
        .from('listening_history')
        .select('played_at, skipped, songs(id, title, duration, artists!songs_artist_id_fkey(name), genres!songs_genre_id_fkey(name))')
        .eq('user_id', userId)
        .gte('played_at', `${year}-01-01T00:00:00Z`)
        .lt('played_at', `${year + 1}-01-01T00:00:00Z`)
        .order('played_at', { ascending: true })
        .range(from, from + PAGE_SIZE - 1);

      if (error) throw new Error(`Failed to load listening history: ${error.message}`);

      for (const row of data || []) {
        if (!row.songs) continue;
        plays.push({
          playedAt: row.played_at,
          skipped: Boolean(row.skipped),
          song: {
            id: row.songs.id,
            title: row.songs.title,
            duration: Number(row.songs.duration) || 0,
            artist: row.songs.artists?.name ?? null,
            genre: row.songs.genres?.name ?? null,
          },
        });
      }

      if (!data || data.length < PAGE_SIZE) break;
    }

    return summarizeYear(year, plays);
  }
}
