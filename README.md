# AegisBank — Bank Fraud Detection Management System

A complete, role-based bank fraud monitoring console built for the DBMS
project. It combines a **MySQL 8.4** database that performs the fraud
detection itself (function, stored procedure, trigger) with a **Node.js /
Express 5** REST API and a **React 19 + Vite + Tailwind CSS v4** frontend.

Every number on the dashboard, every alert and every report comes from live
MySQL data. Fraud alerts are generated inside the database by the
`trg_high_value_alert` trigger whenever a recorded transaction is above
₹50,000 — the Node.js code never inserts alerts.

---

## Table of contents

1. [Features](#features)
2. [Tech stack](#tech-stack)
3. [Repository structure](#repository-structure)
4. [How fraud detection works](#how-fraud-detection-works)
5. [Roles and permissions](#roles-and-permissions)
6. [Getting started](#getting-started)
7. [Environment variables](#environment-variables)
8. [npm scripts](#npm-scripts)
9. [REST API](#rest-api)
10. [Testing and verification](#testing-and-verification)
11. [Security notes](#security-notes)
12. [Design decisions and limitations](#design-decisions-and-limitations)

---

## Features

- **Dashboard** — live counts (customers, accounts, transactions, fraud
  alerts, pending alerts, total balance), a 14-day transaction activity chart,
  alert-status donut, recent transactions, recent fraud alerts, transaction mix
  and risk overview — all computed from MySQL on every request.
- **Customers** — searchable/paginated list, create, edit and detail views
  with linked accounts, balances and recent transactions.
  - Administrators can delete a customer only when they have **no accounts**;
    otherwise the API refuses with `409 CUSTOMER_HAS_ACCOUNTS` so foreign keys
    and history are protected.
- **Accounts** — Savings/Current accounts, create/edit, account detail with
  full transaction history returned by the `account_history()` stored
  procedure. Balances are edited explicitly on the account form.
- **Transactions** — record deposits, withdrawals, transfers and payments;
  filter by search, type, status, risk level, account and date range. A live
  preview in the form tells the operator whether the amount will trigger a
  HIGH-risk alert. After saving, the generated alert (if any) is shown
  immediately and the notification bell updates. **Account balances are not
  changed by recording a transaction.**
- **Fraud alerts** — alert queue with status tabs and live counts (All,
  Pending, Under Review, Resolved, False Positive), search by reference /
  customer / email, risk filter, alert detail page with a clear disclaimer
  (“an indicator for review, not confirmation of fraud”), customer activity
  context and a review-decision panel.
- **User management (ADMIN only)** — list/search/filter users, promote or
  demote roles and activate/deactivate accounts. Guards enforced by the
  server: no self-deactivation or self-role change, and the last active
  administrator cannot be deactivated or demoted.
- **Self-service** — public registration (always creates `STAFF`), login,
  profile update, password change (revokes other sessions) and logout.
- **Enterprise UI** — navy banking palette, responsive layout with a
  collapsible desktop sidebar and off-canvas mobile drawer, sticky top bar
  with pending-alert bell indicator and profile menu, skeleton loaders, empty
  states, toasts and confirmation dialogs. No fake or placeholder data.

---

## Tech stack

| Layer | Technology |
|-------|------------|
| Database | MySQL 8.4 — InnoDB, `ENUM`, `CHECK`, foreign keys, function, stored procedure, trigger |
| Backend | Node.js ≥ 20, Express 5, `mysql2/promise` pool, `jsonwebtoken`, `bcrypt`, `express-validator`, `helmet`, `cors`, `dotenv` |
| Frontend | React 19, Vite 8, React Router 7, Tailwind CSS v4 (`@theme` tokens), Recharts, Axios, Lucide icons, Inter variable font (`@fontsource-variable/inter`) |
| Tests | Node's built-in `node:test` end-to-end API suite (18 tests) |

Only MySQL is used for persistence — there is no MongoDB, Firebase, Supabase
or other backend service.

---

## Repository structure

```
DBMSproj/
├── backend/                     Express REST API
│   ├── config/                  env loading, MySQL pool (decimalNumbers, dateStrings)
│   ├── controllers/             HTTP handlers
│   ├── middleware/              JWT auth, RBAC, validation, 404/error handling
│   ├── routes/                  /api/auth, /api/customers, /api/accounts, …
│   ├── services/                parameterised SQL + business rules
│   ├── validators/              express-validator rule sets
│   ├── utils/                   helpers, serializers, AppError
│   ├── scripts/createAdmin.js   secure initial administrator creation
│   ├── tests/api.test.js        end-to-end API test suite
│   ├── app.js / server.js       app wiring & startup checks
│   ├── .env.example             documented environment template
│   └── package.json
├── frontend/                    React SPA
│   ├── src/
│   │   ├── components/ui/       Button, Badge, Card, Form, Modal, Table, …
│   │   ├── components/layout/   Sidebar, Header, AuthShell
│   │   ├── context/             AuthContext, ToastContext
│   │   ├── hooks/               URL-synced filters, debounced search, data hooks
│   │   ├── layouts/AppLayout.jsx
│   │   ├── pages/               auth, Dashboard, customers, accounts,
│   │   │                        transactions, alerts, users, Settings
│   │   ├── services/            Axios client + typed API modules
│   │   └── utils/               formatting (INR, dates, refs) and error mapping
│   ├── .env.example
│   └── package.json
├── database/
│   ├── schema.sql               core tables + function + procedure + trigger
│   ├── migrations/001_create_app_users.sql
│   ├── seed.sql                 idempotent sample data
│   └── README.md                full database documentation & verification SQL
├── .gitignore
└── README.md
```

---

## How fraud detection works

| Object | Type | Purpose |
|--------|------|---------|
| `classify_risk(amount)` | Function | Returns `'HIGH'` if `amount > 50000`, otherwise `'NORMAL'`. |
| `account_history(account_id)` | Stored procedure | Returns an account's transactions, newest first (stable tie-break on `transaction_id`). |
| `trg_high_value_alert` | `AFTER INSERT` trigger on `TRANSACTIONS` | If `classify_risk(NEW.amount) = 'HIGH'`, inserts one `FRAUD_ALERTS` row with fraud type `High-Value Transaction`, risk `HIGH` and status `Pending`. |

- **Threshold rule:** `amount > 50000` → HIGH + alert. Amounts up to and
  including **₹50,000 exactly** are NORMAL and produce no alert.
- The trigger uses the unique key on `FRAUD_ALERTS.transaction_id` with
  `ON DUPLICATE KEY UPDATE`, so one transaction can never produce two alerts.
- `POST /api/transactions` only inserts into `TRANSACTIONS`; the alert is
  created inside the same MySQL statement. The API then reads the alert back
  joined to the new transaction and returns `alert_generated: true/false`.
- Inserting a transaction never updates `ACCOUNTS.balance`. Use
  `PUT /api/accounts/:id` when funds are actually posted.
- Fraud alerts are never inserted, updated or deleted by application code
  except for the explicit status change (`PUT /api/fraud-alerts/:id/status`).

See [`database/README.md`](database/README.md) for the schema, seed contents
and verification queries.

---

## Roles and permissions

Two roles exist in `APP_USERS.role`: `ADMIN` and `STAFF`. Public registration
(`POST /api/auth/register`) always creates a `STAFF` account and ignores any
`role` or `is_active` sent by the client. The only way to create the first
administrator is the local script `npm run create-admin`.

| Capability | STAFF | ADMIN |
|------------|:-----:|:-----:|
| View dashboard, customers, accounts, transactions, fraud alerts | ✅ | ✅ |
| Create / edit customers, accounts, record transactions | ✅ | ✅ |
| Review and update fraud alert status | ✅ | ✅ |
| Update own profile, change own password, logout | ✅ | ✅ |
| Delete a customer with no accounts | ❌ | ✅ |
| User management (`/api/users`, User Management page) | ❌ | ✅ |
| Change user role / activate / deactivate users | ❌ | ✅ |

Authorization is enforced on the server: `authenticate` verifies the JWT and
re-reads the user row on every request (role, active status and
`token_version`), and `authorize(...)` guards admin routes. The frontend hides
links and buttons staff cannot use, but the API is the source of truth.

Additional server-side user guards:

- An administrator cannot change their own role or active status.
- The last active administrator can never be demoted or deactivated.
- Logout, password change and deactivation revoke existing sessions via
  `token_version`. Role changes take effect immediately on the next request
  because the role is always read from the database rather than trusted from
  the token.
- Deleting a customer with linked accounts is refused (`409`) by the service
  inside a transaction; the foreign key is `ON DELETE RESTRICT` as a second
  line of defence.

---

## Getting started

### Prerequisites

- Node.js **20 or newer** (developed on Node 22)
- MySQL **8.4** running locally (or reachable over the network)
- npm

### 1. Initialise the database

Run the three SQL files in order with a MySQL user that has privileges to
create databases, tables, routines and triggers:

```bash
mysql -u root -p < database/schema.sql
mysql -u root -p < database/migrations/001_create_app_users.sql
mysql -u root -p < database/seed.sql
```

This creates the `bank_fraud_detection` database with 8 customers, 12
accounts, 36 transactions and 9 trigger-generated fraud alerts (5 Pending,
2 Under Review, 1 Resolved, 1 False Positive). See
[`database/README.md`](database/README.md) for details and verification SQL.

### 2. Configure and start the backend

```bash
cd backend
cp .env.example .env          # then edit .env with your MySQL credentials and a random JWT_SECRET
chmod 600 .env
npm install
npm run create-admin          # creates the first ADMIN (interactive, password hidden)
npm run dev                   # or: npm start   → http://localhost:5000
```

`npm run create-admin` prompts for full name, email and password (minimum 8
characters with a letter and a number) or accepts `ADMIN_NAME`, `ADMIN_EMAIL`
and `ADMIN_PASSWORD` environment variables in non-interactive use. Passwords
are hashed with bcrypt; nothing is hard-coded.

Check the API is healthy:

```bash
curl http://localhost:5000/api/health
# {"status":"ok","database":"connected"}
```

The server also verifies on startup that `trg_high_value_alert` is installed
and logs a warning if it is missing.

### 3. Start the frontend

In a second terminal:

```bash
cd frontend
npm install
npm run dev                   # → http://localhost:5173  (proxies /api → http://localhost:5000)
```

Open <http://localhost:5173>, sign in with the administrator you created, or
use **Create a staff account** on the login page to register a `STAFF` user.

### 4. Production-style single-server run (optional)

The Express app automatically serves `frontend/dist` when it exists (static
files plus SPA fallback for non-`/api` routes):

```bash
cd frontend && npm run build
cd ../backend && NODE_ENV=production npm start
# open http://localhost:5000
```

In production set `CLIENT_ORIGIN` to the origin that serves the frontend, use
a strong `JWT_SECRET` (at least 32 characters) and a least-privilege MySQL
user (see `database/README.md`).

---

## Environment variables

### `backend/.env` — see [`backend/.env.example`](backend/.env.example)

| Variable | Required | Default | Description |
|----------|:--------:|---------|-------------|
| `NODE_ENV` | no | `development` | `production` enables production behaviour. |
| `PORT` | no | `5000` | API / static server port. |
| `CLIENT_ORIGIN` | no | `http://localhost:5173` | Allowed CORS origin for the dev frontend. |
| `DB_HOST` | no | `localhost` | MySQL host. |
| `DB_PORT` | no | `3306` | MySQL port. |
| `DB_USER` | **yes** | — | MySQL user. |
| `DB_PASSWORD` | **yes** | — | MySQL password. |
| `DB_NAME` | **yes** | — | Database name (`bank_fraud_detection`). |
| `DB_CONNECTION_LIMIT` | no | `10` | Maximum pool connections. |
| `JWT_SECRET` | **yes** | — | Signing secret; must be at least 32 characters (`openssl rand -hex 32`). |
| `JWT_EXPIRES_IN` | no | `8h` | Session token lifetime. |
| `BCRYPT_ROUNDS` | no | `12` | bcrypt cost factor. |

The backend refuses to start if `DB_USER`, `DB_PASSWORD`, `DB_NAME` or
`JWT_SECRET` is missing.

### `frontend/.env.local` — see [`frontend/.env.example`](frontend/.env.example)

| Variable | Default | Description |
|----------|---------|-------------|
| `VITE_API_URL` | `/api` | Base URL for API calls. Keep `/api` so requests stay same-origin (Vite dev proxy in development, Express static hosting in production). |

Real `.env` files are git-ignored. Never commit credentials or secrets.

---

## npm scripts

### Backend (`backend/`)

| Script | What it does |
|--------|--------------|
| `npm start` | Start the API server (`node server.js`). |
| `npm run dev` | Start with file watching (`node --watch server.js`). |
| `npm run create-admin` | Interactively create an administrator (bcrypt-hashed password, stored in `APP_USERS`). |
| `npm test` | Run the end-to-end API test suite (`node --test`). See [Testing](#testing-and-verification). |

### Frontend (`frontend/`)

| Script | What it does |
|--------|--------------|
| `npm run dev` | Vite dev server on port 5173 with `/api` proxy to port 5000. |
| `npm run build` | Production build into `frontend/dist`. |
| `npm run preview` | Preview the production build locally. |

---

## REST API

All endpoints are under `/api`. Except for `POST /api/auth/register` and
`POST /api/auth/login` (and `GET /api/health`), every request needs
`Authorization: Bearer <token>`. List endpoints return
`{ data, pagination: { page, limit, total, totalPages } }`. Validation errors
return `422` with `errors: [{ field, message }]`.

### Auth — `/api/auth`

| Method | Path | Access | Description |
|--------|------|--------|-------------|
| `POST` | `/register` | Public | Register a `STAFF` account (`full_name`, `email`, `password`). `role`/`is_active` are ignored. |
| `POST` | `/login` | Public | `{ email, password }` → `{ token, user }`. Deactivated users are refused. |
| `GET` | `/me` | Authenticated | Current user profile. |
| `POST` | `/logout` | Authenticated | Revokes all issued tokens for the user. |
| `PUT` | `/profile` | Authenticated | Update own `full_name`. |
| `PUT` | `/change-password` | Authenticated | `{ current_password, new_password }` → rotates the session token and revokes other sessions. |

### Customers — `/api/customers`

| Method | Path | Access | Description |
|--------|------|--------|-------------|
| `GET` | `/` | Staff + Admin | List customers. Query: `search` (name, email, phone, `CUS-0001`), `accountType`, `page`, `limit`. |
| `GET` | `/:id` | Staff + Admin | Profile + linked accounts + recent transactions + stats. |
| `POST` | `/` | Staff + Admin | Create customer (`first_name`, `last_name`, `email`, `phone`, `address`). Duplicate email → `409`. |
| `PUT` | `/:id` | Staff + Admin | Update customer. |
| `DELETE` | `/:id` | **Admin only** | Delete customer with no accounts; `409 CUSTOMER_HAS_ACCOUNTS` otherwise. |

### Accounts — `/api/accounts`

| Method | Path | Access | Description |
|--------|------|--------|-------------|
| `GET` | `/` | Staff + Admin | List accounts. Query: `search` (account no., customer, email, phone, `ACC-0001`), `accountType`, `customerId`, `page`, `limit`. |
| `GET` | `/:id` | Staff + Admin | Account details with transaction history from `account_history()`. |
| `GET` | `/:id/transactions` | Staff + Admin | Transaction history from the stored procedure. |
| `POST` | `/` | Staff + Admin | Open account (`customer_id`, `account_type`, `balance`, `opening_date`). |
| `PUT` | `/:id` | Staff + Admin | Update account type, balance or opening date (used to post balance changes). |

### Transactions — `/api/transactions`

| Method | Path | Access | Description |
|--------|------|--------|-------------|
| `GET` | `/` | Staff + Admin | List transactions. Query: `search` (`TXN-00036`, `ACC-0001`, customer, email), `type`, `status`, `riskLevel` (`HIGH`/`NORMAL`), `startDate`, `endDate`, `accountId`, `page`, `limit`. Rows include the linked `fraud_alert` when one exists. |
| `GET` | `/:id` | Staff + Admin | Transaction details including linked `fraud_alert` (if any). |
| `POST` | `/` | Staff + Admin | Record a transaction (`account_id`, `amount`, `transaction_type`, `status`, `transaction_date`). Returns `201 { message, alert_generated, transaction }`. The alert, when generated, is created by `trg_high_value_alert`. |

### Fraud alerts — `/api/fraud-alerts`

| Method | Path | Access | Description |
|--------|------|--------|-------------|
| `GET` | `/` | Staff + Admin | List alerts. Query: `search` (`A-0009`, `TXN-00036`, customer, email), `riskLevel`, `status`, `page`, `limit`. Response includes `counts` per status (for the current search/risk filters) plus `total`. |
| `GET` | `/:id` | Staff + Admin | Alert with flagged transaction, account, customer and recent customer transactions. |
| `PUT` | `/:id/status` | Staff + Admin | Update `alert_status` to `Pending`, `Under Review`, `Resolved` or `False Positive`. |

### Dashboard — `/api/dashboard`

| Method | Path | Access | Description |
|--------|------|--------|-------------|
| `GET` | `/stats` | Staff + Admin | Totals, 14-day activity, alert distribution, transaction mix and risk overview, computed live from MySQL. |
| `GET` | `/recent-transactions` | Staff + Admin | Latest transactions with risk/alert info. |
| `GET` | `/recent-alerts` | Staff + Admin | Newest fraud alerts. |
| `GET` | `/notifications` | Staff + Admin | Open alert counts used by the top-bar bell. |

### Users — `/api/users` (ADMIN only)

| Method | Path | Access | Description |
|--------|------|--------|-------------|
| `GET` | `/` | **Admin only** | List users. Query: `search` (name, email, `USR-001`), `role`, `status` (`active`/`inactive`), `page`, `limit`. Response adds `summary` counts. |
| `PUT` | `/:id/status` | **Admin only** | `{ is_active: true/false }`. Revokes the target's sessions; blocked for self and the last active admin. |
| `PUT` | `/:id/role` | **Admin only** | `{ role: 'ADMIN' | 'STAFF' }`. Blocked for self and for demoting the last active admin. |

### Health

| Method | Path | Access | Description |
|--------|------|--------|-------------|
| `GET` | `/api/health` | Public | `{ status: "ok", database: "connected" }` when the API and MySQL are reachable. |

Common error codes: `401 UNAUTHENTICATED / INVALID_CREDENTIALS /
ACCOUNT_DISABLED`, `403 FORBIDDEN`, `404 *_NOT_FOUND`,
`409 EMAIL_TAKEN / CUSTOMER_HAS_ACCOUNTS / LAST_ADMIN`, `422 VALIDATION_ERROR`,
`400 INVALID_CUSTOMER / SELF_STATUS_CHANGE / SELF_ROLE_CHANGE /
INVALID_CURRENT_PASSWORD`. Password hashes are never included in any response.

---

## Testing and verification

### Automated API tests

The suite in `backend/tests/api.test.js` runs against the live backend and
MySQL database. It creates uniquely-named test records and cleans them up in
its `after` hook (including rows created by the trigger). Start the backend
first, then:

```bash
cd backend
TEST_ADMIN_EMAIL="<admin email>" TEST_ADMIN_PASSWORD="<admin password>" npm test
```

Optional: `TEST_API_URL` (default `http://localhost:5000`). All **18 tests
pass**. The tests cover:

1. Health endpoint and database connectivity.
2. Unauthenticated requests to protected routes return `401`.
3. Admin login, `/me`, and that no API response leaks password hashes.
4. Public registration always creates `STAFF` even when `role: "ADMIN"` or
   `is_active: false` is injected; validation (`422`) and duplicate email
   (`409`) handling.
5. Staff receives `403` on admin-only routes (`/api/users`, user updates,
   deleting customers).
6. Customer create / search / update, duplicate-email rejection and
   validation.
7. Foreign-key-safe customer deletion: `409` when the customer has accounts,
   success when they have none, `404` afterwards.
8. Account creation and validation (type, balance, opening date, customer).
9. Transaction input validation (positive amount, ≤ 2 decimals, valid enums).
10. Threshold rule through the API: ₹49,999.99 and **exactly ₹50,000** create
    no alert; **₹50,001** and **₹75,000** return `alert_generated: true` with a
    `HIGH` / `Pending` / `High-Value Transaction` alert.
11. The trigger exists in `information_schema.TRIGGERS`; the backend source
    never inserts into `FRAUD_ALERTS`; a direct SQL `INSERT` inside a
    transaction (rolled back) generates an alert, while ₹50,000 does not.
12. Account history comes from the `account_history()` stored procedure in the
    right order without duplicates.
13. Fraud alert list filters, pagination and status counts; alert detail
    payload; status transitions persist.
14. Dashboard figures match direct `SELECT COUNT(*)` queries against MySQL.
15. User-management guards: self status/role change refused, last-admin
    demotion/deactivation refused, revocation after deactivation, promotion and
    demotion take effect, profile update, password change rotation and logout
    revocation.

### Browser verification

The UI was exercised end-to-end in a real headless Chromium browser against
the built frontend served by the Express backend at desktop (1440×900) and
mobile (390×844) viewports. Verified flows include:

- Login, logout, protected-route redirect and post-login return.
- Dashboard figures, charts, recent activity, bell indicator and pending-alert
  link.
- Customer search/URL filters, create, validation errors, edit, delete
  blocked with `409` (with a clear toast) and successful delete without
  accounts.
- Account creation for a customer, edit and balance update, account history
  via the stored procedure.
- Recording ₹50,000 (no alert) and ₹50,001 (HIGH alert generated by the
  trigger, shown immediately, bell count increases), account filter banner on
  the transaction list and form validation.
- Alert queue tabs/counts, search by `A-…` reference, risk filter, alert
  detail and status update to Under Review with bell count decreasing.
- Registration (creates STAFF), staff blocked from User Management and from
  deleting customers, admin promoting/demoting a user, deactivation revoking
  the active session and blocking login, reactivation restoring access.
- Profile name update, password validation and change, old password refused,
  sign-in with the new password, profile-dropdown sign-out.
- Mobile layout: no horizontal page overflow on any page, drawer navigation
  open/close, readable tables with horizontal scroll where needed.

---

## Security notes

- **SQL injection:** every query uses parameter placeholders (`?`). `LIMIT`
  and `OFFSET` come from integers clamped by `parsePagination`. Search terms
  are escaped for `LIKE`.
- **No secrets in code or SQL:** credentials live only in `backend/.env`
  (git-ignored, recommended mode `600`); the JWT secret must be at least 32
  characters; administrator passwords are salted and hashed with bcrypt
  (`BCRYPT_ROUNDS`, default 12).
- **Sessions:** JWTs carry `{ sub, role, tv }`. The auth middleware re-reads
  the user on each request and rejects tokens whose `tv` no longer matches
  `APP_USERS.token_version`, or whose user is inactive, so logout, password
  changes and deactivation revoke sessions immediately.
- **RBAC on the server:** `authorize('ADMIN')` guards `/api/users/*` and
  customer deletion. The role used for authorization always comes from the
  database row, not from the token payload.
- **Validation:** `express-validator` rule sets validate body/query/params on
  every mutating route; `helmet` sets security headers; CORS is restricted to
  `CLIENT_ORIGIN`; JSON bodies are limited to 100 kB.
- **Registration:** self-registration always creates an active `STAFF` user.
  The first administrator is created only through `npm run create-admin`.
- **Data integrity:** customer deletion respects `ON DELETE RESTRICT` on
  accounts; alerts are unique per transaction; `CHECK` constraints guard
  positive amounts and non-negative balances.

---

## Design decisions and limitations

- **One detection rule by design:** the database trigger flags transactions
  above ₹50,000 as HIGH risk. Amounts of exactly ₹50,000 or less are not
  flagged. Alerts are indicators for manual review, not proof of fraud.
- **`Alert` statuses are independent of the transaction:** updating an alert
  to Resolved / False Positive / Under Review never changes the underlying
  transaction or account balance.
- **Balance handling:** recording a transaction does not change the account
  balance; use the account edit form to post balance updates.
- **Deletion scope:** customers without accounts can be deleted (ADMIN only).
  Accounts and transactions are not deletable from the UI; they are financial
  history and are protected by foreign keys.
- **Users cannot delete accounts:** administrators deactivate users instead,
  preserving audit history.
- **Account IDs** are displayed with readable references (`CUS-0001`,
  `ACC-0001`, `TXN-00036`, `A-0009`, `USR-001`); searching by these references
  or the numeric IDs works on the list pages.
- **Date display:** MySQL returns `DATETIME` strings (`YYYY-MM-DD HH:mm:ss`)
  in the server's timezone (IST here) and the UI renders them as returned.
- **Local database account:** the repository does not create a database user.
  The local `.env` used the developer's MySQL account; see
  `database/README.md` for the least-privilege `GRANT` statements intended for
  shared/production deployments.
