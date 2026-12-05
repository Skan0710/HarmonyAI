import assert from 'node:assert';

process.env.SUPABASE_URL ||= 'http://localhost:54321';
process.env.SUPABASE_ANON_KEY ||= 'test-key';

async function run() {
  const { summarizeYear } = await import('../services/yearInReviewService.js');
  const { matchTracks } = await import('../services/playlistImportService.js');

  const song = (id: string, artist: string) => ({ id, title: id, duration: 180, artist, genre: 'Pop' });
  const summary = summarizeYear(2026, [
    { playedAt: '2026-01-05T10:00:00Z', skipped: false, song: song('a', 'X') },
    { playedAt: '2026-01-05T11:00:00Z', skipped: false, song: song('a', 'X') },
    { playedAt: '2026-03-01T11:00:00Z', skipped: false, song: song('b', 'Y') },
    { playedAt: '2026-03-02T11:00:00Z', skipped: true, song: song('c', 'Z') },
    { playedAt: '2025-12-31T23:00:00Z', skipped: false, song: song('old', 'Z') },
  ]);
  assert.strictEqual(summary.totalPlays, 3);
  assert.strictEqual(summary.skippedPlays, 1);
  assert.strictEqual(summary.estimatedMinutes, 9);
  assert.strictEqual(summary.topSongs[0].name, 'a');
  assert.strictEqual(summary.uniqueArtists, 2);
  assert.deepStrictEqual([summary.playsByMonth[0], summary.playsByMonth[2]], [2, 1]);
  assert.deepStrictEqual(summary.busiestDay, { date: '2026-01-05', plays: 2 });
  assert.strictEqual(summarizeYear(2026, []).busiestDay, null);
  console.log('✓ Year in review summary');

  const catalog = [
    { id: '1', title: 'Hello (Remastered)', artist: 'Adele' },
    { id: '2', title: 'Hello', artist: 'Lionel Richie' },
    { id: '3', title: 'तुम ही हो', artist: 'Arijit Singh' },
  ];
  const result = matchTracks(
    [
      { title: 'Hello', artist: 'Adele' },
      { title: 'तुम ही हो', artist: 'Arijit Singh; Mithoon' },
      { title: 'Hello' },
      { title: 'Missing', artist: 'Nobody' },
    ],
    catalog
  );
  assert.deepStrictEqual(result.matchedSongIds, ['1', '3']);
  assert.strictEqual(result.unmatched.length, 2);
  console.log('✓ CSV import matching');
}

run();
