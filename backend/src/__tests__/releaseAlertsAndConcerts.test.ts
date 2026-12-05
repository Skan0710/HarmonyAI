import assert from 'node:assert';

process.env.SUPABASE_URL ||= 'http://localhost:54321';
process.env.SUPABASE_ANON_KEY ||= 'test-key';

async function run() {
  const { buildReleaseNotifications } = await import('../services/notificationService.js');
  const { parseTicketmasterEvents } = await import('../services/concertService.js');

  const now = new Date('2026-12-05T00:00:00Z');
  const base = { title: 'T', artistName: 'A', releaseDate: null, releaseYear: 2026, addedAt: '2026-12-01T00:00:00Z' };
  const drafts = buildReleaseNotifications(
    [
      { ...base, id: 'recent-add' },
      { ...base, id: 'dated', releaseDate: '2026-11-20T00:00:00Z' },
      { ...base, id: 'old-date', releaseDate: '2020-01-01T00:00:00Z' },
      { ...base, id: 'back-catalogue', releaseYear: 1999 },
      { ...base, id: 'future', releaseDate: '2027-01-01T00:00:00Z' },
    ],
    now
  );
  assert.deepStrictEqual(drafts.map((d) => d.dedupe_key), ['release:recent-add', 'release:dated']);
  console.log('✓ Release notifications skip back-catalogue and unreleased albums');

  const concerts = parseTicketmasterEvents('Adele', {
    _embedded: {
      events: [
        { id: '1', name: 'Adele Live', url: 'u', _embedded: { attractions: [{ name: 'Adele' }] } },
        { id: '2', name: 'Adele Tribute', url: 'u', _embedded: { attractions: [{ name: 'The Tribute Band' }] } },
      ],
    },
  });
  assert.deepStrictEqual(concerts.map((c) => c.id), ['1']);
  assert.deepStrictEqual(parseTicketmasterEvents('Adele', {}), []);
  console.log('✓ Concert parsing keeps only events that list the artist');
}

run();
