const express = require('express');
const { body } = require('express-validator');
const cartController = require('../controllers/cartController');
const { protect } = require('../middleware/auth');
const { validateRequest } = require('../middleware/validate');

const router = express.Router();

router.use(protect);

router.get('/', cartController.getCart);

router.post(
  '/items',
  [
    body('productId').notEmpty().withMessage('productId is required.'),
    body('quantity').optional().isInt({ min: 1 }).withMessage('Quantity must be at least 1.')
  ],
  validateRequest,
  cartController.addToCart
);

router.put(
  '/bulk',
  [body('items').isArray().withMessage('items array is required.')],
  validateRequest,
  cartController.bulkSyncCart
);

router.put(
  '/items/:productId',
  [body('quantity').isInt({ min: 0 }).withMessage('Quantity must be 0 or greater.')],
  validateRequest,
  cartController.updateCartItem
);

router.delete('/items/:productId', cartController.removeCartItem);
router.delete('/', cartController.clearCart);

module.exports = router;
