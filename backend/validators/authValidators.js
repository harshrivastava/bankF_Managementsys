const { body } = require('express-validator');
const { trimmed, emailChain, passwordChain } = require('./common');

const registerRules = [
  trimmed('full_name', 'Full name', { min: 2, max: 100 }),
  emailChain('email'),
  passwordChain('password', 'Password'),
];

const loginRules = [
  emailChain('email'),
  body('password')
    .exists({ values: 'null' })
    .withMessage('Password is required.')
    .bail()
    .isString()
    .withMessage('Password must be text.')
    .bail()
    .notEmpty()
    .withMessage('Password is required.'),
];

const updateProfileRules = [trimmed('full_name', 'Full name', { min: 2, max: 100 })];

const changePasswordRules = [
  body('current_password')
    .exists({ values: 'null' })
    .withMessage('Current password is required.')
    .bail()
    .isString()
    .withMessage('Current password must be text.')
    .bail()
    .notEmpty()
    .withMessage('Current password is required.'),
  passwordChain('new_password', 'New password'),
  body('new_password').custom((value, { req }) => {
    if (typeof req.body.current_password === 'string' && value === req.body.current_password) {
      throw new Error('New password must be different from the current password.');
    }
    return true;
  }),
];

module.exports = { registerRules, loginRules, updateProfileRules, changePasswordRules };
