const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { AppError } = require('./errorMiddleware');

const protect = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next(new AppError('Not authorized, no token provided.', 401, 'UNAUTHORIZED'));
  }

  try {
    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    req.user = await User.findById(decoded.id).select('-password');

    if (!req.user) {
      return next(new AppError('Account not found. Please sign in again.', 401, 'UNAUTHORIZED'));
    }

    if (req.user.status === 'banned') {
      return res.status(403).json({
        success: false,
        statusCode: 403,
        code: 'ACCOUNT_BANNED',
        message: 'Your account has been banned from LocalConnect.',
        banned: true,
      });
    }

    next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
      return next(
        new AppError('Session expired or invalid token. Please sign in again.', 401, 'UNAUTHORIZED')
      );
    }
    return next(error);
  }
};

const admin = (req, res, next) => {
  if (req.user && req.user.role === 'admin') {
    return next();
  }
  return next(new AppError('Not authorized as an admin.', 403, 'FORBIDDEN'));
};

module.exports = { protect, admin };
