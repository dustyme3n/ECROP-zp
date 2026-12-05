const express = require('express');
const { body } = require('express-validator');
const userController = require('../controllers/userController');
const { protect } = require('../middleware/auth');
const { validateRequest } = require('../middleware/validate');

const router = express.Router();

router.get('/buyer-requests', userController.getBuyerRequests);

router.use(protect);

router.get('/profile', userController.getProfile);

router.put(
  '/profile',
  [
    body('name').optional().trim().isLength({ min: 2, max: 80 }).withMessage('Name must be 2 to 80 characters.'),
    body('phone').optional().trim().isLength({ max: 30 }).withMessage('Phone number is too long.'),
    body('address').optional().trim().isLength({ max: 300 }).withMessage('Address is too long.'),
    body('location').optional().trim().isLength({ max: 120 }).withMessage('Location is too long.'),
    body('role').optional().isIn(['customer', 'seller']).withMessage('Role must be customer or seller.')
  ],
  validateRequest,
  userController.updateProfile
);

router.put(
  '/change-password',
  [
    body('currentPassword').notEmpty().withMessage('Current password is required.'),
    body('newPassword').isLength({ min: 6 }).withMessage('New password must be at least 6 characters.')
  ],
  validateRequest,
  userController.changePassword
);

router.post(
  '/buyer-requests',
  [
    body('cropWanted').trim().notEmpty().withMessage('Crop wanted is required.'),
    body('quantityKg').isFloat({ min: 1 }).withMessage('Quantity must be at least 1 kg.')
  ],
  validateRequest,
  userController.createBuyerRequest
);

module.exports = router;
