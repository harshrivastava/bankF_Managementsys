const { pool, withTransaction } = require('../config/db');
const AppError = require('../utils/AppError');
const { parsePagination, paginationMeta, likePattern, parseReferenceId } = require('../utils/helpers');
const { attachFraudAlert } = require('../utils/serializers');

const ALERT_SELECT = `
  SELECT fa.alert_id, fa.transaction_id, fa.fraud_type, fa.risk_level, fa.alert_status,
         t.account_id, t.amount, t.transaction_type, t.transaction_date,
         t.status AS transaction_status,
         a.account_type, a.customer_id,
         CONCAT(c.first_name, ' ', c.last_name) AS customer_name,
         c.email AS customer_email
    FROM FRAUD_ALERTS fa
    JOIN TRANSACTIONS t ON t.transaction_id = fa.transaction_id
    JOIN ACCOUNTS a ON a.account_id = t.account_id
    JOIN CUSTOMERS c ON c.customer_id = a.customer_id`;

const ALERT_FROM = `
    FROM FRAUD_ALERTS fa
    JOIN TRANSACTIONS t ON t.transaction_id = fa.transaction_id
    JOIN ACCOUNTS a ON a.account_id = t.account_id
    JOIN CUSTOMERS c ON c.customer_id = a.customer_id`;

const STATUS_ORDER = ['Pending', 'Under Review', 'Resolved', 'False Positive'];

function buildConditions(filters, { includeStatus = true } = {}) {
  const { search, riskLevel, status } = filters;
  const where = [];
  const params = [];

  if (search) {
    const pattern = likePattern(search);
    const ref = parseReferenceId(search, ['A', 'TXN']);
    const clauses = [
      'CAST(fa.alert_id AS CHAR) LIKE ?',
      'CAST(fa.transaction_id AS CHAR) LIKE ?',
      "CONCAT(c.first_name, ' ', c.last_name) LIKE ?",
      'c.email LIKE ?',
    ];
    params.push(pattern, pattern, pattern, pattern);
    if (ref) {
      if (ref.prefix === 'TXN') {
        clauses.push('fa.transaction_id = ?');
        params.push(ref.id);
      } else if (ref.prefix === 'A') {
        clauses.push('fa.alert_id = ?');
        params.push(ref.id);
      } else {
        clauses.push('fa.alert_id = ?', 'fa.transaction_id = ?');
        params.push(ref.id, ref.id);
      }
    }
    where.push(`(${clauses.join(' OR ')})`);
  }
  if (riskLevel) {
    where.push('fa.risk_level = ?');
    params.push(riskLevel);
  }
  if (includeStatus && status) {
    where.push('fa.alert_status = ?');
    params.push(status);
  }

  return {
    whereSql: where.length ? `WHERE ${where.join(' AND ')}` : '',
    params,
  };
}

/**
 * List fraud alerts. Filtering happens on the server and the response also
 * contains per-status counts (for the current search/risk filters) so the UI
 * can show status tabs with live counts.
 */
async function list(filters = {}) {
  const { page, limit, offset } = parsePagination(filters);
  const all = buildConditions(filters);
  const withoutStatus = buildConditions(filters, { includeStatus: false });

  const orderSql =
    filters.sort === 'recent'
      ? 'ORDER BY fa.alert_id DESC'
      : `ORDER BY FIELD(fa.alert_status, 'Pending', 'Under Review', 'Resolved', 'False Positive'),
                 t.transaction_date DESC, fa.alert_id DESC`;

  const [countRows, rowsResult, statusRows] = await Promise.all([
    pool.query(`SELECT COUNT(*) AS total ${ALERT_FROM} ${all.whereSql}`, all.params),
    pool.query(
      `${ALERT_SELECT} ${all.whereSql} ${orderSql} LIMIT ${limit} OFFSET ${offset}`,
      all.params
    ),
    pool.query(
      `SELECT fa.alert_status, COUNT(*) AS count
         ${ALERT_FROM}
         ${withoutStatus.whereSql}
        GROUP BY fa.alert_status`,
      withoutStatus.params
    ),
  ]);

  const counts = Object.fromEntries(STATUS_ORDER.map((status) => [status, 0]));
  for (const row of statusRows[0]) {
    counts[row.alert_status] = row.count;
  }
  counts.total = Object.values(counts).reduce((sum, value) => sum + value, 0);

  return {
    data: rowsResult[0],
    pagination: paginationMeta(countRows[0][0].total, page, limit),
    counts,
  };
}

async function getById(id, connection = pool) {
  const [rows] = await connection.query(
    `SELECT fa.alert_id, fa.transaction_id, fa.fraud_type, fa.risk_level, fa.alert_status,
            t.account_id, t.amount, t.transaction_type, t.transaction_date,
            t.status AS transaction_status,
            a.account_type, a.balance AS account_balance, a.opening_date,
            a.customer_id,
            c.first_name, c.last_name, c.email, c.phone, c.address
       FROM FRAUD_ALERTS fa
       JOIN TRANSACTIONS t ON t.transaction_id = fa.transaction_id
       JOIN ACCOUNTS a ON a.account_id = t.account_id
       JOIN CUSTOMERS c ON c.customer_id = a.customer_id
      WHERE fa.alert_id = ?
      LIMIT 1`,
    [id]
  );
  const row = rows[0];

  if (!row) {
    throw new AppError(404, 'Fraud alert not found.', 'ALERT_NOT_FOUND');
  }

  // A little context for the investigator: the customer's most recent other
  // transactions (excluding the one under review).
  const [recentRows] = await connection.query(
    `SELECT t.transaction_id, t.account_id, a.account_type, t.amount, t.transaction_type,
            t.transaction_date, t.status,
            fa.alert_id, fa.risk_level, fa.alert_status, fa.fraud_type
       FROM TRANSACTIONS t
       JOIN ACCOUNTS a ON a.account_id = t.account_id
       LEFT JOIN FRAUD_ALERTS fa ON fa.transaction_id = t.transaction_id
      WHERE a.customer_id = ? AND t.transaction_id <> ?
      ORDER BY t.transaction_date DESC, t.transaction_id DESC
      LIMIT 5`,
    [row.customer_id, row.transaction_id]
  );

  return {
    alert_id: row.alert_id,
    transaction_id: row.transaction_id,
    fraud_type: row.fraud_type,
    risk_level: row.risk_level,
    alert_status: row.alert_status,
    transaction: {
      transaction_id: row.transaction_id,
      account_id: row.account_id,
      amount: row.amount,
      transaction_type: row.transaction_type,
      transaction_date: row.transaction_date,
      status: row.transaction_status,
    },
    account: {
      account_id: row.account_id,
      customer_id: row.customer_id,
      account_type: row.account_type,
      balance: row.account_balance,
      opening_date: row.opening_date,
    },
    customer: {
      customer_id: row.customer_id,
      first_name: row.first_name,
      last_name: row.last_name,
      full_name: `${row.first_name} ${row.last_name}`,
      email: row.email,
      phone: row.phone,
      address: row.address,
    },
    recent_customer_transactions: recentRows.map(attachFraudAlert),
  };
}

/**
 * Update the review status of an alert. Any transition between the four
 * supported statuses is allowed; this is a human review workflow, not an
 * automated decision engine.
 */
async function updateStatus(id, alertStatus) {
  return withTransaction(async (connection) => {
    const [rows] = await connection.query(
      'SELECT alert_id, alert_status FROM FRAUD_ALERTS WHERE alert_id = ? FOR UPDATE',
      [id]
    );
    if (!rows[0]) {
      throw new AppError(404, 'Fraud alert not found.', 'ALERT_NOT_FOUND');
    }

    if (rows[0].alert_status !== alertStatus) {
      await connection.query('UPDATE FRAUD_ALERTS SET alert_status = ? WHERE alert_id = ?', [
        alertStatus,
        id,
      ]);
    }

    return getById(id, connection);
  });
}

module.exports = { list, getById, updateStatus };
