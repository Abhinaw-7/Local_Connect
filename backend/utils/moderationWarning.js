const User = require('../models/User');
const Notification = require('../models/Notification');

const buildWarningMessage = ({ kind, preview, reports }) => {
  const itemLabel = kind === 'item' ? 'marketplace listing' : 'post';
  const snippet = (preview || '').trim().replace(/\s+/g, ' ').slice(0, 70);
  const quotedSnippet = snippet ? ` ("${snippet}${preview && preview.trim().length > 70 ? '...' : ''}")` : '';
  const reasons = Array.from(
    new Set((reports || []).map((r) => (r?.reason || '').trim()).filter(Boolean))
  );
  const reasonPart = reasons.length > 0 ? ` Reason: ${reasons.join(', ')}.` : '';

  return `Your ${itemLabel}${quotedSnippet} was removed by an admin.${reasonPart} This is an official moderation warning — please follow community guidelines.`;
};

/**
 * Persists a warning notification, increments user warningsCount, and emits a live socket warning
 * when an admin deletes another user's post or marketplace listing.
 */
const issueAdminRemovalWarning = async ({
  app,
  recipientId,
  adminId,
  entityId,
  kind = 'post',
  preview = '',
  reports = [],
}) => {
  if (!recipientId || !adminId || recipientId.toString() === adminId.toString()) {
    return null;
  }

  const message = buildWarningMessage({ kind, preview, reports });
  const now = new Date();

  const updatedUser = await User.findByIdAndUpdate(
    recipientId,
    {
      $inc: { warningsCount: 1 },
      $set: { lastWarning: { message, createdAt: now } },
    },
    { new: true }
  ).select('warningsCount lastWarning');

  const notification = await Notification.create({
    recipient: recipientId,
    sender: adminId,
    type: 'warning',
    message,
    entityId,
  });

  const io = app?.get('io');
  if (io) {
    io.to(recipientId.toString()).emit('admin_warning', {
      _id: notification._id,
      type: 'warning',
      kind,
      message,
      warningsCount: updatedUser?.warningsCount ?? 1,
      createdAt: now.toISOString(),
    });
  }

  return notification;
};

module.exports = { issueAdminRemovalWarning };
