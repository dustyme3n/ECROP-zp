const crypto = require('crypto');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { sendAuthResponse } = require('../utils/jwt');
const { sendEmail } = require('../utils/email');

exports.register = asyncHandler(async (req, res) => {
  const { name, email, password, phone, address, location, role } = req.body;

  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) {
    throw new AppError('An account with this email already exists.', 409);
  }

  // Public registration can only create customer or seller accounts; admin is strictly server-assigned.
  const safeRole = role === 'seller' ? 'seller' : 'customer';

  const user = await User.create({
    name,
    email,
    password,
    phone: phone || '',
    address: address || '',
    location: location || '',
    role: safeRole
  });

  sendAuthResponse(res, user, 201, 'Account registered successfully.');
});

exports.login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email: email.toLowerCase() }).select('+password');
  if (!user || !(await user.comparePassword(password))) {
    throw new AppError('Invalid email or password.', 401);
  }

  if (!user.isActive) {
    throw new AppError('Your account has been deactivated. Contact support.', 403);
  }

  sendAuthResponse(res, user, 200, 'Logged in successfully.');
});

exports.logout = asyncHandler(async (req, res) => {
  res.cookie('ecrop_token', '', {
    expires: new Date(Date.now() + 1000),
    httpOnly: true,
    sameSite: 'lax'
  });

  res.status(200).json({
    success: true,
    message: 'Logged out successfully.'
  });
});

exports.getMe = asyncHandler(async (req, res) => {
  res.status(200).json({
    success: true,
    data: {
      user: req.user.toSafeJSON()
    }
  });
});

exports.forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.body;
  const user = await User.findOne({ email: email.toLowerCase() });

  // Always return generic success message to avoid email enumeration.
  if (!user) {
    return res.status(200).json({
      success: true,
      message: 'If an account matches that email, password reset instructions have been sent.'
    });
  }

  const resetToken = user.createPasswordResetToken();
  await user.save({ validateBeforeSave: false });

  const frontendBase = process.env.FRONTEND_URL || `${req.protocol}://${req.get('host')}`;
  const resetUrl = `${frontendBase}/reset-password.html?token=${resetToken}`;

  const delivery = await sendEmail({
    to: user.email,
    subject: 'ECROP.zp Password Reset Request',
    text: `Reset your ECROP.zp password using this link (valid for 15 minutes): ${resetUrl}`,
    html: `<p>Reset your <strong>ECROP.zp</strong> password using the link below (valid for 15 minutes):</p><p><a href="${resetUrl}">${resetUrl}</a></p>`
  });

  const responsePayload = {
    success: true,
    message: 'If an account matches that email, password reset instructions have been sent.'
  };

  if (process.env.NODE_ENV !== 'production' && !delivery.delivered) {
    responsePayload.devResetToken = resetToken;
    responsePayload.devResetUrl = resetUrl;
  }

  return res.status(200).json(responsePayload);
});

exports.resetPassword = asyncHandler(async (req, res) => {
  const rawToken = req.params.token;
  const hashedToken = crypto.createHash('sha256').update(rawToken).digest('hex');

  const user = await User.findOne({
    passwordResetToken: hashedToken,
    passwordResetExpires: { $gt: new Date() }
  }).select('+passwordResetToken +passwordResetExpires');

  if (!user) {
    throw new AppError('Reset token is invalid or has expired.', 400);
  }

  user.password = req.body.password;
  user.passwordResetToken = undefined;
  user.passwordResetExpires = undefined;
  await user.save();

  sendAuthResponse(res, user, 200, 'Password reset successfully.');
});
