const dashboardService = require('../services/dashboardService');

function clampLimit(raw, fallback, max = 20) {
  const value = Number.parseInt(raw, 10);
  if (!Number.isFinite(value) || value < 1) return fallback;
  return Math.min(value, max);
}

async function stats(req, res) {
  const result = await dashboardService.getStats();
  res.json(result);
}

async function recentTransactions(req, res) {
  const limit = clampLimit(req.query.limit, 6);
  const data = await dashboardService.getRecentTransactions(limit);
  res.json({ data });
}

async function recentAlerts(req, res) {
  const limit = clampLimit(req.query.limit, 5);
  const data = await dashboardService.getRecentAlerts(limit);
  res.json({ data });
}

async function notifications(req, res) {
  const result = await dashboardService.getNotificationCounts();
  res.json(result);
}

module.exports = { stats, recentTransactions, recentAlerts, notifications };
