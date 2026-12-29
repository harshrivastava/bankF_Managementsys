const { validationResult } = require('express-validator');

/**
 * Collect express-validator errors and respond with HTTP 422 so the frontend
 * can highlight individual fields.
 */
function validate(req, res, next) {
  const result = validationResult(req);

  if (result.isEmpty()) {
    return next();
  }

  const errors = result.array().map((error) => ({
    field: error.path,
    message: error.msg,
  }));

  return res.status(422).json({
    message: 'Please correct the highlighted fields.',
    code: 'VALIDATION_ERROR',
    errors,
  });
}

module.exports = { validate };
