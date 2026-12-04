import { SongService } from './songService.js';

export interface SongLyricsResult {
  syncedLyrics: string | null;
  plainLyrics: string | null;
  instrumental: boolean;
  source: 'lrclib';
}

interface LrcLibRecord {
  syncedLyrics?: string | null;
  plainLyrics?: string | null;
  instrumental?: boolean;
  duration?: number;
}

interface CacheEntry {
  data: SongLyricsResult;
  expiresAt: number;
}

const LRCLIB_BASE_URL = 'https://lrclib.net/api';
const LRCLIB_HEADERS = {
  'User-Agent': 'HarmonyAI/1.0 (https://harmony-ai-phi.vercel.app)',
  Accept: 'application/json',
};
const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const MAX_CACHE_SIZE = 500;
const REQUEST_TIMEOUT_MS = 6000;

const lyricsCache = new Map<string, CacheEntry>();

function setCache(songId: string, data: SongLyricsResult): void {
  if (lyricsCache.size >= MAX_CACHE_SIZE) {
    const oldestKey = lyricsCache.keys().next().value;
    if (oldestKey) lyricsCache.delete(oldestKey);
  }
  lyricsCache.set(songId, { data, expiresAt: Date.now() + CACHE_TTL_MS });
}

function cleanTrackTitle(title: string): string {
  return title
    .replace(/\s*\((feat\.|ft\.|featuring)[^)]*\)/gi, '')
    .replace(/\s*\[(feat\.|ft\.|featuring)[^\]]*\]/gi, '')
    .replace(/\s*-\s*(remaster(ed)?|radio edit|single version|explicit|clean).*$/i, '')
    .trim();
}

async function fetchJsonWithTimeout<T>(url: string): Promise<T | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      headers: LRCLIB_HEADERS,
      signal: controller.signal,
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

function toLyricsResult(record: LrcLibRecord | null): SongLyricsResult | null {
  if (!record) return null;
  const syncedLyrics = record.syncedLyrics?.trim() || null;
  const plainLyrics = record.plainLyrics?.trim() || null;
  const instrumental = Boolean(record.instrumental);

  if (!syncedLyrics && !plainLyrics && !instrumental) {
    return null;
  }

  return {
    syncedLyrics,
    plainLyrics,
    instrumental,
    source: 'lrclib',
  };
}

export class LyricsService {
  static async getLyricsForSong(songId: string): Promise<SongLyricsResult> {
    const cached = lyricsCache.get(songId);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.data;
    }

    const song = await SongService.getSongById(songId);
    if (!song) {
      const err = new Error('Song not found');
      (err as Error & { statusCode?: number }).statusCode = 404;
      throw err;
    }

    const rawTitle = song.title || '';
    const cleanedTitle = cleanTrackTitle(rawTitle) || rawTitle;
    const artistName =
      typeof song.artist === 'object' && song.artist && 'name' in song.artist
        ? String(song.artist.name)
        : '';
    const albumName =
      typeof song.album === 'object' && song.album && 'title' in song.album
        ? String(song.album.title)
        : '';
    const duration = typeof song.duration === 'number' && song.duration > 0 ? Math.round(song.duration) : undefined;

    // 1. Exact lookup on LRCLIB /api/get
    const getParams = new URLSearchParams({
      track_name: cleanedTitle,
      artist_name: artistName,
    });
    if (albumName) getParams.set('album_name', albumName);
    if (duration) getParams.set('duration', String(duration));

    const exactRecord = await fetchJsonWithTimeout<LrcLibRecord>(`${LRCLIB_BASE_URL}/get?${getParams.toString()}`);
    let result = toLyricsResult(exactRecord);

    // 2. Fallback to LRCLIB /api/search if exact lookup misses
    if (!result && cleanedTitle) {
      const searchParams = new URLSearchParams({
        track_name: cleanedTitle,
      });
      if (artistName) searchParams.set('artist_name', artistName);

      const searchResults = await fetchJsonWithTimeout<LrcLibRecord[]>(
        `${LRCLIB_BASE_URL}/search?${searchParams.toString()}`
      );

      if (Array.isArray(searchResults) && searchResults.length > 0) {
        const bestMatch =
          searchResults.find((r) => Boolean(r.syncedLyrics?.trim())) ||
          searchResults.find((r) => Boolean(r.plainLyrics?.trim())) ||
          searchResults[0];
        result = toLyricsResult(bestMatch);
      }
    }

    const finalResult: SongLyricsResult = result || {
      syncedLyrics: null,
      plainLyrics: null,
      instrumental: false,
      source: 'lrclib',
    };

    setCache(songId, finalResult);
    return finalResult;
  }
}
