const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');
const multer = require('multer');
const ImageKit = require('imagekit');
const { protect } = require('../middlewares/authMiddleware');
const { createRateLimiter } = require('../middlewares/rateLimitMiddleware');

const uploadLimiter = createRateLimiter({
  windowMs: 10 * 60 * 1000,
  max: 40,
  prefix: 'upload',
  message: 'Too many file uploads. Please wait a few minutes and try again.',
});

const hasImageKitConfig = () => {
  const { IMAGEKIT_PUBLIC_KEY, IMAGEKIT_PRIVATE_KEY, IMAGEKIT_URL_ENDPOINT } = process.env;
  return Boolean(
    IMAGEKIT_PUBLIC_KEY &&
      IMAGEKIT_PRIVATE_KEY &&
      IMAGEKIT_URL_ENDPOINT &&
      IMAGEKIT_PUBLIC_KEY !== 'your_public_key' &&
      IMAGEKIT_PRIVATE_KEY !== 'your_private_key' &&
      !IMAGEKIT_URL_ENDPOINT.includes('your_imagekit_id')
  );
};

const imagekit = new ImageKit({
  publicKey: process.env.IMAGEKIT_PUBLIC_KEY || 'your_public_key',
  privateKey: process.env.IMAGEKIT_PRIVATE_KEY || 'your_private_key',
  urlEndpoint: process.env.IMAGEKIT_URL_ENDPOINT || 'https://ik.imagekit.io/your_imagekit_id',
});

const uploadsDir = path.join(__dirname, '..', 'uploads');

const saveLocalFile = async (file, req) => {
  await fs.promises.mkdir(uploadsDir, { recursive: true });
  const cleanName = (file.originalname || 'file').replace(/[^a-zA-Z0-9._-]/g, '_');
  const fileName = `${Date.now()}_${Math.round(Math.random() * 1e6)}_${cleanName}`;
  await fs.promises.writeFile(path.join(uploadsDir, fileName), file.buffer);
  return `${req.protocol}://${req.get('host')}/uploads/${fileName}`;
};

const uploadSingleOrLocal = async (file, req, folder = '/localconnect') => {
  if (hasImageKitConfig()) {
    const result = await imagekit.upload({
      file: file.buffer,
      fileName: `${Date.now()}_${file.originalname}`,
      folder,
    });
    return { url: result.url, fileId: result.fileId };
  }
  const url = await saveLocalFile(file, req);
  return { url, fileId: null };
};

const AUDIO_EXTS = new Set(['.mp3', '.m4a', '.wav', '.ogg', '.aac', '.flac', '.opus', '.wma']);
const VIDEO_EXTS = new Set(['.mp4', '.mov', '.avi', '.mkv', '.m4v', '.webm']);
const IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png', '.gif', '.webp', '.svg', '.bmp']);

const detectMediaType = (mimetype = '', originalname = '') => {
  const ext = path.extname(originalname).toLowerCase();
  const lowerName = originalname.toLowerCase();
  if (AUDIO_EXTS.has(ext) || (ext === '.webm' && lowerName.startsWith('voice_'))) {
    return 'audio';
  }
  if (mimetype.startsWith('audio/')) return 'audio';
  if (VIDEO_EXTS.has(ext) || mimetype.startsWith('video/')) return 'video';
  if (IMAGE_EXTS.has(ext) || mimetype.startsWith('image/')) return 'image';
  return 'none';
};

// Use multer memory storage (no disk needed)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: (req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed'), false);
    }
  },
});

const mediaUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024 }, // 50MB limit for audio/video/images
  fileFilter: (req, file, cb) => {
    const detected = detectMediaType(file.mimetype, file.originalname);
    if (detected !== 'none') {
      cb(null, true);
    } else {
      cb(new Error('Only image, audio, and video files are allowed'), false);
    }
  },
});

// @route POST /api/upload
// @desc Upload a single image to ImageKit (or local uploads fallback)
// @access Private
router.post('/', protect, uploadLimiter, upload.single('image'), async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'No file uploaded' });
    }

    const result = await uploadSingleOrLocal(req.file, req, '/localconnect');
    res.json(result);
  } catch (error) {
    next(error);
  }
});

// @route POST /api/upload/media
// @desc Upload image, audio, or video for messages
// @access Private
router.post('/media', protect, uploadLimiter, mediaUpload.single('media'), async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'No media file uploaded' });
    }

    const mediaType = detectMediaType(req.file.mimetype, req.file.originalname);
    const result = await uploadSingleOrLocal(req.file, req, '/localconnect/messages');
    res.json({
      url: result.url,
      fileId: result.fileId,
      mediaType,
      mimeType: req.file.mimetype,
      originalName: req.file.originalname,
    });
  } catch (error) {
    next(error);
  }
});

// @route POST /api/upload/multiple
// @desc Upload multiple images to ImageKit (or local uploads fallback)
// @access Private
router.post('/multiple', protect, uploadLimiter, upload.array('images', 5), async (req, res, next) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ message: 'No files uploaded' });
    }

    const results = await Promise.all(
      req.files.map((file) => uploadSingleOrLocal(file, req, '/localconnect'))
    );
    const urls = results.map((r) => r.url);

    res.json({ urls });
  } catch (error) {
    next(error);
  }
});

// @route GET /api/upload/auth
// @desc Get ImageKit auth params (for client-side upload)
// @access Private
router.get('/auth', protect, (req, res) => {
  const authParams = imagekit.getAuthenticationParameters();
  res.json(authParams);
});

module.exports = router;
