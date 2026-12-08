import assert from 'node:assert';
import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret-for-collaborator-invites';

const run = async () => {
  const { createCollaboratorInviteToken, readCollaboratorInviteToken } = await import(
    '../services/playlistService.js'
  );
  const { createInviteToken } = await import('../services/tasteCompareService.js');

  console.log('Test 1: an invite round-trips to its playlist');
  const token = createCollaboratorInviteToken('playlist-123');
  assert.strictEqual(readCollaboratorInviteToken(token), 'playlist-123');

  console.log('Test 2: tampered and malformed tokens are rejected');
  assert.strictEqual(readCollaboratorInviteToken(token.slice(0, -2) + 'xx'), null);
  assert.strictEqual(readCollaboratorInviteToken('not-a-token'), null);

  console.log('Test 3: a login token cannot be used as an invite');
  const loginToken = jwt.sign({ id: 'user-1', playlistId: 'playlist-123' }, process.env.JWT_SECRET!);
  assert.strictEqual(readCollaboratorInviteToken(loginToken), null);

  console.log('Test 4: a taste-compare invite cannot be used as a playlist invite');
  assert.strictEqual(readCollaboratorInviteToken(createInviteToken('user-1')), null);

  console.log('Test 5: an invite cannot be used as a login token');
  assert.throws(() => jwt.verify(token, process.env.JWT_SECRET!));

  console.log('Test 6: expired invites are rejected');
  const key = crypto.createHmac('sha256', process.env.JWT_SECRET!).update('playlist-collaborator').digest('hex');
  const expired = jwt.sign(
    { playlistId: 'playlist-123', purpose: 'playlist-collaborator', exp: Math.floor(Date.now() / 1000) - 10 },
    key
  );
  assert.ok(jwt.decode(expired), 'sanity: the expired token is well formed');
  assert.strictEqual(readCollaboratorInviteToken(expired), null);

  console.log('\nAll playlist collaborator invite tests passed.');
};

run().catch((err) => {
  console.error('Playlist collaborator invite test failed:', err);
  process.exit(1);
});
