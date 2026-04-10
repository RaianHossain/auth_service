// =============================================================================
// catchAsync — Wraps async route handlers and forwards errors to Express
// =============================================================================
// Usage: router.post('/route', catchAsync(async (req, res) => { ... }))
// Eliminates the need for try/catch blocks in every controller function.
// =============================================================================

const catchAsync = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

module.exports = catchAsync;
