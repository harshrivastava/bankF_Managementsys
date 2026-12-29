/**
 * End-to-end API verification for the Bank Fraud Detection Management System.
 *
 * Runs against a live backend + MySQL database. It creates its own test
 * records (unique emails) and removes them again in the `after` hook.
 *
 * Prerequisites:
 *   1. Backend running (`npm start`)
 *   2. Database initialised (database/schema.sql, migrations, seed.sql)
 *   3. An active administrator exists (npm run create-admin)
 *
 * Run:
 *   TEST_ADMIN_EMAIL="admin@..." TEST_ADMIN_PASSWORD="..." npm test
 *
 * Optional: TEST_API_URL (default http://localhost:5000)
 */
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { pool } = require('../config/db');

const BASE_URL = process.env.TEST_API_URL || 'http://localhost:5000';
const ADMIN_EMAIL = process.env.TEST_ADMIN_EMAIL;
const ADMIN_PASSWORD = process.env.TEST_ADMIN_PASSWORD;

const RUN_ID = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
const STAFF_EMAIL = `staff.${RUN_ID}@test.local`;
const STAFF_PASSWORD = 'StaffPass#123';
const STAFF_NEW_PASSWORD = 'StaffPass#456';
const CUSTOMER_EMAIL = `customer.${RUN_ID}@test.local`;
const CUSTOMER2_EMAIL = `customer2.${RUN_ID}@test.local`;

const state = {
  adminToken: null,
  adminId: 1,
  staffId: null,
  staffToken: null,
  customerId: null,
  customer2Id: null,
  accountId: null,
  account2Id: null,
  txBelowId: null,
  txExactId: null,
  txAboveId: null,
  txHighId: null,
  alertId: null,
  alert2Id: null,
  userIds: [],
  accountIds: [],
  customerIds: [],
};

async function api(method, route, { token, body } = {}) {
  const response = await fetch(`${BASE_URL}${route}`, {
    method,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const text = await response.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  return { status: response.status, data };
}

async function login(email, password) {
  return api('POST', '/api/auth/login', { body: { email, password } });
}

async function countRows(sql, params = []) {
  const [rows] = await pool.query(sql, params);
  return Number(Object.values(rows[0])[0]);
}

before(() => {
  if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
    throw new Error(
      'TEST_ADMIN_EMAIL and TEST_ADMIN_PASSWORD environment variables are required to run the tests.'
    );
  }
});

test('health endpoint reports database connectivity', async () => {
  const { status, data } = await api('GET', '/api/health');
  assert.equal(status, 200);
  assert.equal(data.status, 'ok');
  assert.equal(data.database, 'connected');
});

test('protected endpoints reject unauthenticated requests', async () => {
  for (const [method, route] of [
    ['GET', '/api/customers'],
    ['GET', '/api/accounts'],
    ['GET', '/api/transactions'],
    ['GET', '/api/fraud-alerts'],
    ['GET', '/api/dashboard/stats'],
    ['GET', '/api/users'],
    ['POST', '/api/transactions'],
    ['GET', '/api/auth/me'],
  ]) {
    const { status } = await api(method, route, { body: method === 'POST' ? {} : undefined });
    assert.equal(status, 401, `${method} ${route} should require authentication`);
  }
});

test('admin can log in and fetch their profile without any password data', async () => {
  const { status, data } = await login(ADMIN_EMAIL, ADMIN_PASSWORD);
  assert.equal(status, 200, JSON.stringify(data));
  assert.equal(data.user.role, 'ADMIN');
  assert.ok(data.token);
  assert.ok(!JSON.stringify(data).includes('password_hash'));
  state.adminToken = data.token;
  state.adminId = data.user.user_id;

  const me = await api('GET', '/api/auth/me', { token: state.adminToken });
  assert.equal(me.status, 200);
  assert.equal(me.data.user.email, ADMIN_EMAIL.toLowerCase());
  assert.equal(me.data.user.role, 'ADMIN');

  const wrong = await login(ADMIN_EMAIL, 'DefinitelyWrong#999');
  assert.equal(wrong.status, 401);
  assert.equal(wrong.data.code, 'INVALID_CREDENTIALS');
});

test('public registration always creates a STAFF user and validates input', async () => {
  const invalid = await api('POST', '/api/auth/register', {
    body: { full_name: 'X', email: 'not-an-email', password: 'short' },
  });
  assert.equal(invalid.status, 422);
  const fields = invalid.data.errors.map((error) => error.field);
  assert.ok(fields.includes('full_name'));
  assert.ok(fields.includes('email'));
  assert.ok(fields.includes('password'));

  const weak = await api('POST', '/api/auth/register', {
    body: { full_name: 'Test Staff', email: `weak.${RUN_ID}@test.local`, password: 'onlyletters' },
  });
  assert.equal(weak.status, 422, 'password without a number must be rejected');

  // Role escalation attempt: client asks for ADMIN and inactive, server must ignore both.
  const created = await api('POST', '/api/auth/register', {
    body: {
      full_name: 'Test Staff',
      email: STAFF_EMAIL,
      password: STAFF_PASSWORD,
      role: 'ADMIN',
      is_active: false,
    },
  });
  assert.equal(created.status, 201, JSON.stringify(created.data));
  assert.equal(created.data.user.role, 'STAFF');
  assert.equal(created.data.user.is_active, true);
  assert.ok(!JSON.stringify(created.data).includes('password_hash'));
  state.staffId = created.data.user.user_id;
  state.userIds.push(state.staffId);

  const duplicate = await api('POST', '/api/auth/register', {
    body: { full_name: 'Another Staff', email: STAFF_EMAIL, password: STAFF_PASSWORD },
  });
  assert.equal(duplicate.status, 409);

  // Make sure the escalation fields really were not stored.
  const dbRole = await pool.query('SELECT role, is_active FROM APP_USERS WHERE user_id = ?', [
    state.staffId,
  ]);
  assert.equal(dbRole[0][0].role, 'STAFF');
  assert.equal(dbRole[0][0].is_active, 1);
});

test('staff can log in and use normal modules but is blocked from admin-only endpoints', async () => {
  const { status, data } = await login(STAFF_EMAIL, STAFF_PASSWORD);
  assert.equal(status, 200, JSON.stringify(data));
  assert.equal(data.user.role, 'STAFF');
  state.staffToken = data.token;

  const customers = await api('GET', '/api/customers', { token: state.staffToken });
  assert.equal(customers.status, 200);

  const users = await api('GET', '/api/users', { token: state.staffToken });
  assert.equal(users.status, 403);
  assert.equal(users.data.code, 'FORBIDDEN');

  const promoteSelf = await api('PUT', `/api/users/${state.staffId}/role`, {
    token: state.staffToken,
    body: { role: 'ADMIN' },
  });
  assert.equal(promoteSelf.status, 403);

  const deactivateAdmin = await api('PUT', `/api/users/${state.adminId}/status`, {
    token: state.staffToken,
    body: { is_active: false },
  });
  assert.equal(deactivateAdmin.status, 403);

  const deleteCustomer = await api('DELETE', '/api/customers/1', { token: state.staffToken });
  assert.equal(deleteCustomer.status, 403);
});

test('customers can be created, searched, edited and duplicate emails are rejected', async () => {
  const created = await api('POST', '/api/customers', {
    token: state.staffToken,
    body: {
      first_name: 'Test',
      last_name: `Customer${RUN_ID}`,
      email: CUSTOMER_EMAIL,
      phone: '+91 90000 12345',
      address: '1 Test Street, Bengaluru',
    },
  });
  assert.equal(created.status, 201, JSON.stringify(created.data));
  assert.equal(created.data.customer.email, CUSTOMER_EMAIL);
  state.customerId = created.data.customer.customer_id;
  state.customerIds.push(state.customerId);

  const duplicate = await api('POST', '/api/customers', {
    token: state.staffToken,
    body: {
      first_name: 'Duplicate',
      last_name: 'Person',
      email: CUSTOMER_EMAIL,
      phone: '+91 90000 12346',
    },
  });
  assert.equal(duplicate.status, 409);
  assert.equal(duplicate.data.code, 'DUPLICATE_EMAIL');

  const invalid = await api('POST', '/api/customers', {
    token: state.staffToken,
    body: { first_name: '', last_name: '', email: 'nope', phone: '12' },
  });
  assert.equal(invalid.status, 422);
  const invalidFields = invalid.data.errors.map((error) => error.field);
  for (const field of ['first_name', 'last_name', 'email', 'phone']) {
    assert.ok(invalidFields.includes(field), `expected validation error for ${field}`);
  }

  const search = await api(
    'GET',
    `/api/customers?search=${encodeURIComponent(CUSTOMER_EMAIL)}&limit=10`,
    { token: state.staffToken }
  );
  assert.equal(search.status, 200);
  assert.equal(search.data.data.length, 1);
  assert.equal(search.data.data[0].customer_id, state.customerId);
  assert.equal(search.data.pagination.total, 1);

  const updated = await api('PUT', `/api/customers/${state.customerId}`, {
    token: state.staffToken,
    body: {
      first_name: 'Test',
      last_name: `CustomerUpdated${RUN_ID}`,
      email: CUSTOMER_EMAIL,
      phone: '+91 90000 99999',
      address: '2 Updated Road, Bengaluru',
    },
  });
  assert.equal(updated.status, 200, JSON.stringify(updated.data));
  assert.equal(updated.data.customer.last_name, `CustomerUpdated${RUN_ID}`);
  assert.equal(updated.data.customer.phone, '+91 90000 99999');

  // Second customer without accounts is used by the deletion test.
  const second = await api('POST', '/api/customers', {
    token: state.staffToken,
    body: {
      first_name: 'Second',
      last_name: 'Customer',
      email: CUSTOMER2_EMAIL,
      phone: '+91 90000 12347',
    },
  });
  assert.equal(second.status, 201);
  state.customer2Id = second.data.customer.customer_id;
  state.customerIds.push(state.customer2Id);

  const missing = await api('GET', '/api/customers/99999999', { token: state.staffToken });
  assert.equal(missing.status, 404);
});

test('customers with accounts cannot be deleted; customers without accounts can be', async () => {
  // Seeded customers have accounts (foreign keys). Deleting must fail with a clear 409.
  const blocked = await api('DELETE', '/api/customers/1', { token: state.adminToken });
  assert.equal(blocked.status, 409, JSON.stringify(blocked.data));
  assert.equal(blocked.data.code, 'CUSTOMER_HAS_ACCOUNTS');

  const stillThere = await api('GET', '/api/customers/1', { token: state.adminToken });
  assert.equal(stillThere.status, 200);
  assert.ok(stillThere.data.customer.accounts.length > 0);

  const deleted = await api('DELETE', `/api/customers/${state.customer2Id}`, {
    token: state.adminToken,
  });
  assert.equal(deleted.status, 200, JSON.stringify(deleted.data));

  const gone = await api('GET', `/api/customers/${state.customer2Id}`, { token: state.adminToken });
  assert.equal(gone.status, 404);
  state.customer2Id = null;
});

test('accounts can be created for existing customers and are validated', async () => {
  const created = await api('POST', '/api/accounts', {
    token: state.staffToken,
    body: {
      customer_id: state.customerId,
      account_type: 'Savings',
      balance: '15000.50',
      opening_date: '2026-01-15',
    },
  });
  assert.equal(created.status, 201, JSON.stringify(created.data));
  const account = created.data.account;
  assert.equal(account.customer_id, state.customerId);
  assert.equal(account.account_type, 'Savings');
  assert.equal(account.balance, 15000.5);
  assert.equal(account.opening_date, '2026-01-15');
  assert.equal(account.transaction_count, 0);
  state.accountId = account.account_id;
  state.accountIds.push(state.accountId);

  const second = await api('POST', '/api/accounts', {
    token: state.staffToken,
    body: { customer_id: state.customerId, account_type: 'Current', balance: 0 },
  });
  assert.equal(second.status, 201, JSON.stringify(second.data));
  assert.equal(second.data.account.account_type, 'Current');
  assert.equal(second.data.account.balance, 0);
  state.account2Id = second.data.account.account_id;
  state.accountIds.push(state.account2Id);

  const customer = await api('GET', `/api/customers/${state.customerId}`, {
    token: state.staffToken,
  });
  assert.equal(customer.status, 200);
  assert.equal(customer.data.customer.accounts.length, 2);
  assert.ok(customer.data.customer.accounts.some((a) => a.account_id === state.accountId));

  const badCustomer = await api('POST', '/api/accounts', {
    token: state.staffToken,
    body: { customer_id: 99999999, account_type: 'Savings', balance: 100 },
  });
  assert.equal(badCustomer.status, 400);
  assert.equal(badCustomer.data.code, 'INVALID_CUSTOMER');

  const badType = await api('POST', '/api/accounts', {
    token: state.staffToken,
    body: { customer_id: state.customerId, account_type: 'Crypto', balance: 100 },
  });
  assert.equal(badType.status, 422);

  const negative = await api('POST', '/api/accounts', {
    token: state.staffToken,
    body: { customer_id: state.customerId, account_type: 'Savings', balance: -1 },
  });
  assert.equal(negative.status, 422);

  const updated = await api('PUT', `/api/accounts/${state.account2Id}`, {
    token: state.staffToken,
    body: { account_type: 'Savings', balance: '2500.75', opening_date: '2026-02-01' },
  });
  assert.equal(updated.status, 200, JSON.stringify(updated.data));
  assert.equal(updated.data.account.account_type, 'Savings');
  assert.equal(updated.data.account.balance, 2500.75);
});

test('transaction validation rejects invalid amounts, types and unknown accounts', async () => {
  const cases = [
    { amount: 0, transaction_type: 'Deposit' },
    { amount: -500, transaction_type: 'Deposit' },
    { amount: 'abc', transaction_type: 'Deposit' },
    { amount: 10.999, transaction_type: 'Deposit' },
    { amount: 100, transaction_type: 'Cash' },
    { amount: 100, transaction_type: 'Deposit', status: 'Unknown' },
    { amount: 100, transaction_type: 'Deposit', transaction_date: 'not-a-date' },
  ];
  for (const body of cases) {
    const { status } = await api('POST', '/api/transactions', {
      token: state.staffToken,
      body: { account_id: state.accountId, ...body },
    });
    assert.equal(status, 422, `expected 422 for ${JSON.stringify(body)}`);
  }

  const missingAccount = await api('POST', '/api/transactions', {
    token: state.staffToken,
    body: { account_id: 99999999, amount: 100, transaction_type: 'Deposit' },
  });
  assert.equal(missingAccount.status, 400);
  assert.equal(missingAccount.data.code, 'INVALID_ACCOUNT');

  const missingFields = await api('POST', '/api/transactions', {
    token: state.staffToken,
    body: {},
  });
  assert.equal(missingFields.status, 422);
});

test('₹49,999.99 and exactly ₹50,000 do NOT generate a fraud alert', async () => {
  const below = await api('POST', '/api/transactions', {
    token: state.staffToken,
    body: { account_id: state.accountId, amount: 49999.99, transaction_type: 'Deposit' },
  });
  assert.equal(below.status, 201, JSON.stringify(below.data));
  assert.equal(below.data.alert_generated, false);
  assert.equal(below.data.transaction.fraud_alert, null);
  state.txBelowId = below.data.transaction.transaction_id;

  const exact = await api('POST', '/api/transactions', {
    token: state.staffToken,
    body: { account_id: state.accountId, amount: 50000, transaction_type: 'Transfer' },
  });
  assert.equal(exact.status, 201, JSON.stringify(exact.data));
  assert.equal(exact.data.alert_generated, false);
  assert.equal(exact.data.transaction.fraud_alert, null);
  state.txExactId = exact.data.transaction.transaction_id;

  const exactAlerts = await countRows(
    'SELECT COUNT(*) FROM FRAUD_ALERTS WHERE transaction_id IN (?, ?)',
    [state.txBelowId, state.txExactId]
  );
  assert.equal(exactAlerts, 0);
});

test('₹50,001 and ₹75,000 generate HIGH-risk Pending alerts via the MySQL trigger', async () => {
  const above = await api('POST', '/api/transactions', {
    token: state.staffToken,
    body: { account_id: state.accountId, amount: 50001, transaction_type: 'Transfer' },
  });
  assert.equal(above.status, 201, JSON.stringify(above.data));
  assert.equal(above.data.alert_generated, true);
  assert.equal(above.data.transaction.fraud_alert.risk_level, 'HIGH');
  assert.equal(above.data.transaction.fraud_alert.alert_status, 'Pending');
  assert.equal(above.data.transaction.fraud_alert.fraud_type, 'High-Value Transaction');
  state.txAboveId = above.data.transaction.transaction_id;
  state.alertId = above.data.transaction.fraud_alert.alert_id;

  const high = await api('POST', '/api/transactions', {
    token: state.adminToken,
    body: {
      account_id: state.accountId,
      amount: 75000,
      transaction_type: 'Transfer',
      status: 'Completed',
    },
  });
  assert.equal(high.status, 201, JSON.stringify(high.data));
  assert.equal(high.data.alert_generated, true);
  assert.equal(high.data.transaction.fraud_alert.risk_level, 'HIGH');
  assert.equal(high.data.transaction.fraud_alert.alert_status, 'Pending');
  state.txHighId = high.data.transaction.transaction_id;
  state.alert2Id = high.data.transaction.fraud_alert.alert_id;

  // Transaction detail shows the generated alert.
  const detail = await api('GET', `/api/transactions/${state.txAboveId}`, {
    token: state.staffToken,
  });
  assert.equal(detail.status, 200);
  assert.equal(detail.data.transaction.fraud_alert.alert_id, state.alertId);

  // Exactly one alert per high-value transaction (no duplicates).
  const alertRows = await pool.query(
    'SELECT alert_id, risk_level, alert_status, fraud_type FROM FRAUD_ALERTS WHERE transaction_id IN (?, ?)',
    [state.txAboveId, state.txHighId]
  );
  assert.equal(alertRows[0].length, 2);
  for (const row of alertRows[0]) {
    assert.equal(row.risk_level, 'HIGH');
    assert.equal(row.alert_status, 'Pending');
    assert.equal(row.fraud_type, 'High-Value Transaction');
  }

  // The alert investigation payload contains transaction, customer and account details.
  const alertDetail = await api('GET', `/api/fraud-alerts/${state.alertId}`, {
    token: state.staffToken,
  });
  assert.equal(alertDetail.status, 200);
  const alert = alertDetail.data.alert;
  assert.equal(alert.transaction_id, state.txAboveId);
  assert.equal(alert.transaction.amount, 50001);
  assert.equal(alert.transaction.transaction_type, 'Transfer');
  assert.ok(alert.transaction.transaction_date);
  assert.equal(alert.account.account_id, state.accountId);
  assert.equal(alert.account.account_type, 'Savings');
  assert.equal(alert.customer.email, CUSTOMER_EMAIL);
  assert.equal(alert.risk_level, 'HIGH');
  assert.equal(alert.alert_status, 'Pending');
});

test('fraud alerts are produced by the MySQL trigger, not by backend code', async () => {
  // 1. The trigger exists in the database and inserts into FRAUD_ALERTS itself.
  const [triggerRows] = await pool.query(
    `SELECT ACTION_TIMING, EVENT_MANIPULATION, ACTION_STATEMENT
       FROM information_schema.TRIGGERS
      WHERE TRIGGER_SCHEMA = DATABASE() AND TRIGGER_NAME = 'trg_high_value_alert'`
  );
  assert.equal(triggerRows.length, 1);
  assert.equal(triggerRows[0].ACTION_TIMING, 'AFTER');
  assert.equal(triggerRows[0].EVENT_MANIPULATION, 'INSERT');
  assert.match(triggerRows[0].ACTION_STATEMENT, /INSERT INTO FRAUD_ALERTS/i);
  assert.match(triggerRows[0].ACTION_STATEMENT, /classify_risk/i);

  // 2. classify_risk() implements the boundary exactly.
  const [riskRows] = await pool.query(
    'SELECT classify_risk(49999.99) AS below, classify_risk(50000) AS exact, classify_risk(50001) AS above, classify_risk(75000) AS high'
  );
  assert.deepEqual(
    { ...riskRows[0] },
    { below: 'NORMAL', exact: 'NORMAL', above: 'HIGH', high: 'HIGH' }
  );

  // 3. Application code never inserts into FRAUD_ALERTS.
  const backendDir = path.resolve(__dirname, '..');
  const files = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name === 'node_modules' || entry.name === 'tests') continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith('.js')) files.push(full);
    }
  };
  walk(backendDir);
  for (const file of files) {
    const source = fs.readFileSync(file, 'utf8');
    assert.ok(
      !/INSERT\s+(?:IGNORE\s+)?INTO\s+FRAUD_ALERTS/i.test(source),
      `backend file must not insert fraud alerts: ${path.relative(backendDir, file)}`
    );
  }

  // 4. A direct SQL insert (no Node service involved) also creates the alert.
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const [direct] = await connection.query(
      "INSERT INTO TRANSACTIONS (account_id, amount, transaction_type, status) VALUES (?, 75000, 'Deposit', 'Completed')",
      [state.accountId]
    );
    const [directAlerts] = await connection.query(
      'SELECT risk_level, alert_status, fraud_type FROM FRAUD_ALERTS WHERE transaction_id = ?',
      [direct.insertId]
    );
    assert.equal(directAlerts.length, 1);
    assert.equal(directAlerts[0].risk_level, 'HIGH');
    assert.equal(directAlerts[0].alert_status, 'Pending');
    assert.equal(directAlerts[0].fraud_type, 'High-Value Transaction');

    const [atLimit] = await connection.query(
      "INSERT INTO TRANSACTIONS (account_id, amount, transaction_type, status) VALUES (?, 50000, 'Deposit', 'Completed')",
      [state.accountId]
    );
    const [limitAlerts] = await connection.query(
      'SELECT COUNT(*) AS total FROM FRAUD_ALERTS WHERE transaction_id = ?',
      [atLimit.insertId]
    );
    assert.equal(limitAlerts[0].total, 0);

    await connection.rollback();
  } finally {
    connection.release();
  }
});

test('account history endpoint returns newest-first transactions with alerts', async () => {
  const { status, data } = await api('GET', `/api/accounts/${state.accountId}/transactions`, {
    token: state.staffToken,
  });
  assert.equal(status, 200);
  assert.equal(data.account.account_id, state.accountId);
  assert.equal(data.transactions.length, 4);

  const ids = data.transactions.map((row) => row.transaction_id);
  assert.equal(new Set(ids).size, ids.length, 'no duplicate rows from the stored procedure');

  for (let i = 1; i < data.transactions.length; i += 1) {
    assert.ok(
      data.transactions[i - 1].transaction_date >= data.transactions[i].transaction_date,
      'history must be ordered newest first'
    );
  }

  const flagged = data.transactions.find((row) => row.transaction_id === state.txAboveId);
  assert.equal(flagged.fraud_alert.alert_id, state.alertId);

  const notFlagged = data.transactions.find((row) => row.transaction_id === state.txBelowId);
  assert.equal(notFlagged.fraud_alert, null);

  const accountDetail = await api('GET', `/api/accounts/${state.accountId}`, {
    token: state.staffToken,
  });
  assert.equal(accountDetail.status, 200);
  assert.equal(accountDetail.data.account.transactions.length, 4);
  assert.equal(accountDetail.data.account.customer_email, CUSTOMER_EMAIL);
  assert.equal(accountDetail.data.account.alert_count, 2);

  const missing = await api('GET', '/api/accounts/99999999/transactions', {
    token: state.staffToken,
  });
  assert.equal(missing.status, 404);
});

test('fraud alert status can be updated and invalid requests are rejected', async () => {
  const review = await api('PUT', `/api/fraud-alerts/${state.alertId}/status`, {
    token: state.staffToken,
    body: { alert_status: 'Under Review' },
  });
  assert.equal(review.status, 200, JSON.stringify(review.data));
  assert.equal(review.data.alert.alert_status, 'Under Review');

  const resolved = await api('PUT', `/api/fraud-alerts/${state.alertId}/status`, {
    token: state.adminToken,
    body: { alert_status: 'Resolved' },
  });
  assert.equal(resolved.status, 200);
  assert.equal(resolved.data.alert.alert_status, 'Resolved');

  const falsePositive = await api('PUT', `/api/fraud-alerts/${state.alert2Id}/status`, {
    token: state.staffToken,
    body: { alert_status: 'False Positive' },
  });
  assert.equal(falsePositive.status, 200);
  assert.equal(falsePositive.data.alert.alert_status, 'False Positive');

  const invalid = await api('PUT', `/api/fraud-alerts/${state.alertId}/status`, {
    token: state.staffToken,
    body: { alert_status: 'Closed' },
  });
  assert.equal(invalid.status, 422);

  const missing = await api('PUT', '/api/fraud-alerts/99999999/status', {
    token: state.staffToken,
    body: { alert_status: 'Resolved' },
  });
  assert.equal(missing.status, 404);

  const unauthenticated = await api('PUT', `/api/fraud-alerts/${state.alertId}/status`, {
    body: { alert_status: 'Pending' },
  });
  assert.equal(unauthenticated.status, 401);

  // Persisted in MySQL.
  const [rows] = await pool.query('SELECT alert_status FROM FRAUD_ALERTS WHERE alert_id = ?', [
    state.alertId,
  ]);
  assert.equal(rows[0].alert_status, 'Resolved');

  const filtered = await api('GET', '/api/fraud-alerts?status=Resolved&riskLevel=HIGH&limit=100', {
    token: state.staffToken,
  });
  assert.equal(filtered.status, 200);
  assert.ok(filtered.data.data.length >= 1);
  assert.ok(filtered.data.data.every((row) => row.alert_status === 'Resolved' && row.risk_level === 'HIGH'));
});

test('list endpoints paginate and filter correctly', async () => {
  const page1 = await api('GET', `/api/transactions?accountId=${state.accountId}&limit=2&page=1`, {
    token: state.staffToken,
  });
  assert.equal(page1.status, 200);
  assert.equal(page1.data.data.length, 2);
  assert.equal(page1.data.pagination.limit, 2);
  assert.equal(page1.data.pagination.total, 4);
  assert.equal(page1.data.pagination.totalPages, 2);

  const page2 = await api('GET', `/api/transactions?accountId=${state.accountId}&limit=2&page=2`, {
    token: state.staffToken,
  });
  assert.equal(page2.status, 200);
  assert.equal(page2.data.data.length, 2);
  const ids = new Set([...page1.data.data, ...page2.data.data].map((row) => row.transaction_id));
  assert.equal(ids.size, 4);

  const filtered = await api(
    'GET',
    `/api/transactions?type=Deposit&status=Completed&search=${encodeURIComponent(CUSTOMER_EMAIL)}`,
    { token: state.staffToken }
  );
  assert.equal(filtered.status, 200);
  assert.ok(filtered.data.data.length >= 1);
  for (const row of filtered.data.data) {
    assert.equal(row.transaction_type, 'Deposit');
    assert.equal(row.status, 'Completed');
  }

  const highRisk = await api('GET', `/api/transactions?riskLevel=HIGH&search=${encodeURIComponent(CUSTOMER_EMAIL)}`, {
    token: state.staffToken,
  });
  assert.equal(highRisk.status, 200);
  assert.equal(highRisk.data.data.length, 2);
  assert.ok(highRisk.data.data.every((row) => row.fraud_alert && row.fraud_alert.risk_level === 'HIGH'));

  const clamped = await api('GET', '/api/customers?limit=1000', { token: state.staffToken });
  assert.equal(clamped.status, 200);
  assert.equal(clamped.data.pagination.limit, 100);

  const invalidFilter = await api('GET', '/api/transactions?type=Cash', { token: state.staffToken });
  assert.equal(invalidFilter.status, 422);

  const alerts = await api('GET', '/api/fraud-alerts?limit=3&status=Pending', {
    token: state.staffToken,
  });
  assert.equal(alerts.status, 200);
  assert.ok(alerts.data.data.every((row) => row.alert_status === 'Pending'));
  assert.equal(
    alerts.data.counts.total,
    alerts.data.counts.Pending +
      alerts.data.counts['Under Review'] +
      alerts.data.counts.Resolved +
      alerts.data.counts['False Positive']
  );
});

test('dashboard statistics and chart data reflect actual database records', async () => {
  const { status, data } = await api('GET', '/api/dashboard/stats', { token: state.staffToken });
  assert.equal(status, 200);
  const t = data.totals;

  assert.equal(t.customers, await countRows('SELECT COUNT(*) FROM CUSTOMERS'));
  assert.equal(t.accounts, await countRows('SELECT COUNT(*) FROM ACCOUNTS'));
  assert.equal(t.transactions, await countRows('SELECT COUNT(*) FROM TRANSACTIONS'));
  assert.equal(t.fraud_alerts, await countRows('SELECT COUNT(*) FROM FRAUD_ALERTS'));
  assert.equal(
    t.pending_alerts,
    await countRows("SELECT COUNT(*) FROM FRAUD_ALERTS WHERE alert_status = 'Pending'")
  );
  assert.equal(
    t.high_risk_transactions,
    await countRows('SELECT COUNT(*) FROM TRANSACTIONS WHERE amount > 50000')
  );
  assert.equal(
    t.fraud_alerts,
    await countRows('SELECT COUNT(*) FROM TRANSACTIONS WHERE amount > 50000'),
    'every high-value transaction should have exactly one alert'
  );
  assert.ok(t.total_balance > 0);
  assert.ok(t.accounts === t.savings_accounts + t.current_accounts);

  const charts = data.charts;
  assert.equal(charts.transaction_activity.length, 14);
  assert.equal(
    charts.transaction_activity.reduce((sum, day) => sum + day.count, 0),
    await countRows(
      'SELECT COUNT(*) FROM TRANSACTIONS WHERE transaction_date >= DATE_SUB(CURDATE(), INTERVAL 13 DAY)'
    )
  );
  assert.equal(
    charts.alert_distribution.reduce((sum, item) => sum + item.count, 0),
    t.fraud_alerts
  );
  assert.equal(
    charts.transaction_types.reduce((sum, item) => sum + item.count, 0),
    t.transactions
  );
  assert.deepEqual(
    charts.transaction_types.map((item) => item.type).sort(),
    ['Deposit', 'Payment', 'Transfer', 'Withdrawal']
  );
  assert.equal(
    charts.risk_summary.reduce((sum, item) => sum + item.count, 0),
    t.transactions
  );
  assert.equal(
    charts.risk_summary.find((item) => item.level === 'HIGH').count,
    t.high_risk_transactions
  );

  const recentTx = await api('GET', '/api/dashboard/recent-transactions?limit=5', {
    token: state.staffToken,
  });
  assert.equal(recentTx.status, 200);
  assert.equal(recentTx.data.data.length, 5);
  assert.equal(recentTx.data.data[0].transaction_id, state.txHighId, 'newest transaction first');

  const recentAlerts = await api('GET', '/api/dashboard/recent-alerts?limit=4', {
    token: state.staffToken,
  });
  assert.equal(recentAlerts.status, 200);
  assert.equal(recentAlerts.data.data.length, 4);

  const notifications = await api('GET', '/api/dashboard/notifications', {
    token: state.staffToken,
  });
  assert.equal(notifications.status, 200);
  const pending = await countRows(
    "SELECT COUNT(*) FROM FRAUD_ALERTS WHERE alert_status = 'Pending'"
  );
  assert.equal(notifications.data.pending_alerts, pending);
});

test('admin user management guards self-changes, revocation and role changes', async () => {
  const list = await api('GET', '/api/users?limit=100', { token: state.adminToken });
  assert.equal(list.status, 200);
  assert.ok(list.data.data.some((user) => user.user_id === state.staffId));
  assert.ok(!JSON.stringify(list.data).includes('password_hash'));
  assert.equal(list.data.summary.total, await countRows('SELECT COUNT(*) FROM APP_USERS'));

  const selfDeactivate = await api('PUT', `/api/users/${state.adminId}/status`, {
    token: state.adminToken,
    body: { is_active: false },
  });
  assert.equal(selfDeactivate.status, 400);
  assert.equal(selfDeactivate.data.code, 'SELF_STATUS_CHANGE');

  const selfDemote = await api('PUT', `/api/users/${state.adminId}/role`, {
    token: state.adminToken,
    body: { role: 'STAFF' },
  });
  assert.equal(selfDemote.status, 400);
  assert.equal(selfDemote.data.code, 'SELF_ROLE_CHANGE');

  const badStatus = await api('PUT', `/api/users/${state.staffId}/status`, {
    token: state.adminToken,
    body: { is_active: 'yes' },
  });
  assert.equal(badStatus.status, 422);

  const badRole = await api('PUT', `/api/users/${state.staffId}/role`, {
    token: state.adminToken,
    body: { role: 'SUPERADMIN' },
  });
  assert.equal(badRole.status, 422);

  const missing = await api('PUT', '/api/users/99999999/status', {
    token: state.adminToken,
    body: { is_active: false },
  });
  assert.equal(missing.status, 404);

  // Deactivate staff: login is refused and existing tokens stop working immediately.
  const oldStaffToken = state.staffToken;
  const deactivated = await api('PUT', `/api/users/${state.staffId}/status`, {
    token: state.adminToken,
    body: { is_active: false },
  });
  assert.equal(deactivated.status, 200, JSON.stringify(deactivated.data));
  assert.equal(deactivated.data.user.is_active, false);

  const blockedLogin = await login(STAFF_EMAIL, STAFF_PASSWORD);
  assert.equal(blockedLogin.status, 403);
  assert.equal(blockedLogin.data.code, 'ACCOUNT_DISABLED');

  const revoked = await api('GET', '/api/customers', { token: oldStaffToken });
  assert.equal(revoked.status, 401);

  // Reactivate: old token stays revoked, a fresh login works.
  const reactivated = await api('PUT', `/api/users/${state.staffId}/status`, {
    token: state.adminToken,
    body: { is_active: true },
  });
  assert.equal(reactivated.status, 200);
  assert.equal(reactivated.data.user.is_active, true);

  const oldTokenAfterReactivation = await api('GET', '/api/customers', { token: oldStaffToken });
  assert.equal(oldTokenAfterReactivation.status, 401);

  const freshLogin = await login(STAFF_EMAIL, STAFF_PASSWORD);
  assert.equal(freshLogin.status, 200);
  state.staffToken = freshLogin.data.token;

  // Promote to ADMIN: role is read from the database on every request.
  const promoted = await api('PUT', `/api/users/${state.staffId}/role`, {
    token: state.adminToken,
    body: { role: 'ADMIN' },
  });
  assert.equal(promoted.status, 200, JSON.stringify(promoted.data));
  assert.equal(promoted.data.user.role, 'ADMIN');

  const usersAsPromoted = await api('GET', '/api/users', { token: state.staffToken });
  assert.equal(usersAsPromoted.status, 200);

  // Demote back to STAFF: admin access disappears immediately.
  const demoted = await api('PUT', `/api/users/${state.staffId}/role`, {
    token: state.adminToken,
    body: { role: 'STAFF' },
  });
  assert.equal(demoted.status, 200);
  assert.equal(demoted.data.user.role, 'STAFF');

  const usersAsDemoted = await api('GET', '/api/users', { token: state.staffToken });
  assert.equal(usersAsDemoted.status, 403);

  const stillOneActiveAdmin = await countRows(
    "SELECT COUNT(*) FROM APP_USERS WHERE role = 'ADMIN' AND is_active = 1"
  );
  assert.ok(stillOneActiveAdmin >= 1);
});

test('profile update, password change and logout revoke old sessions', async () => {
  const profile = await api('PUT', '/api/auth/profile', {
    token: state.staffToken,
    body: { full_name: 'Test Staff Updated' },
  });
  assert.equal(profile.status, 200, JSON.stringify(profile.data));
  assert.equal(profile.data.user.full_name, 'Test Staff Updated');

  const wrongCurrent = await api('PUT', '/api/auth/change-password', {
    token: state.staffToken,
    body: { current_password: 'WrongPass#123', new_password: STAFF_NEW_PASSWORD },
  });
  assert.equal(wrongCurrent.status, 400);
  assert.equal(wrongCurrent.data.code, 'INVALID_CURRENT_PASSWORD');

  const weakNew = await api('PUT', '/api/auth/change-password', {
    token: state.staffToken,
    body: { current_password: STAFF_PASSWORD, new_password: 'short' },
  });
  assert.equal(weakNew.status, 422);

  const tokenBeforeChange = state.staffToken;
  const changed = await api('PUT', '/api/auth/change-password', {
    token: tokenBeforeChange,
    body: { current_password: STAFF_PASSWORD, new_password: STAFF_NEW_PASSWORD },
  });
  assert.equal(changed.status, 200, JSON.stringify(changed.data));
  assert.ok(changed.data.token);
  const newToken = changed.data.token;

  const oldTokenMe = await api('GET', '/api/auth/me', { token: tokenBeforeChange });
  assert.equal(oldTokenMe.status, 401);

  const newTokenMe = await api('GET', '/api/auth/me', { token: newToken });
  assert.equal(newTokenMe.status, 200);
  assert.equal(newTokenMe.data.user.full_name, 'Test Staff Updated');

  const oldPasswordLogin = await login(STAFF_EMAIL, STAFF_PASSWORD);
  assert.equal(oldPasswordLogin.status, 401);

  const newPasswordLogin = await login(STAFF_EMAIL, STAFF_NEW_PASSWORD);
  assert.equal(newPasswordLogin.status, 200);

  const logout = await api('POST', '/api/auth/logout', { token: newToken });
  assert.equal(logout.status, 200);

  const afterLogout = await api('GET', '/api/auth/me', { token: newToken });
  assert.equal(afterLogout.status, 401);
});

after(async () => {
  try {
    if (state.accountIds.length > 0) {
      await pool.query('DELETE FROM TRANSACTIONS WHERE account_id IN (?)', [state.accountIds]);
      await pool.query('DELETE FROM ACCOUNTS WHERE account_id IN (?)', [state.accountIds]);
    }
    const remainingCustomers = state.customerIds.filter(Boolean);
    if (remainingCustomers.length > 0) {
      await pool.query('DELETE FROM CUSTOMERS WHERE customer_id IN (?)', [remainingCustomers]);
    }
    if (state.userIds.length > 0) {
      await pool.query('DELETE FROM APP_USERS WHERE user_id IN (?)', [state.userIds]);
    }
  } catch (error) {
    console.error('Test cleanup failed:', error.message);
  } finally {
    await pool.end();
  }
});
