const { prisma } = require('../../config/db.config');
const { OTP_CHANNELS, ERROR_CODES } = require('../../config/constants');
const AppError = require('../../utils/AppError');
const { sendOtp, verifyOtp } = require('../otp/otp.service');
const { issueTokens } = require('../token/token.service');
const logger = require('../../utils/logger.util');

// =============================================================================
// Auth Service — OTP Login Flow
// =============================================================================
// This is the orchestration layer. It knows about users and coordinates
// between the OTP module and the Token module.
//
// Adding a new login strategy (e.g. social, email+password):
//   1. Create src/modules/auth/strategies/google.strategy.js
//   2. Add its routes + controller methods
//   3. This file remains untouched — strategies are additive.
// =============================================================================

// -----------------------------------------------------------------------------
// Internal helpers
// -----------------------------------------------------------------------------

const channelField = (channel) => (channel === OTP_CHANNELS.EMAIL ? 'email' : 'phone');

/**
 * Find an existing user by identifier+channel, or create a new minimal record.
 * New users start unverified — they become verified after their first OTP success.
 */
const findOrCreateUser = async ({ identifier, channel }) => {
  const field = channelField(channel);

  let user = await prisma.user.findUnique({ where: { [field]: identifier } });

  if (!user) {
    user = await prisma.user.create({ data: { [field]: identifier } });
    logger.info('New user created', { field, userId: user.id });
  }

  if (!user.isActive) {
    throw new AppError(
      'This account has been deactivated. Please contact support.',
      403,
      ERROR_CODES.ACCOUNT_INACTIVE
    );
  }

  return user;
};

/** Strip sensitive fields before returning user data to clients */
const sanitizeUser = (user) => ({
  id: user.id,
  email: user.email,
  phone: user.phone,
  isVerified: user.isVerified,
  createdAt: user.createdAt,
});

// -----------------------------------------------------------------------------
// Request OTP
// -----------------------------------------------------------------------------

/**
 * Step 1 of OTP login.
 * Finds or creates a user, then sends an OTP via the requested channel.
 *
 * @param {{ identifier: string, channel: string }} params
 */
const requestOtp = async ({ identifier, channel }) => {
  const user = await findOrCreateUser({ identifier, channel });
  await sendOtp({ userId: user.id, identifier, channel });

  const destination = channel === OTP_CHANNELS.EMAIL ? 'email address' : 'phone number';
  return {
    message: `A ${process.env.OTP_LENGTH || 6}-digit code has been sent to your ${destination}.`,
  };
};

// -----------------------------------------------------------------------------
// Verify OTP → Login
// -----------------------------------------------------------------------------

/**
 * Step 2 of OTP login.
 * Verifies the OTP, marks the user as verified on first login,
 * and issues access + refresh tokens.
 *
 * @param {{ identifier: string, channel: string, otp: string }} params
 * @returns {{ user: object, accessToken: string, refreshToken: string }}
 */
const loginWithOtp = async ({ identifier, channel, otp }) => {
  const field = channelField(channel);

  const user = await prisma.user.findUnique({ where: { [field]: identifier } });

  if (!user) {
    // Don't reveal whether the user exists — same error as wrong OTP
    throw new AppError(
      'Invalid OTP or identifier.',
      400,
      ERROR_CODES.INVALID_OTP
    );
  }

  if (!user.isActive) {
    throw new AppError(
      'This account has been deactivated. Please contact support.',
      403,
      ERROR_CODES.ACCOUNT_INACTIVE
    );
  }

  // Verify the OTP (throws on failure)
  await verifyOtp({ userId: user.id, identifier, channel, otp });

  // First successful OTP → mark user as verified
  let verifiedUser = user;
  if (!user.isVerified) {
    verifiedUser = await prisma.user.update({
      where: { id: user.id },
      data: { isVerified: true },
    });
    logger.info('User verified for the first time', { userId: user.id });
  }

  const tokens = await issueTokens(verifiedUser);

  logger.info('User logged in via OTP', { userId: user.id, channel });

  return {
    user: sanitizeUser(verifiedUser),
    ...tokens,
  };
};

module.exports = { requestOtp, loginWithOtp };
