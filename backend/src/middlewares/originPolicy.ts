import { Request, Response, NextFunction } from 'express';

const DEFAULT_ORIGINS = [
  'https://harmony-ai-phi.vercel.app',
  'https://harmonyai.app',
  'http://localhost:3000',
  'http://localhost:5173',
];

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

const normalize = (origin: string): string =>
  origin.trim().replace(/^["']|["']$/g, '').replace(/\/+$/, '');

/** The built-in origins plus anything listed in CORS_ORIGIN or FRONTEND_URL. */
export const buildAllowedOrigins = (env: NodeJS.ProcessEnv = process.env): Set<string> =>
  new Set(
    [...DEFAULT_ORIGINS, ...(env.CORS_ORIGIN?.split(',') ?? []), env.FRONTEND_URL ?? '']
      .map(normalize)
      .filter(Boolean)
  );

/**
 * Only exact origins are trusted. A suffix rule such as "*.vercel.app" would let
 * anyone who can deploy there act as a signed-in user, because the session
 * cookie is sent cross-site in production.
 */
export const isAllowedOrigin = (origin: string, allowed: Set<string>, isProduction: boolean): boolean =>
  !isProduction || allowed.has(normalize(origin));

/**
 * CORS only stops another site from reading a response; a plain form post still
 * reaches the server with the cookie attached. Refuse state-changing requests
 * from untrusted origins. Requests with no Origin header (curl, server-to-server)
 * pass, since browsers always send it on cross-site writes.
 */
export const rejectUntrustedOrigins =
  (allowed: Set<string>, isProduction: boolean) =>
  (req: Request, res: Response, next: NextFunction): void => {
    const origin = req.headers.origin;
    if (!SAFE_METHODS.has(req.method) && origin && !isAllowedOrigin(origin, allowed, isProduction)) {
      res.status(403).json({ success: false, message: 'Request origin is not allowed.' });
      return;
    }
    next();
  };
