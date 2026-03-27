import express from 'express';
import authMiddleware from '../middleware/authMiddleware.js';
import upload from '../middleware/uploadMiddleware.js';
import { supabase } from '../lib/supabase.js';
import { uploadToSupabase } from '../lib/storage.js';

const router = express.Router();
const BUCKET = 'portfolio-images';

// POST /api/upload - generic single image upload
router.get('/upload', (_req, res) => {
  res.status(405).json({ message: 'Use POST /api/upload to upload images.' });
});

router.post('/upload', authMiddleware, upload.single('image'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'Image upload failed — no file received' });
    }
    const publicUrl = await uploadToSupabase(
      req.file.buffer,
      req.file.originalname,
      BUCKET,
      'uploads'
    );
    res.status(201).json({ message: 'Image uploaded successfully', url: publicUrl });
  } catch (error) {
    res.status(500).json({ message: 'Failed to upload image', error: error.message });
  }
});

export default router;
