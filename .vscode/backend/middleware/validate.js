const { validationResult } = require('express-validator');
const AppError = require('../utils/AppError');

/**
 * Collects express-validator errors and returns a structured 400 error.
 */
function validateRequest(req, res, next) {
  const errors = validationResult(req);
  if (errors.isEmpty()) {
    return next();
  }

  const firstError = errors.array()[0];
  return next(new AppError(firstError.msg || 'Invalid request input.', 400));
}

module.exports = { validateRequest };
