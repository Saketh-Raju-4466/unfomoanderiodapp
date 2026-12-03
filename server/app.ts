import express, { type Request, type Response, type NextFunction } from 'express';
import rateLimit from 'express-rate-limit';
import { getDb } from './db/database.ts';
import authRoutes from './routes/authRoutes.ts';
import wellnessRoutes from './routes/wellnessRoutes.ts';

export function createApiApp(options?: { disableRateLimit?: boolean }) {
  const app = express();
  app.set('trust proxy', 1);

  // Security headers (preserve iframe embeddability for preview while hardening MIME/referrer)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  // Strict CORS without wildcard on authenticated endpoints
  const configuredOrigins = (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  if (process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL') {
    configuredOrigins.push(process.env.APP_URL.trim());
  }

  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (origin) {
      const host = (req.headers['x-forwarded-host'] as string) || req.headers.host || '';
      let isAllowed = configuredOrigins.includes(origin);
      if (!isAllowed && host) {
        try {
          isAllowed = new URL(origin).host === host;
        } catch {
          isAllowed = false;
        }
      }
      if (isAllowed) {
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Vary', 'Origin');
        res.setHeader('Access-Control-Allow-Credentials', 'true');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
      }
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  // Minimal safe request logger (never logs bodies, credentials, or personal reflections)
  app.use((req, res, next) => {
    const start = Date.now();
    res.on('finish', () => {
      if (req.path.startsWith('/api/')) {
        const ms = Date.now() - start;
        console.log(`[API] ${req.method} ${req.path} -> ${res.statusCode} (${ms}ms)`);
      }
    });
    next();
  });

  app.use(express.json({ limit: '256kb' }));

  // Malformed JSON error handler
  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (err instanceof SyntaxError && 'body' in err) {
      res.status(400).json({ error: 'Malformed JSON request payload.' });
      return;
    }
    next(err);
  });

  if (!options?.disableRateLimit) {
    const authLimiter = rateLimit({
      windowMs: 15 * 60 * 1000,
      max: Number(process.env.AUTH_RATE_LIMIT_MAX) || 40,
      standardHeaders: true,
      legacyHeaders: false,
      message: { error: 'Too many authentication attempts. Please wait a few minutes and try again.' },
    });

    const apiLimiter = rateLimit({
      windowMs: 15 * 60 * 1000,
      max: Number(process.env.API_RATE_LIMIT_MAX) || 400,
      standardHeaders: true,
      legacyHeaders: false,
      message: { error: 'Rate limit exceeded. Please pause briefly before sending more requests.' },
    });

    app.use('/api/auth/login', authLimiter);
    app.use('/api/auth/register', authLimiter);
    app.use('/api/auth/password-reset', authLimiter);
    app.use('/api', apiLimiter);
  }

  // Health-check endpoint (verifies database responsiveness without exposing secrets)
  app.get('/api/health', (_req, res) => {
    try {
      const db = getDb();
      db.prepare('SELECT 1').get();
      const hasGemini = Boolean(
        process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'
      );
      res.json({
        status: 'ok',
        service: 'unfomo-api',
        database: 'connected',
        aiConfigured: hasGemini,
        timestamp: new Date().toISOString(),
      });
    } catch {
      res.status(503).json({ status: 'error', service: 'unfomo-api', database: 'unavailable' });
    }
  });

  app.use('/api/auth', authRoutes);
  app.use('/api', wellnessRoutes);

  // Fallback for unknown /api/* routes
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Safe generic error handler
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    console.error('Unhandled API error:', err instanceof Error ? err.message : 'unknown');
    res.status(500).json({ error: 'An unexpected server error occurred. Please try again.' });
  });

  return app;
}
