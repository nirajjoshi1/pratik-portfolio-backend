import express from 'express';
import authMiddleware from '../middleware/authMiddleware.js';
import upload from '../middleware/uploadMiddleware.js';
import { supabase } from '../lib/supabase.js';
import { uploadToSupabase, deleteFromSupabase } from '../lib/storage.js';

const router = express.Router();
const BUCKET = 'portfolio-images';

/** Map DB row → camelCase API response (keeps MongoDB-style _id for frontend compat) */
function formatWork(row) {
    if (!row) return null;
    return {
        _id: row.id,
        id: row.id,
        title: row.title,
        headline: row.headline,
        category: row.category,
        imageURL: row.image_url,
        previewImage: row.preview_image || '',
        galleryImages: row.gallery_images || [],
        createdAt: row.created_at,
        updatedAt: row.updated_at,
    };
}

// POST /api/works/upload
router.post('/upload', authMiddleware, upload.fields([
    { name: 'image', maxCount: 1 },
    { name: 'galleryImages', maxCount: 50 },
]), async (req, res) => {
    try {
        const { headline, title, category } = req.body;
        const resolvedHeadline = headline?.trim() || title?.trim() || '';

        const mainImageFile = req.files?.['image']?.[0];
        const galleryFiles = req.files?.['galleryImages'] || [];

        if (!mainImageFile) {
            return res.status(400).json({ message: 'Main image upload failed or is missing' });
        }

        const imageURL = await uploadToSupabase(mainImageFile.buffer, mainImageFile.originalname, BUCKET, 'works');

        const galleryImageUrls = await Promise.all(
            galleryFiles.map((f) => uploadToSupabase(f.buffer, f.originalname, BUCKET, 'gallery'))
        );

        const { data, error } = await supabase
            .from('works')
            .insert([{
                title: resolvedHeadline,
                headline: resolvedHeadline,
                category,
                image_url: imageURL,
                gallery_images: galleryImageUrls,
            }])
            .select()
            .single();

        if (error) throw error;
        res.status(201).json({ message: 'Work uploaded successfully', work: formatWork(data) });
    } catch (error) {
        console.error('Error uploading work:', error);
        res.status(500).json({ message: 'Error uploading work', error: error.message });
    }
});

// GET /api/works
router.get('/', async (_req, res) => {
    try {
        const { data, error } = await supabase
            .from('works')
            .select('*')
            .order('created_at', { ascending: false });
        if (error) throw error;
        res.status(200).json((data || []).map(formatWork));
    } catch (error) {
        res.status(500).json({ message: 'Failed to fetch works', error: error.message });
    }
});

// GET /api/works/:category
router.get('/:category', async (req, res) => {
    try {
        const { data, error } = await supabase
            .from('works')
            .select('*')
            .eq('category', req.params.category)
            .order('created_at', { ascending: false });
        if (error) throw error;
        res.status(200).json((data || []).map(formatWork));
    } catch (error) {
        res.status(500).json({ message: 'Failed to fetch works', error: error.message });
    }
});

// PUT /api/works/:id
router.put('/:id', authMiddleware, upload.fields([
    { name: 'image', maxCount: 1 },
    { name: 'galleryImages', maxCount: 50 },
]), async (req, res) => {
    try {
        const { headline, title, category, existingGalleryImages } = req.body;
        const resolvedHeadline = headline?.trim() || title?.trim() || '';

        let currentGallery = [];
        if (existingGalleryImages) {
            try { currentGallery = JSON.parse(existingGalleryImages); }
            catch { currentGallery = typeof existingGalleryImages === 'string' ? [existingGalleryImages] : existingGalleryImages; }
        }

        // Upload new gallery images
        if (req.files?.['galleryImages']) {
            const newUrls = await Promise.all(
                req.files['galleryImages'].map((f) => uploadToSupabase(f.buffer, f.originalname, BUCKET, 'gallery'))
            );
            currentGallery = [...currentGallery, ...newUrls];
        }

        const updateData = {
            title: resolvedHeadline,
            headline: resolvedHeadline,
            category,
            gallery_images: currentGallery,
            updated_at: new Date().toISOString(),
        };

        // Upload new main image if provided
        if (req.files?.['image']) {
            updateData.image_url = await uploadToSupabase(
                req.files['image'][0].buffer,
                req.files['image'][0].originalname,
                BUCKET,
                'works'
            );
        }

        const { data, error } = await supabase
            .from('works')
            .update(updateData)
            .eq('id', req.params.id)
            .select()
            .single();

        if (error) throw error;
        if (!data) return res.status(404).json({ message: 'Work not found' });

        res.status(200).json({ message: 'Work updated successfully', work: formatWork(data) });
    } catch (error) {
        console.error('Error updating work:', error);
        res.status(500).json({ message: 'Failed to update work', error: error.message });
    }
});

// DELETE /api/works/:id
router.delete('/:id', authMiddleware, async (req, res) => {
    try {
        const { error } = await supabase.from('works').delete().eq('id', req.params.id);
        if (error) throw error;
        res.status(200).json({ message: 'Work deleted successfully' });
    } catch (error) {
        res.status(500).json({ message: 'Failed to delete work', error: error.message });
    }
});

export default router;
