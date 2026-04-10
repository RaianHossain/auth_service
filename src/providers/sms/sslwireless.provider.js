// =============================================================================
// SSL Wireless SMS Provider — Stub (Bangladesh)
// =============================================================================
// To activate:
//   1. Register at https://www.sslwireless.com and get API credentials
//   2. Add SSLWIRELESS_API_KEY, SSLWIRELESS_SID, SSLWIRELESS_FROM to .env
//   3. Set SMS_PROVIDER=sslwireless in .env
//   4. Implement sendSms below using their HTTP API
//
// SSL Wireless API reference: https://www.sslwireless.com/sms-api-documentation
// =============================================================================

const sendSms = async ({ to, message }) => {
  // Example implementation:
  // const response = await fetch('https://sms.sslwireless.com/pushapi/dynamic/server.php', {
  //   method: 'POST',
  //   body: new URLSearchParams({
  //     api_token: env.SSLWIRELESS_API_KEY,
  //     sid: env.SSLWIRELESS_SID,
  //     sms: message,
  //     msisdn: to,
  //     csms_id: Date.now().toString(),
  //   }),
  // });
  throw new Error(
    'SSL Wireless provider is not yet implemented. ' +
    'See src/providers/sms/sslwireless.provider.js for instructions.'
  );
};

module.exports = { sendSms };
