const Message = require('../models/Message');
const Notification = require('../models/Notification');
const User = require('../models/User');

// @desc    Send a message
// @route   POST /api/messages
// @access  Private
const sendMessage = async (req, res) => {
  try {
    const {
      receiverId,
      content = '',
      mediaUrl = '',
      mediaType = 'none',
      callData = null,
      replyTo = null,
      sharedPost = null,
      sharedItem = null,
      locationData = null,
    } = req.body;

    if (!receiverId) {
      return res.status(400).json({ message: 'Receiver is required' });
    }

    if (
      !content.trim() &&
      !mediaUrl &&
      mediaType !== 'call' &&
      !sharedPost &&
      !sharedItem &&
      mediaType !== 'location'
    ) {
      return res.status(400).json({ message: 'Message content or media is required' });
    }

    const [senderUser, receiverUser] = await Promise.all([
      User.findById(req.user._id).select('blockedUsers'),
      User.findById(receiverId).select('blockedUsers'),
    ]);

    const senderBlockedReceiver = senderUser?.blockedUsers?.some(
      (id) => id.toString() === receiverId.toString()
    );
    const receiverBlockedSender = receiverUser?.blockedUsers?.some(
      (id) => id.toString() === req.user._id.toString()
    );

    if (senderBlockedReceiver || receiverBlockedSender) {
      return res.status(403).json({ message: 'Messaging is unavailable because a user is blocked' });
    }

    const allowedTypes = ['none', 'image', 'audio', 'video', 'call', 'post', 'location', 'item'];
    const normalizedMediaType = sharedPost
      ? 'post'
      : sharedItem
      ? 'item'
      : mediaType === 'location'
      ? 'location'
      : allowedTypes.includes(mediaType) && (mediaUrl || mediaType === 'call')
      ? mediaType
      : 'none';

    const onlineUsers = req.app.get('onlineUsers');
    const isReceiverOnline = Boolean(
      onlineUsers &&
        onlineUsers.has(receiverId.toString()) &&
        onlineUsers.get(receiverId.toString()).size > 0
    );

    const messagePayload = {
      sender: req.user._id,
      receiver: receiverId,
      content: content.trim(),
      mediaUrl,
      mediaType: normalizedMediaType,
      replyTo: replyTo || null,
      sharedPost: sharedPost || null,
      sharedItem: sharedItem || null,
      locationData:
        normalizedMediaType === 'location' && locationData
          ? {
              lat: Number(locationData.lat) || null,
              lng: Number(locationData.lng) || null,
              label: (locationData.label || '').trim(),
            }
          : undefined,
      delivered: isReceiverOnline,
    };

    if (normalizedMediaType === 'call' && callData) {
      messagePayload.callData = {
        callType: callData.callType === 'video' ? 'video' : 'audio',
        status: ['missed', 'declined', 'ended', 'offline', 'busy'].includes(callData.status)
          ? callData.status
          : 'missed',
        duration: Number(callData.duration) || 0,
      };
    }

    const newMessage = await Message.create(messagePayload);

    const populatedMessage = await newMessage.populate([
      { path: 'sender receiver', select: 'name username profilePhoto' },
      { path: 'replyTo', select: 'content mediaType mediaUrl sender deletedForEveryone' },
      {
        path: 'sharedPost',
        select: 'content images type location createdAt author',
        populate: { path: 'author', select: 'name username profilePhoto' },
      },
      {
        path: 'sharedItem',
        select: 'title price images category status location seller',
        populate: { path: 'seller', select: 'name username profilePhoto' },
      },
    ]);

    // Socket.io integration to emit message in real time
    const io = req.app.get('io');
    if (io) {
      io.to(receiverId.toString()).emit('receive_message', populatedMessage);
    }

    res.status(201).json(populatedMessage);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get conversation with a user
// @route   GET /api/messages/:userId
// @access  Private
const getMessages = async (req, res) => {
  try {
    const messages = await Message.find({
      $or: [
        { sender: req.user._id, receiver: req.params.userId },
        { sender: req.params.userId, receiver: req.user._id },
      ],
      deletedFor: { $ne: req.user._id },
    })
      .populate('replyTo', 'content mediaType mediaUrl sender deletedForEveryone')
      .populate({
        path: 'sharedPost',
        select: 'content images type location createdAt author',
        populate: { path: 'author', select: 'name username profilePhoto' },
      })
      .populate({
        path: 'sharedItem',
        select: 'title price images category status location seller',
        populate: { path: 'seller', select: 'name username profilePhoto' },
      })
      .sort({ createdAt: 1 });

    res.json(messages);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get all conversations (latest message per user)
// @route   GET /api/messages/conversations/all
// @access  Private
const getConversations = async (req, res) => {
  try {
    // Aggregation to find users this user has chatted with
    const conversations = await Message.aggregate([
      {
        $match: {
          $or: [{ sender: req.user._id }, { receiver: req.user._id }],
          deletedFor: { $ne: req.user._id },
        },
      },
      {
        $sort: { createdAt: -1 },
      },
      {
        $group: {
          _id: {
            $cond: [
              { $eq: ['$sender', req.user._id] },
              '$receiver',
              '$sender',
            ],
          },
          lastMessage: { $first: '$$ROOT' },
          unreadCount: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $eq: ['$receiver', req.user._id] },
                    { $eq: ['$read', false] },
                  ],
                },
                1,
                0,
              ],
            },
          },
        },
      },
      {
        $lookup: {
          from: 'users',
          localField: '_id',
          foreignField: '_id',
          as: 'user',
        },
      },
      {
        $unwind: '$user',
      },
      {
        $project: {
          _id: 1,
          'user._id': 1,
          'user.name': 1,
          'user.username': 1,
          'user.profilePhoto': 1,
          'user.lastSeen': 1,
          lastMessage: 1,
          unreadCount: 1,
        },
      },
      {
        $sort: { 'lastMessage.createdAt': -1 },
      },
    ]);

    res.json(conversations);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get all call logs for the current user
// @route   GET /api/messages/calls/all
// @access  Private
const getCallLogs = async (req, res) => {
  try {
    const calls = await Message.find({
      $or: [{ sender: req.user._id }, { receiver: req.user._id }],
      mediaType: 'call',
      deletedFor: { $ne: req.user._id },
      deletedForEveryone: { $ne: true },
    })
      .populate('sender receiver', 'name username profilePhoto')
      .sort({ createdAt: -1 })
      .limit(100);

    res.json(calls);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Delete a single message (for me or for everyone)
// @route   DELETE /api/messages/:messageId
// @access  Private
const deleteMessage = async (req, res) => {
  try {
    const mode = req.body?.mode || req.query?.mode || 'me';
    const message = await Message.findById(req.params.messageId);

    if (!message) {
      return res.status(404).json({ message: 'Message not found' });
    }

    const userId = req.user._id.toString();
    const isSender = message.sender.toString() === userId;
    const isReceiver = message.receiver.toString() === userId;

    if (!isSender && !isReceiver) {
      return res.status(403).json({ message: 'Not authorized to delete this message' });
    }

    if (mode === 'everyone') {
      if (!isSender) {
        return res.status(403).json({ message: 'Only the sender can delete for everyone' });
      }

      message.deletedForEveryone = true;
      message.content = '';
      message.mediaUrl = '';
      message.mediaType = 'none';
      message.callData = undefined;
      message.sharedPost = null;
      message.sharedItem = null;
      message.locationData = undefined;
      await message.save();

      const io = req.app.get('io');
      if (io) {
        io.to(message.receiver.toString()).emit('message_deleted', {
          messageId: message._id,
          mode: 'everyone',
        });
        io.to(message.sender.toString()).emit('message_deleted', {
          messageId: message._id,
          mode: 'everyone',
        });
      }

      return res.json({ message: 'Message deleted for everyone', messageId: message._id, mode: 'everyone' });
    }

    await Message.updateOne(
      { _id: message._id },
      { $addToSet: { deletedFor: req.user._id } }
    );

    res.json({ message: 'Message deleted for you', messageId: message._id, mode: 'me' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Clear entire chat history with a user (for current user)
// @route   DELETE /api/messages/conversation/:userId
// @access  Private
const clearConversation = async (req, res) => {
  try {
    await Message.updateMany(
      {
        $or: [
          { sender: req.user._id, receiver: req.params.userId },
          { sender: req.params.userId, receiver: req.user._id },
        ],
      },
      {
        $addToSet: { deletedFor: req.user._id },
      }
    );

    res.json({ message: 'Chat history cleared', userId: req.params.userId });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Mark messages from a user as read
// @route   PUT /api/messages/read/:userId
// @access  Private
const markMessagesAsRead = async (req, res) => {
  try {
    const result = await Message.updateMany(
      {
        sender: req.params.userId,
        receiver: req.user._id,
        $or: [{ read: false }, { delivered: false }],
      },
      { $set: { read: true, delivered: true } }
    );

    if (result.modifiedCount > 0) {
      const io = req.app.get('io');
      if (io) {
        io.to(req.params.userId.toString()).emit('messages_read', {
          by: req.user._id.toString(),
        });
      }
    }

    res.json({ updated: result.modifiedCount });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Toggle emoji reaction on a message
// @route   POST /api/messages/:messageId/react
// @access  Private
const reactToMessage = async (req, res) => {
  try {
    const { emoji } = req.body;
    if (!emoji) {
      return res.status(400).json({ message: 'Emoji is required' });
    }

    const message = await Message.findById(req.params.messageId);
    if (!message || message.deletedForEveryone) {
      return res.status(404).json({ message: 'Message not found' });
    }

    const userId = req.user._id.toString();
    if (message.sender.toString() !== userId && message.receiver.toString() !== userId) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    const existingIdx = message.reactions.findIndex((r) => r.user.toString() === userId);
    if (existingIdx > -1) {
      if (message.reactions[existingIdx].emoji === emoji) {
        message.reactions.splice(existingIdx, 1);
      } else {
        message.reactions[existingIdx].emoji = emoji;
      }
    } else {
      message.reactions.push({ user: req.user._id, emoji });
    }

    await message.save();

    const io = req.app.get('io');
    if (io) {
      io.to(message.receiver.toString()).emit('message_reacted', {
        messageId: message._id,
        reactions: message.reactions,
      });
      io.to(message.sender.toString()).emit('message_reacted', {
        messageId: message._id,
        reactions: message.reactions,
      });
    }

    res.json({ messageId: message._id, reactions: message.reactions });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Clear all call logs for current user
// @route   DELETE /api/messages/calls/clear
// @access  Private
const clearCallLogs = async (req, res) => {
  try {
    await Message.updateMany(
      {
        $or: [{ sender: req.user._id }, { receiver: req.user._id }],
        mediaType: 'call',
      },
      {
        $addToSet: { deletedFor: req.user._id },
      }
    );

    res.json({ message: 'Call history cleared' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get peer chat status (lastSeen & block state)
// @route   GET /api/messages/peer/:userId
// @access  Private
const getChatPeerInfo = async (req, res) => {
  try {
    const [currentUser, peerUser] = await Promise.all([
      User.findById(req.user._id).select('blockedUsers'),
      User.findById(req.params.userId).select('lastSeen blockedUsers'),
    ]);

    if (!peerUser) {
      return res.status(404).json({ message: 'User not found' });
    }

    const isBlockedByMe = currentUser?.blockedUsers?.some(
      (id) => id.toString() === req.params.userId.toString()
    );
    const hasBlockedMe = peerUser?.blockedUsers?.some(
      (id) => id.toString() === req.user._id.toString()
    );

    res.json({
      lastSeen: peerUser.lastSeen,
      isBlockedByMe: Boolean(isBlockedByMe),
      hasBlockedMe: Boolean(hasBlockedMe),
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Toggle block/unblock a user
// @route   POST /api/messages/block/:userId
// @access  Private
const toggleBlockUser = async (req, res) => {
  try {
    const targetId = req.params.userId;
    if (targetId.toString() === req.user._id.toString()) {
      return res.status(400).json({ message: 'Cannot block yourself' });
    }

    const currentUser = await User.findById(req.user._id).select('blockedUsers');
    const alreadyBlocked = currentUser.blockedUsers.some((id) => id.toString() === targetId.toString());

    if (alreadyBlocked) {
      currentUser.blockedUsers = currentUser.blockedUsers.filter(
        (id) => id.toString() !== targetId.toString()
      );
    } else {
      currentUser.blockedUsers.push(targetId);
    }

    await currentUser.save();

    const io = req.app.get('io');
    if (io) {
      io.to(targetId.toString()).emit('block_updated', {
        by: req.user._id.toString(),
        blocked: !alreadyBlocked,
      });
    }

    res.json({ blocked: !alreadyBlocked });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  sendMessage,
  getMessages,
  getConversations,
  getCallLogs,
  deleteMessage,
  clearConversation,
  markMessagesAsRead,
  reactToMessage,
  clearCallLogs,
  getChatPeerInfo,
  toggleBlockUser,
};
