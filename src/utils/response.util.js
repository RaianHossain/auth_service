// =============================================================================
// Response Utilities — Every API response uses one of these two shapes.
// =============================================================================
//
// Success: { success: true,  message, data }
// Error:   { success: false, message, code }
//
// This makes consuming services predictable — they always check `success`
// first, and key off machine-readable `code` for error handling logic.
// =============================================================================

/**
 * Send a standardized success response.
 * @param {import('express').Response} res
 * @param {{ message?: string, data?: any, statusCode?: number }} options
 */
const sendSuccess = (res, { message = 'Success', data = null, statusCode = 200 } = {}) => {
  const body = { success: true, message };
  if (data !== null) body.data = data;
  return res.status(statusCode).json(body);
};

/**
 * Send a standardized error response.
 * @param {import('express').Response} res
 * @param {{ message?: string, code?: string, statusCode?: number }} options
 */
const sendError = (res, { message = 'Something went wrong', code = 'INTERNAL_ERROR', statusCode = 500 } = {}) => {
  return res.status(statusCode).json({ success: false, message, code });
};

module.exports = { sendSuccess, sendError };
