const env = require('../../config/env.config');
const logger = require('../../utils/logger.util');

// =============================================================================
// Email Provider Factory
// =============================================================================
// Reads EMAIL_PROVIDER from env and loads the matching provider module.
// To add a new provider: create the file, add it to the switch, add the env enum.
//
// Current providers:
//   mailtrap  — src/providers/email/mailtrap.provider.js
//   sendgrid  — src/providers/email/sendgrid.provider.js
//   ses       — src/providers/email/ses.provider.js
// =============================================================================

const getProvider = () => {
  switch (env.EMAIL_PROVIDER) {
    case 'mailtrap':
      return require('./mailtrap.provider');
    case 'sendgrid':
      return require('./sendgrid.provider');
    case 'ses':
      return require('../sms/ses.provider');
    default:
      throw new Error(`Unknown EMAIL_PROVIDER: "${env.EMAIL_PROVIDER}"`);
  }
};

/**
 * Send an email using the configured provider.
 * @param {{ to: string, subject: string, html: string, text: string }} options
 */
const sendEmail = async (options) => {
  logger.debug(`Sending email via [${env.EMAIL_PROVIDER}]`, { to: options.to });
  const provider = getProvider();
  return provider.sendEmail(options);
};

module.exports = { sendEmail };
