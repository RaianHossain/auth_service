const env = require('../../config/env.config');
const logger = require('../../utils/logger.util');

// =============================================================================
// Twilio SMS Provider
// =============================================================================
// Uses lazy initialization so twilio is only required when this provider
// is actually selected, avoiding import errors if twilio isn't needed.
// =============================================================================

let twilioClient = null;

const getClient = () => {
  if (!twilioClient) {
    if (!env.TWILIO_ACCOUNT_SID || !env.TWILIO_AUTH_TOKEN) {
      throw new Error(
        'Twilio credentials are not configured. Check TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN in .env'
      );
    }
    // eslint-disable-next-line global-require
    const twilio = require('twilio');
    twilioClient = twilio(env.TWILIO_ACCOUNT_SID, env.TWILIO_AUTH_TOKEN);
  }
  return twilioClient;
};

/**
 * @param {{ to: string, message: string }} options
 * `to` must be in E.164 format: +8801XXXXXXXXX
 */
const sendSms = async ({ to, message }) => {
  if (!env.TWILIO_FROM_NUMBER) {
    throw new Error('TWILIO_FROM_NUMBER is not configured in .env');
  }
  const client = getClient();
  const result = await client.messages.create({
    body: message,
    from: env.TWILIO_FROM_NUMBER,
    to,
  });
  logger.debug('SMS sent via Twilio', { sid: result.sid, to });
  return result;
};

module.exports = { sendSms };
