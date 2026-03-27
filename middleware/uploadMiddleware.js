import multer from 'multer';

// Use memoryStorage — files go into req.file.buffer for direct Supabase Storage upload
export default multer({ storage: multer.memoryStorage() });