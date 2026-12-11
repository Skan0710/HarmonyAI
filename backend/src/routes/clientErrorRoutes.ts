import { Router, Request, Response } from 'express';
import rateLimit from 'express-rate-limit';
import { reportError } from '../utils/errorReporter.js';

const router = Router();

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
});

const clip = (value: unknown, length: number): string => (typeof value === 'string' ? value.slice(0, length) : '');

// Public on purpose: crashes can happen before anyone is signed in.
router.post('/', limiter, (req: Request, res: Response) => {
  const message = clip(req.body?.message, 300);
  if (message) {
    reportError(`Browser error on ${clip(req.body?.path, 200)}`, `${message}\n${clip(req.body?.stack, 1500)}`);
  }
  res.status(204).end();
});

export default router;
