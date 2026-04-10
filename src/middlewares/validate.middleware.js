const { ZodError } = require('zod');
const AppError = require('../utils/AppError');
const { ERROR_CODES } = require('../config/constants');

// =============================================================================
// Request Validation Middleware (Zod)
// =============================================================================
// Validates req.body, req.query, and req.params against a Zod schema.
// On failure, passes a clean AppError to the global error handler.
// =============================================================================

/**
 * @param {import('zod').ZodSchema} schema
 */
const validate = (schema) => (req, res, next) => {
  const result = schema.safeParse({
    body: req.body,
    query: req.query,
    params: req.params,
  });

  if (!result.success) {
    // Collect all validation messages into one readable string
    const messages = result.error.errors.map((e) => {
      const field = e.path.filter((p) => p !== 'body' && p !== 'query' && p !== 'params').join('.');
      return field ? `${field}: ${e.message}` : e.message;
    });

    return next(
      new AppError(messages.join(' | '), 422, ERROR_CODES.VALIDATION_ERROR)
    );
  }

  next();
};

module.exports = validate;
