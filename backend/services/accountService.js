const { pool, withTransaction } = require('../config/db');
const AppError = require('../utils/AppError');
const { parsePagination, paginationMeta, likePattern, parseReferenceId } = require('../utils/helpers');

const ACCOUNT_SELECT = `
  SELECT a.account_id, a.customer_id, a.account_type, a.balance, a.opening_date,
         c.first_name, c.last_name, CONCAT(c.first_name, ' ', c.last_name) AS customer_name,
         c.email AS customer_email, c.phone AS customer_phone,
         (SELECT COUNT(*) FROM TRANSACTIONS t WHERE t.account_id = a.account_id) AS transaction_count,
         (SELECT COUNT(*)
            FROM TRANSACTIONS t
            JOIN FRAUD_ALERTS fa ON fa.transaction_id = t.transaction_id
           WHERE t.account_id = a.account_id) AS alert_count
    FROM ACCOUNTS a
    JOIN CUSTOMERS c ON c.customer_id = a.customer_id`;

async function list(filters = {}) {
  const { search, accountType, customerId } = filters;
  const { page, limit, offset } = parsePagination(filters);

  const where = [];
  const params = [];

  if (search) {
    const pattern = likePattern(search);
    const ref = parseReferenceId(search, ['ACC']);
    const clauses = [
      'CAST(a.account_id AS CHAR) LIKE ?',
      "CONCAT(c.first_name, ' ', c.last_name) LIKE ?",
      'c.email LIKE ?',
      'c.phone LIKE ?',
    ];
    params.push(pattern, pattern, pattern, pattern);
    if (ref) {
      clauses.push('a.account_id = ?');
      params.push(ref.id);
    }
    where.push(`(${clauses.join(' OR ')})`);
  }
  if (accountType) {
    where.push('a.account_type = ?');
    params.push(accountType);
  }
  if (customerId) {
    where.push('a.customer_id = ?');
    params.push(Number(customerId));
  }

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const [countRows] = await pool.query(
    `SELECT COUNT(*) AS total
       FROM ACCOUNTS a
       JOIN CUSTOMERS c ON c.customer_id = a.customer_id
       ${whereSql}`,
    params
  );

  const [rows] = await pool.query(
    `${ACCOUNT_SELECT}
     ${whereSql}
     ORDER BY a.account_id DESC
     LIMIT ${limit} OFFSET ${offset}`,
    params
  );

  return { data: rows, pagination: paginationMeta(countRows[0].total, page, limit) };
}

/**
 * Load the transaction history of an account through the MySQL stored
 * procedure `account_history(account_id)`, then enrich the rows with any
 * fraud-alert information (one extra query, no N+1).
 */
async function loadAccountHistory(connection, accountId) {
  const [result] = await connection.query('CALL account_history(?)', [accountId]);
  const history = result[0] || [];

  if (history.length === 0) return [];

  const ids = history.map((row) => row.transaction_id);
  const [alerts] = await connection.query(
    `SELECT alert_id, transaction_id, risk_level, alert_status, fraud_type
       FROM FRAUD_ALERTS
      WHERE transaction_id IN (?)`,
    [ids]
  );
  const alertsByTransaction = new Map(alerts.map((alert) => [alert.transaction_id, alert]));

  return history.map((row) => ({
    ...row,
    fraud_alert: alertsByTransaction.get(row.transaction_id) || null,
  }));
}

async function getById(id, connection = pool) {
  const [accountRows] = await connection.query(
    `${ACCOUNT_SELECT} WHERE a.account_id = ? LIMIT 1`,
    [id]
  );
  const account = accountRows[0];

  if (!account) {
    throw new AppError(404, 'Account not found.', 'ACCOUNT_NOT_FOUND');
  }

  const transactions = await loadAccountHistory(connection, id);
  return { ...account, transactions };
}

async function create(data) {
  const [customerRows] = await pool.query(
    'SELECT customer_id FROM CUSTOMERS WHERE customer_id = ? LIMIT 1',
    [data.customer_id]
  );
  if (!customerRows[0]) {
    throw new AppError(400, 'Selected customer does not exist.', 'INVALID_CUSTOMER', [
      { field: 'customer_id', message: 'Selected customer does not exist.' },
    ]);
  }

  const [result] = await pool.query(
    `INSERT INTO ACCOUNTS (customer_id, account_type, balance, opening_date)
     VALUES (?, ?, ?, COALESCE(?, CURRENT_DATE))`,
    [data.customer_id, data.account_type, data.balance, data.opening_date || null]
  );

  return getById(result.insertId);
}

async function update(id, data) {
  return withTransaction(async (connection) => {
    const [rows] = await connection.query(
      'SELECT account_id, opening_date FROM ACCOUNTS WHERE account_id = ? FOR UPDATE',
      [id]
    );
    if (!rows[0]) {
      throw new AppError(404, 'Account not found.', 'ACCOUNT_NOT_FOUND');
    }

    await connection.query(
      `UPDATE ACCOUNTS
          SET account_type = ?, balance = ?, opening_date = ?
        WHERE account_id = ?`,
      [data.account_type, data.balance, data.opening_date || rows[0].opening_date, id]
    );

    return getById(id, connection);
  });
}

module.exports = { list, getById, create, update };
