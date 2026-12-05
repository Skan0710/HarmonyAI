import { Router } from 'express';
import {
  createTasteInvite,
  compareWithInviter,
  createRoom,
  joinRoom,
  readRoom,
  updateRoom,
  leaveRoom,
  getIntegrations,
  connectListenBrainz,
  startLastfm,
  completeLastfm,
  disconnectIntegration,
  scrobble,
} from '../controllers/socialController.js';
import { protect } from '../middlewares/authMiddleware.js';
import { perUserAiLimiter } from '../middlewares/aiRateLimiter.js';

const router = Router();
const compareLimiter = perUserAiLimiter(20, 15 * 60 * 1000);
const joinLimiter = perUserAiLimiter(20, 15 * 60 * 1000); // slows room-code guessing
const connectLimiter = perUserAiLimiter(10, 15 * 60 * 1000);

router.post('/taste-invite', protect, createTasteInvite);
router.get('/taste-compare/:token', protect, compareLimiter, compareWithInviter);

router.post('/rooms', protect, joinLimiter, createRoom);
router.post('/rooms/:code/join', protect, joinLimiter, joinRoom);
router.get('/rooms/:code', protect, readRoom);
router.put('/rooms/:code', protect, updateRoom);
router.delete('/rooms/:code', protect, leaveRoom);

router.get('/integrations', protect, getIntegrations);
router.post('/integrations/listenbrainz', protect, connectLimiter, connectListenBrainz);
router.post('/integrations/lastfm/start', protect, connectLimiter, startLastfm);
router.post('/integrations/lastfm/complete', protect, connectLimiter, completeLastfm);
router.delete('/integrations/:provider', protect, disconnectIntegration);
router.post('/scrobble', protect, scrobble);

export default router;
