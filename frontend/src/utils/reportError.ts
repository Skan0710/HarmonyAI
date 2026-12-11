import { API_CONFIG } from '../config/api';

const MAX_PER_PAGE_LOAD = 5;
let sent = 0;

/** Invite and share links carry secrets in the path; never send them. */
const safePath = () => window.location.pathname.replace(/\/(join|compare)\/[^/]+/, '/$1/:token');

/** Tells the server about a crash in the browser. Silent in development. */
export const reportError = (error: unknown): void => {
  if (!import.meta.env.PROD || sent >= MAX_PER_PAGE_LOAD) return;
  sent += 1;
  const err = error instanceof Error ? error : new Error(String(error));

  fetch(`${API_CONFIG.baseURL}/client-errors`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    keepalive: true,
    body: JSON.stringify({ message: err.message, stack: err.stack?.slice(0, 2000), path: safePath() }),
  }).catch(() => {});
};

export const watchForErrors = (): void => {
  window.addEventListener('error', (event) => reportError(event.error ?? event.message));
  window.addEventListener('unhandledrejection', (event) => reportError(event.reason));
};
