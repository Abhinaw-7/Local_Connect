const express = require('express');
const router = express.Router();
const {
  registerUser,
  loginUser,
  getUserProfile,
  updateUserProfile,
  getAllCommunityUsers,
  getUserById,
  checkUsernameAvailability,
} = require('../controllers/authController');
const { protect } = require('../middlewares/authMiddleware');
const { createRateLimiter } = require('../middlewares/rateLimitMiddleware');
const {
  validateObjectId,
  validateRegisterBody,
  validateLoginBody,
} = require('../middlewares/validateMiddleware');

const authLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 25,
  prefix: 'auth',
  message: 'Too many authentication attempts. Please wait a few minutes and try again.',
});

router.post('/register', authLimiter, validateRegisterBody, registerUser);
router.post('/login', authLimiter, validateLoginBody, loginUser);
router.get('/check-username/:username', checkUsernameAvailability);
router.route('/me').get(protect, getUserProfile);
router.route('/profile').put(protect, updateUserProfile);
router.route('/users').get(protect, getAllCommunityUsers);
router.route('/users/:id').get(protect, validateObjectId('id'), getUserById);

module.exports = router;
