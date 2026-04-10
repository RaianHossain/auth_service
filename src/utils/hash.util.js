const crypto = require('crypto');

// =============================================================================
// Hash & OTP Utilities
// =============================================================================

/**
 * Hash a value with SHA-256. Used for OTPs and refresh tokens before DB storage.
 * We use SHA-256 (not bcrypt) here because:
 *  - OTPs / refresh tokens are already high-entropy random values
 *  - We need fast lookups (no bcrypt work factor overhead)
 *  - bcrypt is for low-entropy user passwords
 *
 * @param {string} value
 * @returns {string} hex digest
 */
const sha256 = (value) => {
  return crypto.createHash('sha256').update(value).digest('hex');
};

/**
 * Generate a cryptographically secure numeric OTP of a given length.
 * Uses crypto.randomBytes to avoid weak Math.random().
 *
 * @param {number} length
 * @returns {string} zero-padded numeric string
 */
const generateSecureOtp = (length) => {
  const max = Math.pow(10, length);
  // Generate random bytes and reduce to range [0, max)
  const randomBytes = crypto.randomBytes(4);
  const randomNumber = randomBytes.readUInt32BE(0) % max;
  return randomNumber.toString().padStart(length, '0');
};

/**
 * Generate a cryptographically secure random token (for refresh tokens).
 * @returns {string} 128-character hex string
 */
const generateSecureToken = () => {
  return crypto.randomBytes(64).toString('hex');
};

module.exports = { sha256, generateSecureOtp, generateSecureToken };
