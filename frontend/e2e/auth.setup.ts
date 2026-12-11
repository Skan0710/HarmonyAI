import { test as setup, expect } from '@playwright/test';

const API_BASE = 'http://localhost:5000/api';
const STORAGE_STATE = 'e2e/.auth/user.json';

// Registration now requires an emailed verification code, so the suite signs in
// once with an existing, already-verified test account and shares that session
// across every worker and spec file (one login call against the rate limiter).
//
//   E2E_EMAIL=you+e2e@example.com E2E_PASSWORD=... npm run test:e2e
//
// Use a dedicated test account: the specs create and delete playlists on it.
setup('authenticate', async ({ page, request }) => {
  const email = process.env.E2E_EMAIL;
  const password = process.env.E2E_PASSWORD;
  expect(
    email && password,
    'Set E2E_EMAIL and E2E_PASSWORD to a verified HarmonyAI test account before running the e2e suite.'
  ).toBeTruthy();

  const response = await request.post(`${API_BASE}/auth/login`, { data: { email, password } });
  const body = await response.json();
  const token = body?.data?.token;
  expect(token, `login failed (${response.status()}): ${body?.message ?? 'no message'}`).toBeTruthy();

  await page.goto('/login');
  await page.evaluate((t) => localStorage.setItem('harmonyai_token', t as string), token);
  // A fresh test account would be sent to the welcome step; mark it as seen.
  await page.evaluate((id) => localStorage.setItem(`harmonyai_onboarded:${id}`, '1'), body.data.user.id);
  await page.goto('/');
  await expect(page.locator('main')).toBeVisible();

  await page.context().storageState({ path: STORAGE_STATE });
});
