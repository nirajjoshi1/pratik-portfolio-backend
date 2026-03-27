import express from 'express';
import authMiddleware from '../middleware/authMiddleware.js';
import { supabase } from '../lib/supabase.js';

const router = express.Router();

// ── helpers ──────────────────────────────────────────────
function normalizeTags(tags = []) {
    if (Array.isArray(tags)) return tags.map((t) => `${t}`.trim()).filter(Boolean);
    if (typeof tags === 'string') return tags.split(',').map((t) => t.trim()).filter(Boolean);
    return [];
}

function slugify(value = '') {
    return `${value}`.toLowerCase().trim()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
}

function buildBlogRow(body = {}, existing = null) {
    const validStatuses = new Set(['draft', 'published', 'archived']);
    const status = validStatuses.has(body.status) ? body.status : 'draft';
    const slug = body.slug?.trim() || slugify(body.title || existing?.title || '');
    const parsedPublishedAt = body.publishedAt ? new Date(body.publishedAt) : null;
    const publishedAt = status === 'published'
        ? (parsedPublishedAt && !Number.isNaN(parsedPublishedAt.getTime())
            ? parsedPublishedAt.toISOString()
            : existing?.published_at || new Date().toISOString())
        : null;

    return {
        title: body.title?.trim(),
        content: body.content,
        author: body.author?.trim(),
        slug,
        category: body.category?.trim() || 'General',
        excerpt: body.excerpt?.trim() || '',
        cover_image: body.coverImage?.trim() || '',
        cover_image_alt: body.coverImageAlt?.trim() || '',
        tags: normalizeTags(body.tags),
        featured: Boolean(body.featured),
        seo_title: body.seoTitle?.trim() || '',
        seo_description: body.seoDescription?.trim() || '',
        status,
        published_at: publishedAt,
        date: existing?.date || new Date().toISOString(),
        updated_at: new Date().toISOString(),
    };
}

/**
 * Map DB row (snake_case) → API response (camelCase) to keep
 * the frontend unchanged.
 */
function formatBlog(row) {
    if (!row) return null;
    return {
        _id: row.id,
        id: row.id,
        title: row.title,
        content: row.content,
        author: row.author,
        slug: row.slug,
        category: row.category,
        excerpt: row.excerpt,
        coverImage: row.cover_image,
        coverImageAlt: row.cover_image_alt,
        tags: row.tags || [],
        featured: row.featured,
        seoTitle: row.seo_title,
        seoDescription: row.seo_description,
        status: row.status,
        publishedAt: row.published_at,
        date: row.date,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
    };
}

// ── routes ───────────────────────────────────────────────

// POST /api/blogs/create
router.post('/create', authMiddleware, async (req, res) => {
    try {
        const { data, error } = await supabase
            .from('blogs')
            .insert([buildBlogRow(req.body)])
            .select()
            .single();
        if (error) throw error;
        res.status(201).json(formatBlog(data));
    } catch (error) {
        res.status(500).json({ message: 'Failed to create blog', error: error.message });
    }
});

// GET /api/blogs
router.get('/', async (_req, res) => {
    try {
        const { data, error } = await supabase
            .from('blogs')
            .select('*')
            .order('featured', { ascending: false })
            .order('published_at', { ascending: false, nullsFirst: false })
            .order('created_at', { ascending: false });
        if (error) throw error;
        res.status(200).json((data || []).map(formatBlog));
    } catch (error) {
        res.status(500).json({ message: 'Failed to fetch blogs', error: error.message });
    }
});

// GET /api/blogs/:id
router.get('/:id', async (req, res) => {
    try {
        const { data, error } = await supabase
            .from('blogs')
            .select('*')
            .eq('id', req.params.id)
            .single();
        if (error || !data) return res.status(404).json({ message: 'Blog not found' });
        res.status(200).json(formatBlog(data));
    } catch (error) {
        res.status(500).json({ message: 'Failed to fetch blog', error: error.message });
    }
});

// DELETE /api/blogs/:id
router.delete('/:id', authMiddleware, async (req, res) => {
    try {
        const { error } = await supabase.from('blogs').delete().eq('id', req.params.id);
        if (error) throw error;
        res.status(200).json({ message: 'Blog deleted successfully' });
    } catch (error) {
        res.status(500).json({ message: 'Failed to delete blog', error: error.message });
    }
});

// PUT /api/blogs/:id
router.put('/:id', authMiddleware, async (req, res) => {
    try {
        // Fetch existing first so slug/date defaults work
        const { data: existing, error: fetchError } = await supabase
            .from('blogs')
            .select('*')
            .eq('id', req.params.id)
            .single();
        if (fetchError || !existing) return res.status(404).json({ message: 'Blog not found' });

        const { data, error } = await supabase
            .from('blogs')
            .update(buildBlogRow(req.body, existing))
            .eq('id', req.params.id)
            .select()
            .single();
        if (error) throw error;
        res.status(200).json(formatBlog(data));
    } catch (error) {
        res.status(500).json({ message: 'Failed to update blog', error: error.message });
    }
});

export default router;
