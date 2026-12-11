/**
 * Logs server errors and, if ERROR_WEBHOOK_URL is set (a Discord or Slack
 * incoming webhook), posts them there so failures are noticed without anyone
 * reading logs.
 */

const WINDOW_MS = 10 * 60 * 1000;
const MAX_ALERTS_PER_WINDOW = 10; // a failing database must not flood the channel

let windowStart = 0;
let alertsInWindow = 0;

export const formatAlert = (source: string, error: unknown): string => {
  const detail = error instanceof Error ? error.stack || error.message : String((error as any)?.message ?? error);
  // Neutralise Slack's <!channel> syntax; Discord mentions are disabled below.
  return `[HarmonyAI] ${source}\n${detail}`.replace(/</g, '‹').slice(0, 1800);
};

export const shouldAlert = (now = Date.now()): boolean => {
  if (now - windowStart > WINDOW_MS) {
    windowStart = now;
    alertsInWindow = 0;
  }
  alertsInWindow += 1;
  return alertsInWindow <= MAX_ALERTS_PER_WINDOW;
};

export const reportError = async (source: string, error: unknown): Promise<void> => {
  console.error(`[${source}]`, error);

  const url = process.env.ERROR_WEBHOOK_URL;
  if (!url || !shouldAlert()) return;

  const text = formatAlert(source, error);
  try {
    await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      // Discord reads "content", Slack reads "text".
      body: JSON.stringify({ content: text, text, allowed_mentions: { parse: [] } }),
      signal: AbortSignal.timeout(5000),
    });
  } catch (err) {
    console.warn('[ErrorReporter] Could not reach the webhook:', err instanceof Error ? err.message : err);
  }
};
