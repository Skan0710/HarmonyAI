import assert from 'node:assert/strict';
import { buildEstimationPrompt, parseEstimates } from '../services/featureEstimationService.js';

const good = { known: true, bpm: 171.4, energy: 0.73, valence: 0.33, danceability: 0.51, acousticness: 0, instrumentalness: 0 };

const result = parseEstimates(
  '```json\n' +
    JSON.stringify([
      { i: 0, ...good, mood: 'Energetic' },
      { i: 1, known: false },
      { i: 2, ...good, mood: 'angry' }, // not a mood the app filters on
      { i: 3, ...good, mood: 'sad', energy: 7 },
      { i: 9, ...good, mood: 'sad' }, // not a song we asked about
    ]) +
    '\n```',
  5
);

assert.equal(result.length, 5);
assert.equal(result[0]?.mood, 'energetic');
assert.equal(result[0]?.audioFeatures.bpm, 171);
assert.equal(result[0]?.audioFeatures.energy, 0.73);
assert.deepEqual(result.slice(1), [null, null, null, null]);
assert.throws(() => parseEstimates('Sorry, I cannot help with that.', 1));

assert.match(buildEstimationPrompt([{ title: 'Blinding "Lights"', artist: 'The Weeknd' }]), /0\. "Blinding \\"Lights\\"" by "The Weeknd"/);

console.log('featureEstimation tests passed');
