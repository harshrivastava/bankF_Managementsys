const router = require('express').Router();
const controller = require('../controllers/accountController');
const { authenticate } = require('../middleware/authMiddleware');
const { validate } = require('../middleware/validate');
const rules = require('../validators/accountValidators');

router.use(authenticate);

router.get('/', rules.listAccountsRules, validate, controller.list);
router.get('/:id', rules.accountIdRule, validate, controller.getById);
router.get('/:id/transactions', rules.accountIdRule, validate, controller.getTransactions);
router.post('/', rules.createAccountRules, validate, controller.create);
router.put('/:id', rules.accountIdRule, rules.updateAccountRules, validate, controller.update);

module.exports = router;
