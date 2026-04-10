// =============================================================================
// AppError — Operational errors (predictable, user-facing)
// =============================================================================
// Operational errors (wrong OTP, expired token, etc.) flow through this class.
// Programming errors (bugs) are left as plain Errors and caught by the global
// error handler, which hides their details from the client in production.
// =============================================================================

class AppError extends Error {
  constructor(message, statusCode, code) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.isOperational = true;
    // Capture clean stack trace (excludes this constructor call)
    Error.captureStackTrace(this, this.constructor);
  }
}

module.exports = AppError;
