const { prisma } = require('../../config/db.config');
const env = require('../../config/env.config');
const { sha256, generateSecureOtp } = require('../../utils/hash.util');
const { sendEmail } = require('../../providers/email/email.provider');
const { sendSms } = require('../../providers/sms/sms.provider');
const { OTP_CHANNELS, ERROR_CODES } = require('../../config/constants');
const AppError = require('../../utils/AppError');
const logger = require('../../utils/logger.util');

// =============================================================================
// OTP Service
// =============================================================================

// -----------------------------------------------------------------------------
// Email template — clean, minimal, professional
// -----------------------------------------------------------------------------
const buildEmailTemplate = (otp) => ({
  subject: `${otp} is your verification code`,
  html: `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif;
                max-width: 520px; margin: 0 auto; padding: 40px 20px; color: #1a1a1a;">

      <h2 style="margin: 0 0 8px; font-size: 22px; font-weight: 700;">
        Your verification code
      </h2>
      <p style="margin: 0 0 32px; color: #555; font-size: 15px;">
        Use the code below to complete your sign-in. It expires in
        <strong>${env.OTP_EXPIRY_MINUTES} minutes</strong>.
      </p>

      <div style="background: #f5f5f5; border-radius: 10px; padding: 24px;
                  text-align: center; font-size: 38px; font-weight: 800;
                  letter-spacing: 10px; color: #111;">
        ${otp}
      </div>

      <p style="margin: 28px 0 0; color: #999; font-size: 13px;">
        If you didn't request this code, you can safely ignore this email.
        Never share your code with anyone.
      </p>
    </div>
  `,
  text: `Your verification code is: ${otp}\n\nValid for ${env.OTP_EXPIRY_MINUTES} minutes. Do not share this code.`,
});

// -----------------------------------------------------------------------------
// Send OTP
// -----------------------------------------------------------------------------

/**
 * Generate, store, and deliver an OTP for the given user + channel.
 *
 * @param {{ userId: string, identifier: string, channel: string }} params
 */
const sendOtp = async ({ userId, identifier, channel }) => {
  // 1. Enforce resend cooldown
  const cooldownCutoff = new Date(Date.now() - env.OTP_RESEND_COOLDOWN_SECONDS * 1000);

  const recentOtp = await prisma.otp.findFirst({
    where: {
      userId,
      channel,
      identifier,
      createdAt: { gte: cooldownCutoff },
    },
    orderBy: { createdAt: 'desc' },
  });

  if (recentOtp) {
    const msLeft = recentOtp.createdAt.getTime() + env.OTP_RESEND_COOLDOWN_SECONDS * 1000 - Date.now();
    const secondsLeft = Math.ceil(msLeft / 1000);
    throw new AppError(
      `Please wait ${secondsLeft} second(s) before requesting another OTP`,
      429,
      ERROR_CODES.OTP_COOLDOWN_ACTIVE
    );
  }

  // 2. Invalidate all previous unused OTPs for this user + channel
  //    (prevents old OTPs from being used after a new one is issued)
  await prisma.otp.updateMany({
    where: { userId, channel, isUsed: false },
    data: { isUsed: true },
  });

  // 3. Generate and store new OTP
  const plainOtp = generateSecureOtp(env.OTP_LENGTH);
  const hashedOtp = sha256(plainOtp);
  const expiresAt = new Date(Date.now() + env.OTP_EXPIRY_MINUTES * 60 * 1000);

  await prisma.otp.create({
    data: { userId, hashedOtp, channel, identifier, expiresAt },
  });

  // 4. Deliver OTP
  if (channel === OTP_CHANNELS.EMAIL) {
    const template = buildEmailTemplate(plainOtp);
    await sendEmail({ to: identifier, ...template });
  } else if (channel === OTP_CHANNELS.SMS) {
    await sendSms({
      to: identifier,
      message: `[Auth] Your code is ${plainOtp}. Valid for ${env.OTP_EXPIRY_MINUTES} mins. Do not share.`,
    });
  }

  logger.info('OTP sent', { channel, identifier: maskIdentifier(identifier) });
};

// -----------------------------------------------------------------------------
// Verify OTP
// -----------------------------------------------------------------------------

/**
 * Verify an OTP. Throws AppError on any failure.
 * On success, marks the OTP as used.
 *
 * @param {{ userId: string, identifier: string, channel: string, otp: string }} params
 */
const verifyOtp = async ({ userId, identifier, channel, otp }) => {
  const now = new Date();

  // Find the latest active (unused) OTP record for this user+channel
  const otpRecord = await prisma.otp.findFirst({
    where: { userId, channel, identifier, isUsed: false },
    orderBy: { createdAt: 'desc' },
  });

  // No OTP record at all
  if (!otpRecord) {
    throw new AppError(
      'No active OTP found. Please request a new one.',
      400,
      ERROR_CODES.INVALID_OTP
    );
  }

  // OTP expired
  if (otpRecord.expiresAt < now) {
    await prisma.otp.update({
      where: { id: otpRecord.id },
      data: { isUsed: true },
    });
    throw new AppError('OTP has expired. Please request a new one.', 400, ERROR_CODES.OTP_EXPIRED);
  }

  // Max attempts exceeded
  if (otpRecord.attempts >= env.OTP_MAX_ATTEMPTS) {
    throw new AppError(
      'Maximum OTP attempts exceeded. Please request a new OTP.',
      429,
      ERROR_CODES.OTP_MAX_ATTEMPTS_EXCEEDED
    );
  }

  // Increment attempt counter first (before comparing — prevents timing-based enumeration)
  const updated = await prisma.otp.update({
    where: { id: otpRecord.id },
    data: { attempts: { increment: 1 } },
  });

  // Compare hashes
  if (otpRecord.hashedOtp !== sha256(otp)) {
    const attemptsLeft = env.OTP_MAX_ATTEMPTS - updated.attempts;
    throw new AppError(
      `Invalid OTP. ${attemptsLeft} attempt(s) remaining.`,
      400,
      ERROR_CODES.INVALID_OTP
    );
  }

  // Mark OTP as used
  await prisma.otp.update({
    where: { id: otpRecord.id },
    data: { isUsed: true },
  });

  logger.info('OTP verified', { channel, identifier: maskIdentifier(identifier) });
  return true;
};

// -----------------------------------------------------------------------------
// Helpers
// -----------------------------------------------------------------------------

/** Mask identifier for safe logging (never log full email/phone) */
const maskIdentifier = (identifier) => {
  if (identifier.includes('@')) {
    const [user, domain] = identifier.split('@');
    return `${user.slice(0, 2)}***@${domain}`;
  }
  return `${identifier.slice(0, 4)}****${identifier.slice(-2)}`;
};

module.exports = { sendOtp, verifyOtp };
