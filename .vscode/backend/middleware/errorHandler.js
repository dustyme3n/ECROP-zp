const AppError = require('../utils/AppError');

function normalizeError(err) {
  if (err.name === 'CastError') {
    return new AppError(`Invalid ${err.path}: ${err.value}`, 400);
  }
  if (err.code === 11000) {
    const field = Object.keys(err.keyValue || {})[0] || 'field';
    return new AppError(`A record with that ${field} already exists.`, 409);
  }
  if (err.name === 'ValidationError') {
    const messages = Object.values(err.errors || {}).map((e) => e.message);
    return new AppError(messages[0] || 'Validation failed.', 400);
  }
  if (err.name === 'JsonWebTokenError') {
    return new AppError('Invalid authentication token. Please log in again.', 401);
  }
  if (err.name === 'TokenExpiredError') {
    return new AppError('Your session has expired. Please log in again.', 401);
  }
  if (err.name === 'MulterError') {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return new AppError('Image file size must be 5MB or less.', 400);
    }
    return new AppError(err.message || 'File upload failed.', 400);
  }
  return err;
}

function errorHandler(err, req, res, next) {
  const normalized = normalizeError(err);
  const statusCode = normalized.statusCode || 500;
  const isProd = process.env.NODE_ENV === 'production';

  const payload = {
    success: false,
    message:
      statusCode >= 500 && isProd
        ? 'An unexpected server error occurred. Please try again later.'
        : normalized.message || 'Request failed.'
  };

  if (!isProd && statusCode >= 500) {
    console.error('Server Error:', err);
  }

  res.status(statusCode).json(payload);
}

function notFoundHandler(req, res, next) {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404));
}

module.exports = {
  errorHandler,
  notFoundHandler
};
