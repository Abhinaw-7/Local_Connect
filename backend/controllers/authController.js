const User = require('../models/User');
const jwt = require('jsonwebtoken');

// Generate JWT
const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: '30d',
  });
};

// @desc    Register a new user
// @route   POST /api/auth/register
// @access  Public
const registerUser = async (req, res) => {
  try {
    const { name, email, password, location, username } = req.body;

    const userExists = await User.findOne({ $or: [{ email }, { username }] });
    if (userExists) {
      if (userExists.status === 'banned') {
        return res.status(403).json({
          message: 'This account has been banned from LocalConnect.',
          banned: true,
        });
      }
      return res.status(400).json({ message: 'Email or Username already exists' });
    }

    const user = await User.create({
      name,
      email,
      password,
      location,
      username,
    });

    if (user) {
      res.status(201).json({
        _id: user._id,
        name: user.name,
        email: user.email,
        username: user.username,
        role: user.role,
        bio: user.bio,
        profilePhoto: user.profilePhoto,
        location: user.location,
        warningsCount: user.warningsCount || 0,
        lastWarning: user.lastWarning || null,
        createdAt: user.createdAt,
        token: generateToken(user._id),
      });
    } else {
      res.status(400).json({ message: 'Invalid user data' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Authenticate user & get token
// @route   POST /api/auth/login
// @access  Public
const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email });

    if (user && (await user.comparePassword(password))) {
      if (user.status === 'banned') {
        return res.status(403).json({
          message: 'Your account has been banned from LocalConnect.',
          banned: true,
        });
      }

      res.json({
        _id: user._id,
        name: user.name,
        email: user.email,
        username: user.username,
        role: user.role,
        bio: user.bio,
        profilePhoto: user.profilePhoto,
        location: user.location,
        warningsCount: user.warningsCount || 0,
        lastWarning: user.lastWarning || null,
        createdAt: user.createdAt,
        token: generateToken(user._id),
      });
    } else {
      res.status(401).json({ message: 'Invalid email or password' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get user profile
// @route   GET /api/auth/me
// @access  Private
const getUserProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('-password');
    if (user) {
      res.json(user);
    } else {
      res.status(404).json({ message: 'User not found' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update user profile
// @route   PUT /api/auth/profile
// @access  Private
const updateUserProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);

    if (user) {
      user.name = req.body.name || user.name;
      user.email = req.body.email || user.email;
      user.username = req.body.username || user.username;
      if (req.body.bio !== undefined) {
        user.bio = req.body.bio;
      }
      if (req.body.profilePhoto !== undefined) {
        user.profilePhoto = req.body.profilePhoto;
      }
      
      if (req.body.location) {
        user.location = { ...user.location, ...req.body.location };
      }

      if (req.body.password) {
        user.password = req.body.password;
      }

      const updatedUser = await user.save();

      res.json({
        _id: updatedUser._id,
        name: updatedUser.name,
        email: updatedUser.email,
        username: updatedUser.username,
        role: updatedUser.role,
        bio: updatedUser.bio,
        profilePhoto: updatedUser.profilePhoto,
        location: updatedUser.location,
        createdAt: updatedUser.createdAt,
        token: generateToken(updatedUser._id),
      });
    } else {
      res.status(404).json({ message: 'User not found' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get all community users (filtered by search — name, username, city, area, pincode)
// @route   GET /api/auth/users
// @access  Private
const getAllCommunityUsers = async (req, res) => {
  try {
    const rawSearch = (req.query.search || '').trim().replace(/^@+/, '');
    let query = { _id: { $ne: req.user._id } };
    if (req.user.role !== 'admin') {
      query.status = { $ne: 'banned' };
    }

    if (rawSearch) {
      const escaped = rawSearch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'i');
      query.$or = [
        { name: regex },
        { username: regex },
        { 'location.city': regex },
        { 'location.area': regex },
        { 'location.pincode': regex },
      ];
    }

    const users = await User.find(query)
      .select('name username profilePhoto location role status warningsCount')
      .sort({ 'location.pincode': 1, name: 1 })
      .limit(100);

    res.json(users);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get user by ID
// @route   GET /api/auth/users/:id
// @access  Private
const getUserById = async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select('-password');
    if (user) {
      res.json(user);
    } else {
      res.status(404).json({ message: 'User not found' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Check username availability
// @route   GET /api/auth/check-username/:username
// @access  Public
const checkUsernameAvailability = async (req, res) => {
  try {
    const { username } = req.params;
    const user = await User.findOne({ username });
    res.json({ available: !user });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  registerUser,
  loginUser,
  getUserProfile,
  updateUserProfile,
  getAllCommunityUsers,
  getUserById,
  checkUsernameAvailability,
};
