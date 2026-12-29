const env = require('./config/env');
const { pool } = require('./config/db');
const { createApp } = require('./app');

async function verifyDatabase() {
  await pool.query('SELECT 1');

  // The fraud-alert workflow depends on this trigger. Warn loudly if it is missing.
  const [rows] = await pool.query(
    `SELECT COUNT(*) AS total
       FROM information_schema.TRIGGERS
      WHERE TRIGGER_SCHEMA = DATABASE()
        AND TRIGGER_NAME = 'trg_high_value_alert'`
  );
  if (rows[0].total === 0) {
    console.warn(
      '[startup] WARNING: trigger "trg_high_value_alert" was not found in the database. ' +
        'High-value transactions will NOT generate fraud alerts until database/schema.sql is applied.'
    );
  } else {
    console.log('[startup] MySQL connected; trigger trg_high_value_alert is active.');
  }
}

async function start() {
  try {
    await verifyDatabase();
  } catch (error) {
    console.error(`[startup] Could not verify the MySQL connection: ${error.message}`);
    process.exit(1);
  }

  const app = createApp();
  const server = app.listen(env.port, () => {
    console.log(`[startup] Bank Fraud Detection API listening on http://localhost:${env.port}`);
  });

  const shutdown = (signal) => {
    console.log(`\n[shutdown] ${signal} received, closing server...`);
    server.close(async () => {
      await pool.end().catch(() => {});
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

start();
