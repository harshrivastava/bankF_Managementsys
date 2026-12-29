const router = require('express').Router();
const controller = require('../controllers/transactionController');
const { authenticate } = require('../middleware/authMiddleware');
const { validate } = require('../middleware/validate');
const rules = require('../validators/transactionValidators');

router.use(authenticate);

router.get('/', rules.listTransactionsRules, validate, controller.list);
router.get('/:id', rules.transactionIdRule, validate, controller.getById);
router.post('/', rules.createTransactionRules, validate, controller.create);

module.exports = router;
