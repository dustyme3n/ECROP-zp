const express = require('express');
const adminController = require('../controllers/adminController');
const { protect, restrictTo } = require('../middleware/auth');

const router = express.Router();

router.use(protect, restrictTo('admin'));

router.get('/stats', adminController.getDashboardStats);
router.get('/users', adminController.getAllUsers);
router.patch('/users/:id', adminController.updateUserByAdmin);
router.get('/orders', adminController.getAllOrders);
router.get('/payments', adminController.getAllPayments);

module.exports = router;
