import { Router } from 'express';
import multer from 'multer';
import cloudinary from '../config/cloudinary.js';
import { requireAuth } from '../middleware/auth.js';

// Keep the file in memory, then stream it to Cloudinary ourselves.
// Avoids the multer-storage-cloudinary package, whose peer deps still
// pin Cloudinary v1 and conflict with cloudinary@^2.x.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
    cb(null, allowed.includes(file.mimetype));
  },
});

function uploadBufferToCloudinary(buffer) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder: 'mern-chat' },
      (err, result) => (err ? reject(err) : resolve(result))
    );
    stream.end(buffer);
  });
}

const router = Router();

router.post('/', requireAuth, upload.single('image'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file provided (or unsupported type)' });

  try {
    const result = await uploadBufferToCloudinary(req.file.buffer);
    res.status(201).json({ imageUrl: result.secure_url });
  } catch (err) {
    res.status(500).json({ error: 'Image upload failed' });
  }
});

export default router;
