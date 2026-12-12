const express = require('express');
const router = express.Router();
const {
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
} = require('../controllers/messageController');
const { protect } = require('../middlewares/authMiddleware');
const { validateObjectId } = require('../middlewares/validateMiddleware');

router.route('/')
  .post(protect, sendMessage);

router.route('/conversations/all')
  .get(protect, getConversations);

router.route('/calls/all')
  .get(protect, getCallLogs);

router.route('/calls/clear')
  .delete(protect, clearCallLogs);

router.route('/peer/:userId')
  .get(protect, validateObjectId('userId'), getChatPeerInfo);

router.route('/block/:userId')
  .post(protect, validateObjectId('userId'), toggleBlockUser);

router.route('/read/:userId')
  .put(protect, validateObjectId('userId'), markMessagesAsRead);

router.route('/:messageId/react')
  .post(protect, validateObjectId('messageId'), reactToMessage);

router.route('/conversation/:userId')
  .delete(protect, validateObjectId('userId'), clearConversation);

router.route('/:userId')
  .get(protect, validateObjectId('userId'), getMessages);

router.route('/:messageId')
  .delete(protect, validateObjectId('messageId'), deleteMessage);

module.exports = router;
