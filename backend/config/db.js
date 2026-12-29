const mysql = require('mysql2/promise');
const env = require('./env');

// All queries in the application go through this pool and use `?` placeholders.
// `decimalNumbers` returns DECIMAL columns as JS numbers and `dateStrings`
// returns DATE/DATETIME/TIMESTAMP values as 'YYYY-MM-DD[ HH:mm:ss]' strings,
// which keeps dates stable between MySQL, the API and the browser.
const pool = mysql.createPool({
  host: env.db.host,
  port: env.db.port,
  user: env.db.user,
  password: env.db.password,
  database: env.db.database,
  waitForConnections: true,
  allowPublicKeyRetrieval:true,
  connectionLimit: env.db.connectionLimit,
  queueLimit: 0,
  decimalNumbers: true,
  dateStrings: true,
  charset: 'utf8mb4',
});

/**
 * Run `fn(connection)` inside a single database transaction. Commits on
 * success, rolls back on any error and always releases the connection.
 */
async function withTransaction(fn) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const result = await fn(connection);
    await connection.commit();
    return result;
  } catch (error) {
    try {
      await connection.rollback();
    } catch {
      // A failed rollback should not hide the original error.
    }
    throw error;
  } finally {
    connection.release();
  }
}

module.exports = { pool, withTransaction };
