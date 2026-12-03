import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { register, login, getMe, logout, verifyEmail, resendVerification, forgotPassword, resetPassword } from '../controllers/authController.js';
import { googleAuthStart, googleAuthCallback, discordAuthStart, discordAuthCallback } from '../controllers/oauthController.js';
import { protect } from '../middlewares/authMiddleware.js';

const router = Router();

// Separate limiters so a login-heavy legitimate session can't eat the budget
// an attacker needs for mass account creation, or vice versa.
const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many accounts created from this address, please try again later.' },
});

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many login attempts, please try again later.' },
});

const verifyLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many verification attempts, please try again later.' },
});

const resendLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many resend requests, please wait a few minutes.' },
});

router.post('/register', registerLimiter, register);
router.post('/verify-email', verifyLimiter, verifyEmail);
router.post('/resend-verification', resendLimiter, resendVerification);
router.post('/forgot-password', resendLimiter, forgotPassword);
router.post('/reset-password', verifyLimiter, resetPassword);
router.post('/login', loginLimiter, login);
router.post('/logout', logout);
router.get('/me', protect, getMe);

// "Sign in with Google/Discord" — full-page redirects (not JSON), so the
// frontend just navigates the browser to /google or /discord directly
// rather than calling these through the fetch-based apiClient.
router.get('/google', loginLimiter, googleAuthStart);
router.get('/google/callback', googleAuthCallback);
router.get('/discord', loginLimiter, discordAuthStart);
router.get('/discord/callback', discordAuthCallback);

export default router;
