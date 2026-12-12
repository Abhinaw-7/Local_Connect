const mongoose = require('mongoose');
const { AppError } = require('./errorMiddleware');

const requireDbConnection = (req, res, next) => {
  if (mongoose.connection.readyState !== 1) {
    return next(
      new AppError(
        'Service temporarily unavailable. Please try again in a moment.',
        503,
        'DB_UNAVAILABLE'
      )
    );
  }
  next();
};

const validateObjectId = (...paramNames) => {
  return (req, res, next) => {
    for (const name of paramNames) {
      const value = req.params?.[name];
      if (value && !mongoose.Types.ObjectId.isValid(value)) {
        return next(new AppError(`Invalid ${name} parameter.`, 400, 'INVALID_ID'));
      }
    }
    next();
  };
};

const isNonEmptyString = (val) => typeof val === 'string' && val.trim().length > 0;

const validateRegisterBody = (req, res, next) => {
  const { name, email, username, password } = req.body || {};
  if (!isNonEmptyString(name) || !isNonEmptyString(email) || !isNonEmptyString(username)) {
    return next(new AppError('Name, email, and username are required.', 400, 'VALIDATION_ERROR'));
  }
  if (!isNonEmptyString(password) || password.length < 6) {
    return next(
      new AppError('Password must be at least 6 characters long.', 400, 'VALIDATION_ERROR')
    );
  }
  next();
};

const validateLoginBody = (req, res, next) => {
  const { email, password } = req.body || {};
  if (!isNonEmptyString(email) || !isNonEmptyString(password)) {
    return next(new AppError('Email and password are required.', 400, 'VALIDATION_ERROR'));
  }
  next();
};

const validatePostBody = (req, res, next) => {
  const { content, images, poll } = req.body || {};
  const hasContent = isNonEmptyString(content);
  const hasImages = Array.isArray(images) && images.length > 0;
  const hasPoll = poll && Array.isArray(poll.options) && poll.options.length >= 2;
  if (!hasContent && !hasImages && !hasPoll) {
    return next(new AppError('Post content cannot be empty.', 400, 'VALIDATION_ERROR'));
  }
  next();
};

const validateMarketplaceBody = (req, res, next) => {
  const { title, description, price, category } = req.body || {};
  if (!isNonEmptyString(title) || !isNonEmptyString(description) || !isNonEmptyString(category)) {
    return next(
      new AppError('Title, description, and category are required.', 400, 'VALIDATION_ERROR')
    );
  }
  const numericPrice = Number(price);
  if (price === '' || price === undefined || Number.isNaN(numericPrice) || numericPrice < 0) {
    return next(new AppError('Price must be a valid non-negative number.', 400, 'VALIDATION_ERROR'));
  }
  next();
};

module.exports = {
  requireDbConnection,
  validateObjectId,
  validateRegisterBody,
  validateLoginBody,
  validatePostBody,
  validateMarketplaceBody,
};
