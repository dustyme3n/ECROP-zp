const express = require('express');
const { body } = require('express-validator');
const paymentController = require('../controllers/paymentController');
const { protect } = require('../middleware/auth');
const { validateRequest } = require('../middleware/validate');

const router = express.Router();

router.get('/config', paymentController.getPaymentConfig);

router.use(protect);

router.get('/my', paymentController.getMyPayments);
router.get('/order/:orderId', paymentController.getOrderPaymentStatus);

router.post(
  '/cod/confirm',
  [body('orderId').notEmpty().withMessage('orderId is required.')],
  validateRequest,
  paymentController.confirmCodPayment
);

router.post(
  '/khalti/initiate',
  [body('orderId').notEmpty().withMessage('orderId is required.')],
  validateRequest,
  paymentController.initiateKhaltiPayment
);

router.post(
  '/khalti/verify',
  [
    body('pidx').notEmpty().withMessage('pidx is required.'),
    body('orderId').notEmpty().withMessage('orderId is required.')
  ],
  validateRequest,
  paymentController.verifyKhaltiPayment
);

router.post(
  '/stripe/create-intent',
  [body('orderId').notEmpty().withMessage('orderId is required.')],
  validateRequest,
  paymentController.createStripePaymentIntent
);

router.post(
  '/stripe/verify',
  [
    body('paymentIntentId').notEmpty().withMessage('paymentIntentId is required.'),
    body('orderId').notEmpty().withMessage('orderId is required.')
  ],
  validateRequest,
  paymentController.verifyStripePayment
);

module.exports = router;
