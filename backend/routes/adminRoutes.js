const express = require('express');
const router = express.Router();
const {
  toggleBanUser,
  getAllUsers,
  getReportedPosts,
  dismissPostReports,
} = require('../controllers/adminController');
const { protect, admin } = require('../middlewares/authMiddleware');
const { validateObjectId } = require('../middlewares/validateMiddleware');

router.route('/users')
  .get(protect, admin, getAllUsers);

router.route('/users/:id/ban')
  .put(protect, admin, validateObjectId('id'), toggleBanUser);

router.get('/reports', protect, admin, getReportedPosts);
router.put('/reports/:id/dismiss', protect, admin, validateObjectId('id'), dismissPostReports);

module.exports = router;
