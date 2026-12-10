const User = require('../models/User');
const Post = require('../models/Post');
const MarketplaceItem = require('../models/MarketplaceItem');

// @desc    Ban or Unban User
// @route   PUT /api/admin/users/:id/ban
// @access  Private/Admin
const toggleBanUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    if (user.role === 'admin') {
      return res.status(400).json({ message: 'Cannot ban an admin' });
    }

    user.status = user.status === 'active' ? 'banned' : 'active';
    user.bannedAt = user.status === 'banned' ? new Date() : null;
    await user.save();

    if (user.status === 'banned') {
      const targetId = user._id.toString();
      const io = req.app.get('io');
      const onlineUsers = req.app.get('onlineUsers');

      if (onlineUsers?.has(targetId)) {
        onlineUsers.delete(targetId);
        io?.emit('online_users', Array.from(onlineUsers.keys()));
      }

      if (io) {
        io.to(targetId).emit('account_banned', {
          message: 'Your account has been banned from LocalConnect.',
        });
        setTimeout(() => {
          io.in(targetId).disconnectSockets(true);
        }, 250);
      }
    }

    const safeUser = user.toObject();
    delete safeUser.password;

    res.json({ message: `User status changed to ${user.status}`, user: safeUser });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get All Users (for moderation)
// @route   GET /api/admin/users
// @access  Private/Admin
const getAllUsers = async (req, res) => {
  try {
    const users = await User.find({}).select('-password').sort({ createdAt: -1 });
    res.json(users);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get Reported Posts & Listings
// @route   GET /api/admin/reports
// @access  Private/Admin
const getReportedPosts = async (req, res) => {
  try {
    const [posts, items] = await Promise.all([
      Post.find({ 'reports.0': { $exists: true } })
        .populate('author', 'name username profilePhoto email status warningsCount')
        .populate('reports.user', 'name username')
        .sort({ createdAt: -1 }),
      MarketplaceItem.find({ 'reports.0': { $exists: true } })
        .populate('seller', 'name username profilePhoto email status warningsCount')
        .populate('reports.user', 'name username')
        .sort({ createdAt: -1 }),
    ]);

    res.json({ posts, items });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Dismiss reports on a post or listing
// @route   PUT /api/admin/reports/:id/dismiss
// @access  Private/Admin
const dismissPostReports = async (req, res) => {
  try {
    const type = req.query.type || 'post';
    if (type === 'item') {
      const item = await MarketplaceItem.findById(req.params.id);
      if (!item) return res.status(404).json({ message: 'Listing not found' });
      item.reports = [];
      await item.save();
      return res.json({ message: 'Reports dismissed', id: item._id });
    }

    const post = await Post.findById(req.params.id);
    if (!post) {
      return res.status(404).json({ message: 'Post not found' });
    }

    post.reports = [];
    await post.save();
    res.json({ message: 'Reports dismissed', id: post._id });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  toggleBanUser,
  getAllUsers,
  getReportedPosts,
  dismissPostReports,
};
