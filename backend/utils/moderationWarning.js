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
      recipientId: recipientId.toString(),
      type: 'warning',
      kind,
      message,
      warningsCount: updatedUser?.warningsCount ?? 1,
      createdAt: now.toISOString(),
    });
  }

  return notification;
};

/**
 * Sends a private report alert notification & live Socket.io event strictly to the owner
 * whose post or marketplace listing was reported (never broadcast to other users).
 */
const issueReportAlert = async ({
  app,
  recipientId,
  reporterId,
  entityId,
  kind = 'post',
  preview = '',
  reason = '',
}) => {
  if (!recipientId || !reporterId || recipientId.toString() === reporterId.toString()) {
    return null;
  }

  const itemLabel = kind === 'item' ? 'marketplace listing' : 'post';
  const snippet = (preview || '').trim().replace(/\s+/g, ' ').slice(0, 70);
  const quotedSnippet = snippet
    ? ` ("${snippet}${preview && preview.trim().length > 70 ? '...' : ''}")`
    : '';
  const cleanReason = (reason || '').trim();
  const reasonPart = cleanReason ? ` Reason: ${cleanReason}.` : '';
  const message = `Your ${itemLabel}${quotedSnippet} has been reported for moderation review.${reasonPart}`;

  const notification = await Notification.create({
    recipient: recipientId,
    sender: null,
    type: 'report',
    message,
    entityId,
  });

  const io = app?.get('io');
  if (io) {
    io.to(recipientId.toString()).emit('report_alert', {
      _id: notification._id,
      recipientId: recipientId.toString(),
      type: 'report',
      kind,
      message,
      createdAt: notification.createdAt ? notification.createdAt.toISOString() : new Date().toISOString(),
    });
  }

  return notification;
};

module.exports = { issueAdminRemovalWarning, issueReportAlert };
