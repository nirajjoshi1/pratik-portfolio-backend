import { supabase } from '../lib/supabase.js';

export const login = async (req, res) => {
    try {
        const { email, password } = req.body;

        const { data, error } = await supabase.auth.signInWithPassword({ email, password });

        if (error || !data?.session) {
            return res.status(401).json({ message: error?.message || 'Invalid credentials' });
        }

        // Return the Supabase access_token as "token" — frontend stores it identically
        res.status(200).json({
            message: 'Login successful',
            token: data.session.access_token,
        });
    } catch (error) {
        res.status(500).json({ message: 'Login failed', error: error.message });
    }
};