// =============================================================================
// SendGrid Email Provider — Stub
// =============================================================================
// To activate:
//   1. npm install @sendgrid/mail
//   2. Add SENDGRID_API_KEY and SENDGRID_FROM to .env
//   3. Set EMAIL_PROVIDER=sendgrid in .env
//   4. Implement sendEmail below following the Mailtrap provider as reference
// =============================================================================

const sendEmail = async ({ to, subject, html, text }) => {
  // Example implementation:
  // const sgMail = require('@sendgrid/mail');
  // sgMail.setApiKey(env.SENDGRID_API_KEY);
  // await sgMail.send({ to, from: env.SENDGRID_FROM, subject, html, text });
  throw new Error(
    'SendGrid provider is not yet implemented. ' +
    'See src/providers/email/sendgrid.provider.js for instructions.'
  );
};

module.exports = { sendEmail };
