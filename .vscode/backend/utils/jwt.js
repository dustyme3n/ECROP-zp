const jwt = require('jsonwebtoken');

function getJwtSecret() {
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET environment variable is not configured.');
  }
  return process.env.JWT_SECRET;
}

function signToken(userId, role) {
  return jwt.sign({ id: userId, role }, getJwtSecret(), {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d'
  });
}

function verifyToken(token) {
  return jwt.verify(token, getJwtSecret());
}

function getCookieOptions() {
  const days = Number(process.env.JWT_COOKIE_EXPIRES_IN) || 7;
  return {
    expires: new Date(Date.now() + days * 24 * 60 * 60 * 1000),
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production'
  };
}

function sendAuthResponse(res, user, statusCode = 200, message = 'Success') {
  const token = signToken(user._id, user.role);
  res.cookie('ecrop_token', token, getCookieOptions());

  res.status(statusCode).json({
    success: true,
    message,
    token,
    data: {
      user: user.toSafeJSON()
    }
  });
}

module.exports = {
  signToken,
  verifyToken,
  sendAuthResponse
};
