const { body } = require('express-validator');
const {
  idParam,
  optionalQueryEnum,
  optionalQuerySearch,
  ALERT_STATUSES,
  RISK_LEVELS,
} = require('./common');

const listAlertsRules = [
  optionalQuerySearch(),
  optionalQueryEnum('riskLevel', RISK_LEVELS, 'Risk level'),
  optionalQueryEnum('status', ALERT_STATUSES, 'Alert status'),
];

const alertIdRule = [idParam('id')];

const updateAlertStatusRules = [
  idParam('id'),
  body('alert_status')
    .exists({ values: 'falsy' })
    .withMessage('Alert status is required.')
    .bail()
    .isString()
    .withMessage('Alert status must be text.')
    .bail()
    .isIn(ALERT_STATUSES)
    .withMessage(`Alert status must be one of: ${ALERT_STATUSES.join(', ')}.`),
];

module.exports = { listAlertsRules, alertIdRule, updateAlertStatusRules };
