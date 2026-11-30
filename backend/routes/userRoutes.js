const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const errorHandler = require('../middleware/errorHandler');
const { ROLES, verifyToken, requireRole } = require('../middleware/auth');

const adminOrStaff = requireRole(ROLES.ADMIN, ROLES.STAFF);
const adminOnly = requireRole(ROLES.ADMIN);

router.use(verifyToken);

// Tài khoản của chính mình (khai báo trước /:id để "me" không bị hiểu là một id)
router.put('/me', userController.updateMe);
router.put('/me/password', userController.changeMyPassword);

// Admin và Lễ tân (Lễ tân chỉ thao tác với tài khoản khách hàng, kiểm tra trong controller)
router.get('/', adminOrStaff, userController.getUsers);
router.post('/', adminOrStaff, userController.createUser);
router.get('/:id', adminOrStaff, userController.getUserById);
router.put('/:id', adminOrStaff, userController.updateUser);
router.patch('/:id/status', adminOrStaff, userController.updateStatus);
router.patch('/:id/lock', adminOrStaff, userController.lockUser);
router.patch('/:id/unlock', adminOrStaff, userController.unlockUser);
router.patch('/:id/password', adminOrStaff, userController.resetPassword);

// Chỉ Admin
router.patch('/:id/role', adminOnly, userController.updateRole);
router.delete('/:id', adminOnly, userController.deleteUser);

// Đặt cuối cùng: bắt mọi lỗi ném ra từ các route phía trên
router.use(errorHandler);

module.exports = router;
