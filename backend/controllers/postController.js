const Post = require('../models/Post');
const Notification = require('../models/Notification');
const User = require('../models/User');
const { issueAdminRemovalWarning } = require('../utils/moderationWarning');

const POPULATE_POST = [
  { path: 'author', select: 'name username profilePhoto location role' },
  { path: 'comments.user', select: 'name username profilePhoto' },
];

// @desc    Create a new post
// @route   POST /api/posts
// @access  Private
const createPost = async (req, res) => {
  try {
    const { type, content, images, location, urgency, poll } = req.body;

    const postData = {
      author: req.user._id,
      type,
      content,
      images,
      location: location || req.user.location,
      urgency,
    };

    if (poll && Array.isArray(poll.options)) {
      const cleanOptions = poll.options
        .map((opt) => (typeof opt === 'string' ? opt.trim() : opt?.text?.trim()))
        .filter(Boolean)
        .slice(0, 4);

      if (cleanOptions.length >= 2) {
        postData.poll = {
          question: (poll.question || '').trim(),
          options: cleanOptions.map((text) => ({ text, votes: [] })),
        };
      }
    }

    const newPost = await Post.create(postData);
    const populated = await newPost.populate(POPULATE_POST);
    res.status(201).json(populated);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get nearby posts (local-first with fallback + search)
// @route   GET /api/posts
// @access  Private
const getPosts = async (req, res) => {
  try {
    const { type, pincode, city, area, search } = req.query;

    let baseQuery = {};
    if (type) baseQuery.type = type;

    if (search && search.trim()) {
      const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'i');
      baseQuery.$or = [
        { content: regex },
        { type: regex },
        { 'location.city': regex },
        { 'location.area': regex },
        { 'poll.question': regex },
      ];
    }

    const adminUsers = await User.find({ role: 'admin' }).select('_id');
    const adminIds = adminUsers.map((u) => u._id);
    const adminIdSet = new Set(adminIds.map((id) => id.toString()));

    // Admins see the global feed across all blocks by default
    if (req.user?.role === 'admin' && !pincode && !city && !area) {
      const allPosts = await Post.find(baseQuery)
        .populate(POPULATE_POST)
        .sort({ createdAt: -1 });
      return res.json({ posts: allPosts, scope: 'all', location: null });
    }

    const userPincode = pincode || req.user?.location?.pincode;
    const userCity = city || req.user?.location?.city;
    const userArea = area || req.user?.location?.area;

    // Strategy 1: Try pincode (most local) + always include global admin posts
    if (userPincode && !search) {
      const localQuery = adminIds.length
        ? {
            ...baseQuery,
            $or: [{ 'location.pincode': userPincode }, { author: { $in: adminIds } }],
          }
        : { ...baseQuery, 'location.pincode': userPincode };

      const localPosts = await Post.find(localQuery)
        .populate(POPULATE_POST)
        .sort({ createdAt: -1 });

      const hasBlockPost = localPosts.some(
        (p) => p.location?.pincode === userPincode && !adminIdSet.has(p.author?._id?.toString())
      );

      if (hasBlockPost) {
        return res.json({ posts: localPosts, scope: 'pincode', location: userPincode });
      }
    }

    // Strategy 2: Try city + area + always include global admin posts
    if (userCity && !search) {
      const cityFilter = { 'location.city': userCity };
      if (userArea) cityFilter['location.area'] = userArea;

      const cityQuery = adminIds.length
        ? { ...baseQuery, $or: [cityFilter, { author: { $in: adminIds } }] }
        : { ...baseQuery, ...cityFilter };

      const cityPosts = await Post.find(cityQuery)
        .populate(POPULATE_POST)
        .sort({ createdAt: -1 });

      const hasCityPost = cityPosts.some(
        (p) => p.location?.city === userCity && !adminIdSet.has(p.author?._id?.toString())
      );

      if (hasCityPost) {
        return res.json({ posts: cityPosts, scope: 'city', location: userCity });
      }
    }

    // Strategy 3: Show all posts (global fallback or search)
    const allPosts = await Post.find(baseQuery)
      .populate(POPULATE_POST)
      .sort({ createdAt: -1 });

    res.json({ posts: allPosts, scope: 'all', location: null });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update post (author only)
// @route   PUT /api/posts/:id
// @access  Private
const updatePost = async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) {
      return res.status(404).json({ message: 'Post not found' });
    }

    if (post.author.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized to edit this post' });
    }

    if (req.body.content !== undefined && req.body.content.trim()) {
      post.content = req.body.content.trim();
    }
    if (req.body.type) post.type = req.body.type;
    if (req.body.urgency) post.urgency = req.body.urgency;

    await post.save();
    const populated = await post.populate(POPULATE_POST);
    res.json(populated);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Delete post
// @route   DELETE /api/posts/:id
// @access  Private
const deletePost = async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);

    if (!post) {
      return res.status(404).json({ message: 'Post not found' });
    }

    if (post.author.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'User not authorized to delete this post' });
    }

    const isAdminRemoval =
      req.user.role === 'admin' && post.author.toString() !== req.user._id.toString();

    if (isAdminRemoval) {
      await issueAdminRemovalWarning({
        app: req.app,
        recipientId: post.author,
        adminId: req.user._id,
        entityId: post._id,
        kind: 'post',
        preview: post.content,
        reports: post.reports,
      });
    }

    await post.deleteOne();

    res.json({ message: 'Post removed', warned: isAdminRemoval });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Like / Unlike post
// @route   PUT /api/posts/:id/like
// @access  Private
const toggleLikePost = async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);

    if (!post) {
      return res.status(404).json({ message: 'Post not found' });
    }

    const index = post.likes.indexOf(req.user._id);

    if (index === -1) {
      post.likes.push(req.user._id);

      if (post.author.toString() !== req.user._id.toString()) {
        await Notification.create({
          recipient: post.author,
          sender: req.user._id,
          type: 'like',
          entityId: post._id,
        });
      }
    } else {
      post.likes.splice(index, 1);
    }

    await post.save();

    res.json(post.likes);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Add comment
// @route   POST /api/posts/:id/comments
// @access  Private
const addComment = async (req, res) => {
  try {
    const { text } = req.body;
    const post = await Post.findById(req.params.id);

    if (!post) {
      return res.status(404).json({ message: 'Post not found' });
    }

    const newComment = {
      user: req.user._id,
      text,
    };

    post.comments.push(newComment);
    await post.save();

    await post.populate('comments.user', 'name username profilePhoto');

    if (post.author.toString() !== req.user._id.toString()) {
      await Notification.create({
        recipient: post.author,
        sender: req.user._id,
        type: 'comment',
        entityId: post._id,
      });
    }

    res.status(201).json(post.comments);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Vote on a post poll
// @route   POST /api/posts/:id/vote
// @access  Private
const votePoll = async (req, res) => {
  try {
    const { optionIndex } = req.body;
    const post = await Post.findById(req.params.id);
    if (!post || !post.poll || !post.poll.options?.length) {
      return res.status(404).json({ message: 'Poll not found' });
    }

    if (optionIndex < 0 || optionIndex >= post.poll.options.length) {
      return res.status(400).json({ message: 'Invalid poll option' });
    }

    const userId = req.user._id.toString();
    const alreadyVotedThis = post.poll.options[optionIndex].votes.some(
      (id) => id.toString() === userId
    );

    post.poll.options.forEach((opt) => {
      opt.votes = opt.votes.filter((id) => id.toString() !== userId);
    });

    if (!alreadyVotedThis) {
      post.poll.options[optionIndex].votes.push(req.user._id);
    }

    await post.save();
    res.json(post.poll);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Toggle save/bookmark post
// @route   POST /api/posts/:id/save
// @access  Private
const toggleSavePost = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('savedPosts');
    const postId = req.params.id;
    const isSaved = user.savedPosts.some((id) => id.toString() === postId);

    if (isSaved) {
      user.savedPosts = user.savedPosts.filter((id) => id.toString() !== postId);
    } else {
      user.savedPosts.push(postId);
    }

    await user.save();
    res.json({ saved: !isSaved, savedPosts: user.savedPosts });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get saved posts for current user
// @route   GET /api/posts/saved
// @access  Private
const getSavedPosts = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('savedPosts');
    const posts = await Post.find({ _id: { $in: user?.savedPosts || [] } })
      .populate(POPULATE_POST)
      .sort({ createdAt: -1 });
    res.json(posts);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Report a post
// @route   POST /api/posts/:id/report
// @access  Private
const reportPost = async (req, res) => {
  try {
    if (req.user.role === 'admin') {
      return res.status(403).json({ message: 'Admins cannot report posts' });
    }

    const { reason } = req.body;
    const post = await Post.findById(req.params.id);
    if (!post) {
      return res.status(404).json({ message: 'Post not found' });
    }

    if (post.author.toString() === req.user._id.toString()) {
      return res.status(400).json({ message: 'You cannot report your own post' });
    }

    const postAuthor = await User.findById(post.author).select('role');
    if (postAuthor?.role === 'admin') {
      return res.status(403).json({ message: 'Admin posts cannot be reported' });
    }

    const alreadyReported = post.reports.some(
      (r) => r.user.toString() === req.user._id.toString()
    );
    if (!alreadyReported) {
      post.reports.push({
        user: req.user._id,
        reason: (reason || 'Inappropriate content').trim(),
      });
      await post.save();
    }

    res.json({ message: 'Post reported for moderation review' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get posts by a specific user
// @route   GET /api/posts/user/:userId
// @access  Private
const getPostsByUser = async (req, res) => {
  try {
    const posts = await Post.find({ author: req.params.userId })
      .populate(POPULATE_POST)
      .sort({ createdAt: -1 });

    res.json(posts);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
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
};
