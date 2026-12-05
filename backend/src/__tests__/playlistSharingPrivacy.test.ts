import assert from 'node:assert';

process.env.SUPABASE_URL ||= 'http://localhost:54321';
process.env.SUPABASE_ANON_KEY ||= 'test-key';

async function run() {
  const { mapPlaylistRow } = await import('../services/playlistService.js');

  const mapped = mapPlaylistRow({
    id: 'p1',
    name: 'Mix',
    visibility: 'public',
    owner_id: 'u1',
    users: { id: 'u1', name: 'Ana', email: 'ana@example.com', password_hash: 'secret' },
  });

  assert.strictEqual((mapped?.owner as any).name, 'Ana');
  assert.ok(!JSON.stringify(mapped).includes('ana@example.com'), 'owner email must not be exposed');
  assert.ok(!JSON.stringify(mapped).includes('secret'), 'owner password hash must not be exposed');
  console.log('✓ Shared playlist payload does not leak owner credentials or email.');
}

run();
