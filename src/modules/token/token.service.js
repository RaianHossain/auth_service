const jwt = require('jsonwebtoken');
const { prisma } = require('../../config/db.config');
const env = require('../../config/env.config');
const { sha256, generateSecureToken } = require('../../utils/hash.util');
const { ERROR_CODES } = require('../../config/constants');
const AppError = require('../../utils/AppError');
const logger = require('../../utils/logger.util');

// =============================================================================
// Token Service — JWT Access Tokens + Rotating Refresh Tokens
// =============================================================================
//
// Strategy:
//   Access Token  — Short-lived JWT (default 15m). Stateless. Other services
//                   verify it independently using the shared JWT_SECRET.
//                   No DB call needed per request.
//
//   Refresh Token — Long-lived opaque token (default 7d). Stored HASHED in DB.
//                   On every use, the old token is revoked and a fresh pair is
//                   issued (rotation). Reuse of a revoked token is treated as
//                   a compromise — ALL sessions for that user are terminated.
// =============================================================================

// -----------------------------------------------------------------------------
// Internal helpers
// -----------------------------------------------------------------------------

/** Parse expiry strings like "15m", "7d", "1h" into milliseconds */
const expiryToMs = (expiry) => {
  const unit = expiry.slice(-1);
  const value = parseInt(expiry.slice(0, -1), 10);
  const table = { s: 1_000, m: 60_000, h: 3_600_000, d: 86_400_000 };
  if (!table[unit]) throw new Error(`Unknown expiry unit: ${unit}`);
  return value * table[unit];
};

const buildAccessTokenPayload = (user) => ({
  sub: user.id,
  email: user.email || undefined,
  phone: user.phone || undefined,
  isVerified: user.isVerified,
});

// -----------------------------------------------------------------------------
// Issue a new access + refresh token pair
// -----------------------------------------------------------------------------

/**
 * Creates a new access token and refresh token for a user.
 * The refresh token is stored hashed in the DB.
 *
 * @param {object} user  Prisma User record
 * @returns {{ accessToken: string, refreshToken: string }}
 */
const issueTokens = async (user) => {
  const accessToken = jwt.sign(buildAccessTokenPayload(user), env.JWT_SECRET, {
    expiresIn: env.ACCESS_TOKEN_EXPIRY,
    issuer: 'auth-service',
    audience: 'auth-service-clients',
  });

  const refreshToken = generateSecureToken();
  const hashedRefreshToken = sha256(refreshToken);
  const expiresAt = new Date(Date.now() + expiryToMs(env.REFRESH_TOKEN_EXPIRY));

  await prisma.refreshToken.create({
    data: {
      userId: user.id,
      hashedToken: hashedRefreshToken,
      expiresAt,
    },
  });

  return { accessToken, refreshToken };
};

// -----------------------------------------------------------------------------
// Rotate a refresh token
// -----------------------------------------------------------------------------

/**
 * Validates a refresh token, rotates it (revoke old → issue new pair),
 * and returns the new tokens + the user record.
 *
 * Reuse of an already-revoked token triggers a full session wipe.
 *
 * @param {string} incomingRefreshToken  Plain (unhashed) refresh token
 * @returns {{ tokens: { accessToken, refreshToken }, user: object }}
 */
const rotateRefreshToken = async (incomingRefreshToken) => {
  const hashedIncoming = sha256(incomingRefreshToken);
  const now = new Date();

  const tokenRecord = await prisma.refreshToken.findUnique({
    where: { hashedToken: hashedIncoming },
    include: { user: true },
  });

  // Token not found
  if (!tokenRecord) {
    throw new AppError('Invalid refresh token.', 401, ERROR_CODES.INVALID_TOKEN);
  }

  // ⚠️  Token reuse detected — revoked token used again → possible theft
  if (tokenRecord.isRevoked) {
    logger.warn('Refresh token reuse detected — terminating all sessions', {
      userId: tokenRecord.userId,
    });
    await prisma.refreshToken.updateMany({
      where: { userId: tokenRecord.userId, isRevoked: false },
      data: { isRevoked: true },
    });
    throw new AppError(
      'Suspicious activity detected. All sessions have been terminated. Please log in again.',
      401,
      ERROR_CODES.REFRESH_TOKEN_REUSE_DETECTED
    );
  }

  // Token expired
  if (tokenRecord.expiresAt < now) {
    await prisma.refreshToken.update({
      where: { id: tokenRecord.id },
      data: { isRevoked: true },
    });
    throw new AppError(
      'Refresh token has expired. Please log in again.',
      401,
      ERROR_CODES.TOKEN_EXPIRED
    );
  }

  // User account inactive
  if (!tokenRecord.user.isActive) {
    throw new AppError('Account is inactive.', 403, ERROR_CODES.ACCOUNT_INACTIVE);
  }

  // Revoke the used token
  await prisma.refreshToken.update({
    where: { id: tokenRecord.id },
    data: { isRevoked: true },
  });

  // Issue a fresh pair
  const tokens = await issueTokens(tokenRecord.user);
  logger.debug('Refresh token rotated', { userId: tokenRecord.userId });

  return { tokens, user: tokenRecord.user };
};

// -----------------------------------------------------------------------------
// Verify an access token
// -----------------------------------------------------------------------------

/**
 * Verifies and decodes a JWT access token.
 * Throws AppError on failure — never returns null.
 *
 * @param {string} token
 * @returns {object} decoded JWT payload
 */
const verifyAccessToken = (token) => {
  try {
    return jwt.verify(token, env.JWT_SECRET, {
      issuer: 'auth-service',
      audience: 'auth-service-clients',
    });
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      throw new AppError('Access token has expired.', 401, ERROR_CODES.TOKEN_EXPIRED);
    }
    throw new AppError('Invalid access token.', 401, ERROR_CODES.INVALID_TOKEN);
  }
};

// -----------------------------------------------------------------------------
// Revoke refresh tokens
// -----------------------------------------------------------------------------

/**
 * Revoke a specific refresh token (logout).
 * @param {string} hashedToken
 */
const revokeRefreshToken = async (hashedToken) => {
  await prisma.refreshToken.updateMany({
    where: { hashedToken, isRevoked: false },
    data: { isRevoked: true },
  });
};

/**
 * Revoke ALL refresh tokens for a user (logout everywhere).
 * @param {string} userId
 */
const revokeAllUserTokens = async (userId) => {
  await prisma.refreshToken.updateMany({
    where: { userId, isRevoked: false },
    data: { isRevoked: true },
  });
};

module.exports = {
  issueTokens,
  rotateRefreshToken,
  verifyAccessToken,
  revokeRefreshToken,
  revokeAllUserTokens,
};
