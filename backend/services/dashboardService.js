const { pool } = require('../config/db');
const transactionService = require('./transactionService');
const fraudAlertService = require('./fraudAlertService');
const { ALERT_STATUSES, TX_TYPES } = require('../validators/common');

function formatLocalDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Every number returned here is computed from live rows in MySQL. Nothing is
 * mocked or hardcoded in the API or in the dashboard components.
 */
async function getStats() {
  const [
    customerRows,
    accountRows,
    transactionRows,
    alertRows,
    typeRows,
    riskRows,
    activityRows,
  ] = await Promise.all([
    pool.query('SELECT COUNT(*) AS total FROM CUSTOMERS'),
    pool.query(
      `SELECT COUNT(*) AS total,
              COALESCE(SUM(balance), 0) AS total_balance,
              COALESCE(SUM(CASE WHEN account_type = 'Savings' THEN 1 ELSE 0 END), 0) AS savings_accounts,
              COALESCE(SUM(CASE WHEN account_type = 'Current' THEN 1 ELSE 0 END), 0) AS current_accounts
         FROM ACCOUNTS`
    ),
    pool.query(
      `SELECT COUNT(*) AS total,
              COALESCE(SUM(amount), 0) AS total_amount,
              COALESCE(SUM(CASE WHEN DATE(transaction_date) = CURDATE() THEN 1 ELSE 0 END), 0) AS today
         FROM TRANSACTIONS`
    ),
    pool.query(
      `SELECT COUNT(*) AS total,
              COALESCE(SUM(CASE WHEN alert_status = 'Pending' THEN 1 ELSE 0 END), 0) AS pending,
              COALESCE(SUM(CASE WHEN alert_status = 'Under Review' THEN 1 ELSE 0 END), 0) AS under_review,
              COALESCE(SUM(CASE WHEN alert_status = 'Resolved' THEN 1 ELSE 0 END), 0) AS resolved,
              COALESCE(SUM(CASE WHEN alert_status = 'False Positive' THEN 1 ELSE 0 END), 0) AS false_positive
         FROM FRAUD_ALERTS`
    ),
    pool.query(
      `SELECT transaction_type, COUNT(*) AS count, COALESCE(SUM(amount), 0) AS amount
         FROM TRANSACTIONS
        GROUP BY transaction_type`
    ),
    pool.query(
      `SELECT classify_risk(amount) AS risk_level, COUNT(*) AS count, COALESCE(SUM(amount), 0) AS amount
         FROM TRANSACTIONS
        GROUP BY classify_risk(amount)`
    ),
    pool.query(
      `SELECT DATE_FORMAT(transaction_date, '%Y-%m-%d') AS day,
              COUNT(*) AS count,
              COALESCE(SUM(amount), 0) AS amount
         FROM TRANSACTIONS
        WHERE transaction_date >= DATE_SUB(CURDATE(), INTERVAL 13 DAY)
        GROUP BY DATE_FORMAT(transaction_date, '%Y-%m-%d')`
    ),
  ]);

  const customers = customerRows[0][0];
  const accounts = accountRows[0][0];
  const transactions = transactionRows[0][0];
  const alerts = alertRows[0][0];

  // Fill the 14-day activity series so days without transactions appear as zero.
  const activityByDay = new Map(activityRows[0].map((row) => [row.day, row]));
  const transactionActivity = [];
  const today = new Date();
  today.setHours(12, 0, 0, 0);
  for (let offset = 13; offset >= 0; offset -= 1) {
    const day = new Date(today);
    day.setDate(day.getDate() - offset);
    const key = formatLocalDate(day);
    const row = activityByDay.get(key);
    transactionActivity.push({
      date: key,
      count: row ? row.count : 0,
      amount: row ? row.amount : 0,
    });
  }

  const typeByKey = new Map(typeRows[0].map((row) => [row.transaction_type, row]));
  const transactionTypes = TX_TYPES.map((type) => {
    const row = typeByKey.get(type);
    return { type, count: row ? row.count : 0, amount: row ? row.amount : 0 };
  });

  const riskByKey = new Map(riskRows[0].map((row) => [row.risk_level, row]));
  const riskSummary = ['HIGH', 'NORMAL'].map((level) => {
    const row = riskByKey.get(level);
    return { level, count: row ? row.count : 0, amount: row ? row.amount : 0 };
  });
  const highRiskTransactions = (riskByKey.get('HIGH') || { count: 0 }).count;

  return {
    totals: {
      customers: customers.total,
      accounts: accounts.total,
      transactions: transactions.total,
      fraud_alerts: alerts.total,
      pending_alerts: alerts.pending,
      under_review_alerts: alerts.under_review,
      resolved_alerts: alerts.resolved,
      false_positive_alerts: alerts.false_positive,
      high_risk_transactions: highRiskTransactions,
      savings_accounts: accounts.savings_accounts,
      current_accounts: accounts.current_accounts,
      total_balance: accounts.total_balance,
      total_transaction_amount: transactions.total_amount,
      transactions_today: transactions.today,
    },
    charts: {
      transaction_activity: transactionActivity,
      alert_distribution: ALERT_STATUSES.map((status) => ({
        status,
        count: alerts[status === 'Under Review' ? 'under_review' : status === 'False Positive' ? 'false_positive' : status.toLowerCase()],
      })),
      transaction_types: transactionTypes,
      risk_summary: riskSummary,
    },
    generated_at: new Date().toISOString(),
  };
}

async function getRecentTransactions(limit = 6) {
  const { data } = await transactionService.list({ page: 1, limit });
  return data;
}

async function getRecentAlerts(limit = 5) {
  const { data } = await fraudAlertService.list({ page: 1, limit, sort: 'recent' });
  return data;
}

/** Lightweight counts used by the top-bar notification indicator. */
async function getNotificationCounts() {
  const [rows] = await pool.query(
    `SELECT COALESCE(SUM(CASE WHEN alert_status = 'Pending' THEN 1 ELSE 0 END), 0) AS pending_alerts,
            COALESCE(SUM(CASE WHEN alert_status = 'Under Review' THEN 1 ELSE 0 END), 0) AS under_review_alerts
       FROM FRAUD_ALERTS`
  );
  const row = rows[0];
  return {
    pending_alerts: row.pending_alerts,
    under_review_alerts: row.under_review_alerts,
    total_open: row.pending_alerts + row.under_review_alerts,
  };
}

module.exports = { getStats, getRecentTransactions, getRecentAlerts, getNotificationCounts };
