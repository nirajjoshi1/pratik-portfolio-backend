import { supabase } from '../lib/supabase.js';

const authMiddleware = async (req, res, next) => {
    const authHeader = req.headers.authorization;
    const token = authHeader?.startsWith('Bearer ')
        ? authHeader.slice(7)
        : authHeader;

    if (!token) {
        return res.status(401).json({ message: 'No token provided' });
    }

    try {
        // Verify with Supabase Auth — service_role key means no clock-skew issues
        const { data: { user }, error } = await supabase.auth.getUser(token);

        if (error || !user) {
            return res.status(401).json({ message: 'Invalid or expired token' });
        }

        req.userId = user.id;
        req.userEmail = user.email;
        next();
    } catch (error) {
        res.status(401).json({ message: 'Authentication failed', error: error.message });
    }
};

export default authMiddleware;
