-- ============================================================================
-- Bank Fraud Detection Management System
-- Core database schema — MySQL 8.4
-- ============================================================================
-- This file creates the `bank_fraud_detection` database, the four permanent
-- core tables (CUSTOMERS, ACCOUNTS, TRANSACTIONS, FRAUD_ALERTS) and the
-- original rule-based fraud-detection objects:
--
--   * Function  : classify_risk(amount)   -> 'HIGH' when amount > 50000
--   * Procedure : account_history(account_id)
--   * Trigger   : trg_high_value_alert    -> AFTER INSERT ON TRANSACTIONS
--
-- The application authentication table (APP_USERS) lives in
-- database/migrations/001_create_app_users.sql so that login credentials are
-- never mixed with customer banking records.
--
-- Run as a MySQL user with CREATE / CREATE ROUTINE / TRIGGER privileges:
--   mysql -u <admin_user> -p < database/schema.sql
-- ============================================================================

CREATE DATABASE IF NOT EXISTS bank_fraud_detection
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_0900_ai_ci;

USE bank_fraud_detection;

-- ----------------------------------------------------------------------------
-- CUSTOMERS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS CUSTOMERS (
  customer_id INT          NOT NULL AUTO_INCREMENT,
  first_name  VARCHAR(50)  NOT NULL,
  last_name   VARCHAR(50)  NOT NULL,
  email       VARCHAR(100) NOT NULL,
  phone       VARCHAR(20)  NOT NULL,
  address     VARCHAR(255) DEFAULT NULL,
  PRIMARY KEY (customer_id),
  UNIQUE KEY uq_customers_email (email)
) ENGINE = InnoDB;

-- ----------------------------------------------------------------------------
-- ACCOUNTS
-- One customer can hold many accounts (Savings / Current).
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS ACCOUNTS (
  account_id   INT            NOT NULL AUTO_INCREMENT,
  customer_id  INT            NOT NULL,
  account_type ENUM('Savings', 'Current') NOT NULL,
  balance      DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
  opening_date DATE           NOT NULL DEFAULT (CURRENT_DATE),
  PRIMARY KEY (account_id),
  KEY idx_accounts_customer_id (customer_id),
  CONSTRAINT fk_accounts_customer
    FOREIGN KEY (customer_id) REFERENCES CUSTOMERS (customer_id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT chk_accounts_balance CHECK (balance >= 0)
) ENGINE = InnoDB;

-- ----------------------------------------------------------------------------
-- TRANSACTIONS
-- One account can have many transactions.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS TRANSACTIONS (
  transaction_id   INT            NOT NULL AUTO_INCREMENT,
  account_id       INT            NOT NULL,
  amount           DECIMAL(15, 2) NOT NULL,
  transaction_type ENUM('Deposit', 'Withdrawal', 'Transfer', 'Payment') NOT NULL,
  transaction_date DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  status           ENUM('Completed', 'Pending', 'Failed') NOT NULL DEFAULT 'Completed',
  PRIMARY KEY (transaction_id),
  KEY idx_transactions_account_id (account_id),
  KEY idx_transactions_date (transaction_date),
  KEY idx_transactions_type (transaction_type),
  KEY idx_transactions_status (status),
  CONSTRAINT fk_transactions_account
    FOREIGN KEY (account_id) REFERENCES ACCOUNTS (account_id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT chk_transactions_amount CHECK (amount > 0)
) ENGINE = InnoDB;

-- ----------------------------------------------------------------------------
-- FRAUD_ALERTS
-- One transaction can generate zero or one fraud alert (UNIQUE transaction_id).
-- Rows are created automatically by trg_high_value_alert, never by the app.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS FRAUD_ALERTS (
  alert_id       INT          NOT NULL AUTO_INCREMENT,
  transaction_id INT          NOT NULL,
  fraud_type     VARCHAR(100) NOT NULL DEFAULT 'High-Value Transaction',
  risk_level     ENUM('HIGH', 'NORMAL') NOT NULL,
  alert_status   ENUM('Pending', 'Under Review', 'Resolved', 'False Positive')
                 NOT NULL DEFAULT 'Pending',
  PRIMARY KEY (alert_id),
  UNIQUE KEY uq_fraud_alerts_transaction (transaction_id),
  CONSTRAINT fk_fraud_alerts_transaction
    FOREIGN KEY (transaction_id) REFERENCES TRANSACTIONS (transaction_id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE = InnoDB;

-- ============================================================================
-- Rule-based fraud detection objects
-- ============================================================================
-- Fundamental rule (do not change):
--   amount > 50000  -> HIGH risk  -> "High-Value Transaction" alert (Pending)
--   amount <= 50000 -> NORMAL     -> no alert (50000 exactly is NOT flagged)
-- ============================================================================

DELIMITER $$

DROP FUNCTION IF EXISTS classify_risk$$

CREATE FUNCTION classify_risk(p_amount DECIMAL(15, 2))
RETURNS VARCHAR(10)
DETERMINISTIC
NO SQL
BEGIN
  IF p_amount > 50000 THEN
    RETURN 'HIGH';
  END IF;
  RETURN 'NORMAL';
END$$

DROP PROCEDURE IF EXISTS account_history$$

CREATE PROCEDURE account_history(IN p_account_id INT)
BEGIN
  SELECT transaction_id,
         account_id,
         amount,
         transaction_type,
         transaction_date,
         status
  FROM TRANSACTIONS
  WHERE account_id = p_account_id
  ORDER BY transaction_date DESC, transaction_id DESC;
END$$

DROP TRIGGER IF EXISTS trg_high_value_alert$$

CREATE TRIGGER trg_high_value_alert
AFTER INSERT ON TRANSACTIONS
FOR EACH ROW
BEGIN
  IF classify_risk(NEW.amount) = 'HIGH' THEN
    -- UNIQUE(transaction_id) + ON DUPLICATE KEY makes alert creation
    -- idempotent: a transaction can never produce duplicate alerts.
    INSERT INTO FRAUD_ALERTS (transaction_id, fraud_type, risk_level, alert_status)
    VALUES (NEW.transaction_id, 'High-Value Transaction', 'HIGH', 'Pending')
    ON DUPLICATE KEY UPDATE alert_id = alert_id;
  END IF;
END$$

DELIMITER ;
