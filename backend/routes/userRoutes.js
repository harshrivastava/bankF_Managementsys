const router = require('express').Router();
const controller = require('../controllers/userController');
const { authenticate } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { validate } = require('../middleware/validate');
const rules = require('../validators/userValidators');

// Every route in this file is ADMIN-only, enforced on the server.
router.use(authenticate, authorize('ADMIN'));

router.get('/', rules.listUsersRules, validate, controller.list);
router.put('/:id/status', rules.updateUserStatusRules, validate, controller.updateStatus);
router.put('/:id/role', rules.updateUserRoleRules, validate, controller.updateRole);

module.exports = router;
