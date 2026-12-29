const { body, param, query } = require('express-validator');

const TX_TYPES = ['Deposit', 'Withdrawal', 'Transfer', 'Payment'];
const TX_STATUSES = ['Completed', 'Pending', 'Failed'];
const ACCOUNT_TYPES = ['Savings', 'Current'];
const ALERT_STATUSES = ['Pending', 'Under Review', 'Resolved', 'False Positive'];
const RISK_LEVELS = ['HIGH', 'NORMAL'];
const ROLES = ['ADMIN', 'STAFF'];

function trimmed(field, label, { min = 1, max = 100 } = {}) {
  return body(field)
    .exists({ values: 'null' })
    .withMessage(`${label} is required.`)
    .bail()
    .isString()
    .withMessage(`${label} must be text.`)
    .bail()
    .customSanitizer((value) => value.trim())
    .notEmpty()
    .withMessage(`${label} is required.`)
    .bail()
    .isLength({ min, max })
    .withMessage(`${label} must be between ${min} and ${max} characters.`);
}

function emailChain(field = 'email') {
  return body(field)
    .exists({ values: 'null' })
    .withMessage('Email is required.')
    .bail()
    .isString()
    .withMessage('Email must be text.')
    .bail()
    .customSanitizer((value) => value.trim().toLowerCase())
    .notEmpty()
    .withMessage('Email is required.')
    .bail()
    .isEmail()
    .withMessage('Enter a valid email address.')
    .bail()
    .isLength({ max: 100 })
    .withMessage('Email must be at most 100 characters.');
}

function passwordChain(field = 'password', label = 'Password') {
  return body(field)
    .exists({ values: 'null' })
    .withMessage(`${label} is required.`)
    .bail()
    .isString()
    .withMessage(`${label} must be text.`)
    .bail()
    .isLength({ min: 8, max: 72 })
    .withMessage(`${label} must be between 8 and 72 characters.`)
    .bail()
    .matches(/[A-Za-z]/)
    .withMessage(`${label} must include at least one letter.`)
    .bail()
    .matches(/[0-9]/)
    .withMessage(`${label} must include at least one number.`);
}

function toDecimalString(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  if (typeof value === 'string') return value.trim();
  return value;
}

/** Positive money amount (or zero when allowZero is true), max 2 decimals. */
function moneyChain(field, label, { allowZero = false } = {}) {
  return body(field)
    .exists({ values: 'null' })
    .withMessage(`${label} is required.`)
    .bail()
    .customSanitizer(toDecimalString)
    .isString()
    .withMessage(`${label} must be a number.`)
    .bail()
    .isDecimal({ decimal_digits: '0,2', force_decimal: false })
    .withMessage(`${label} must be a valid amount with at most 2 decimal places.`)
    .bail()
    .custom((value) => {
      const n = Number(value);
      if (!Number.isFinite(n)) return false;
      if (allowZero ? n < 0 : n <= 0) return false;
      if (n > 9999999999999.99) return false;
      return true;
    })
    .withMessage(
      allowZero
        ? `${label} must be between 0 and 9,999,999,999,999.99.`
        : `${label} must be greater than 0 and at most 9,999,999,999,999.99.`
    );
}

function idParam(name = 'id') {
  return param(name)
    .isInt({ min: 1, max: 2147483647 })
    .withMessage('Invalid ID.')
    .toInt();
}

function optionalQueryEnum(field, allowed, label = field) {
  return query(field)
    .optional({ values: 'falsy' })
    .isString()
    .withMessage(`${label} is invalid.`)
    .bail()
    .isIn(allowed)
    .withMessage(`${label} must be one of: ${allowed.join(', ')}.`);
}

function optionalQuerySearch() {
  return query('search')
    .optional({ values: 'falsy' })
    .isString()
    .withMessage('Search term must be text.')
    .bail()
    .customSanitizer((value) => value.trim())
    .isLength({ max: 100 })
    .withMessage('Search term must be at most 100 characters.');
}

function isValidDateOnly(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const year = Number(value.slice(0, 4));
  if (year < 1900 || year > 2100) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function optionalDateOnly(field, label) {
  return body(field)
    .optional({ values: 'falsy' })
    .isString()
    .withMessage(`${label} must be a date.`)
    .bail()
    .custom((value) => isValidDateOnly(value.trim()))
    .withMessage(`${label} must be a valid date in YYYY-MM-DD format.`);
}

/** Convert 'YYYY-MM-DDTHH:mm' / ISO strings to MySQL 'YYYY-MM-DD HH:mm:ss'. */
function normalizeDateTime(value) {
  if (typeof value !== 'string') return value;
  const match = value
    .trim()
    .match(/^(\d{4}-\d{2}-\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?$/);
  if (!match) return value;
  return `${match[1]} ${match[2]}:${match[3]}:${match[4] || '00'}`;
}

function isValidDateTime(value) {
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2})$/);
  if (!match) return false;
  const [, y, mo, d, h, mi, s] = match.map(Number);
  if (y < 1900 || y > 2100) return false;
  const date = new Date(y, mo - 1, d, h, mi, s);
  return (
    date.getFullYear() === y &&
    date.getMonth() === mo - 1 &&
    date.getDate() === d &&
    date.getHours() === h &&
    date.getMinutes() === mi &&
    date.getSeconds() === s
  );
}

module.exports = {
  TX_TYPES,
  TX_STATUSES,
  ACCOUNT_TYPES,
  ALERT_STATUSES,
  RISK_LEVELS,
  ROLES,
  trimmed,
  emailChain,
  passwordChain,
  moneyChain,
  idParam,
  optionalQueryEnum,
  optionalQuerySearch,
  isValidDateOnly,
  optionalDateOnly,
  normalizeDateTime,
  isValidDateTime,
};
