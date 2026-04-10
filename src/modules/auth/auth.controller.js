const { requestOtp, loginWithOtp } = require('./auth.service');
const { rotateRefreshToken, revokeRefreshToken, revokeAllUserTokens } = require('../token/token.service');
const { sha256 } = require('../../utils/hash.util');
const { sendSuccess } = require('../../utils/response.util');
const catchAsync = require('../../utils/catchAsync.util');

// =============================================================================
// Auth Controller
// =============================================================================
// Controllers are intentionally thin — no business logic lives here.
// They extract request data, call the service, and send the response.
// =============================================================================

/**
 * POST /api/v1/auth/send-otp
 * Request an OTP to be sent to the given identifier via the given channel.
 *
 * Body: { identifier: string, channel: "email" | "sms" }
 */
const sendOtp = catchAsync(async (req, res) => {
  const { identifier, channel } = req.body;
  const result = await requestOtp({ identifier, channel });
  sendSuccess(res, { message: result.message });
});

/**
 * POST /api/v1/auth/verify-otp
 * Verify an OTP and receive access + refresh tokens on success.
 *
 * Body: { identifier: string, channel: "email" | "sms", otp: string }
 */
const verifyOtp = catchAsync(async (req, res) => {
  const { identifier, channel, otp } = req.body;
  const result = await loginWithOtp({ identifier, channel, otp });

  sendSuccess(res, {
    message: 'Logged in successfully.',
    data: result,
  });
});

/**
 * POST /api/v1/auth/refresh
 * Exchange a valid refresh token for a new access + refresh token pair.
 *
 * Body: { refreshToken: string }
 */
const refresh = catchAsync(async (req, res) => {
  const { refreshToken } = req.body;
  const { tokens, user } = await rotateRefreshToken(refreshToken);

  sendSuccess(res, {
    message: 'Tokens refreshed successfully.',
    data: {
      user: {
        id: user.id,
        email: user.email,
        phone: user.phone,
        isVerified: user.isVerified,
      },
      ...tokens,
    },
  });
});

/**
 * POST /api/v1/auth/logout
 * Revoke the given refresh token (single device logout).
 * Requires a valid access token in Authorization header.
 *
 * Body: { refreshToken: string }
 */
const logout = catchAsync(async (req, res) => {
  const { refreshToken } = req.body;
  const hashedToken = sha256(refreshToken);
  await revokeRefreshToken(hashedToken);
  sendSuccess(res, { message: 'Logged out successfully.' });
});

/**
 * POST /api/v1/auth/logout-all
 * Revoke ALL refresh tokens for the current user (all devices logout).
 * Requires a valid access token in Authorization header.
 */
const logoutAll = catchAsync(async (req, res) => {
  await revokeAllUserTokens(req.user.id);
  sendSuccess(res, { message: 'Logged out from all devices successfully.' });
});

/**
 * GET /api/v1/auth/introspect
 * Validate an access token and return the authenticated user's info.
 * Used by other microservices to verify tokens without sharing the JWT secret
 * (though sharing the secret for stateless verification is also fine).
 *
 * Requires: Authorization: Bearer <accessToken>
 */
const introspect = catchAsync(async (req, res) => {
  sendSuccess(res, {
    message: 'Token is valid.',
    data: { user: req.user },
  });
});

module.exports = { sendOtp, verifyOtp, refresh, logout, logoutAll, introspect };
