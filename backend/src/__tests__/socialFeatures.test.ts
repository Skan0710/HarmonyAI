import assert from 'node:assert';
import crypto from 'node:crypto';

process.env.SUPABASE_URL ||= 'http://localhost:54321';
process.env.SUPABASE_ANON_KEY ||= 'test-key';
process.env.JWT_SECRET ||= 'unit-test-secret';

async function run() {
  const { compareTaste, createInviteToken, readInviteToken } = await import('../services/tasteCompareService.js');
  const { ListenRoomStore } = await import('../services/listenRoomService.js');
  const { encryptToken, decryptToken, signLastfm } = await import('../services/scrobbleService.js');
  const { verifyToken, generateToken } = await import('../utils/jwt.js');

  const vector = (artist: string) => ({
    songs: new Map([[`${artist}-song`, 1]]),
    artists: new Map([[artist, 2]]),
    genres: new Map([['Pop', 1]]),
  });
  assert.strictEqual(compareTaste(vector('A'), vector('A')).matchPercent, 100);
  const different = compareTaste(vector('A'), vector('B'));
  assert.strictEqual(different.matchPercent, 35);
  assert.deepStrictEqual(different.sharedGenres, ['Pop']);
  assert.deepStrictEqual(different.sharedArtists, []);

  const invite = createInviteToken('user-1');
  assert.strictEqual(readInviteToken(invite), 'user-1');
  assert.throws(() => verifyToken(invite), 'an invite link must never work as a login token');
  assert.strictEqual(readInviteToken(generateToken('user-1')), null);
  console.log('✓ Taste compare and invite tokens');

  let clock = 1_000_000;
  const rooms = new ListenRoomStore(() => clock);
  const { code } = rooms.create('host', 'Host');
  assert.throws(() => rooms.read(code, 'stranger'), /Join/);
  rooms.join(code.toLowerCase(), 'guest', 'Guest');
  const state = { songId: 's', positionSec: 10, isPlaying: true, playbackRate: 1.5 };
  assert.throws(() => rooms.update(code, 'guest', state), /host/);
  rooms.update(code, 'host', state);
  clock += 4000;
  assert.strictEqual(rooms.read(code, 'guest').state.positionSec, 16);
  rooms.leave(code, 'host');
  assert.throws(() => rooms.read(code, 'guest'), /not found/);
  console.log('✓ Listen-together rooms');

  const encrypted = encryptToken('abc-token');
  assert.ok(!encrypted.includes('abc-token'));
  assert.strictEqual(decryptToken(encrypted), 'abc-token');
  assert.strictEqual(
    signLastfm({ b: '2', a: '1' }, 'secret'),
    crypto.createHash('md5').update('a1b2secret').digest('hex')
  );
  console.log('✓ Scrobble token encryption and Last.fm signing');
}

run();
