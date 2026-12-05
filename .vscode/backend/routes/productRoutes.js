const express = require('express');
const { body } = require('express-validator');
const productController = require('../controllers/productController');
const { protect, restrictTo } = require('../middleware/auth');
const { validateRequest } = require('../middleware/validate');
const { upload } = require('../middleware/upload');

const router = express.Router();

router.get('/', productController.getProducts);
router.get('/featured', productController.getFeaturedProducts);
router.get('/:id', productController.getProductById);
router.get('/:id/reviews', productController.getProductReviews);

router.post(
  '/',
  protect,
  restrictTo('admin', 'seller'),
  upload.single('image'),
  [
    body('name').trim().isLength({ min: 2, max: 100 }).withMessage('Product name must be 2 to 100 characters.'),
    body('category').notEmpty().withMessage('Category is required.'),
    body('price').isFloat({ min: 1 }).withMessage('Price must be at least 1 Rs/kg.'),
    body('location').trim().notEmpty().withMessage('Location is required.'),
    body('stockKg').optional().isFloat({ min: 0 }).withMessage('Stock cannot be negative.')
  ],
  validateRequest,
  productController.createProduct
);

router.put(
  '/:id',
  protect,
  restrictTo('admin', 'seller'),
  upload.single('image'),
  [
    body('price').optional().isFloat({ min: 1 }).withMessage('Price must be at least 1 Rs/kg.'),
    body('stockKg').optional().isFloat({ min: 0 }).withMessage('Stock cannot be negative.')
  ],
  validateRequest,
  productController.updateProduct
);

router.delete('/:id', protect, restrictTo('admin', 'seller'), productController.deleteProduct);

router.post(
  '/:id/reviews',
  protect,
  [
    body('rating').isInt({ min: 1, max: 5 }).withMessage('Rating must be between 1 and 5.'),
    body('comment').optional().trim().isLength({ max: 500 }).withMessage('Comment cannot exceed 500 characters.')
  ],
  validateRequest,
  productController.upsertReview
);

module.exports = router;
