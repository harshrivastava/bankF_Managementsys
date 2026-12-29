const { body, query } = require('express-validator');
const { idParam, optionalQueryEnum, optionalQuerySearch, ROLES } = require('./common');

const listUsersRules = [
  optionalQuerySearch(),
  optionalQueryEnum('role', ROLES, 'Role'),
  optionalQueryEnum('status', ['active', 'inactive'], 'Status'),
];

const userIdRule = [idParam('id')];

const updateUserStatusRules = [
  idParam('id'),
  body('is_active')
    .exists({ values: 'undefined' })
    .withMessage('is_active is required.')
    .bail()
    .isBoolean({ strict: true })
    .withMessage('is_active must be true or false.')
    .toBoolean(),
];

const updateUserRoleRules = [
  idParam('id'),
  body('role')
    .exists({ values: 'falsy' })
    .withMessage('Role is required.')
    .bail()
    .isIn(ROLES)
    .withMessage('Role must be ADMIN or STAFF.'),
];

module.exports = { listUsersRules, userIdRule, updateUserStatusRules, updateUserRoleRules };
