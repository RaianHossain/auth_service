const env = require('../../config/env.config');
const logger = require('../../utils/logger.util');

// =============================================================================
// SMS Provider Factory
// =============================================================================
// Reads SMS_PROVIDER from env and loads the matching provider module.
// To add a new provider: create the file, add it to the switch, add the env enum.
//
// Current providers:
//   twilio      — src/providers/sms/twilio.provider.js
//   sslwireless — src/providers/sms/sslwireless.provider.js
// =============================================================================

const getProvider = () => {
  switch (env.SMS_PROVIDER) {
    case 'twilio':
      return require('./twilio.provider');
    case 'sslwireless':
      return require('./sslwireless.provider');
    default:
      throw new Error(`Unknown SMS_PROVIDER: "${env.SMS_PROVIDER}"`);
  }
};

/**
 * Send an SMS using the configured provider.
 * @param {{ to: string, message: string }} options
 * `to` must be in E.164 format: +8801XXXXXXXXX
 */
const sendSms = async (options) => {
  logger.debug(`Sending SMS via [${env.SMS_PROVIDER}]`, { to: options.to });
  const provider = getProvider();
  return provider.sendSms(options);
};

module.exports = { sendSms };
