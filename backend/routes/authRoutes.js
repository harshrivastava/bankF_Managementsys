const router = require('express').Router();
const controller = require('../controllers/authController');
const { authenticate } = require('../middleware/authMiddleware');
const { validate } = require('../middleware/validate');
const rules = require('../validators/authValidators');

router.post('/register', rules.registerRules, validate, controller.register);
router.post('/login', rules.loginRules, validate, controller.login);
router.get('/me', authenticate, controller.me);
router.post('/logout', authenticate, controller.logout);
router.put('/profile', authenticate, rules.updateProfileRules, validate, controller.updateProfile);
router.put(
  '/change-password',
  authenticate,
  rules.changePasswordRules,
  validate,
  controller.changePassword
);

module.exports = router;
