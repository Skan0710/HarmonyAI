import assert from 'node:assert/strict';
import { buildAllowedOrigins, isAllowedOrigin, rejectUntrustedOrigins } from '../middlewares/originPolicy.js';

const allowed = buildAllowedOrigins({
  CORS_ORIGIN: '"https://music.example.com/", https://two.example.com',
  FRONTEND_URL: 'https://front.example.com',
});

assert.ok(isAllowedOrigin('https://music.example.com', allowed, true));
assert.ok(isAllowedOrigin('https://two.example.com', allowed, true));
assert.ok(isAllowedOrigin('https://front.example.com', allowed, true));
assert.ok(isAllowedOrigin('https://harmony-ai-phi.vercel.app', allowed, true));
assert.ok(!isAllowedOrigin('https://attacker.vercel.app', allowed, true), 'other Vercel sites are not trusted');
assert.ok(!isAllowedOrigin('https://harmonyai.app.attacker.com', allowed, true));
assert.ok(!isAllowedOrigin('null', allowed, true));
assert.ok(isAllowedOrigin('http://192.168.1.4:5173', allowed, false), 'development allows any origin');

const run = (method: string, origin?: string) => {
  let status = 0;
  let passed = false;
  const res: any = { status: (code: number) => ({ json: () => (status = code) }) };
  rejectUntrustedOrigins(allowed, true)({ method, headers: { origin } } as any, res, () => {
    passed = true;
  });
  return { status, passed };
};

assert.deepEqual(run('POST', 'https://attacker.vercel.app'), { status: 403, passed: false });
assert.deepEqual(run('DELETE', 'https://attacker.vercel.app'), { status: 403, passed: false });
assert.deepEqual(run('POST', 'https://music.example.com'), { status: 0, passed: true });
assert.deepEqual(run('GET', 'https://attacker.vercel.app'), { status: 0, passed: true });
assert.deepEqual(run('POST'), { status: 0, passed: true });

console.log('originPolicy tests passed');
