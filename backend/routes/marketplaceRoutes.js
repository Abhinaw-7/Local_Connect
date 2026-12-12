const express = require('express');
const router = express.Router();
const {
  createItem,
  getItems,
  getItemById,
  updateItemStatus,
  deleteItem,
  getItemsByUser,
  toggleSaveItem,
  getSavedItems,
  reportItem,
} = require('../controllers/marketplaceController');
const { protect } = require('../middlewares/authMiddleware');
const { validateObjectId, validateMarketplaceBody } = require('../middlewares/validateMiddleware');

router.get('/saved', protect, getSavedItems);
router.get('/user/:id', protect, validateObjectId('id'), getItemsByUser);

router.route('/')
  .post(protect, validateMarketplaceBody, createItem)
  .get(protect, getItems);

router.route('/:id')
  .get(protect, validateObjectId('id'), getItemById)
  .put(protect, validateObjectId('id'), updateItemStatus)
  .delete(protect, validateObjectId('id'), deleteItem);

router.post('/:id/save', protect, validateObjectId('id'), toggleSaveItem);
router.post('/:id/report', protect, validateObjectId('id'), reportItem);

module.exports = router;
