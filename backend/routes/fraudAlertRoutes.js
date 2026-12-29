const router = require('express').Router();
const controller = require('../controllers/fraudAlertController');
const { authenticate } = require('../middleware/authMiddleware');
const { validate } = require('../middleware/validate');
const rules = require('../validators/fraudAlertValidators');

router.use(authenticate);

router.get('/', rules.listAlertsRules, validate, controller.list);
router.get('/:id', rules.alertIdRule, validate, controller.getById);
router.put('/:id/status', rules.updateAlertStatusRules, validate, controller.updateStatus);

module.exports = router;
