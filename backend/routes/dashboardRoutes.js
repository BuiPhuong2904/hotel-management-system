const express = require('express');
const router = express.Router();
const reportController = require('../controllers/reportController');
const { verifyToken, requireRole } = require('../middleware/auth');

router.use(verifyToken, requireRole('Admin'));

router.get('/overview', reportController.overview);
router.get('/revenue', reportController.revenueByYear);
router.get('/revenue/last-7-days', reportController.revenueLastSevenDays);
router.get('/room-type-revenue', reportController.roomTypeRevenue);
router.get('/top-services', reportController.topServices);

module.exports = router;