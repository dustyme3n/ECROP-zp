const User = require('../models/User');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { verifyToken } = require('../utils/jwt');

function extractToken(req) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  if (req.cookies && req.cookies.ecrop_token) {
    return req.cookies.ecrop_token;
  }
  return null;
}

/**
 * Verifies JWT from Authorization Bearer header or HTTP-only cookie.
 */
const protect = asyncHandler(async (req, res, next) => {
  const token = extractToken(req);
  if (!token) {
    throw new AppError('Authentication required. Please log in.', 401);
  }

  const decoded = verifyToken(token);
  const currentUser = await User.findById(decoded.id);

  if (!currentUser || !currentUser.isActive) {
    throw new AppError('Your account is no longer active. Please log in again.', 401);
  }

  if (currentUser.changedPasswordAfter(decoded.iat)) {
    throw new AppError('Password was recently changed. Please log in again.', 401);
  }

  req.user = currentUser;
  next();
});

/**
 * Restricts route access to specified user roles.
 */
function restrictTo(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return next(new AppError('You do not have permission to perform this action.', 403));
    }
    return next();
  };
}

module.exports = {
  protect,
  restrictTo
};
