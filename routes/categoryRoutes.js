import express from 'express';
import authMiddleware from '../middleware/authMiddleware.js';
import { supabase } from '../lib/supabase.js';

const router = express.Router();

function formatCategory(row) {
    if (!row) return null;
    return {
        _id: row.id,
        id: row.id,
        name: row.name,
        slug: row.slug,
        description: row.description,
        icon: row.icon,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
    };
}

// POST /api/categories
router.post('/', authMiddleware, async (req, res) => {
    try {
        const { name, slug, description, icon } = req.body;
        const { data, error } = await supabase
            .from('categories')
            .insert([{ name, slug, description, icon: icon || '🎨' }])
            .select()
            .single();
        if (error) {
            if (error.code === '23505') return res.status(400).json({ message: 'Category slug already exists' });
            throw error;
        }
        res.status(201).json({ message: 'Category created', category: formatCategory(data) });
    } catch (error) {
        res.status(500).json({ message: 'Error creating category', error: error.message });
    }
});

// GET /api/categories
router.get('/', async (_req, res) => {
    try {
        const { data, error } = await supabase
            .from('categories')
            .select('*')
            .order('created_at', { ascending: true });
        if (error) throw error;
        res.status(200).json((data || []).map(formatCategory));
    } catch (error) {
        res.status(500).json({ message: 'Failed to fetch categories', error: error.message });
    }
});

// PUT /api/categories/:id
router.put('/:id', authMiddleware, async (req, res) => {
    try {
        const { name, slug, description, icon } = req.body;
        const { data, error } = await supabase
            .from('categories')
            .update({ name, slug, description, icon, updated_at: new Date().toISOString() })
            .eq('id', req.params.id)
            .select()
            .single();
        if (error) throw error;
        res.status(200).json(formatCategory(data));
    } catch (error) {
        res.status(500).json({ message: 'Failed to update category', error: error.message });
    }
});

// DELETE /api/categories/:id
router.delete('/:id', authMiddleware, async (req, res) => {
    try {
        const { error } = await supabase.from('categories').delete().eq('id', req.params.id);
        if (error) throw error;
        res.status(200).json({ message: 'Category deleted' });
    } catch (error) {
        res.status(500).json({ message: 'Failed to delete category', error: error.message });
    }
});

export default router;
