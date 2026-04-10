const express = require('express');
const helmet = require('helmet');
const cors = require('cors');

const env = require('./config/env.config');
const logger = require('./utils/logger.util');
const { globalRateLimiter } = require('./middlewares/rateLimiter.middleware');
const errorMiddleware = require('./middlewares/error.middleware');
const authRoutes = require('./modules/auth/auth.routes');

// =============================================================================
// Express App
// =============================================================================

const app = express();

// -----------------------------------------------------------------------------
// Security headers (helmet sets ~15 HTTP headers in one call)
// -----------------------------------------------------------------------------
app.use(helmet());

// -----------------------------------------------------------------------------
// CORS — configurable per deployment via ALLOWED_ORIGINS env var
// -----------------------------------------------------------------------------
app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (curl, mobile apps, server-to-server)
      if (!origin) return callback(null, true);
      if (env.ALLOWED_ORIGINS.includes(origin)) return callback(null, true);
      logger.warn('CORS blocked request', { origin });
      callback(new Error(`Origin ${origin} not allowed by CORS policy`));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

// -----------------------------------------------------------------------------
// Body parsers
// -----------------------------------------------------------------------------
app.use(express.json({ limit: '10kb' })); // Reject oversized payloads
app.use(express.urlencoded({ extended: true, limit: '10kb' }));

// -----------------------------------------------------------------------------
// Global rate limiter (IP-based, first line of defense)
// -----------------------------------------------------------------------------
app.use(globalRateLimiter);

// -----------------------------------------------------------------------------
// Request logger (development)
// -----------------------------------------------------------------------------
if (!env.IS_PRODUCTION) {
  app.use((req, res, next) => {
    logger.debug(`${req.method} ${req.originalUrl}`);
    next();
  });
}

// -----------------------------------------------------------------------------
// Health check — intentionally before auth routes, no rate limiting
// -----------------------------------------------------------------------------
app.get('/health', (req, res) => {
  res.status(200).json({
    success: true,
    service: 'auth-service',
    status: 'healthy',
    timestamp: new Date().toISOString(),
    environment: env.NODE_ENV,
  });
});

// -----------------------------------------------------------------------------
// API Routes
// -----------------------------------------------------------------------------
app.use('/api/v1/auth', authRoutes);

// Adding a new module:  app.use('/api/v1/<module>', require('./modules/<module>/<module>.routes'));

// -----------------------------------------------------------------------------
// 404 — unmatched routes
// -----------------------------------------------------------------------------
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Cannot ${req.method} ${req.originalUrl}`,
    code: 'NOT_FOUND',
  });
});

// -----------------------------------------------------------------------------
// Global error handler — MUST be last
// -----------------------------------------------------------------------------
app.use(errorMiddleware);

module.exports = app;
