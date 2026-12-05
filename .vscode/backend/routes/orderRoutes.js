const express = require('express');
const { body } = require('express-validator');
const orderController = require('../controllers/orderController');
const { protect, restrictTo } = require('../middleware/auth');
const { validateRequest } = require('../middleware/validate');

const router = express.Router();

router.use(protect);

router.post(
  '/',
  [
    body('fullName').trim().notEmpty().withMessage('Full name is required.'),
    body('address').trim().notEmpty().withMessage('Delivery address is required.'),
    body('paymentMethod').optional().isIn(['cod', 'khalti', 'card']).withMessage('Invalid payment method.')
  ],
  validateRequest,
  orderController.placeOrder
);

router.get('/my-orders', orderController.getMyOrders);
router.get('/seller-orders', restrictTo('seller', 'admin'), orderController.getSellerOrders);
router.get('/track/:orderNumber', orderController.trackOrder);
router.get('/:id', orderController.getOrderById);

router.patch('/:id/cancel', orderController.cancelOrder);

router.patch(
  '/:id/seller-decision',
  restrictTo('seller', 'admin'),
  [
    body('decision').isIn(['accept', 'reject']).withMessage('Decision must be accept or reject.')
  ],
  validateRequest,
  orderController.sellerDecision
);

router.patch(
  '/:id/status',
  restrictTo('seller', 'admin'),
  [body('orderStatus').notEmpty().withMessage('orderStatus is required.')],
  validateRequest,
  orderController.updateOrderStatus
);

module.exports = router;
