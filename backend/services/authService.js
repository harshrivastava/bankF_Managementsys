const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { pool } = require('../config/db');
const AppError = require('../utils/AppError');
const { normalizeEmail } = require('../utils/helpers');

const PUBLIC_COLUMNS = 'user_id, full_name, email, role, is_active, created_at, updated_at';

function toPublicUser(row) {
  return {
    user_id: row.user_id,
    full_name: row.full_name,
    email: row.email,
    role: row.role,
    is_active: Boolean(row.is_active),
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

function signToken(user) {
  return jwt.sign(
    { sub: String(user.user_id), role: user.role, tv: user.token_version },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

async function findByEmail(email) {
  const [rows] = await pool.execute('SELECT * FROM APP_USERS WHERE email = ? LIMIT 1', [email]);
  return rows[0] || null;
}

/**
 * Public self-registration. The role is ALWAYS 'STAFF' — any `role` or
 * `is_active` values sent by the client are ignored because they are never
 * read from the request body.
 */
async function register({ full_name, email, password }) {
  const normalizedEmail = normalizeEmail(email);

  if (await findByEmail(normalizedEmail)) {
    throw new AppError(409, 'An account with this email already exists.', 'EMAIL_TAKEN', [
      { field: 'email', message: 'This email is already registered.' },
    ]);
  }

  const passwordHash = await bcrypt.hash(password, env.bcryptRounds);

  let result;
  try {
    [result] = await pool.execute(
      `INSERT INTO APP_USERS (full_name, email, password_hash, role, is_active)
       VALUES (?, ?, ?, 'STAFF', 1)`,
      [full_name, normalizedEmail, passwordHash]
    );
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      throw new AppError(409, 'An account with this email already exists.', 'EMAIL_TAKEN', [
        { field: 'email', message: 'This email is already registered.' },
      ]);
    }
    throw error;
  }

  const [rows] = await pool.execute(
    `SELECT ${PUBLIC_COLUMNS} FROM APP_USERS WHERE user_id = ?`,
    [result.insertId]
  );
  return toPublicUser(rows[0]);
}

async function login({ email, password }) {
  const user = await findByEmail(normalizeEmail(email));

  // Same generic message for unknown email and wrong password.
  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    throw new AppError(401, 'Invalid email or password.', 'INVALID_CREDENTIALS');
  }

  if (!user.is_active) {
    throw new AppError(
      403,
      'Your account has been deactivated. Please contact an administrator.',
      'ACCOUNT_DISABLED'
    );
  }

  return { token: signToken(user), user: toPublicUser(user) };
}

/** Invalidate every JWT previously issued to this user. */
async function logout(userId) {
  await pool.execute(
    'UPDATE APP_USERS SET token_version = token_version + 1 WHERE user_id = ?',
    [userId]
  );
}

async function updateProfile(userId, { full_name }) {
  await pool.execute('UPDATE APP_USERS SET full_name = ? WHERE user_id = ?', [full_name, userId]);
  const [rows] = await pool.execute(
    `SELECT ${PUBLIC_COLUMNS} FROM APP_USERS WHERE user_id = ?`,
    [userId]
  );
  return toPublicUser(rows[0]);
}

async function changePassword(userId, { current_password, new_password }) {
  const [rows] = await pool.execute('SELECT * FROM APP_USERS WHERE user_id = ? LIMIT 1', [userId]);
  const user = rows[0];

  if (!user) {
    throw new AppError(401, 'Your session is no longer valid. Please sign in again.', 'UNAUTHENTICATED');
  }

  const matches = await bcrypt.compare(current_password, user.password_hash);
  if (!matches) {
    throw new AppError(400, 'Current password is incorrect.', 'INVALID_CURRENT_PASSWORD', [
      { field: 'current_password', message: 'Current password is incorrect.' },
    ]);
  }

  const newHash = await bcrypt.hash(new_password, env.bcryptRounds);

  // Bumping token_version invalidates every existing session, then a fresh
  // token is issued so the user who changed the password stays signed in.
  await pool.execute(
    `UPDATE APP_USERS
        SET password_hash = ?, token_version = token_version + 1
      WHERE user_id = ?`,
    [newHash, userId]
  );

  const [updatedRows] = await pool.execute('SELECT * FROM APP_USERS WHERE user_id = ?', [userId]);
  const updated = updatedRows[0];

  return {
    message: 'Password changed successfully.',
    token: signToken(updated),
    user: toPublicUser(updated),
  };
}

module.exports = { register, login, logout, updateProfile, changePassword, toPublicUser };
