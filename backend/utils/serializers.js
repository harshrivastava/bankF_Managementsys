/**
 * Convert the flat `fa.*` columns selected alongside a transaction row into a
 * nested `fraud_alert` object (or null when the transaction has no alert).
 */
function attachFraudAlert(row) {
  if (!row) return row;
  const { alert_id, risk_level, alert_status, fraud_type, ...rest } = row;
  return {
    ...rest,
    fraud_alert: alert_id
      ? { alert_id, risk_level, alert_status, fraud_type }
      : null,
  };
}

module.exports = { attachFraudAlert };
