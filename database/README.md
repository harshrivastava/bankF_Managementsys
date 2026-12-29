# Database — Bank Fraud Detection Management System

MySQL 8.4 is the only data store used by this project (no MongoDB, Firebase,
Supabase or other database). All fraud detection logic lives in the database
itself: a function, a stored procedure and an `AFTER INSERT` trigger.

## Files and execution order

| # | File | Purpose |
|---|------|---------|
| 1 | `database/schema.sql` | Creates the `bank_fraud_detection` database, the four core tables (`CUSTOMERS`, `ACCOUNTS`, `TRANSACTIONS`, `FRAUD_ALERTS`) and the `classify_risk()` function, `account_history()` procedure and `trg_high_value_alert` trigger. |
| 2 | `database/migrations/001_create_app_users.sql` | Creates `APP_USERS`, the web-application login table (kept separate from customer records). |
| 3 | `database/seed.sql` | Loads sample customers, accounts and transactions. Fraud alerts are **not** inserted here — the trigger creates them. Optionally moves a few demo alerts out of `Pending`. |

Run them in order with a MySQL account that can create databases, tables,
routines and triggers:

```bash
mysql -u <db_admin_user> -p < database/schema.sql
mysql -u <db_admin_user> -p < database/migrations/001_create_app_users.sql
mysql -u <db_admin_user> -p < database/seed.sql
```

Every script is idempotent for practical purposes:

- `CREATE DATABASE / TABLE IF NOT EXISTS` — safe to re-run.
- `seed.sql` uses `INSERT IGNORE` with explicit IDs, so re-running it never
  duplicates rows and never overwrites edits.
- The routine/trigger objects are dropped and recreated by `schema.sql`.
- `seed.sql` only moves alerts whose status is still `Pending`, so it never
  overwrites an investigation that has already been done.

> No credentials, password hashes or secrets exist in any SQL file. The
> initial administrator is created separately by `backend/scripts/createAdmin.js`
> (`npm run create-admin`), which hashes the password with bcrypt.

## Tables

### `CUSTOMERS`

| Column | Type | Constraints |
|--------|------|-------------|
| `customer_id` | `INT` | `AUTO_INCREMENT`, primary key |
| `first_name` | `VARCHAR(50)` | `NOT NULL` |
| `last_name` | `VARCHAR(50)` | `NOT NULL` |
| `email` | `VARCHAR(100)` | `NOT NULL`, unique (`uq_customers_email`) |
| `phone` | `VARCHAR(20)` | `NOT NULL` |
| `address` | `VARCHAR(255)` | nullable |

### `ACCOUNTS`

| Column | Type | Constraints |
|--------|------|-------------|
| `account_id` | `INT` | `AUTO_INCREMENT`, primary key |
| `customer_id` | `INT` | `NOT NULL`, FK → `CUSTOMERS(customer_id)` `ON DELETE RESTRICT` |
| `account_type` | `ENUM('Savings','Current')` | `NOT NULL` |
| `balance` | `DECIMAL(15,2)` | `NOT NULL DEFAULT 0.00`, `CHECK (balance >= 0)` |
| `opening_date` | `DATE` | `NOT NULL DEFAULT (CURRENT_DATE)` |

### `TRANSACTIONS`

| Column | Type | Constraints |
|--------|------|-------------|
| `transaction_id` | `INT` | `AUTO_INCREMENT`, primary key |
| `account_id` | `INT` | `NOT NULL`, FK → `ACCOUNTS(account_id)` `ON DELETE RESTRICT` |
| `amount` | `DECIMAL(15,2)` | `NOT NULL`, `CHECK (amount > 0)` |
| `transaction_type` | `ENUM('Deposit','Withdrawal','Transfer','Payment')` | `NOT NULL` |
| `transaction_date` | `DATETIME` | `NOT NULL DEFAULT CURRENT_TIMESTAMP` |
| `status` | `ENUM('Completed','Pending','Failed')` | `NOT NULL DEFAULT 'Completed'` |

### `FRAUD_ALERTS`

| Column | Type | Constraints |
|--------|------|-------------|
| `alert_id` | `INT` | `AUTO_INCREMENT`, primary key |
| `transaction_id` | `INT` | `NOT NULL`, unique (`uq_fraud_alerts_transaction`), FK → `TRANSACTIONS(transaction_id)` `ON DELETE CASCADE` |
| `fraud_type` | `VARCHAR(100)` | `NOT NULL DEFAULT 'High-Value Transaction'` |
| `risk_level` | `ENUM('HIGH','NORMAL')` | `NOT NULL` |
| `alert_status` | `ENUM('Pending','Under Review','Resolved','False Positive')` | `NOT NULL DEFAULT 'Pending'` |

A transaction can have **at most one** fraud alert (unique `transaction_id`).
Alerts are only ever created by the trigger, never by the Node.js code.

### `APP_USERS` (migration 001)

| Column | Type | Constraints |
|--------|------|-------------|
| `user_id` | `INT` | `AUTO_INCREMENT`, primary key |
| `full_name` | `VARCHAR(100)` | `NOT NULL` |
| `email` | `VARCHAR(100)` | `NOT NULL`, unique (`uq_app_users_email`) |
| `password_hash` | `VARCHAR(255)` | `NOT NULL`, bcrypt hash (never returned by the API) |
| `role` | `ENUM('ADMIN','STAFF')` | `NOT NULL DEFAULT 'STAFF'` |
| `is_active` | `TINYINT(1)` | `NOT NULL DEFAULT 1` |
| `token_version` | `INT` | `NOT NULL DEFAULT 0` — incremented on logout, password change or deactivation to revoke previously issued JWTs |
| `created_at` | `TIMESTAMP` | `NOT NULL DEFAULT CURRENT_TIMESTAMP` |
| `updated_at` | `TIMESTAMP` | `ON UPDATE CURRENT_TIMESTAMP` |

## Fraud-detection objects

### Rule (fundamental, not configurable)

```
amount > 50000  → HIGH   → one fraud alert ("High-Value Transaction", Pending)
amount ≤ 50000  → NORMAL → no alert      (exactly ₹50,000 is NOT flagged)
```

### Function `classify_risk(p_amount DECIMAL(15,2)) → VARCHAR(10)`

`DETERMINISTIC`, `NO SQL`. Returns `'HIGH'` when `p_amount > 50000`, otherwise
`'NORMAL'`.

```sql
SELECT classify_risk(49999.99), classify_risk(50000), classify_risk(50000.01), classify_risk(75000);
-- NORMAL, NORMAL, HIGH, HIGH
```

### Procedure `account_history(IN p_account_id INT)`

Returns the transaction history for one account, newest first, with a stable
tie-breaker on `transaction_id`:

```sql
CALL account_history(1);
```

The backend uses this procedure for `GET /api/accounts/:id` (the
`transactions` array) and for `GET /api/accounts/:id/transactions`.

### Trigger `trg_high_value_alert` — `AFTER INSERT ON TRANSACTIONS`

```sql
IF classify_risk(NEW.amount) = 'HIGH' THEN
  INSERT INTO FRAUD_ALERTS (transaction_id, fraud_type, risk_level, alert_status)
  VALUES (NEW.transaction_id, 'High-Value Transaction', 'HIGH', 'Pending')
  ON DUPLICATE KEY UPDATE alert_id = alert_id;
END IF;
```

- Runs inside MySQL as part of the same `INSERT` that creates the transaction,
  so a transaction and its alert are committed (or rolled back) atomically.
- `ON DUPLICATE KEY` plus the unique key on `transaction_id` keeps alert
  creation idempotent.
- The backend detects `alert_generated` by reading the alert joined to the new
  transaction after the insert; it never inserts into `FRAUD_ALERTS`.
- Inserting a transaction does **not** change `ACCOUNTS.balance`; balances are
  only changed explicitly from the account edit form.

## Seed data

`seed.sql` loads:

- **8 customers** — Aarav Sharma, Diya Patel, Rohan Verma, Ananya Iyer, Vikram
  Singh, Meera Nair, Kabir Mehta, Sneha Reddy.
- **12 accounts** — a mix of Savings and Current accounts.
- **36 transactions** — older activity plus recent activity used by the
  dashboard's 14-day chart.
- **9 fraud alerts** — all created automatically by `trg_high_value_alert`
  from the seeded transactions whose amount exceeds ₹50,000 (one transaction
  of exactly ₹50,000 is present and produces no alert).

After the trigger has created the alerts, `seed.sql` moves four of them into
realistic review states (only if still `Pending`):

| Alert (transaction) | Amount | Final status |
|---------------------|--------|--------------|
| Transaction 5 | ₹75,000.00 | `Resolved` |
| Transaction 9 | ₹1,25,000.00 | `Under Review` |
| Transaction 14 | ₹50,001.00 | `False Positive` |
| Transaction 16 | ₹67,200.00 | `Under Review` |

Resulting alert mix: **Pending 5, Under Review 2, Resolved 1, False Positive 1**.

## Verification queries

```sql
USE bank_fraud_detection;

-- Row counts after initialising schema + migration + seed
SELECT (SELECT COUNT(*) FROM CUSTOMERS)    AS customers,     -- 8
       (SELECT COUNT(*) FROM ACCOUNTS)     AS accounts,      -- 12
       (SELECT COUNT(*) FROM TRANSACTIONS) AS transactions,  -- 36
       (SELECT COUNT(*) FROM FRAUD_ALERTS) AS alerts;        -- 9

-- Alerts by status
SELECT alert_status, COUNT(*) AS total FROM FRAUD_ALERTS GROUP BY alert_status;

-- Every alert must belong to a transaction over ₹50,000, and every such
-- transaction must have exactly one alert
SELECT COUNT(*) AS violations
  FROM TRANSACTIONS t
  LEFT JOIN FRAUD_ALERTS fa ON fa.transaction_id = t.transaction_id
 WHERE (t.amount > 50000 AND fa.alert_id IS NULL)
    OR (t.amount <= 50000 AND fa.alert_id IS NOT NULL);

-- Threshold behaviour of the function
SELECT classify_risk(50000) AS exactly_50k,      -- NORMAL
       classify_risk(50000.01) AS above_50k,     -- HIGH
       classify_risk(75000) AS seventy_five_k;   -- HIGH

-- Trigger is installed
SELECT TRIGGER_NAME, EVENT_MANIPULATION, ACTION_TIMING, EVENT_OBJECT_TABLE
  FROM information_schema.TRIGGERS
 WHERE TRIGGER_SCHEMA = 'bank_fraud_detection';

-- Stored procedure
CALL account_history(1);

-- List accounts for a customer
SELECT * FROM ACCOUNTS WHERE customer_id = 1;
```

### Manual trigger test (rolled back — leaves no data behind)

```sql
START TRANSACTION;
INSERT INTO TRANSACTIONS (account_id, amount, transaction_type, status)
VALUES (1, 50001.00, 'Deposit', 'Completed');
SELECT t.transaction_id, t.amount, fa.alert_id, fa.fraud_type, fa.risk_level, fa.alert_status
  FROM TRANSACTIONS t
  JOIN FRAUD_ALERTS fa ON fa.transaction_id = t.transaction_id
 WHERE t.transaction_id = LAST_INSERT_ID();
-- Expected: amount 50001.00, "High-Value Transaction", HIGH, Pending
ROLLBACK;
```

An amount of exactly `50000.00` inserted the same way produces **no** alert.

## Privileges for a dedicated application user (production)

For local coursework the backend may connect with your own MySQL account. For
any shared or production deployment, create a least-privilege user instead of
reusing an administrative one:

```sql
CREATE USER 'bank_app'@'localhost' IDENTIFIED BY '<strong-password>';
GRANT SELECT, INSERT, UPDATE, DELETE ON bank_fraud_detection.* TO 'bank_app'@'localhost';
GRANT EXECUTE ON bank_fraud_detection.* TO 'bank_app'@'localhost';
FLUSH PRIVILEGES;
```

- The application user does not need `TRIGGER` or `CREATE ROUTINE`: those are
  only required by the administrator who runs `schema.sql`. The trigger runs
  in the definer's context, so `bank_app` only needs `INSERT` on `TRANSACTIONS`
  and MySQL adds the alert automatically.
- `EXECUTE` lets the API call `account_history()` and use `classify_risk()`.
- Put the credentials in `backend/.env` as `DB_USER` / `DB_PASSWORD` (see
  `backend/.env.example`). Never commit that file.

## Backup and restore

```bash
# Dump (structure + data + routines + triggers)
mysqldump -u <user> -p --single-transaction --routines --triggers \
  bank_fraud_detection > backup.sql

# Restore
mysql -u <user> -p bank_fraud_detection < backup.sql
```
