/**
 * Replaces genre-default audio features with per-song estimates, most played first.
 * Usage: npm run features:estimate -- --limit=500            (writes to the database)
 *        npm run features:estimate -- --dry-run              (one batch, writes nothing)
 */
import dotenv from 'dotenv';
dotenv.config();

const BATCH_SIZE = 25;
const DELAY_MS = 7000; // stays under free-tier requests-per-minute limits

async function run() {
  const arg = process.argv.find((a) => a.startsWith('--limit='));
  const limit = Math.max(1, Number(arg?.split('=')[1]) || 500);
  const dryRun = process.argv.includes('--dry-run');

  const { supabase } = await import('../config/supabase.js');
  const { requestEstimates } = await import('../services/featureEstimationService.js');
  const db = supabase as any;

  let processed = 0;
  let updated = 0;
  while (processed < limit) {
    // Rows leave this filter once marked, so the first page is always new work.
    const { data: songs, error } = await db
      .from('songs')
      .select('id, title, recommendation_metadata, artists!songs_artist_id_fkey(name)')
      .is('recommendation_metadata->>featureSource', null)
      .order('play_count', { ascending: false })
      .limit(Math.min(BATCH_SIZE, limit - processed));
    if (error) throw new Error(error.message);
    if (!songs?.length) break;

    const input = songs.map((s: any) => ({ title: s.title, artist: s.artists?.name || 'Unknown' }));
    const estimates = await requestEstimates(input);

    if (dryRun) {
      input.forEach((s: any, i: number) => console.log(`${s.title} - ${s.artist}:`, JSON.stringify(estimates[i])));
      return;
    }

    for (const [i, song] of songs.entries()) {
      const estimate = estimates[i];
      const { error: updateError } = await db
        .from('songs')
        .update({
          ...(estimate ? { audio_features: estimate.audioFeatures, mood: estimate.mood } : {}),
          recommendation_metadata: {
            ...song.recommendation_metadata,
            featureSource: estimate ? 'ai-estimate' : 'unrecognised',
          },
        })
        .eq('id', song.id);
      if (updateError) throw new Error(updateError.message);
      if (estimate) updated += 1;
    }

    processed += songs.length;
    console.log(`Processed ${processed}, estimated ${updated}`);
    if (processed < limit) await new Promise((resolve) => setTimeout(resolve, DELAY_MS));
  }

  console.log(`Done: ${updated} of ${processed} song(s) now have their own estimates.`);
}

run().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
