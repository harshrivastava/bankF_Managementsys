const env = require('../config/env');
const AppError = require('../utils/AppError');

function notFound(req, res) {
  res.status(404).json({
    message: `Route not found: ${req.method} ${req.originalUrl}`,
    code: 'ROUTE_NOT_FOUND',
  });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  // Expected, application-level errors.
  if (err instanceof AppError) {
    return res.status(err.status).json({
      message: err.message,
      ...(err.code ? { code: err.code } : {}),
      ...(err.errors ? { errors: err.errors } : {}),
    });
  }

  // Unexpected errors are logged server-side; internal details never reach the client.
  console.error('[error]', err);

  // Translate common MySQL constraint errors into safe responses.
  if (err && typeof err.code === 'string') {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        message: 'A record with the same unique value already exists.',
        code: 'DUPLICATE_ENTRY',
      });
    }
    if (err.code === 'ER_NO_REFERENCED_ROW_2') {
      return res.status(400).json({
        message: 'The referenced record does not exist.',
        code: 'FK_REFERENCE_MISSING',
      });
    }
    if (err.code === 'ER_ROW_IS_REFERENCED_2') {
      return res.status(409).json({
        message: 'This record is referenced by other records and cannot be modified or deleted.',
        code: 'FK_CONSTRAINT',
      });
    }
    if (err.code === 'ER_CHECK_CONSTRAINT_VIOLATED') {
      return res.status(400).json({
        message: 'The request violates a database constraint.',
        code: 'CHECK_CONSTRAINT',
      });
    }
    if (
      err.code === 'ECONNREFUSED' ||
      err.code === 'PROTOCOL_CONNECTION_LOST' ||
      err.code === 'ETIMEDOUT' ||
      err.code === 'ER_ACCESS_DENIED_ERROR' ||
      err.code === 'POOL_CLOSED'
    ) {
      return res.status(503).json({
        message: 'The database is currently unavailable. Please try again shortly.',
        code: 'DATABASE_UNAVAILABLE',
      });
    }
  }

  // Body-parser errors (malformed JSON, payload too large, ...).
  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'Malformed JSON in request body.', code: 'BAD_JSON' });
  }
  if (err && err.type === 'entity.too.large') {
    return res.status(413).json({ message: 'Request body is too large.', code: 'PAYLOAD_TOO_LARGE' });
  }

  return res.status(500).json({
    message: 'An unexpected server error occurred. Please try again.',
    code: 'INTERNAL_ERROR',
    ...(env.isProduction ? {} : {}),
  });
}

module.exports = { notFound, errorHandler };
