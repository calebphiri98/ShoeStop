const express = require('express');
const cors = require('cors');
const multer = require('multer');
const { v2: cloudinary } = require('cloudinary');
const { CloudinaryStorage } = require('multer-storage-cloudinary');
require('dotenv').config();

const app = express();
const { protectAdmin } = require('./middleware/authMiddleware');
if (!process.env.NEON_DATABASE_URL || !process.env.JWT_SECRET || Buffer.byteLength(process.env.JWT_SECRET, 'utf8') < 32) throw new Error('Set NEON_DATABASE_URL and a strong random JWT_SECRET (at least 32 bytes).');
app.disable('x-powered-by');
if (process.env.TRUST_PROXY_HOPS && /^\d+$/.test(process.env.TRUST_PROXY_HOPS)) app.set('trust proxy', Number(process.env.TRUST_PROXY_HOPS));

// Middleware
app.use(require('./middleware/securityHeaders'));
const allowedOrigins = new Set(['https://shoemaster1.vercel.app', ...(process.env.ALLOWED_ORIGINS || '').split(',').map(x => x.trim()).filter(Boolean)]);
if (process.env.NODE_ENV !== 'production') {
  for (const host of ['localhost', '127.0.0.1']) for (const port of [5173, 4173]) allowedOrigins.add(`http://${host}:${port}`);
}
app.use((req, res, next) => {
  const origin = req.get('origin');
  if (origin && !allowedOrigins.has(origin)) return res.status(403).json({ error: 'Origin not allowed.' });
  next();
});
app.use(cors({ origin: (origin, cb) => cb(null, Boolean(origin && allowedOrigins.has(origin))), methods: ['GET','POST','PUT','PATCH','DELETE','OPTIONS'], allowedHeaders: ['Authorization','Content-Type'], maxAge: 600 }));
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
  limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 0, parts: 2 },
  fileFilter: (req, file, cb) => {
    const extname = /\.(jpe?g|png|webp)$/i.test(file.originalname);
    const mimetype = ['image/jpeg','image/png','image/webp'].includes(file.mimetype);

    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(Object.assign(new Error('Only JPEG, PNG and WebP files are allowed.'), { status: 400 }));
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
    res.status(500).json({ error: 'Image upload could not be completed.' });
  }
});

// Base App Routes
app.use('/api/products', require('./routes/productRoutes'));
app.use('/api/users', require('./routes/userRoutes'));
app.use('/api/orders', require('./routes/orderRoutes'));
app.use('/api/analytics', require('./routes/analyticsRoutes'));

app.use((req, res) => res.status(404).json({ error: 'Route not found.' }));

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

if (require.main === module) {
  app.listen(PORT, (error) => {
    if (error) {
      console.error('ShoeStop failed to start:', error.code || error.message);
      process.exit(1);
    }

    console.log(`ShoeStop Server running on port ${PORT}`);
  });
}
module.exports = app;
