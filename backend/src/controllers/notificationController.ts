import { Request, Response } from 'express';
import { NotificationService } from '../services/notificationService.js';
import { ConcertService } from '../services/concertService.js';
import { controllerWrapper, ensureAuth, ControllerError, sendSuccess } from '../utils/controllerHelpers.js';

export const listNotifications = controllerWrapper(async (req: Request, res: Response) => {
  const user = ensureAuth(req, res);
  if (!user) return;
  sendSuccess(res, await NotificationService.list(user._id.toString()));
});

export const markNotificationsRead = controllerWrapper(async (req: Request, res: Response) => {
  const user = ensureAuth(req, res);
  if (!user) return;
  await NotificationService.markAllRead(user._id.toString());
  sendSuccess(res, { ok: true });
});

export const setReleaseDigest = controllerWrapper(async (req: Request, res: Response) => {
  const user = ensureAuth(req, res);
  if (!user) return;
  const { enabled } = req.body || {};
  if (typeof enabled !== 'boolean') throw new ControllerError(400, 'enabled must be true or false');
  await NotificationService.setDigest(user._id.toString(), enabled);
  sendSuccess(res, { enabled });
});

export const listConcerts = controllerWrapper(async (req: Request, res: Response) => {
  const user = ensureAuth(req, res);
  if (!user) return;
  const city = typeof req.query.city === 'string' ? req.query.city.trim().slice(0, 80) : '';
  sendSuccess(res, await ConcertService.getConcertsForUser(user._id.toString(), city));
});
