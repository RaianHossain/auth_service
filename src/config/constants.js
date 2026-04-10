// =============================================================================
// CONSTANTS
// =============================================================================

const OTP_CHANNELS = Object.freeze({
  EMAIL: 'email',
  SMS: 'sms',
});

// Machine-readable error codes — consuming services should key off these,
// not off human-readable message strings which may change.
const ERROR_CODES = Object.freeze({
  // OTP
  INVALID_OTP: 'INVALID_OTP',
  OTP_EXPIRED: 'OTP_EXPIRED',
  OTP_ALREADY_USED: 'OTP_ALREADY_USED',
  OTP_MAX_ATTEMPTS_EXCEEDED: 'OTP_MAX_ATTEMPTS_EXCEEDED',
  OTP_COOLDOWN_ACTIVE: 'OTP_COOLDOWN_ACTIVE',

  // Account
  ACCOUNT_LOCKED: 'ACCOUNT_LOCKED',
  ACCOUNT_INACTIVE: 'ACCOUNT_INACTIVE',
  USER_NOT_FOUND: 'USER_NOT_FOUND',

  // Token
  INVALID_TOKEN: 'INVALID_TOKEN',
  TOKEN_EXPIRED: 'TOKEN_EXPIRED',
  REFRESH_TOKEN_REUSE_DETECTED: 'REFRESH_TOKEN_REUSE_DETECTED',

  // General
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  NOT_FOUND: 'NOT_FOUND',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
  RATE_LIMIT_EXCEEDED: 'RATE_LIMIT_EXCEEDED',
  UNAUTHORIZED: 'UNAUTHORIZED',
  DUPLICATE_ENTRY: 'DUPLICATE_ENTRY',
});

module.exports = { OTP_CHANNELS, ERROR_CODES };
