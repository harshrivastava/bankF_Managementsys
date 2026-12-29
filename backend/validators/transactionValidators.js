const { body, query } = require('express-validator');
const {
  TX_TYPES,
  TX_STATUSES,
  moneyChain,
  idParam,
  optionalQueryEnum,
  optionalQuerySearch,
  normalizeDateTime,
  isValidDateTime,
  isValidDateOnly,
} = require('./common');

const listTransactionsRules = [
  optionalQuerySearch(),
  optionalQueryEnum('type', TX_TYPES, 'Transaction type'),
  optionalQueryEnum('status', TX_STATUSES, 'Status'),
  optionalQueryEnum('riskLevel', ['HIGH', 'NORMAL'], 'Risk level'),
  query('accountId')
    .optional({ values: 'falsy' })
    .isInt({ min: 1, max: 2147483647 })
    .withMessage('accountId must be a positive integer.'),
  query('startDate')
    .optional({ values: 'falsy' })
    .isString()
    .withMessage('startDate must be a date.')
    .bail()
    .custom((value) => isValidDateOnly(String(value).trim()))
    .withMessage('startDate must be a valid date in YYYY-MM-DD format.'),
  query('endDate')
    .optional({ values: 'falsy' })
    .isString()
    .withMessage('endDate must be a date.')
    .bail()
    .custom((value) => isValidDateOnly(String(value).trim()))
    .withMessage('endDate must be a valid date in YYYY-MM-DD format.'),
];

const createTransactionRules = [
  body('account_id')
    .exists({ values: 'null' })
    .withMessage('Account is required.')
    .bail()
    .isInt({ min: 1, max: 2147483647 })
    .withMessage('Select a valid account.')
    .toInt(),
  moneyChain('amount', 'Amount'),
  body('transaction_type')
    .exists({ values: 'null' })
    .withMessage('Transaction type is required.')
    .bail()
    .isIn(TX_TYPES)
    .withMessage('Transaction type must be Deposit, Withdrawal, Transfer or Payment.'),
  body('status')
    .optional({ values: 'falsy' })
    .isIn(TX_STATUSES)
    .withMessage('Status must be Completed, Pending or Failed.'),
  body('transaction_date')
    .optional({ values: 'falsy' })
    .customSanitizer(normalizeDateTime)
    .isString()
    .withMessage('Transaction date is invalid.')
    .bail()
    .custom((value) => isValidDateTime(value))
    .withMessage('Transaction date must be a valid date/time.'),
];

const transactionIdRule = [idParam('id')];

module.exports = {
  listTransactionsRules,
  createTransactionRules,
  transactionIdRule,
};
