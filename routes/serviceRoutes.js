import express from 'express';
import authMiddleware from '../middleware/authMiddleware.js';
import upload from '../middleware/uploadMiddleware.js';
import { supabase } from '../lib/supabase.js';
import { uploadToSupabase } from '../lib/storage.js';

const router = express.Router();
const BUCKET = 'portfolio-images';

function formatService(row) {
    if (!row) return null;
    return {
        _id: row.id,
        id: row.id,
        title: row.title,
        description: row.description,
        imageURL: row.image_url,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
    };
}

// POST /api/services
router.post('/', authMiddleware, upload.single('image'), async (req, res) => {
    try {
        const { title, description } = req.body;
        if (!req.file) {
            return res.status(400).json({ message: 'Image upload failed' });
        }
        const imageURL = await uploadToSupabase(req.file.buffer, req.file.originalname, BUCKET, 'services');

        const { data, error } = await supabase
            .from('services')
            .insert([{ title, description, image_url: imageURL }])
            .select()
            .single();
        if (error) throw error;
        res.status(201).json({ message: 'Service created successfully', service: formatService(data) });
    } catch (error) {
        res.status(500).json({ message: 'Error creating service', error: error.message });
    }
});

// GET /api/services
router.get('/', async (_req, res) => {
    try {
        const { data, error } = await supabase
            .from('services')
            .select('*')
            .order('created_at', { ascending: true });
        if (error) throw error;
        res.status(200).json((data || []).map(formatService));
    } catch (error) {
        res.status(500).json({ message: 'Failed to fetch services', error: error.message });
    }
});

// PUT /api/services/:id
router.put('/:id', authMiddleware, upload.single('image'), async (req, res) => {
    try {
        const { title, description } = req.body;
        const updateData = { title, description, updated_at: new Date().toISOString() };

        if (req.file) {
            updateData.image_url = await uploadToSupabase(req.file.buffer, req.file.originalname, BUCKET, 'services');
        }

        const { data, error } = await supabase
            .from('services')
            .update(updateData)
            .eq('id', req.params.id)
            .select()
            .single();

        if (error) throw error;
        if (!data) return res.status(404).json({ message: 'Service not found' });

        res.status(200).json({ message: 'Service updated successfully', service: formatService(data) });
    } catch (error) {
        res.status(500).json({ message: 'Failed to update service', error: error.message });
    }
});

// DELETE /api/services/:id
router.delete('/:id', authMiddleware, async (req, res) => {
    try {
        const { error } = await supabase.from('services').delete().eq('id', req.params.id);
        if (error) throw error;
        res.status(200).json({ message: 'Service deleted successfully' });
    } catch (error) {
        res.status(500).json({ message: 'Failed to delete service', error: error.message });
    }
});

export default router;
