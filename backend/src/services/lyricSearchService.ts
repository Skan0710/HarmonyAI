import { supabase } from '../config/supabase.js';
import { EmbeddingService } from './embeddingService.js';
import { SemanticSearchService } from './semanticSearchService.js';
import { escapePostgrestFilterValue } from '../utils/postgrestFilter.js';
import { cached } from '../utils/simpleCache.js';

export interface LyricRow {
  songId: string;
  lyrics: string;
  embedding: number[] | null;
}

export interface LyricMatch {
  songId: string;
  score: number;
  snippet: string;
  matchType: 'line' | 'words' | 'meaning';
}

const MIN_WORD_OVERLAP = 0.6;
const MIN_SIMILARITY = 0.55;

const words = (value: string): string[] =>
  value
    .toLowerCase()
    .replace(/['’]/g, '')
    .split(/[^\p{L}\p{M}\p{N}]+/u)
    .filter(Boolean);

const clip = (line: string): string => (line.length > 120 ? `${line.slice(0, 117)}…` : line);

/**
 * Ranks an exact phrase above scattered words above meaning-only similarity.
 * Only one short line per song is returned, never the full lyrics.
 */
export function rankLyricMatches(
  query: string,
  rows: LyricRow[],
  queryEmbedding: number[] | null,
  limit = 10
): LyricMatch[] {
  const queryWords = [...new Set(words(query))];
  if (queryWords.length === 0) return [];
  const phrase = words(query).join(' ');
  const matches: LyricMatch[] = [];

  for (const row of rows) {
    if (!row.lyrics) continue;
    let bestLine = '';
    let bestOverlap = 0;
    let exact = false;

    for (const line of row.lyrics.split('\n')) {
      const lineWords = words(line);
      if (lineWords.length === 0) continue;
      if (` ${lineWords.join(' ')} `.includes(` ${phrase} `)) {
        exact = true;
        bestLine = line.trim();
        break;
      }
      const set = new Set(lineWords);
      const overlap = queryWords.filter((w) => set.has(w)).length / queryWords.length;
      if (overlap > bestOverlap) {
        bestOverlap = overlap;
        bestLine = line.trim();
      }
    }

    const similarity =
      queryEmbedding && row.embedding?.length === queryEmbedding.length
        ? SemanticSearchService.calculateVectorCosineSimilarity(queryEmbedding, row.embedding)
        : 0;

    if (exact) {
      matches.push({ songId: row.songId, score: 2 + similarity, snippet: clip(bestLine), matchType: 'line' });
    } else if (bestOverlap >= MIN_WORD_OVERLAP) {
      matches.push({ songId: row.songId, score: 1 + bestOverlap, snippet: clip(bestLine), matchType: 'words' });
    } else if (similarity >= MIN_SIMILARITY) {
      matches.push({ songId: row.songId, score: similarity, snippet: clip(bestLine), matchType: 'meaning' });
    }
  }

  return matches.sort((a, b) => b.score - a.score).slice(0, limit);
}

const EMBEDDING_SIZE = 768;
const CACHE_MS = 10 * 60 * 1000;

/**
 * Gemini embeddings stay meaningful when truncated, which keeps rows small.
 * Calls the provider directly so a failure yields null, not the local stub.
 */
export async function embedForLyrics(text: string): Promise<number[] | null> {
  try {
    const vector = await EmbeddingService.getProvider().generateEmbedding(text);
    return vector.slice(0, EMBEDDING_SIZE).map((v) => Number(v.toFixed(5)));
  } catch (err) {
    console.warn('[LyricSearch] embedding failed:', err instanceof Error ? err.message : err);
    return null;
  }
}

const db = supabase as any;
const SEMANTIC_SCAN_LIMIT = 2000;

export class LyricSearchService {
  /** The local fallback embeddings carry no meaning, so they are never used here. */
  static semanticAvailable(): boolean {
    return EmbeddingService.getProvider().name === 'gemini';
  }

  private static async loadCandidates(query: string, semantic: boolean): Promise<LyricRow[]> {
    const rows = new Map<string, LyricRow>();
    const collect = ({ data, error }: any) => {
      if (error) throw new Error(`Lyric search failed: ${error.message}`);
      for (const r of data || []) {
        rows.set(r.song_id, { songId: r.song_id, lyrics: r.lyrics, embedding: r.embedding });
      }
    };
    const columns = 'song_id, lyrics, embedding';

    // Narrow by the longest words so the match works across punctuation and line breaks.
    const keywords = words(query).sort((a, b) => b.length - a.length).slice(0, 3);
    if (keywords.length) {
      const filter = keywords.map((w) => `lyrics.ilike.${escapePostgrestFilterValue(`%${w}%`)}`).join(',');
      collect(await db.from('song_lyrics_index').select(columns).or(filter).limit(500));
    }
    if (semantic) {
      // Cached: reading every vector on each keystroke-sized query is wasteful.
      collect(
        await cached('lyrics:vectors', CACHE_MS, async () => {
          const response = await db
            .from('song_lyrics_index')
            .select(columns)
            .not('embedding', 'is', null)
            .limit(SEMANTIC_SCAN_LIMIT);
          if (response.error) throw new Error(`Lyric search failed: ${response.error.message}`);
          return response;
        })
      );
    }
    return [...rows.values()];
  }

  static async search(query: string, limit = 10) {
    const semantic = this.semanticAvailable();
    const queryEmbedding = semantic ? await embedForLyrics(query) : null;
    const matches = rankLyricMatches(query, await this.loadCandidates(query, semantic), queryEmbedding, limit);
    if (matches.length === 0) return { semantic, results: [] };

    const { data: songs, error } = await db
      .from('songs')
      .select('id, title, artists!songs_artist_id_fkey(name)')
      .in('id', matches.map((m) => m.songId));
    if (error) throw new Error(`Lyric search failed: ${error.message}`);
    const byId = new Map<string, any>((songs || []).map((s: any) => [s.id, s]));

    return {
      semantic,
      results: matches
        .filter((m) => byId.has(m.songId))
        .map((m) => ({
          ...m,
          title: byId.get(m.songId).title,
          artist: byId.get(m.songId).artists?.name || 'Unknown Artist',
        })),
    };
  }
}
