const express = require('express');
const cors = require('cors');
const multer = require('multer');
const { v2: cloudinary } = require('cloudinary');
const { CloudinaryStorage } = require('multer-storage-cloudinary');
require('dotenv').config();

const app = express();
const { protectAdmin } = require('./middleware/authMiddleware');
if (!process.env.NEON_DATABASE_URL || !process.env.JWT_SECRET) throw new Error('Set NEON_DATABASE_URL and JWT_SECRET in server/.env or hosting environment.');
if (process.env.TRUST_PROXY_HOPS && /^\d+$/.test(process.env.TRUST_PROXY_HOPS)) app.set('trust proxy', Number(process.env.TRUST_PROXY_HOPS));

// Middleware
app.use(cors());
app.use(express.json({ limit: '256kb' }));

// ☁️ CLOUDINARY CONFIGURATION
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

// 📦 ASSET UPLOAD ENGINE PIPELINE Configuration
const storage = new CloudinaryStorage({
  cloudinary: cloudinary,
  params: {
    folder: 'shoestop-products',
    allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
  },
});

const upload = multer({
  storage: storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const filetypes = /jpeg|jpg|png|webp/;
    const extname = filetypes.test(file.originalname.toLowerCase());
    const mimetype = filetypes.test(file.mimetype);

    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error('Asset upload engine strictly requires image formatting files.'));
    }
  }
});

// Dedicated POST Upload Endpoint
app.post('/api/products/upload', protectAdmin, upload.single('image'), (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No media file detected within multi-part boundary configuration.' });
    }

    const generatedUrl = req.file.path;

    res.status(200).json({
      url: generatedUrl,
      image_url: generatedUrl
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Base App Routes
app.use('/api/products', require('./routes/productRoutes'));
app.use('/api/users', require('./routes/userRoutes'));
app.use('/api/orders', require('./routes/orderRoutes'));
app.use('/api/analytics', require('./routes/analyticsRoutes'));

// Global Error Handler
app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    return res.status(400).json({ error: `Multer transaction rejected: ${err.message}` });
  } else if (err) {
    if (err.status === 400 || err.status === 413) return res.status(err.status).json({ error: 'Invalid or oversized request body.' });
    console.error('Request error:', err.code || err.message);
    return res.status(500).json({ error: 'Request could not be completed.' });
  }
  next();
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`ShoeStop Server running on port ${PORT}`);
});
