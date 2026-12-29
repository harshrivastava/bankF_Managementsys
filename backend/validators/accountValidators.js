const { body, query } = require('express-validator');
const {
  moneyChain,
  idParam,
  optionalQueryEnum,
  optionalQuerySearch,
  optionalDateOnly,
  ACCOUNT_TYPES,
} = require('./common');

const listAccountsRules = [
  optionalQuerySearch(),
  optionalQueryEnum('accountType', ACCOUNT_TYPES, 'Account type'),
  query('customerId')
    .optional({ values: 'falsy' })
    .isInt({ min: 1, max: 2147483647 })
    .withMessage('customerId must be a positive integer.'),
];

const createAccountRules = [
  body('customer_id')
    .exists({ values: 'null' })
    .withMessage('Customer is required.')
    .bail()
    .isInt({ min: 1, max: 2147483647 })
    .withMessage('Select a valid customer.')
    .toInt(),
  body('account_type')
    .exists({ values: 'null' })
    .withMessage('Account type is required.')
    .bail()
    .isIn(ACCOUNT_TYPES)
    .withMessage('Account type must be Savings or Current.'),
  moneyChain('balance', 'Opening balance', { allowZero: true }),
  optionalDateOnly('opening_date', 'Opening date'),
];

const updateAccountRules = [
  body('account_type')
    .exists({ values: 'null' })
    .withMessage('Account type is required.')
    .bail()
    .isIn(ACCOUNT_TYPES)
    .withMessage('Account type must be Savings or Current.'),
  moneyChain('balance', 'Balance', { allowZero: true }),
  optionalDateOnly('opening_date', 'Opening date'),
];

const accountIdRule = [idParam('id')];

module.exports = {
  listAccountsRules,
  createAccountRules,
  updateAccountRules,
  accountIdRule,
};
