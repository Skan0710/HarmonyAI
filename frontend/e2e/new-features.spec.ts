import { test, expect, type Page } from '@playwright/test';
import { trackPageHealth, expectNoHorizontalOverflow } from './helpers';

const API_BASE = 'http://localhost:5000/api';

const authHeaders = async (page: Page) => {
  const token = await page.evaluate(() => localStorage.getItem('harmonyai_token'));
  expect(token, 'the setup project should have stored a token').toBeTruthy();
  return { Authorization: `Bearer ${token}` };
};

// Each of these pages must render on its own, even before optional API keys or
// migrations are in place; a missing integration shows a message, not a crash.
const pages = [
  { path: '/notifications', heading: /new releases/i },
  { path: '/concerts', heading: /^concerts$/i },
  { path: '/lyrics-search', heading: /find a song by its words/i },
  { path: '/calendar-context', heading: /match your calendar/i },
  { path: '/compare', heading: /compare taste/i },
  { path: '/listen-together', heading: /listen together/i },
  { path: '/integrations', heading: /scrobbling/i },
  { path: '/year-in-review', heading: /in music/i },
];

test.describe('New pages render', () => {
  for (const { path, heading } of pages) {
    test(`${path} loads`, async ({ page }) => {
      const { consoleErrors } = trackPageHealth(page);
      await page.goto(path);
      await expect(page.getByRole('heading', { name: heading }).first()).toBeVisible();
      await expectNoHorizontalOverflow(page);
      // Failed API calls are reported in the UI; only uncaught errors fail this check.
      const uncaught = consoleErrors.filter((e) => !/Failed to load resource|status of [45]\d\d/i.test(e));
      expect(uncaught, uncaught.join('\n')).toHaveLength(0);
    });
  }
});

test.describe('Calendar moods', () => {
  test('suggests a listening mode from an .ics file', async ({ page }) => {
    const start = new Date(Date.now() + 60 * 60 * 1000);
    const end = new Date(start.getTime() + 60 * 60 * 1000);
    const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    const ics = [
      'BEGIN:VCALENDAR',
      'BEGIN:VEVENT',
      'SUMMARY:Exam revision',
      `DTSTART:${stamp(start)}`,
      `DTEND:${stamp(end)}`,
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n');

    await page.goto('/calendar-context');
    await page.locator('input[type="file"]').setInputFiles({
      name: 'calendar.ics',
      mimeType: 'text/calendar',
      buffer: Buffer.from(ics),
    });

    await expect(page.getByText('Exam revision')).toBeVisible();
    await page.getByRole('button', { name: /use study mode/i }).click();
    await expect(page.getByText(/study mode is on/i)).toBeVisible();
  });
});

test.describe('Lyric search', () => {
  test('needs at least three characters', async ({ page }) => {
    await page.goto('/lyrics-search');
    const input = page.getByLabel('Lyrics');
    const submit = page.getByRole('button', { name: /^search$/i });
    await input.fill('hi');
    await expect(submit).toBeDisabled();
    await input.fill('dancing in the dark');
    await expect(submit).toBeEnabled();
  });
});

test.describe('Listen together', () => {
  test('starts and ends a room', async ({ page }) => {
    await page.goto('/listen-together');
    await page.getByRole('button', { name: /start a room/i }).click();
    await expect(page.getByText(/you are hosting/i)).toBeVisible();
    await page.getByRole('button', { name: /end room/i }).click();
    await expect(page.getByRole('button', { name: /start a room/i })).toBeVisible();
  });
});

test.describe('Collaborative playlists', () => {
  test.use({ permissions: ['clipboard-read', 'clipboard-write'] });

  test('new playlists are private, and the owner can copy an invite link', async ({ page, request }) => {
    await page.goto('/playlists');
    const headers = await authHeaders(page);

    const created = await request.post(`${API_BASE}/playlists`, {
      headers,
      data: { name: `E2E collab ${Date.now()}`, isCollaborative: true },
    });
    const body = await created.json();
    const playlistId: string | undefined = body?.data?._id;
    expect(playlistId, JSON.stringify(body)).toBeTruthy();
    expect(body.data.visibility).toBe('private');

    try {
      await page.goto(`/playlists/${playlistId}`);
      await expect(page.getByText(/private playlist/i)).toBeVisible();
      await expect(page.getByRole('region', { name: 'Collaborators' })).toBeVisible();

      await page.getByRole('button', { name: /copy collaborator invite link/i }).click();
      await expect(page.getByText(/invite link copied/i)).toBeVisible();

      const link = await page.evaluate(() => navigator.clipboard.readText());
      expect(link).toContain('/playlists/join/');

      // Opening your own invite is harmless and lands back on the playlist.
      await page.goto(new URL(link).pathname);
      await expect(page).toHaveURL(new RegExp(`/playlists/${playlistId}$`));
    } finally {
      await request.delete(`${API_BASE}/playlists/${playlistId}`, { headers });
    }
  });

  test('a bad invite link shows an error', async ({ page }) => {
    await page.goto('/playlists/join/not-a-real-token');
    await expect(page.getByText(/invalid or has expired/i)).toBeVisible();
  });
});

test.describe('Sidebar groups', () => {
  test('grouped links open and navigate', async ({ page }) => {
    await page.goto('/home');
    const nav = page.getByRole('navigation').first();
    await nav.getByRole('button', { name: /releases & shows/i }).click();
    await nav.getByRole('link', { name: /concerts/i }).click();
    await expect(page).toHaveURL(/\/concerts$/);
  });
});
