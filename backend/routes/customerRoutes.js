const router = require('express').Router();
const controller = require('../controllers/customerController');
const { authenticate } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { validate } = require('../middleware/validate');
const rules = require('../validators/customerValidators');

router.use(authenticate);

router.get('/', rules.listCustomersRules, validate, controller.list);
router.get('/:id', rules.customerIdRule, validate, controller.getById);
router.post('/', rules.createCustomerRules, validate, controller.create);
router.put('/:id', rules.customerIdRule, rules.updateCustomerRules, validate, controller.update);
// Deleting a customer is restricted to administrators; customers with accounts are never deleted.
router.delete('/:id', authorize('ADMIN'), rules.customerIdRule, validate, controller.remove);

module.exports = router;
