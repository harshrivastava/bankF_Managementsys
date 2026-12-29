const { pool, withTransaction } = require('../config/db');
const AppError = require('../utils/AppError');
const { parsePagination, paginationMeta, likePattern, parseReferenceId } = require('../utils/helpers');
const { attachFraudAlert } = require('../utils/serializers');

const TX_SELECT = `
  SELECT t.transaction_id, t.account_id, t.amount, t.transaction_type, t.transaction_date, t.status,
         a.account_type, a.customer_id,
         CONCAT(c.first_name, ' ', c.last_name) AS customer_name,
         c.email AS customer_email,
         fa.alert_id, fa.risk_level, fa.alert_status, fa.fraud_type
    FROM TRANSACTIONS t
    JOIN ACCOUNTS a ON a.account_id = t.account_id
    JOIN CUSTOMERS c ON c.customer_id = a.customer_id
    LEFT JOIN FRAUD_ALERTS fa ON fa.transaction_id = t.transaction_id`;

const TX_FROM = `
    FROM TRANSACTIONS t
    JOIN ACCOUNTS a ON a.account_id = t.account_id
    JOIN CUSTOMERS c ON c.customer_id = a.customer_id
    LEFT JOIN FRAUD_ALERTS fa ON fa.transaction_id = t.transaction_id`;

async function list(filters = {}) {
  const { search, type, status, startDate, endDate, accountId, riskLevel } = filters;
  const { page, limit, offset } = parsePagination(filters);

  const where = [];
  const params = [];

  if (search) {
    const pattern = likePattern(search);
    const ref = parseReferenceId(search, ['TXN', 'ACC']);
    const clauses = [
      'CAST(t.transaction_id AS CHAR) LIKE ?',
      'CAST(t.account_id AS CHAR) LIKE ?',
      "CONCAT(c.first_name, ' ', c.last_name) LIKE ?",
      'c.email LIKE ?',
    ];
    params.push(pattern, pattern, pattern, pattern);
    if (ref) {
      if (ref.prefix === 'ACC') {
        clauses.push('t.account_id = ?');
        params.push(ref.id);
      } else if (ref.prefix === 'TXN') {
        clauses.push('t.transaction_id = ?');
        params.push(ref.id);
      } else {
        clauses.push('t.transaction_id = ?', 't.account_id = ?');
        params.push(ref.id, ref.id);
      }
    }
    where.push(`(${clauses.join(' OR ')})`);
  }
  if (type) {
    where.push('t.transaction_type = ?');
    params.push(type);
  }
  if (status) {
    where.push('t.status = ?');
    params.push(status);
  }
  if (startDate) {
    where.push('t.transaction_date >= ?');
    params.push(`${String(startDate).trim()} 00:00:00`);
  }
  if (endDate) {
    where.push('t.transaction_date <= ?');
    params.push(`${String(endDate).trim()} 23:59:59`);
  }
  if (accountId) {
    where.push('t.account_id = ?');
    params.push(Number(accountId));
  }
  if (riskLevel === 'HIGH') {
    where.push("fa.risk_level = 'HIGH'");
  } else if (riskLevel === 'NORMAL') {
    where.push('fa.alert_id IS NULL');
  }

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const [countRows] = await pool.query(
    `SELECT COUNT(*) AS total ${TX_FROM} ${whereSql}`,
    params
  );

  const [rows] = await pool.query(
    `${TX_SELECT} ${whereSql}
     ORDER BY t.transaction_date DESC, t.transaction_id DESC
     LIMIT ${limit} OFFSET ${offset}`,
    params
  );

  return {
    data: rows.map(attachFraudAlert),
    pagination: paginationMeta(countRows[0].total, page, limit),
  };
}

async function getById(id, connection = pool) {
  const [rows] = await connection.query(`${TX_SELECT} WHERE t.transaction_id = ? LIMIT 1`, [id]);
  if (!rows[0]) {
    throw new AppError(404, 'Transaction not found.', 'TRANSACTION_NOT_FOUND');
  }
  return attachFraudAlert(rows[0]);
}

/**
 * Record a transaction.
 *
 * Fraud alerts are created EXCLUSIVELY by the MySQL AFTER INSERT trigger
 * `trg_high_value_alert`. This function never writes to FRAUD_ALERTS; after
 * the insert it simply reads back the transaction (and any alert the trigger
 * generated) inside the same database transaction.
 *
 * Account balances are intentionally not modified here: the schema and the
 * original rule set do not define balance postings for transactions, so we do
 * not invent financial calculations.
 */
async function create(data) {
  return withTransaction(async (connection) => {
    const [accountRows] = await connection.query(
      'SELECT account_id FROM ACCOUNTS WHERE account_id = ? LIMIT 1',
      [data.account_id]
    );
    if (!accountRows[0]) {
      throw new AppError(400, 'Selected account does not exist.', 'INVALID_ACCOUNT', [
        { field: 'account_id', message: 'Selected account does not exist.' },
      ]);
    }

    const [result] = await connection.query(
      `INSERT INTO TRANSACTIONS (account_id, amount, transaction_type, transaction_date, status)
       VALUES (?, ?, ?, COALESCE(?, CURRENT_TIMESTAMP), ?)`,
      [
        data.account_id,
        data.amount,
        data.transaction_type,
        data.transaction_date || null,
        data.status || 'Completed',
      ]
    );

    const transaction = await getById(result.insertId, connection);

    return { transaction, alert_generated: Boolean(transaction.fraud_alert) };
  });
}

module.exports = { list, getById, create };
