import { Router } from 'express';
import {
  listNotifications,
  markNotificationsRead,
  setReleaseDigest,
  listConcerts,
} from '../controllers/notificationController.js';
import { protect } from '../middlewares/authMiddleware.js';
import { perUserAiLimiter } from '../middlewares/aiRateLimiter.js';

const router = Router();

router.get('/', protect, listNotifications);
router.post('/read-all', protect, markNotificationsRead);
router.put('/digest', protect, setReleaseDigest);
// Fans out to a quota-limited third-party API.
router.get('/concerts', protect, perUserAiLimiter(20, 15 * 60 * 1000), listConcerts);

export default router;
