const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const errorHandler = require('../middleware/errorHandler');
const { verifyToken } = require('../middleware/auth');

// Đăng ký / đăng nhập / đăng xuất
router.post('/register', authController.register);
router.post('/login', authController.login);
router.post('/logout', verifyToken, authController.logout);
router.get('/me', verifyToken, authController.getMe);

// Quên mật khẩu: gửi OTP + link → xác thực OTP → đặt mật khẩu mới
router.post('/forgot-password', authController.forgotPassword);
router.post('/verify-otp', authController.verifyOtp);
router.post('/reset-password/verify', authController.verifyResetToken);
router.post('/reset-password', authController.resetPassword);

router.use(errorHandler);

module.exports = router;
