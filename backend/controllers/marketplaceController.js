const MarketplaceItem = require('../models/MarketplaceItem');
const User = require('../models/User');
const { issueAdminRemovalWarning } = require('../utils/moderationWarning');

// @desc    List a new item
// @route   POST /api/marketplace
// @access  Private
const createItem = async (req, res) => {
  try {
    const { title, description, price, images, category, location, negotiable } = req.body;

    const newItem = await MarketplaceItem.create({
      seller: req.user._id,
      title,
      description,
      price,
      images,
      category,
      negotiable: Boolean(negotiable),
      location: location || req.user.location,
    });

    res.status(201).json(newItem);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get all nearby marketplace items (local-first with fallback)
// @route   GET /api/marketplace
// @access  Private
const getItems = async (req, res) => {
  try {
    const { category, city, area, pincode, search } = req.query;

    let baseQuery = { status: { $in: ['available', 'reserved'] } };
    if (category) baseQuery.category = category;

    if (search && search.trim()) {
      const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'i');
      baseQuery.$or = [{ title: regex }, { description: regex }, { category: regex }];
    }

    const populateOpts = { path: 'seller', select: 'name username profilePhoto phone location role' };
    const adminUsers = await User.find({ role: 'admin' }).select('_id');
    const adminIds = adminUsers.map((u) => u._id);
    const adminIdSet = new Set(adminIds.map((id) => id.toString()));

    if (req.user?.role === 'admin' && !pincode && !city && !area) {
      const allItems = await MarketplaceItem.find(baseQuery)
        .populate(populateOpts)
        .sort({ createdAt: -1 });
      return res.json({ items: allItems, scope: 'all', location: null });
    }

    const userPincode = pincode || req.user?.location?.pincode;
    const userCity = city || req.user?.location?.city;
    const userArea = area || req.user?.location?.area;

    if (userPincode && !search) {
      const localQuery = adminIds.length
        ? {
            ...baseQuery,
            $or: [{ 'location.pincode': userPincode }, { seller: { $in: adminIds } }],
          }
        : { ...baseQuery, 'location.pincode': userPincode };

      const localItems = await MarketplaceItem.find(localQuery)
        .populate(populateOpts)
        .sort({ createdAt: -1 });
      const hasBlockItem = localItems.some(
        (i) => i.location?.pincode === userPincode && !adminIdSet.has(i.seller?._id?.toString())
      );
      if (hasBlockItem) {
        return res.json({ items: localItems, scope: 'pincode', location: userPincode });
      }
    }

    if (userCity && !search) {
      const cityFilter = { 'location.city': userCity };
      if (userArea) cityFilter['location.area'] = userArea;
      const cityQuery = adminIds.length
        ? { ...baseQuery, $or: [cityFilter, { seller: { $in: adminIds } }] }
        : { ...baseQuery, ...cityFilter };

      const cityItems = await MarketplaceItem.find(cityQuery)
        .populate(populateOpts)
        .sort({ createdAt: -1 });
      const hasCityItem = cityItems.some(
        (i) => i.location?.city === userCity && !adminIdSet.has(i.seller?._id?.toString())
      );
      if (hasCityItem) {
        return res.json({ items: cityItems, scope: 'city', location: userCity });
      }
    }

    const allItems = await MarketplaceItem.find(baseQuery)
      .populate(populateOpts)
      .sort({ createdAt: -1 });
    res.json({ items: allItems, scope: 'all', location: null });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get item details
// @route   GET /api/marketplace/:id
// @access  Private
const getItemById = async (req, res) => {
  try {
    const item = await MarketplaceItem.findById(req.params.id)
      .populate('seller', 'name username profilePhoto phone location role');

    if (!item) {
      return res.status(404).json({ message: 'Item not found' });
    }

    res.json(item);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update item status (available / reserved / sold)
// @route   PUT /api/marketplace/:id
// @access  Private
const updateItemStatus = async (req, res) => {
  try {
    const { status, negotiable } = req.body;
    const item = await MarketplaceItem.findById(req.params.id);

    if (!item) {
      return res.status(404).json({ message: 'Item not found' });
    }

    if (item.seller.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized to update this item' });
    }

    if (status && ['available', 'reserved', 'sold'].includes(status)) {
      item.status = status;
    }
    if (negotiable !== undefined) {
      item.negotiable = Boolean(negotiable);
    }
    const updatedItem = await item.save();

    res.json(updatedItem);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Delete marketplace item
// @route   DELETE /api/marketplace/:id
// @access  Private
const deleteItem = async (req, res) => {
  try {
    const item = await MarketplaceItem.findById(req.params.id);

    if (!item) {
      return res.status(404).json({ message: 'Item not found' });
    }

    if (item.seller.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized' });
    }

    const isAdminRemoval =
      req.user.role === 'admin' && item.seller.toString() !== req.user._id.toString();

    if (isAdminRemoval) {
      await issueAdminRemovalWarning({
        app: req.app,
        recipientId: item.seller,
        adminId: req.user._id,
        entityId: item._id,
        kind: 'item',
        preview: item.title || item.description,
        reports: item.reports,
      });
    }

    await item.deleteOne();

    res.json({ message: 'Item removed', warned: isAdminRemoval });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get all marketplace items listed by a specific user
// @route   GET /api/marketplace/user/:id
// @access  Private
const getItemsByUser = async (req, res) => {
  try {
    const items = await MarketplaceItem.find({ seller: req.params.id })
      .populate('seller', 'name username profilePhoto role')
      .sort({ createdAt: -1 });

    res.json(items);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Toggle save/bookmark marketplace item
// @route   POST /api/marketplace/:id/save
// @access  Private
const toggleSaveItem = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('savedItems');
    const itemId = req.params.id;
    const isSaved = user.savedItems.some((id) => id.toString() === itemId);

    if (isSaved) {
      user.savedItems = user.savedItems.filter((id) => id.toString() !== itemId);
    } else {
      user.savedItems.push(itemId);
    }

    await user.save();
    res.json({ saved: !isSaved, savedItems: user.savedItems });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get saved marketplace items for current user
// @route   GET /api/marketplace/saved
// @access  Private
const getSavedItems = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('savedItems');
    const items = await MarketplaceItem.find({ _id: { $in: user?.savedItems || [] } })
      .populate('seller', 'name username profilePhoto location role')
      .sort({ createdAt: -1 });
    res.json(items);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Report a marketplace item
// @route   POST /api/marketplace/:id/report
// @access  Private
const reportItem = async (req, res) => {
  try {
    if (req.user.role === 'admin') {
      return res.status(403).json({ message: 'Admins cannot report listings' });
    }

    const { reason } = req.body;
    const item = await MarketplaceItem.findById(req.params.id);
    if (!item) {
      return res.status(404).json({ message: 'Item not found' });
    }

    if (item.seller.toString() === req.user._id.toString()) {
      return res.status(400).json({ message: 'You cannot report your own listing' });
    }

    const seller = await User.findById(item.seller).select('role');
    if (seller?.role === 'admin') {
      return res.status(403).json({ message: 'Admin listings cannot be reported' });
    }

    const alreadyReported = item.reports.some(
      (r) => r.user.toString() === req.user._id.toString()
    );
    if (!alreadyReported) {
      item.reports.push({
        user: req.user._id,
        reason: (reason || 'Inappropriate listing').trim(),
      });
      await item.save();
    }

    res.json({ message: 'Listing reported for moderation review' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  createItem,
  getItems,
  getItemById,
  updateItemStatus,
  deleteItem,
  getItemsByUser,
  toggleSaveItem,
  getSavedItems,
  reportItem,
};
