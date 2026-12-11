import assert from 'node:assert/strict';
import { formatAlert, shouldAlert } from '../utils/errorReporter.js';

const alert = formatAlert('GET /api/songs', new Error('boom <!channel>'));
assert.match(alert, /GET \/api\/songs/);
assert.match(alert, /boom/);
assert.ok(!alert.includes('<'), 'mention syntax is neutralised');
assert.ok(formatAlert('x', 'y'.repeat(5000)).length <= 1800);
assert.match(formatAlert('db', { message: 'relation missing' }), /relation missing/);

const start = 1_000_000_000;
const results = Array.from({ length: 12 }, () => shouldAlert(start));
assert.equal(results.filter(Boolean).length, 10, 'alerts are capped per window');
assert.ok(shouldAlert(start + 11 * 60 * 1000), 'the cap resets in the next window');

console.log('errorReporter tests passed');
