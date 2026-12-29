const { pool, withTransaction } = require('../config/db');
const AppError = require('../utils/AppError');
const {
  parsePagination,
  paginationMeta,
  likePattern,
  parseReferenceId,
  optionalText,
} = require('../utils/helpers');
const { attachFraudAlert } = require('../utils/serializers');

const CUSTOMER_FIELDS = `
  c.customer_id, c.first_name, c.last_name,
  CONCAT(c.first_name, ' ', c.last_name) AS full_name,
  c.email, c.phone, c.address`;

async function list(filters = {}) {
  const { search, accountType } = filters;
  const { page, limit, offset } = parsePagination(filters);

  const where = [];
  const params = [];

  if (search) {
    const pattern = likePattern(search);
    const ref = parseReferenceId(search, ['CUS']);
    const clauses = [
      'c.first_name LIKE ?',
      'c.last_name LIKE ?',
      "CONCAT(c.first_name, ' ', c.last_name) LIKE ?",
      'c.email LIKE ?',
      'c.phone LIKE ?',
    ];
    params.push(pattern, pattern, pattern, pattern, pattern);
    if (ref) {
      clauses.push('c.customer_id = ?');
      params.push(ref.id);
    }
    where.push(`(${clauses.join(' OR ')})`);
  }

  if (accountType) {
    where.push(
      `EXISTS (SELECT 1 FROM ACCOUNTS ax
                WHERE ax.customer_id = c.customer_id AND ax.account_type = ?)`
    );
    params.push(accountType);
  }

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const [countRows] = await pool.query(
    `SELECT COUNT(*) AS total FROM CUSTOMERS c ${whereSql}`,
    params
  );

  const [rows] = await pool.query(
    `SELECT ${CUSTOMER_FIELDS},
            COUNT(a.account_id) AS account_count,
            COALESCE(SUM(a.balance), 0) AS total_balance
       FROM CUSTOMERS c
       LEFT JOIN ACCOUNTS a ON a.customer_id = c.customer_id
       ${whereSql}
      GROUP BY c.customer_id
      ORDER BY c.customer_id DESC
      LIMIT ${limit} OFFSET ${offset}`,
    params
  );

  return { data: rows, pagination: paginationMeta(countRows[0].total, page, limit) };
}

async function getById(id) {
  const [customerRows] = await pool.query(
    `SELECT ${CUSTOMER_FIELDS} FROM CUSTOMERS c WHERE c.customer_id = ? LIMIT 1`,
    [id]
  );
  const customer = customerRows[0];

  if (!customer) {
    throw new AppError(404, 'Customer not found.', 'CUSTOMER_NOT_FOUND');
  }

  const [accounts] = await pool.query(
    `SELECT a.account_id, a.customer_id, a.account_type, a.balance, a.opening_date,
            (SELECT COUNT(*) FROM TRANSACTIONS t WHERE t.account_id = a.account_id) AS transaction_count,
            (SELECT COUNT(*)
               FROM TRANSACTIONS t
               JOIN FRAUD_ALERTS fa ON fa.transaction_id = t.transaction_id
              WHERE t.account_id = a.account_id) AS alert_count
       FROM ACCOUNTS a
      WHERE a.customer_id = ?
      ORDER BY a.opening_date DESC, a.account_id DESC`,
    [id]
  );

  const [recentTransactions] = await pool.query(
    `SELECT t.transaction_id, t.account_id, a.account_type, t.amount, t.transaction_type,
            t.transaction_date, t.status,
            fa.alert_id, fa.risk_level, fa.alert_status, fa.fraud_type
       FROM TRANSACTIONS t
       JOIN ACCOUNTS a ON a.account_id = t.account_id
       LEFT JOIN FRAUD_ALERTS fa ON fa.transaction_id = t.transaction_id
      WHERE a.customer_id = ?
      ORDER BY t.transaction_date DESC, t.transaction_id DESC
      LIMIT 8`,
    [id]
  );

  return {
    ...customer,
    accounts,
    recent_transactions: recentTransactions.map(attachFraudAlert),
    stats: {
      account_count: accounts.length,
      total_balance: accounts.reduce((sum, account) => sum + Number(account.balance), 0),
      alert_count: accounts.reduce((sum, account) => sum + Number(account.alert_count), 0),
    },
  };
}

async function assertEmailAvailable(email, excludeCustomerId = null) {
  const params = [email];
  let sql = 'SELECT customer_id FROM CUSTOMERS WHERE email = ?';
  if (excludeCustomerId !== null) {
    sql += ' AND customer_id <> ?';
    params.push(excludeCustomerId);
  }
  const [rows] = await pool.query(`${sql} LIMIT 1`, params);

  if (rows[0]) {
    throw new AppError(409, 'A customer with this email already exists.', 'DUPLICATE_EMAIL', [
      { field: 'email', message: 'This email is already used by another customer.' },
    ]);
  }
}

async function create(data) {
  await assertEmailAvailable(data.email);

  let result;
  try {
    [result] = await pool.execute(
      `INSERT INTO CUSTOMERS (first_name, last_name, email, phone, address)
       VALUES (?, ?, ?, ?, ?)`,
      [data.first_name, data.last_name, data.email, data.phone, optionalText(data.address)]
    );
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      throw new AppError(409, 'A customer with this email already exists.', 'DUPLICATE_EMAIL', [
        { field: 'email', message: 'This email is already used by another customer.' },
      ]);
    }
    throw error;
  }

  return getById(result.insertId);
}

async function update(id, data) {
  const [existingRows] = await pool.query(
    'SELECT customer_id FROM CUSTOMERS WHERE customer_id = ? LIMIT 1',
    [id]
  );
  if (!existingRows[0]) {
    throw new AppError(404, 'Customer not found.', 'CUSTOMER_NOT_FOUND');
  }

  await assertEmailAvailable(data.email, id);

  try {
    await pool.execute(
      `UPDATE CUSTOMERS
          SET first_name = ?, last_name = ?, email = ?, phone = ?, address = ?
        WHERE customer_id = ?`,
      [data.first_name, data.last_name, data.email, data.phone, optionalText(data.address), id]
    );
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      throw new AppError(409, 'A customer with this email already exists.', 'DUPLICATE_EMAIL', [
        { field: 'email', message: 'This email is already used by another customer.' },
      ]);
    }
    throw error;
  }

  return getById(id);
}

/**
 * Delete a customer only when they have no accounts. Existing accounts and
 * transactions are never deleted or orphaned implicitly: the FK is
 * ON DELETE RESTRICT and we also check explicitly inside a transaction so the
 * user gets a clear explanation.
 */
async function remove(id) {
  return withTransaction(async (connection) => {
    const [customerRows] = await connection.query(
      'SELECT customer_id FROM CUSTOMERS WHERE customer_id = ? FOR UPDATE',
      [id]
    );
    if (!customerRows[0]) {
      throw new AppError(404, 'Customer not found.', 'CUSTOMER_NOT_FOUND');
    }

    const [accountRows] = await connection.query(
      'SELECT COUNT(*) AS total FROM ACCOUNTS WHERE customer_id = ?',
      [id]
    );
    const accountCount = accountRows[0].total;

    if (accountCount > 0) {
      throw new AppError(
        409,
        `This customer cannot be deleted because ${accountCount} bank ${
          accountCount === 1 ? 'account is' : 'accounts are'
        } linked to them. Existing accounts and their transaction history are preserved.`,
        'CUSTOMER_HAS_ACCOUNTS'
      );
    }

    await connection.query('DELETE FROM CUSTOMERS WHERE customer_id = ?', [id]);
    return { message: 'Customer deleted successfully.' };
  });
}

module.exports = { list, getById, create, update, remove };
