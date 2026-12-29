/**
 * Operational error with an HTTP status, a safe user-facing message, an
 * optional machine-readable code and optional field-level errors.
 */
class AppError extends Error {
  constructor(status, message, code = undefined, errors = undefined) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
    if (errors) this.errors = errors;
  }
}

module.exports = AppError;
