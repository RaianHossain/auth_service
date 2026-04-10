const { Router } = require('express');
const { z } = require('zod');
const controller = require('./auth.controller');
const validate = require('../../middlewares/validate.middleware');
const authenticate = require('../../middlewares/auth.middleware');
const { otpRateLimiter } = require('../../middlewares/rateLimiter.middleware');
const { OTP_CHANNELS } = require('../../config/constants');
const env = require('../../config/env.config');

const router = Router();

// =============================================================================
// Validation Schemas
// =============================================================================

const emailValidator = z.string().email('Must be a valid email address');

// E.164 format: +[country code][number], e.g. +8801712345678
const phoneValidator = z
  .string()
  .regex(/^\+[1-9]\d{6,14}$/, 'Phone must be in E.164 format (e.g. +8801712345678)');

/**
 * Send OTP — validates that the identifier matches the channel type.
 * Email channel → identifier must be a valid email.
 * SMS channel   → identifier must be a valid E.164 phone number.
 */
const sendOtpSchema = z.object({
  body: z
    .object({
      identifier: z.string().min(1, 'identifier is required'),
      channel: z.enum([OTP_CHANNELS.EMAIL, OTP_CHANNELS.SMS], {
        errorMap: () => ({ message: `channel must be "${OTP_CHANNELS.EMAIL}" or "${OTP_CHANNELS.SMS}"` }),
      }),
    })
    .superRefine((data, ctx) => {
      if (data.channel === OTP_CHANNELS.EMAIL) {
        const result = emailValidator.safeParse(data.identifier);
        if (!result.success) {
          ctx.addIssue({
            path: ['identifier'],
            code: z.ZodIssueCode.custom,
            message: 'identifier must be a valid email address for channel "email"',
          });
        }
      } else if (data.channel === OTP_CHANNELS.SMS) {
        const result = phoneValidator.safeParse(data.identifier);
        if (!result.success) {
          ctx.addIssue({
            path: ['identifier'],
            code: z.ZodIssueCode.custom,
            message: 'identifier must be a valid E.164 phone number for channel "sms" (e.g. +8801712345678)',
          });
        }
      }
    }),
});

const verifyOtpSchema = z.object({
  body: z.object({
    identifier: z.string().min(1, 'identifier is required'),
    channel: z.enum([OTP_CHANNELS.EMAIL, OTP_CHANNELS.SMS], {
      errorMap: () => ({ message: `channel must be "${OTP_CHANNELS.EMAIL}" or "${OTP_CHANNELS.SMS}"` }),
    }),
    otp: z
      .string()
      .min(env.OTP_LENGTH, `OTP must be ${env.OTP_LENGTH} digits`)
      .max(env.OTP_LENGTH, `OTP must be ${env.OTP_LENGTH} digits`)
      .regex(/^\d+$/, 'OTP must contain digits only'),
  }),
});

const refreshTokenSchema = z.object({
  body: z.object({
    refreshToken: z.string().min(1, 'refreshToken is required'),
  }),
});

// =============================================================================
// Routes
// =============================================================================
//
// Public routes (no auth required):
//   POST /send-otp    — request an OTP
//   POST /verify-otp  — submit OTP, receive tokens
//   POST /refresh     — exchange refresh token for new token pair
//
// Protected routes (valid access token required):
//   POST /logout      — revoke current device's refresh token
//   POST /logout-all  — revoke all refresh tokens (all devices)
//   GET  /introspect  — validate token + return user info
// =============================================================================

router.post('/send-otp',   otpRateLimiter, validate(sendOtpSchema),    controller.sendOtp);
router.post('/verify-otp',                 validate(verifyOtpSchema),   controller.verifyOtp);
router.post('/refresh',                    validate(refreshTokenSchema), controller.refresh);
router.post('/logout',     authenticate,   validate(refreshTokenSchema), controller.logout);
router.post('/logout-all', authenticate,                                 controller.logoutAll);
router.get( '/introspect', authenticate,                                 controller.introspect);

module.exports = router;
