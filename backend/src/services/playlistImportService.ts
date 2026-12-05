import { supabase } from '../config/supabase.js';
import { escapePostgrestFilterValue } from '../utils/postgrestFilter.js';

export interface ImportTrack {
  title: string;
  artist?: string;
}

export interface CatalogSong {
  id: string;
  title: string;
  artist: string;
}

export interface MatchResult {
  matchedSongIds: string[];
  unmatched: ImportTrack[];
}

export const MAX_IMPORT_TRACKS = 200;
const BATCH_SIZE = 20;

const stripDecorations = (value: string): string =>
  value
    .replace(/[([][^)\]]*[)\]]/g, ' ')
    .replace(/\s+-\s+.*(remaster|radio edit|version|mix|from ).*$/i, ' ')
    .replace(/\s+(feat\.?|ft\.?|featuring)\s.*$/i, ' ')
    .trim();

/** Unicode-aware so non-Latin titles (e.g. Devanagari) survive normalisation. */
export const normalizeName = (value: string): string =>
  stripDecorations(value)
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ')
    .trim();

const splitArtists = (value: string): string[] =>
  value
    .split(/[,;&]|\bfeat\.?\b|\bft\.?\b/i)
    .map(normalizeName)
    .filter(Boolean);

export function matchTracks(tracks: ImportTrack[], catalog: CatalogSong[]): MatchResult {
  const byTitle = new Map<string, CatalogSong[]>();
  for (const song of catalog) {
    const key = normalizeName(song.title);
    byTitle.set(key, [...(byTitle.get(key) || []), song]);
  }

  const matched = new Set<string>();
  const unmatched: ImportTrack[] = [];

  for (const track of tracks) {
    const candidates = byTitle.get(normalizeName(track.title)) || [];
    const wanted = splitArtists(track.artist || '');
    // Without an artist, only an unambiguous title is trusted.
    const hit =
      wanted.length === 0
        ? candidates.length === 1
          ? candidates[0]
          : undefined
        : candidates.find((c) => splitArtists(c.artist).some((a) => wanted.includes(a)));

    if (hit) matched.add(hit.id);
    else unmatched.push(track);
  }

  return { matchedSongIds: [...matched], unmatched };
}

export class PlaylistImportService {
  private static async loadCandidates(tracks: ImportTrack[]): Promise<CatalogSong[]> {
    const prefixes = [
      ...new Set(
        tracks
          .map((t) => stripDecorations(t.title).replace(/[%_*\\]/g, ' ').trim())
          .filter(Boolean)
      ),
    ];
    const songs = new Map<string, CatalogSong>();

    for (let i = 0; i < prefixes.length; i += BATCH_SIZE) {
      const filter = prefixes
        .slice(i, i + BATCH_SIZE)
        .map((p) => `title.ilike.${escapePostgrestFilterValue(`${p}%`)}`)
        .join(',');
      const { data, error } = await (supabase as any)
        .from('songs')
        .select('id, title, artists!songs_artist_id_fkey(name)')
        .or(filter)
        .limit(1000);
      if (error) throw new Error(`Catalog lookup failed: ${error.message}`);
      for (const row of data || []) {
        songs.set(row.id, { id: row.id, title: row.title, artist: row.artists?.name || '' });
      }
    }

    return [...songs.values()];
  }

  static async importPlaylist(ownerId: string, name: string, tracks: ImportTrack[]) {
    const { matchedSongIds, unmatched } = matchTracks(tracks, await this.loadCandidates(tracks));
    if (matchedSongIds.length === 0) {
      return { playlistId: null, matchedCount: 0, unmatched };
    }

    const { data: playlist, error } = await (supabase as any)
      .from('playlists')
      .insert({ name, description: 'Imported from CSV', owner_id: ownerId, visibility: 'private' })
      .select('id')
      .single();
    if (error) throw new Error(`Failed to create playlist: ${error.message}`);

    const { error: songsError } = await (supabase as any)
      .from('playlist_songs')
      .insert(matchedSongIds.map((songId, position) => ({ playlist_id: playlist.id, song_id: songId, position })));
    if (songsError) {
      await supabase.from('playlists').delete().eq('id', playlist.id);
      throw new Error(`Failed to add imported songs: ${songsError.message}`);
    }

    return { playlistId: playlist.id as string, matchedCount: matchedSongIds.length, unmatched };
  }
}
