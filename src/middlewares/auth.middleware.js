const { verifyAccessToken } = require('../modules/token/token.service');
const { prisma } = require('../config/db.config');
const AppError = require('../utils/AppError');
const { ERROR_CODES } = require('../config/constants');
const catchAsync = require('../utils/catchAsync.util');

// =============================================================================
// Authentication Middleware
// =============================================================================
// Extracts and verifies the Bearer JWT from the Authorization header.
// Attaches the authenticated user to req.user for downstream handlers.
//
// Usage: router.get('/protected', authenticate, controller.handler)
// =============================================================================

const authenticate = catchAsync(async (req, res, next) => {
  const authHeader = req.headers['authorization'];

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new AppError(
      'Authorization header missing or malformed. Expected: Bearer <token>',
      401,
      ERROR_CODES.UNAUTHORIZED
    );
  }

  const token = authHeader.slice(7); // Remove "Bearer " prefix

  // Verify JWT signature and expiry
  const decoded = verifyAccessToken(token);

  // Confirm the user still exists and is active
  // (catches cases where the account was deactivated after token was issued)
  const user = await prisma.user.findUnique({
    where: { id: decoded.sub },
    select: {
      id: true,
      email: true,
      phone: true,
      isVerified: true,
      isActive: true,
    },
  });

  if (!user) {
    throw new AppError('User associated with this token no longer exists.', 401, ERROR_CODES.UNAUTHORIZED);
  }

  if (!user.isActive) {
    throw new AppError('This account has been deactivated.', 403, ERROR_CODES.ACCOUNT_INACTIVE);
  }

  // Attach to request — available in all downstream handlers
  req.user = {
    id: user.id,
    email: user.email,
    phone: user.phone,
    isVerified: user.isVerified,
  };

  next();
});

module.exports = authenticate;
