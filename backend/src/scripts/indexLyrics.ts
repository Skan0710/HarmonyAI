/**
 * Fetches lyrics from LRCLIB for songs not yet indexed and stores them for search.
 * Usage: npm run lyrics:index -- --limit=200
 */
import dotenv from 'dotenv';
dotenv.config();

const DELAY_MS = 300; // be polite to LRCLIB
const PAGE_SIZE = 1000;

async function run() {
  const arg = process.argv.find((a) => a.startsWith('--limit='));
  const limit = Math.max(1, Number(arg?.split('=')[1]) || 200);

  const { supabase } = await import('../config/supabase.js');
  const { LyricsService } = await import('../services/lyricsService.js');
  const { LyricSearchService, embedForLyrics } = await import('../services/lyricSearchService.js');
  const db = supabase as any;

  const readAll = async (table: string, column: string): Promise<string[]> => {
    const ids: string[] = [];
    for (let from = 0; ; from += PAGE_SIZE) {
      const { data, error } = await db.from(table).select(column).order(column).range(from, from + PAGE_SIZE - 1);
      if (error) throw new Error(`${table}: ${error.message}`);
      ids.push(...data.map((r: any) => r[column]));
      if (data.length < PAGE_SIZE) return ids;
    }
  };

  const indexed = new Set(await readAll('song_lyrics_index', 'song_id'));
  const pending = (await readAll('songs', 'id')).filter((id) => !indexed.has(id)).slice(0, limit);
  const semantic = LyricSearchService.semanticAvailable();
  console.log(`Indexing ${pending.length} song(s). Meaning search: ${semantic ? 'on' : 'off (no Gemini key)'}`);

  let found = 0;
  for (const songId of pending) {
    try {
      const result = await LyricsService.getLyricsForSong(songId);
      const lyrics = (
        result.plainLyrics ||
        result.syncedLyrics?.replace(/^\[[^\]]*\]\s*/gm, '') ||
        ''
      ).trim();
      const embedding = lyrics && semantic ? await embedForLyrics(lyrics.slice(0, 4000)) : null;
      const { error } = await db.from('song_lyrics_index').upsert({ song_id: songId, lyrics, embedding });
      if (error) throw new Error(error.message);
      if (lyrics) found += 1;
    } catch (err) {
      console.warn(`Skipped ${songId}:`, err instanceof Error ? err.message : err);
    }
    await new Promise((resolve) => setTimeout(resolve, DELAY_MS));
  }
  console.log(`Done. Lyrics found for ${found} of ${pending.length}.`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
