const express = require('express');
const router = express.Router();
const reportController = require('../controllers/reportController');
const { verifyToken, requireRole } = require('../middleware/auth');

router.use(verifyToken, requireRole('Admin'));

// Filters: month/year, from/to, or quarter/year.
router.get('/monthly', reportController.monthlyReport);

module.exports = router;
