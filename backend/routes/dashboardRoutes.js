const router = require('express').Router();
const controller = require('../controllers/dashboardController');
const { authenticate } = require('../middleware/authMiddleware');

router.use(authenticate);

router.get('/stats', controller.stats);
router.get('/recent-transactions', controller.recentTransactions);
router.get('/recent-alerts', controller.recentAlerts);
router.get('/notifications', controller.notifications);

module.exports = router;
