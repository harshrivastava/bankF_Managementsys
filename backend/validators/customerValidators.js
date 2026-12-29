const { body } = require('express-validator');
const {
  trimmed,
  emailChain,
  idParam,
  optionalQueryEnum,
  optionalQuerySearch,
  ACCOUNT_TYPES,
} = require('./common');

const customerBodyRules = [
  trimmed('first_name', 'First name', { min: 1, max: 50 }),
  trimmed('last_name', 'Last name', { min: 1, max: 50 }),
  emailChain('email'),
  body('phone')
    .exists({ values: 'null' })
    .withMessage('Phone number is required.')
    .bail()
    .isString()
    .withMessage('Phone number must be text.')
    .bail()
    .customSanitizer((value) => value.trim())
    .notEmpty()
    .withMessage('Phone number is required.')
    .bail()
    .matches(/^[0-9+\-\s()]{7,20}$/)
    .withMessage('Enter a valid phone number (7–20 digits, may include +, -, spaces and brackets).'),
  body('address')
    .optional({ values: 'falsy' })
    .isString()
    .withMessage('Address must be text.')
    .bail()
    .customSanitizer((value) => value.trim())
    .isLength({ max: 255 })
    .withMessage('Address must be at most 255 characters.'),
];

const listCustomersRules = [
  optionalQuerySearch(),
  optionalQueryEnum('accountType', ACCOUNT_TYPES, 'Account type'),
];

const customerIdRule = [idParam('id')];

module.exports = {
  createCustomerRules: customerBodyRules,
  updateCustomerRules: customerBodyRules,
  listCustomersRules,
  customerIdRule,
};
