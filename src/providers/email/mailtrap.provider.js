const nodemailer = require('nodemailer');
const env = require('../../config/env.config');
const logger = require('../../utils/logger.util');

// =============================================================================
// Mailtrap Email Provider — for development / testing
// Swap EMAIL_PROVIDER in .env to switch to production providers.
// =============================================================================

let transporter = null;

const getTransporter = () => {
  if (!transporter) {
    if (!env.MAILTRAP_HOST || !env.MAILTRAP_USER || !env.MAILTRAP_PASS) {
      throw new Error('Mailtrap credentials are not configured. Check MAILTRAP_HOST, MAILTRAP_USER, MAILTRAP_PASS in .env');
    }
    transporter = nodemailer.createTransport({
      host: env.MAILTRAP_HOST,
      port: env.MAILTRAP_PORT,
      auth: {
        user: env.MAILTRAP_USER,
        pass: env.MAILTRAP_PASS,
      },
    });
  }
  return transporter;
};

/**
 * @param {{ to: string, subject: string, html: string, text: string }} options
 */
const sendEmail = async ({ to, subject, html, text }) => {
  const t = getTransporter();
  const info = await t.sendMail({
    from: `"Auth Service" <${env.MAILTRAP_FROM}>`,
    to,
    subject,
    html,
    text,
  });
  logger.debug('Email sent via Mailtrap', { messageId: info.messageId, to });
  return info;
};

module.exports = { sendEmail };
