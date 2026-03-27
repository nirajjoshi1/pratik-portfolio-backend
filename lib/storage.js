import { supabase } from '../lib/supabase.js';
import { v4 as uuidv4 } from 'uuid';
import path from 'path';

/**
 * Upload a file buffer to Supabase Storage.
 * @param {Buffer} buffer - File data
 * @param {string} originalName - Original filename (used for extension)
 * @param {string} bucket - Supabase storage bucket name
 * @param {string} [folder=''] - Optional subfolder inside bucket
 * @returns {Promise<string>} Public URL of the uploaded file
 */
export async function uploadToSupabase(buffer, originalName, bucket, folder = '') {
    const ext = path.extname(originalName) || '.jpg';
    const fileName = `${folder ? folder + '/' : ''}${uuidv4()}${ext}`;

    const { error } = await supabase.storage
        .from(bucket)
        .upload(fileName, buffer, {
            contentType: getContentType(ext),
            upsert: false,
        });

    if (error) throw new Error(`Storage upload failed: ${error.message}`);

    const { data } = supabase.storage.from(bucket).getPublicUrl(fileName);
    return data.publicUrl;
}

/**
 * Delete a file from Supabase Storage given its public URL.
 * @param {string} publicUrl
 * @param {string} bucket
 */
export async function deleteFromSupabase(publicUrl, bucket) {
    try {
        if (!publicUrl || !publicUrl.includes(bucket)) return;
        const parts = publicUrl.split(`${bucket}/`);
        if (parts.length < 2) return;
        const filePath = parts[1];
        await supabase.storage.from(bucket).remove([filePath]);
    } catch {
        // non-critical — log and continue
        console.warn('Failed to delete from storage:', publicUrl);
    }
}

function getContentType(ext) {
    const map = {
        '.jpg': 'image/jpeg',
        '.jpeg': 'image/jpeg',
        '.png': 'image/png',
        '.webp': 'image/webp',
        '.gif': 'image/gif',
    };
    return map[ext.toLowerCase()] || 'application/octet-stream';
}
