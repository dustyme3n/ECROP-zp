const express = require('express');
const { body } = require('express-validator');
const categoryController = require('../controllers/categoryController');
const { protect, restrictTo } = require('../middleware/auth');
const { validateRequest } = require('../middleware/validate');

const router = express.Router();

router.get('/', categoryController.getCategories);

router.post(
  '/',
  protect,
  restrictTo('admin'),
  [body('name').trim().isLength({ min: 2, max: 60 }).withMessage('Category name must be 2 to 60 characters.')],
  validateRequest,
  categoryController.createCategory
);

router.put(
  '/:id',
  protect,
  restrictTo('admin'),
  [body('name').optional().trim().isLength({ min: 2, max: 60 }).withMessage('Category name must be 2 to 60 characters.')],
  validateRequest,
  categoryController.updateCategory
);

router.delete('/:id', protect, restrictTo('admin'), categoryController.deleteCategory);

module.exports = router;
