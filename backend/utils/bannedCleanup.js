const User = require('../models/User');
const Post = require('../models/Post');
const MarketplaceItem = require('../models/MarketplaceItem');
const Message = require('../models/Message');
const Notification = require('../models/Notification');

const BAN_RETENTION_MS = 7 * 24 * 60 * 60 * 1000; // 7 days (1 week)

const deleteUserDataPermanently = async (userId) => {
  const [userPosts, userItems] = await Promise.all([
    Post.find({ author: userId }).select('_id'),
    MarketplaceItem.find({ seller: userId }).select('_id'),
  ]);

  const postIds = userPosts.map((p) => p._id);
  const itemIds = userItems.map((i) => i._id);

  const userPullQuery = { blockedUsers: userId };
  if (postIds.length > 0) userPullQuery.savedPosts = { $in: postIds };
  if (itemIds.length > 0) userPullQuery.savedItems = { $in: itemIds };

  await Promise.all([
    Post.deleteMany({ author: userId }),
    MarketplaceItem.deleteMany({ seller: userId }),
    Post.updateMany(
      {},
      {
        $pull: {
          likes: userId,
          comments: { user: userId },
          reports: { user: userId },
          'poll.options.$[].votes': userId,
        },
      }
    ),
    MarketplaceItem.updateMany({}, { $pull: { reports: { user: userId } } }),
    Message.deleteMany({ $or: [{ sender: userId }, { receiver: userId }] }),
    Notification.deleteMany({ $or: [{ recipient: userId }, { sender: userId }] }),
    User.updateMany({}, { $pull: userPullQuery }),
  ]);

  await User.deleteOne({ _id: userId });
};

/**
 * Finds banned non-admin users whose ban is at least 1 week old and deletes all of their data.
 */
const purgeExpiredBannedUsers = async () => {
  try {
    const cutoff = new Date(Date.now() - BAN_RETENTION_MS);
    const expiredUsers = await User.find({
      role: { $ne: 'admin' },
      status: 'banned',
      $or: [
        { bannedAt: { $lte: cutoff } },
        { bannedAt: null, updatedAt: { $lte: cutoff } },
      ],
    }).select('_id');

    for (const u of expiredUsers) {
      await deleteUserDataPermanently(u._id);
      console.log(`Auto-deleted all data for banned user ${u._id} (banned > 7 days)`);
    }

    return expiredUsers.length;
  } catch (err) {
    console.error('Error purging expired banned users:', err);
    return 0;
  }
};

const startBannedUserCleanupScheduler = () => {
  const initialTimer = setTimeout(() => {
    purgeExpiredBannedUsers();
  }, 5000);
  if (typeof initialTimer.unref === 'function') initialTimer.unref();

  const interval = setInterval(() => {
    purgeExpiredBannedUsers();
  }, 60 * 60 * 1000);
  if (typeof interval.unref === 'function') interval.unref();

  return interval;
};

module.exports = {
  BAN_RETENTION_MS,
  deleteUserDataPermanently,
  purgeExpiredBannedUsers,
  startBannedUserCleanupScheduler,
};
