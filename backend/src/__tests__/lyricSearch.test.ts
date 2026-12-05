import assert from 'node:assert';

process.env.SUPABASE_URL ||= 'http://localhost:54321';
process.env.SUPABASE_ANON_KEY ||= 'test-key';

async function run() {
  const { rankLyricMatches } = await import('../services/lyricSearchService.js');

  const rows = [
    { songId: 'words', lyrics: 'dark the night, we are dancing', embedding: [0, 1] },
    { songId: 'exact', lyrics: 'intro\nDancing in the dark, tonight', embedding: [0, 1] },
    { songId: 'meaning', lyrics: 'moving under midnight skies', embedding: [1, 0] },
    { songId: 'none', lyrics: 'breakfast', embedding: [0, 1] },
    { songId: 'empty', lyrics: '', embedding: [1, 0] },
  ];

  const result = rankLyricMatches('dancing in the dark', rows, [1, 0]);
  assert.deepStrictEqual(result.map((r) => r.songId), ['exact', 'words', 'meaning']);
  assert.strictEqual(result[0].snippet, 'Dancing in the dark, tonight');
  assert.strictEqual(result[0].matchType, 'line');
  assert.ok(!result[0].snippet.includes('intro'), 'only the matching line is returned');

  assert.deepStrictEqual(
    rankLyricMatches('dancing in the dark', rows, null).map((r) => r.songId),
    ['exact', 'words']
  );
  assert.deepStrictEqual(rankLyricMatches('!!!', rows, null), []);
  console.log('✓ Lyric match ranking');
}

run();
