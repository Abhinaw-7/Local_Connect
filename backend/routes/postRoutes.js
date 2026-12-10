const express = require('express');
const router = express.Router();
const {
  createPost,
  getPosts,
  updatePost,
  deletePost,
  toggleLikePost,
  addComment,
  votePoll,
  toggleSavePost,
  getSavedPosts,
  reportPost,
  getPostsByUser,
} = require('../controllers/postController');
const { protect } = require('../middlewares/authMiddleware');

router.route('/')
  .post(protect, createPost)
  .get(protect, getPosts);

router.get('/saved', protect, getSavedPosts);
router.get('/user/:userId', protect, getPostsByUser);

router.route('/:id')
  .put(protect, updatePost)
  .delete(protect, deletePost);

router.route('/:id/like').put(protect, toggleLikePost);
router.route('/:id/comments').post(protect, addComment);
router.route('/:id/vote').post(protect, votePoll);
router.route('/:id/save').post(protect, toggleSavePost);
router.route('/:id/report').post(protect, reportPost);

module.exports = router;
