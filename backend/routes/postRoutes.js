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
const { validateObjectId, validatePostBody } = require('../middlewares/validateMiddleware');

router.route('/')
  .post(protect, validatePostBody, createPost)
  .get(protect, getPosts);

router.get('/saved', protect, getSavedPosts);
router.get('/user/:userId', protect, validateObjectId('userId'), getPostsByUser);

router.route('/:id')
  .put(protect, validateObjectId('id'), updatePost)
  .delete(protect, validateObjectId('id'), deletePost);

router.route('/:id/like').put(protect, validateObjectId('id'), toggleLikePost);
router.route('/:id/comments').post(protect, validateObjectId('id'), addComment);
router.route('/:id/vote').post(protect, validateObjectId('id'), votePoll);
router.route('/:id/save').post(protect, validateObjectId('id'), toggleSavePost);
router.route('/:id/report').post(protect, validateObjectId('id'), reportPost);

module.exports = router;
