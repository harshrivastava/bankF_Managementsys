-- ============================================================================
-- Bank Fraud Detection Management System — development / demo sample data
-- ============================================================================
-- Inserts realistic customers, accounts and transactions using explicit IDs
-- and INSERT IGNORE, so the seed can be re-run without duplicating rows.
--
-- Fraud alerts are NOT inserted here. The MySQL trigger
-- `trg_high_value_alert` creates them automatically for every transaction
-- above ₹50,000. The UPDATE at the end only moves a few of those seeded
-- alerts into review states so the dashboard shows a realistic mix.
--
--   mysql -u <admin_user> -p < database/seed.sql
--
-- Re-running the seed on a live database will not overwrite existing rows,
-- because every INSERT uses INSERT IGNORE and alert statuses are only moved
-- out of 'Pending' once.
-- ============================================================================

USE bank_fraud_detection;

-- ----------------------------------------------------------------------------
-- CUSTOMERS
-- ----------------------------------------------------------------------------
INSERT IGNORE INTO CUSTOMERS (customer_id, first_name, last_name, email, phone, address) VALUES
  (1, 'Aarav',  'Sharma', 'aarav.sharma@example.com',  '+91 98200 11001', '14 Marine Drive, Mumbai, Maharashtra 400020'),
  (2, 'Diya',   'Patel',  'diya.patel@example.com',    '+91 98980 11002', '7 CG Road, Ahmedabad, Gujarat 380006'),
  (3, 'Rohan',  'Verma',  'rohan.verma@example.com',   '+91 98110 11003', 'B-42 Greater Kailash I, New Delhi 110048'),
  (4, 'Ananya', 'Iyer',   'ananya.iyer@example.com',   '+91 98400 11004', '21 Anna Salai, Chennai, Tamil Nadu 600002'),
  (5, 'Vikram', 'Singh',  'vikram.singh@example.com',  '+91 94140 11005', '18 Sector 17, Chandigarh 160017'),
  (6, 'Meera',  'Nair',   'meera.nair@example.com',    '+91 98470 11006', '5 MG Road, Kochi, Kerala 682016'),
  (7, 'Kabir',  'Mehta',  'kabir.mehta@example.com',   '+91 98300 11007', '33 Park Street, Kolkata, West Bengal 700016'),
  (8, 'Sneha',  'Reddy',  'sneha.reddy@example.com',   '+91 98490 11008', '9 Banjara Hills, Hyderabad, Telangana 500034');

-- ----------------------------------------------------------------------------
-- ACCOUNTS (mix of Savings and Current accounts, some customers hold both)
-- ----------------------------------------------------------------------------
INSERT IGNORE INTO ACCOUNTS (account_id, customer_id, account_type, balance, opening_date) VALUES
  (1,  1, 'Savings', 185000.00, '2023-04-12'),
  (2,  1, 'Current', 540000.00, '2024-01-08'),
  (3,  2, 'Savings',  92500.00, '2023-06-21'),
  (4,  3, 'Savings',  48250.00, '2022-11-03'),
  (5,  3, 'Current', 310000.00, '2024-03-19'),
  (6,  4, 'Savings', 127000.00, '2023-09-30'),
  (7,  5, 'Current', 865000.00, '2022-08-15'),
  (8,  5, 'Savings',  64300.00, '2024-02-02'),
  (9,  6, 'Savings',  78000.00, '2023-12-11'),
  (10, 7, 'Current', 226000.00, '2021-05-27'),
  (11, 7, 'Savings',  15900.00, '2024-06-05'),
  (12, 8, 'Savings', 224000.00, '2023-03-14');

-- ----------------------------------------------------------------------------
-- TRANSACTIONS
-- Older activity (15–58 days ago)
-- ----------------------------------------------------------------------------
INSERT IGNORE INTO TRANSACTIONS (transaction_id, account_id, amount, transaction_type, transaction_date, status) VALUES
  ( 1,  1,  12500.00, 'Deposit',    TIMESTAMP(DATE_SUB(CURDATE(), INTERVAL 58 DAY), '10:15:00'), 'Completed'),
  ( 2,  4,   3200.00, 'Withdrawal', TIMESTAMP(DATE_SUB(CURDATE(), INTERVAL 52 DAY), '15:40:00'), 'Completed'),
  ( 3,  7,  42000.00, 'Transfer',   TIMESTAMP(DATE_SUB(CURDATE(), INTERVAL 47 DAY), '12:05:00'), 'Completed'),
  ( 4,  3,   8900.00, 'Payment',    TIMESTAMP(DATE_SUB(CURDATE(), INTERVAL 44 DAY), '18:20:00'), 'Completed'),
  ( 5, 10,  75000.00, 'Transfer',   TIMESTAMP(DATE_SUB(CURDATE(), INTERVAL 41 DAY), '11:30:00'), 'Completed'),
  ( 6,  2,  15600.00, 'Deposit',    TIMESTAMP(DATE_SUB(CURDATE(), INTERVAL 38 DAY), '09:50:00'), 'Completed'),
  ( 7,  6,  48000.00, 'Withdrawal', TIMESTAMP(DATE_SUB(CURDATE(), INTERVAL 35 DAY), '14:10:00'), 'Completed'),
  ( 8, 12,  22000.00, 'Payment',    TIMESTAMP(DATE_SUB(CURDATE(), INTERVAL 33 DAY), '17:25:00'), 'Completed'),
  ( 9,  5, 125000.00, 'Transfer',   TIMESTAMP(DATE_SUB(CURDATE(), INTERVAL 30 DAY), '10:45:00'), 'Completed'),
  (10,  9,   9600.00, 'Deposit',    TIMESTAMP(DATE_SUB(CURDATE(), INTERVAL 28 DAY), '13:15:00'), 'Completed'),
  (11,  7,  18500.00, 'Payment',    TIMESTAMP(DATE_SUB(CURDATE(), INTERVAL 26 DAY), '16:50:00'), 'Failed'),
  (12,  8,  50000.00, 'Withdrawal', TIMESTAMP(DATE_SUB(CURDATE(), INTERVAL 24 DAY), '11:20:00'), 'Completed'),
  (13, 11,   4500.00, 'Deposit',    TIMESTAMP(DATE_SUB(CURDATE(), INTERVAL 22 DAY), '15:05:00'), 'Completed'),
  (14,  4,  50001.00, 'Transfer',   TIMESTAMP(DATE_SUB(CURDATE(), INTERVAL 20 DAY), '12:40:00'), 'Completed'),
  (15,  1,  18400.00, 'Payment',    TIMESTAMP(DATE_SUB(CURDATE(), INTERVAL 18 DAY), '09:35:00'), 'Completed'),
  (16, 12,  67200.00, 'Deposit',    TIMESTAMP(DATE_SUB(CURDATE(), INTERVAL 16 DAY), '14:55:00'), 'Completed'),
  (17,  3,   7200.00, 'Withdrawal', TIMESTAMP(DATE_SUB(CURDATE(), INTERVAL 15 DAY), '17:10:00'), 'Completed');

-- Recent activity (last 14 days, used by the dashboard activity chart)
INSERT IGNORE INTO TRANSACTIONS (transaction_id, account_id, amount, transaction_type, transaction_date, status) VALUES
  (18,  2,  35000.00, 'Transfer',   TIMESTAMP(DATE_SUB(CURDATE(), INTERVAL 13 DAY), '10:20:00'), 'Completed'),
  (19,  6,   2400.00, 'Payment',    TIMESTAMP(DATE_SUB(CURDATE(), INTERVAL 12 DAY), '14:05:00'), 'Completed'),
  (20,  9,  61000.00, 'Transfer',   TIMESTAMP(DATE_SUB(CURDATE(), INTERVAL 11 DAY), '09:40:00'), 'Completed'),
  (21,  5,   9800.00, 'Deposit',    TIMESTAMP(DATE_SUB(CURDATE(), INTERVAL 10 DAY), '16:30:00'), 'Completed'),
  (22,  1,   1250.00, 'Withdrawal', TIMESTAMP(DATE_SUB(CURDATE(), INTERVAL  9 DAY), '11:10:00'), 'Completed'),
  (23, 10, 115000.00, 'Transfer',   TIMESTAMP(DATE_SUB(CURDATE(), INTERVAL  8 DAY), '13:45:00'), 'Pending'),
  (24,  8,   3300.00, 'Payment',    TIMESTAMP(DATE_SUB(CURDATE(), INTERVAL  8 DAY), '17:20:00'), 'Completed'),
  (25,  4,   7600.00, 'Deposit',    TIMESTAMP(DATE_SUB(CURDATE(), INTERVAL  7 DAY), '10:00:00'), 'Completed'),
  (26, 12,   4200.00, 'Withdrawal', TIMESTAMP(DATE_SUB(CURDATE(), INTERVAL  6 DAY), '12:35:00'), 'Completed'),
  (27,  7,  94000.00, 'Payment',    TIMESTAMP(DATE_SUB(CURDATE(), INTERVAL  5 DAY), '15:15:00'), 'Completed'),
  (28,  3,   5100.00, 'Transfer',   TIMESTAMP(DATE_SUB(CURDATE(), INTERVAL  4 DAY), '11:50:00'), 'Completed'),
  (29,  6,  28000.00, 'Deposit',    TIMESTAMP(DATE_SUB(CURDATE(), INTERVAL  3 DAY), '10:45:00'), 'Completed'),
  (30,  2,   8000.00, 'Withdrawal', TIMESTAMP(DATE_SUB(CURDATE(), INTERVAL  3 DAY), '18:05:00'), 'Completed'),
  (31, 11,   1900.00, 'Payment',    TIMESTAMP(DATE_SUB(CURDATE(), INTERVAL  2 DAY), '09:25:00'), 'Failed'),
  (32,  9,  15800.00, 'Deposit',    TIMESTAMP(DATE_SUB(CURDATE(), INTERVAL  1 DAY), '14:40:00'), 'Completed'),
  (33,  5,  58500.00, 'Transfer',   TIMESTAMP(DATE_SUB(CURDATE(), INTERVAL  1 DAY), '16:10:00'), 'Completed'),
  (34,  1,  25000.00, 'Deposit',    DATE_SUB(NOW(), INTERVAL 6 HOUR),   'Completed'),
  (35, 10,   4300.00, 'Withdrawal', DATE_SUB(NOW(), INTERVAL 3 HOUR),   'Completed'),
  (36, 12,  54000.00, 'Payment',    DATE_SUB(NOW(), INTERVAL 45 MINUTE), 'Pending');

-- ----------------------------------------------------------------------------
-- Move a few trigger-generated alerts into review states (demo only).
-- Only alerts still in 'Pending' are touched, so re-running the seed never
-- overwrites an investigation that already happened.
-- ----------------------------------------------------------------------------
UPDATE FRAUD_ALERTS fa
JOIN TRANSACTIONS t ON t.transaction_id = fa.transaction_id
SET fa.alert_status = CASE t.transaction_id
    WHEN  5 THEN 'Resolved'
    WHEN  9 THEN 'Under Review'
    WHEN 14 THEN 'False Positive'
    WHEN 16 THEN 'Under Review'
  END
WHERE t.transaction_id IN (5, 9, 14, 16)
  AND fa.alert_status = 'Pending';
