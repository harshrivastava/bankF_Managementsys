const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { pool } = require('../config/db');
const AppError = require('../utils/AppError');

/**
 * Verify the Bearer JWT and load the *current* user row from MySQL.
 *
 * Looking the user up on every request means deactivation, role changes and
 * logout (token_version bump) take effect immediately instead of waiting for
 * the token to expire. The role used for authorisation always comes from the
 * database, never from the token payload.
 */
async function authenticate(req, res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    throw new AppError(401, 'Authentication required. Please sign in.', 'UNAUTHENTICATED');
  }

  let payload;
  try {
    payload = jwt.verify(token, env.jwtSecret);
  } catch (error) {
    const message =
      error.name === 'TokenExpiredError'
        ? 'Your session has expired. Please sign in again.'
        : 'Invalid authentication token.';
    throw new AppError(401, message, 'UNAUTHENTICATED');
  }

  const [rows] = await pool.execute(
    `SELECT user_id, full_name, email, role, is_active, token_version, created_at
       FROM APP_USERS
      WHERE user_id = ?
      LIMIT 1`,
    [payload.sub]
  );
  const user = rows[0];

  if (!user || user.token_version !== payload.tv) {
    throw new AppError(401, 'Your session is no longer valid. Please sign in again.', 'UNAUTHENTICATED');
  }

  if (!user.is_active) {
    throw new AppError(401, 'Your account has been deactivated. Contact an administrator.', 'ACCOUNT_DISABLED');
  }

  // Only safe fields are attached to the request; password_hash never leaves the service layer.
  req.user = {
    user_id: user.user_id,
    full_name: user.full_name,
    email: user.email,
    role: user.role,
    is_active: true,
    created_at: user.created_at,
  };

  next();
}

module.exports = { authenticate };
