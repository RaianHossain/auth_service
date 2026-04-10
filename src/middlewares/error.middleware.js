const AppError = require('../utils/AppError');
const { sendError } = require('../utils/response.util');
const { ERROR_CODES } = require('../config/constants');
const logger = require('../utils/logger.util');

// =============================================================================
// Global Error Handler Middleware
// =============================================================================
// Must be registered LAST in app.js (after all routes).
// Receives all errors forwarded via next(err) or thrown inside catchAsync.
//
// Two categories:
//   Operational errors (AppError.isOperational = true)
//     → Predictable, user-facing. Return the real message + code.
//   Programming errors (bugs, unexpected failures)
//     → Hide internals in production. Log the full stack for debugging.
// =============================================================================

// Map known Prisma error codes to clean responses
const handlePrismaError = (err) => {
  switch (err.code) {
    case 'P2002':
      return new AppError(
        'A record with this value already exists.',
        409,
        ERROR_CODES.DUPLICATE_ENTRY
      );
    case 'P2025':
      return new AppError(
        'The requested record was not found.',
        404,
        ERROR_CODES.NOT_FOUND
      );
    case 'P2003':
      return new AppError(
        'Operation failed due to a related record constraint.',
        400,
        ERROR_CODES.VALIDATION_ERROR
      );
    default:
      return null;
  }
};

// eslint-disable-next-line no-unused-vars
const errorMiddleware = (err, req, res, next) => {
  // Always log the full error for observability
  logger.error('Request error', {
    message: err.message,
    code: err.code,
    statusCode: err.statusCode,
    method: req.method,
    path: req.originalUrl,
    ...(err.isOperational ? {} : { stack: err.stack }),
  });

  // Handle Prisma-specific errors
  if (err.code && err.code.startsWith('P')) {
    const prismaError = handlePrismaError(err);
    if (prismaError) {
      return sendError(res, {
        message: prismaError.message,
        code: prismaError.code,
        statusCode: prismaError.statusCode,
      });
    }
  }

  // Handle JWT errors that slip through (shouldn't happen with verifyAccessToken wrapper)
  if (err.name === 'JsonWebTokenError') {
    return sendError(res, { message: 'Invalid token.', code: ERROR_CODES.INVALID_TOKEN, statusCode: 401 });
  }
  if (err.name === 'TokenExpiredError') {
    return sendError(res, { message: 'Token has expired.', code: ERROR_CODES.TOKEN_EXPIRED, statusCode: 401 });
  }

  // Operational errors — safe to expose to client
  if (err instanceof AppError && err.isOperational) {
    return sendError(res, {
      message: err.message,
      code: err.code,
      statusCode: err.statusCode,
    });
  }

  // Unknown / programming errors — hide details in production
  return sendError(res, {
    message: process.env.NODE_ENV === 'production'
      ? 'An unexpected error occurred. Please try again later.'
      : err.message,
    code: ERROR_CODES.INTERNAL_ERROR,
    statusCode: 500,
  });
};

module.exports = errorMiddleware;
