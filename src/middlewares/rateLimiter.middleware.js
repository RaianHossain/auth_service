const rateLimit = require('express-rate-limit');
const env = require('../config/env.config');
const { ERROR_CODES } = require('../config/constants');

// =============================================================================
// Rate Limiters
// =============================================================================
// Two layers of protection:
//
//  globalRateLimiter — Applied to all routes. Prevents API abuse.
//  otpRateLimiter    — Applied only to /send-otp. Prevents OTP spam/enumeration.
//
// All values are env-configurable so they can be tuned per environment
// without code changes.
// =============================================================================

const buildLimiter = ({ windowMs, max, message }) =>
  rateLimit({
    windowMs,
    max,
    standardHeaders: true,  // Returns RateLimit-* headers (RFC 6585)
    legacyHeaders: false,   // Disables X-RateLimit-* headers
    // Skip rate limiting for health check endpoint
    skip: (req) => req.path === '/health',
    handler: (req, res) => {
      res.status(429).json({
        success: false,
        message,
        code: ERROR_CODES.RATE_LIMIT_EXCEEDED,
      });
    },
  });

/**
 * Global rate limiter — applied to every route.
 * Default: 100 requests per 15 minutes per IP.
 */
const globalRateLimiter = buildLimiter({
  windowMs: env.RATE_LIMIT_WINDOW_MS,
  max: env.RATE_LIMIT_MAX_REQUESTS,
  message: 'Too many requests from this IP. Please try again later.',
});

/**
 * OTP-specific rate limiter — applied only to the send-otp endpoint.
 * Default: 5 OTP requests per hour per IP.
 * This is in addition to the per-user cooldown enforced in otp.service.js.
 */
const otpRateLimiter = buildLimiter({
  windowMs: env.OTP_RATE_LIMIT_WINDOW_MS,
  max: env.OTP_RATE_LIMIT_MAX,
  message: 'Too many OTP requests from this IP. Please try again in an hour.',
});

module.exports = { globalRateLimiter, otpRateLimiter };
