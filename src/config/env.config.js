require('dotenv').config();
const { z } = require('zod');

// =============================================================================
// ENV SCHEMA — All environment variables are validated on startup.
// The process exits immediately if any required variable is missing or invalid.
// =============================================================================

const envSchema = z.object({
  // ---- Server ----------------------------------------------------------------
  PORT: z.string().default('3000'),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),

  // ---- Database --------------------------------------------------------------
  DATABASE_URL: z.string({ required_error: 'DATABASE_URL is required' }),

  // ---- JWT -------------------------------------------------------------------
  JWT_SECRET: z
    .string({ required_error: 'JWT_SECRET is required' })
    .min(32, 'JWT_SECRET must be at least 32 characters long'),
  ACCESS_TOKEN_EXPIRY: z.string().default('15m'),
  REFRESH_TOKEN_EXPIRY: z.string().default('7d'),

  // ---- OTP -------------------------------------------------------------------
  OTP_EXPIRY_MINUTES: z.string().default('10'),
  OTP_MAX_ATTEMPTS: z.string().default('5'),
  OTP_RESEND_COOLDOWN_SECONDS: z.string().default('60'),
  OTP_LENGTH: z.string().default('6'),
  ACCOUNT_LOCKOUT_DURATION_MINUTES: z.string().default('30'),

  // ---- Email -----------------------------------------------------------------
  EMAIL_PROVIDER: z.enum(['mailtrap', 'sendgrid', 'ses']).default('mailtrap'),
  // Mailtrap
  MAILTRAP_HOST: z.string().optional(),
  MAILTRAP_PORT: z.string().optional(),
  MAILTRAP_USER: z.string().optional(),
  MAILTRAP_PASS: z.string().optional(),
  MAILTRAP_FROM: z.string().optional(),
  // SendGrid
  SENDGRID_API_KEY: z.string().optional(),
  SENDGRID_FROM: z.string().optional(),
  // AWS SES
  AWS_SES_REGION: z.string().optional(),
  AWS_SES_ACCESS_KEY: z.string().optional(),
  AWS_SES_SECRET_KEY: z.string().optional(),
  AWS_SES_FROM: z.string().optional(),

  // ---- SMS -------------------------------------------------------------------
  SMS_PROVIDER: z.enum(['twilio', 'sslwireless']).default('twilio'),
  // Twilio
  TWILIO_ACCOUNT_SID: z.string().optional(),
  TWILIO_AUTH_TOKEN: z.string().optional(),
  TWILIO_FROM_NUMBER: z.string().optional(),
  // SSL Wireless
  SSLWIRELESS_API_KEY: z.string().optional(),
  SSLWIRELESS_SID: z.string().optional(),
  SSLWIRELESS_FROM: z.string().optional(),

  // ---- CORS ------------------------------------------------------------------
  ALLOWED_ORIGINS: z.string().default('http://localhost:3000'),

  // ---- Rate Limiting ---------------------------------------------------------
  RATE_LIMIT_WINDOW_MS: z.string().default('900000'),
  RATE_LIMIT_MAX_REQUESTS: z.string().default('100'),
  OTP_RATE_LIMIT_MAX: z.string().default('5'),
  OTP_RATE_LIMIT_WINDOW_MS: z.string().default('3600000'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('\n❌  Invalid environment configuration:\n');
  const errors = parsed.error.format();
  Object.entries(errors).forEach(([key, val]) => {
    if (key !== '_errors' && val?._errors?.length) {
      console.error(`   ${key}: ${val._errors.join(', ')}`);
    }
  });
  console.error('\n');
  process.exit(1);
}

const d = parsed.data;

const env = {
  // Server
  PORT: parseInt(d.PORT),
  NODE_ENV: d.NODE_ENV,
  IS_PRODUCTION: d.NODE_ENV === 'production',

  // Database
  DATABASE_URL: d.DATABASE_URL,

  // JWT
  JWT_SECRET: d.JWT_SECRET,
  ACCESS_TOKEN_EXPIRY: d.ACCESS_TOKEN_EXPIRY,
  REFRESH_TOKEN_EXPIRY: d.REFRESH_TOKEN_EXPIRY,

  // OTP
  OTP_EXPIRY_MINUTES: parseInt(d.OTP_EXPIRY_MINUTES),
  OTP_MAX_ATTEMPTS: parseInt(d.OTP_MAX_ATTEMPTS),
  OTP_RESEND_COOLDOWN_SECONDS: parseInt(d.OTP_RESEND_COOLDOWN_SECONDS),
  OTP_LENGTH: parseInt(d.OTP_LENGTH),
  ACCOUNT_LOCKOUT_DURATION_MINUTES: parseInt(d.ACCOUNT_LOCKOUT_DURATION_MINUTES),

  // Email
  EMAIL_PROVIDER: d.EMAIL_PROVIDER,
  MAILTRAP_HOST: d.MAILTRAP_HOST,
  MAILTRAP_PORT: d.MAILTRAP_PORT ? parseInt(d.MAILTRAP_PORT) : 2525,
  MAILTRAP_USER: d.MAILTRAP_USER,
  MAILTRAP_PASS: d.MAILTRAP_PASS,
  MAILTRAP_FROM: d.MAILTRAP_FROM || 'auth@yourdomain.com',
  SENDGRID_API_KEY: d.SENDGRID_API_KEY,
  SENDGRID_FROM: d.SENDGRID_FROM,
  AWS_SES_REGION: d.AWS_SES_REGION,
  AWS_SES_ACCESS_KEY: d.AWS_SES_ACCESS_KEY,
  AWS_SES_SECRET_KEY: d.AWS_SES_SECRET_KEY,
  AWS_SES_FROM: d.AWS_SES_FROM,

  // SMS
  SMS_PROVIDER: d.SMS_PROVIDER,
  TWILIO_ACCOUNT_SID: d.TWILIO_ACCOUNT_SID,
  TWILIO_AUTH_TOKEN: d.TWILIO_AUTH_TOKEN,
  TWILIO_FROM_NUMBER: d.TWILIO_FROM_NUMBER,
  SSLWIRELESS_API_KEY: d.SSLWIRELESS_API_KEY,
  SSLWIRELESS_SID: d.SSLWIRELESS_SID,
  SSLWIRELESS_FROM: d.SSLWIRELESS_FROM,

  // CORS
  ALLOWED_ORIGINS: d.ALLOWED_ORIGINS.split(',').map((o) => o.trim()),

  // Rate Limiting
  RATE_LIMIT_WINDOW_MS: parseInt(d.RATE_LIMIT_WINDOW_MS),
  RATE_LIMIT_MAX_REQUESTS: parseInt(d.RATE_LIMIT_MAX_REQUESTS),
  OTP_RATE_LIMIT_MAX: parseInt(d.OTP_RATE_LIMIT_MAX),
  OTP_RATE_LIMIT_WINDOW_MS: parseInt(d.OTP_RATE_LIMIT_WINDOW_MS),
};

module.exports = env;
