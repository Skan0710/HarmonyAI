import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { supabase } from '../config/supabase.js';
import { UserSimilarityService } from './userSimilarityService.js';

export interface TasteVector {
  songs: Map<string, number>;
  artists: Map<string, number>;
  genres: Map<string, number>;
}

export interface TasteComparison {
  matchPercent: number;
  sharedArtists: string[];
  sharedGenres: string[];
  sharedSongCount: number;
}

const shared = (a: Map<string, number>, b: Map<string, number>, limit = 5): string[] =>
  [...a.keys()]
    .filter((key) => b.has(key))
    .sort((x, y) => Math.min(a.get(y)!, b.get(y)!) - Math.min(a.get(x)!, b.get(x)!) || x.localeCompare(y))
    .slice(0, limit);

/** Artists weigh most: exact-song overlap is rare even between similar listeners. */
export function compareTaste(a: TasteVector, b: TasteVector): TasteComparison {
  const similarity = (x: Map<string, number>, y: Map<string, number>) =>
    UserSimilarityService.calculateUserSimilarity(x, y);
  const score =
    0.5 * similarity(a.artists, b.artists) +
    0.35 * similarity(a.genres, b.genres) +
    0.15 * similarity(a.songs, b.songs);

  return {
    matchPercent: Math.round(score * 100),
    sharedArtists: shared(a.artists, b.artists),
    sharedGenres: shared(a.genres, b.genres),
    sharedSongCount: [...a.songs.keys()].filter((id) => b.songs.has(id)).length,
  };
}

const INVITE_PURPOSE = 'taste-compare';

/**
 * A separate derived key means an invite link can never pass verifyToken and
 * be used as a login session.
 */
const inviteKey = (): string => {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error('JWT_SECRET environment variable is required.');
  return crypto.createHmac('sha256', secret).update(INVITE_PURPOSE).digest('hex');
};

export const createInviteToken = (inviterId: string): string =>
  jwt.sign({ inviterId, purpose: INVITE_PURPOSE }, inviteKey(), { expiresIn: '7d' });

export const readInviteToken = (token: string): string | null => {
  try {
    const payload = jwt.verify(token, inviteKey()) as { inviterId?: string; purpose?: string };
    return payload.purpose === INVITE_PURPOSE && payload.inviterId ? payload.inviterId : null;
  } catch {
    return null;
  }
};

const SONG_SELECT = 'id, artists!songs_artist_id_fkey(name), genres!songs_genre_id_fkey(name)';
const LIKE_WEIGHT = 3;
const MAX_PLAY_WEIGHT = 5;

export class TasteCompareService {
  static async loadVector(userId: string): Promise<TasteVector> {
    const db = supabase as any;
    const [liked, history] = await Promise.all([
      db.from('user_liked_songs').select(`songs(${SONG_SELECT})`).eq('user_id', userId).limit(1000),
      db
        .from('listening_history')
        .select(`songs(${SONG_SELECT})`)
        .eq('user_id', userId)
        .eq('skipped', false)
        .order('played_at', { ascending: false })
        .limit(1000),
    ]);
    if (liked.error || history.error) {
      throw new Error(`Failed to load taste data: ${(liked.error || history.error).message}`);
    }

    const vector: TasteVector = { songs: new Map(), artists: new Map(), genres: new Map() };
    const add = (map: Map<string, number>, key: string | undefined, weight: number) => {
      if (key) map.set(key, (map.get(key) || 0) + weight);
    };
    const record = (song: any, weight: number) => {
      add(vector.songs, song.id, weight);
      add(vector.artists, song.artists?.name, weight);
      add(vector.genres, song.genres?.name, weight);
    };

    const plays = new Map<string, { song: any; count: number }>();
    for (const row of history.data || []) {
      if (!row.songs) continue;
      const entry = plays.get(row.songs.id) || { song: row.songs, count: 0 };
      entry.count += 1;
      plays.set(row.songs.id, entry);
    }
    for (const { song, count } of plays.values()) record(song, Math.min(count, MAX_PLAY_WEIGHT));
    for (const row of liked.data || []) if (row.songs) record(row.songs, LIKE_WEIGHT);

    return vector;
  }
}
