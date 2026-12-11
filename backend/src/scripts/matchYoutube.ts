/**
 * Matches songs to YouTube videos ahead of time, most played first, so listeners
 * don't wait on a search (or hit the daily search quota) when they press play.
 * YouTube allows about 100 searches a day by default; schedule this daily.
 * Usage: npm run youtube:match -- --limit=90
 */
import dotenv from 'dotenv';
dotenv.config();

async function run() {
  if (!process.env.YOUTUBE_API_KEY) throw new Error('YOUTUBE_API_KEY is not set.');

  const arg = process.argv.find((a) => a.startsWith('--limit='));
  const limit = Math.max(1, Number(arg?.split('=')[1]) || 90);

  const { supabase } = await import('../config/supabase.js');
  const { searchYoutube, YoutubeQuotaError } = await import('../services/youtubeService.js');
  const db = supabase as any;

  const { data: songs, error } = await db
    .from('songs')
    .select('id, title, recommendation_metadata, artists!songs_artist_id_fkey(name)')
    .eq('is_published', true)
    .is('youtube_video_id', null)
    // Songs already searched without a result would otherwise block the queue.
    .is('recommendation_metadata->>youtubeSearchedAt', null)
    .order('play_count', { ascending: false })
    .limit(limit);
  if (error) throw new Error(error.message);

  let matched = 0;
  let searched = 0;
  for (const song of songs ?? []) {
    try {
      const videoId = await searchYoutube(song.title, song.artists?.name || '');
      const { error: updateError } = await db
        .from('songs')
        .update({
          youtube_video_id: videoId,
          recommendation_metadata: { ...song.recommendation_metadata, youtubeSearchedAt: new Date().toISOString() },
        })
        .eq('id', song.id);
      if (updateError) throw new Error(updateError.message);
      searched += 1;
      if (videoId) matched += 1;
    } catch (err) {
      if (err instanceof YoutubeQuotaError) {
        console.warn(err.message);
        break;
      }
      console.warn(`Skipped ${song.id}:`, err instanceof Error ? err.message : err);
    }
  }

  console.log(`Searched ${searched} song(s), matched ${matched}.`);
}

run().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
