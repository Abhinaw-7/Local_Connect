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

router.route('/')
  .post(protect, sendMessage);

router.route('/conversations/all')
  .get(protect, getConversations);

router.route('/calls/all')
  .get(protect, getCallLogs);

router.route('/calls/clear')
  .delete(protect, clearCallLogs);

router.route('/peer/:userId')
  .get(protect, getChatPeerInfo);

router.route('/block/:userId')
  .post(protect, toggleBlockUser);

router.route('/read/:userId')
  .put(protect, markMessagesAsRead);

router.route('/:messageId/react')
  .post(protect, reactToMessage);

router.route('/conversation/:userId')
  .delete(protect, clearConversation);

router.route('/:userId')
  .get(protect, getMessages);

router.route('/:messageId')
  .delete(protect, deleteMessage);

module.exports = router;
