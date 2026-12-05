const User = require('../models/User');
const BuyerRequest = require('../models/BuyerRequest');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { sendAuthResponse } = require('../utils/jwt');

exports.getProfile = asyncHandler(async (req, res) => {
  res.status(200).json({
    success: true,
    data: {
      user: req.user.toSafeJSON()
    }
  });
});

exports.updateProfile = asyncHandler(async (req, res) => {
  const allowedFields = ['name', 'phone', 'address', 'location'];
  const updates = {};
  for (const field of allowedFields) {
    if (req.body[field] !== undefined) {
      updates[field] = String(req.body[field]).trim();
    }
  }

  // Allow switching between buyer ('customer') and 'seller' roles from role.html, never 'admin'.
  if (req.body.role && ['customer', 'seller'].includes(req.body.role) && req.user.role !== 'admin') {
    updates.role = req.body.role;
  }

  const user = await User.findByIdAndUpdate(req.user._id, updates, {
    new: true,
    runValidators: true
  });

  if (!user) {
    throw new AppError('User not found.', 404);
  }

  res.status(200).json({
    success: true,
    message: 'Profile updated successfully.',
    data: {
      user: user.toSafeJSON()
    }
  });
});

exports.changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  const user = await User.findById(req.user._id).select('+password');
  if (!user || !(await user.comparePassword(currentPassword))) {
    throw new AppError('Current password is incorrect.', 401);
  }

  user.password = newPassword;
  await user.save();

  sendAuthResponse(res, user, 200, 'Password changed successfully.');
});

exports.getBuyerRequests = asyncHandler(async (req, res) => {
  const requests = await BuyerRequest.find({ status: { $in: ['open', 'accepted'] } })
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();

  res.status(200).json({
    success: true,
    data: {
      requests
    }
  });
});

exports.createBuyerRequest = asyncHandler(async (req, res) => {
  const { cropWanted, quantityKg, contact, address, buyerName } = req.body;

  const buyerRequest = await BuyerRequest.create({
    buyer: req.user._id,
    buyerName: buyerName || req.user.name,
    cropWanted,
    quantityKg: Number(quantityKg),
    contact: contact || req.user.phone || 'N/A',
    address: address || req.user.address || req.user.location || 'Kathmandu'
  });

  res.status(201).json({
    success: true,
    message: 'Crop request posted successfully.',
    data: {
      request: buyerRequest
    }
  });
});
