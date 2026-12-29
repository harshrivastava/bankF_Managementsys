-- ============================================================================
-- Migration 001 — Application authentication table
-- ============================================================================
-- APP_USERS stores login credentials and role assignments for the web
-- application only. It is deliberately kept separate from the banking tables
-- so that application logins never mix with customer records.
--
--   role      : ADMIN | STAFF  (public registration always creates STAFF)
--   is_active : 1 = active, 0 = deactivated by an administrator
--   token_version : incremented on logout / password change to invalidate
--                   previously issued JWTs (simple stateless revocation)
--
-- Idempotent: safe to run on an existing database; never drops data.
--   mysql -u <admin_user> -p < database/migrations/001_create_app_users.sql
-- ============================================================================

USE bank_fraud_detection;

CREATE TABLE IF NOT EXISTS APP_USERS (
  user_id       INT           NOT NULL AUTO_INCREMENT,
  full_name     VARCHAR(100)  NOT NULL,
  email         VARCHAR(100)  NOT NULL,
  password_hash VARCHAR(255)  NOT NULL,
  role          ENUM('ADMIN', 'STAFF') NOT NULL DEFAULT 'STAFF',
  is_active     TINYINT(1)    NOT NULL DEFAULT 1,
  token_version INT           NOT NULL DEFAULT 0,
  created_at    TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP
                              ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id),
  UNIQUE KEY uq_app_users_email (email),
  KEY idx_app_users_role (role)
) ENGINE = InnoDB;
