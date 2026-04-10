// =============================================================================
// AWS SES Email Provider — Stub
// =============================================================================
// To activate:
//   1. npm install @aws-sdk/client-ses
//   2. Add AWS_SES_REGION, AWS_SES_ACCESS_KEY, AWS_SES_SECRET_KEY, AWS_SES_FROM to .env
//   3. Set EMAIL_PROVIDER=ses in .env
//   4. Implement sendEmail below following the Mailtrap provider as reference
// =============================================================================

const sendEmail = async ({ to, subject, html, text }) => {
  throw new Error(
    'AWS SES provider is not yet implemented. ' +
    'See src/providers/email/ses.provider.js for instructions.'
  );
};

module.exports = { sendEmail };
