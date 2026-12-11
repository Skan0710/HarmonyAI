import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import cookieParser from 'cookie-parser';
import dotenv from 'dotenv';
import { checkSupabaseConnection } from './config/supabase.js';
import healthRoutes from './routes/healthRoutes.js';
import authRoutes from './routes/authRoutes.js';
import userRoutes from './routes/userRoutes.js';
import genreRoutes from './routes/genreRoutes.js';
import artistRoutes from './routes/artistRoutes.js';
import albumRoutes from './routes/albumRoutes.js';
import songRoutes from './routes/songRoutes.js';
import musicRoutes from './routes/musicRoutes.js';
import searchRoutes from './routes/searchRoutes.js';
import historyRoutes from './routes/historyRoutes.js';
import playlistRoutes from './routes/playlistRoutes.js';
import recommendationRoutes from './routes/recommendationRoutes.js';
import adminRecommendationRoutes from './routes/adminRecommendationRoutes.js';
import assistantRoutes from './routes/assistantRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import socialRoutes from './routes/socialRoutes.js';
import clientErrorRoutes from './routes/clientErrorRoutes.js';
import { reportError } from './utils/errorReporter.js';
import { isMissingSchemaError } from './utils/controllerHelpers.js';
import { buildAllowedOrigins, isAllowedOrigin, rejectUntrustedOrigins } from './middlewares/originPolicy.js';

dotenv.config();

const app = express();
app.set('trust proxy', 1);
const PORT = process.env.PORT || 5000;
const isProduction = process.env.NODE_ENV === 'production';

// --- Security Headers ---
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

// --- Force HTTPS in production ---
// Most hosts (Render, Railway, Heroku, etc.) terminate TLS at a proxy in
// front of this process, so we check the standard forwarded-proto header
// rather than req.secure, which would always be false behind that proxy.
app.use((req: Request, res: Response, next: NextFunction) => {
  if (isProduction && req.headers['x-forwarded-proto'] === 'http') {
    return res.redirect(301, `https://${req.headers.host}${req.originalUrl}`);
  }
  next();
});

// --- CORS Configuration ---
const allowedOrigins = buildAllowedOrigins();

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (mobile apps, curl, server-to-server)
      if (!origin || isAllowedOrigin(origin, allowedOrigins, isProduction)) {
        return callback(null, true);
      }
      console.warn(`[CORS] Rejected origin: ${origin}`);
      return callback(null, false);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept'],
  })
);

app.use(rejectUntrustedOrigins(allowedOrigins, isProduction));

// --- Body Parsing with Size Limits ---
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: false, limit: '1mb' }));
app.use(cookieParser());

// --- Global Rate Limiting ---
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 500,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many requests, please try again later.' },
});
app.use(globalLimiter);

// Auth endpoints get their own per-route limiters (see authRoutes.ts) — register
// and login are split so a legitimate login-heavy session can't eat into the
// budget an attacker would need for mass signup, or vice versa.

// Routes
app.get('/', (req: Request, res: Response) => {
  res.send('HarmonyAI API Running');
});

app.use('/api', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/genres', genreRoutes);
app.use('/api/artists', artistRoutes);
app.use('/api/albums', albumRoutes);
app.use('/api/songs', songRoutes);
app.use('/api/music', musicRoutes);
app.use('/api/search', searchRoutes);
app.use('/api/history', historyRoutes);
app.use('/api/playlists', playlistRoutes);
app.use('/api/recommendations', recommendationRoutes);
app.use('/api/admin/recommendations', adminRecommendationRoutes);
app.use('/api/assistant', assistantRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/social', socialRoutes);
app.use('/api/client-errors', clientErrorRoutes);

// 404 handler for undefined API routes
app.use((_req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    message: 'Resource not found',
  });
});

// Centralized error handling middleware
app.use((err: any, req: Request, res: Response, _next: any) => {
  if (isMissingSchemaError(err)) {
    console.error('[Database] Missing table or column; run the pending migrations.', err.message);
    res.status(503).json({
      success: false,
      message: 'This feature is not available yet: the database needs an update. Please try again later.',
      code: 'SCHEMA_NOT_READY',
    });
    return;
  }

  const statusCode = err.statusCode || err.status || 500;
  if (statusCode >= 500) reportError(`${req.method} ${req.path}`, err);

  // In production, sanitize error messages to avoid leaking internal details
  let message = 'Internal server error';
  if (statusCode < 500) {
    // Client errors: safe to show the message
    message = err.message || message;
  } else if (!isProduction && err.message) {
    // Development: show full error details
    message = err.message;
  }

  res.status(statusCode).json({
    success: false,
    message,
  });
});

// Keep Node's crash-and-restart behaviour, but say why first.
for (const event of ['uncaughtException', 'unhandledRejection'] as const) {
  process.on(event, async (error: unknown) => {
    await reportError(event, error);
    process.exit(1);
  });
}

const startServer = async (): Promise<void> => {
  await checkSupabaseConnection();
  app.listen(PORT, () => {
    console.log(`[HarmonyAI Backend] Server is running on port ${PORT}`);
  });
};

startServer();
