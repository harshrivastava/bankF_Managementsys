const { pool, withTransaction } = require('../config/db');
const AppError = require('../utils/AppError');
const { parsePagination, paginationMeta, likePattern, parseReferenceId } = require('../utils/helpers');

const USER_COLUMNS = 'user_id, full_name, email, role, is_active, created_at, updated_at';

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

async function list(filters = {}) {
  const { search, role, status } = filters;
  const { page, limit, offset } = parsePagination(filters, { defaultLimit: 10 });

  const where = [];
  const params = [];

  if (search) {
    const pattern = likePattern(search);
    const ref = parseReferenceId(search, ['USR']);
    if (ref) {
      where.push('(full_name LIKE ? OR email LIKE ? OR user_id = ?)');
      params.push(pattern, pattern, ref.id);
    } else {
      where.push('(full_name LIKE ? OR email LIKE ?)');
      params.push(pattern, pattern);
    }
  }
  if (role) {
    where.push('role = ?');
    params.push(role);
  }
  if (status === 'active') {
    where.push('is_active = 1');
  } else if (status === 'inactive') {
    where.push('is_active = 0');
  }

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const [countRows, rowsResult, summaryRows] = await Promise.all([
    pool.query(`SELECT COUNT(*) AS total FROM APP_USERS ${whereSql}`, params),
    pool.query(
      `SELECT ${USER_COLUMNS}
         FROM APP_USERS
         ${whereSql}
        ORDER BY created_at DESC, user_id DESC
        LIMIT ${limit} OFFSET ${offset}`,
      params
    ),
    pool.query(
      `SELECT COUNT(*) AS total,
              COALESCE(SUM(CASE WHEN is_active = 1 THEN 1 ELSE 0 END), 0) AS active,
              COALESCE(SUM(CASE WHEN is_active = 0 THEN 1 ELSE 0 END), 0) AS inactive,
              COALESCE(SUM(CASE WHEN role = 'ADMIN' THEN 1 ELSE 0 END), 0) AS admins,
              COALESCE(SUM(CASE WHEN role = 'ADMIN' AND is_active = 1 THEN 1 ELSE 0 END), 0) AS active_admins
         FROM APP_USERS`
    ),
  ]);

  return {
    data: rowsResult[0].map(toPublicUser),
    pagination: paginationMeta(countRows[0][0].total, page, limit),
    summary: summaryRows[0][0],
  };
}

async function getPublicUser(userId, connection = pool) {
  const [rows] = await connection.query(
    `SELECT ${USER_COLUMNS} FROM APP_USERS WHERE user_id = ? LIMIT 1`,
    [userId]
  );
  return rows[0] ? toPublicUser(rows[0]) : null;
}

async function lockActiveAdmins(connection) {
  const [rows] = await connection.query(
    "SELECT user_id FROM APP_USERS WHERE role = 'ADMIN' AND is_active = 1 FOR UPDATE"
  );
  return rows;
}

/**
 * Activate or deactivate a user (ADMIN only).
 *  - an administrator can never deactivate their own account
 *  - the last active administrator can never be deactivated
 */
async function updateStatus(actorId, targetId, isActive) {
  return withTransaction(async (connection) => {
    const [rows] = await connection.query(
      'SELECT user_id, role, is_active FROM APP_USERS WHERE user_id = ? FOR UPDATE',
      [targetId]
    );
    const target = rows[0];

    if (!target) {
      throw new AppError(404, 'User not found.', 'USER_NOT_FOUND');
    }
    if (target.user_id === actorId) {
      throw new AppError(
        400,
        'You cannot change the status of your own account.',
        'SELF_STATUS_CHANGE'
      );
    }

    const currentlyActive = Boolean(target.is_active);

    if (currentlyActive && !isActive && target.role === 'ADMIN') {
      const activeAdmins = await lockActiveAdmins(connection);
      if (activeAdmins.length <= 1) {
        throw new AppError(
          409,
          'At least one active administrator must remain. This is the last active administrator.',
          'LAST_ADMIN'
        );
      }
    }

    if (currentlyActive !== isActive) {
      await connection.query(
        `UPDATE APP_USERS
            SET is_active = ?, token_version = token_version + ?
          WHERE user_id = ?`,
        [isActive ? 1 : 0, isActive ? 0 : 1, targetId]
      );
    }

    return getPublicUser(targetId, connection);
  });
}

/**
 * Change a user's role (ADMIN only).
 *  - an administrator cannot change their own role
 *  - the last active administrator cannot be demoted
 */
async function updateRole(actorId, targetId, role) {
  return withTransaction(async (connection) => {
    const [rows] = await connection.query(
      'SELECT user_id, role, is_active FROM APP_USERS WHERE user_id = ? FOR UPDATE',
      [targetId]
    );
    const target = rows[0];

    if (!target) {
      throw new AppError(404, 'User not found.', 'USER_NOT_FOUND');
    }
    if (target.user_id === actorId) {
      throw new AppError(400, 'You cannot change your own role.', 'SELF_ROLE_CHANGE');
    }

    if (target.role === 'ADMIN' && target.is_active && role !== 'ADMIN') {
      const activeAdmins = await lockActiveAdmins(connection);
      if (activeAdmins.length <= 1) {
        throw new AppError(
          409,
          'At least one active administrator must remain. The last active administrator cannot be demoted.',
          'LAST_ADMIN'
        );
      }
    }

    if (target.role !== role) {
      await connection.query('UPDATE APP_USERS SET role = ? WHERE user_id = ?', [role, targetId]);
    }

    return getPublicUser(targetId, connection);
  });
}

module.exports = { list, updateStatus, updateRole };
