import { createClient } from '@supabase/supabase-js';
export const BUCKET = 'student-photos';

export function db() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error('Missing SUPABASE_URL or SUPABASE_SECRET_KEY environment variable.');
  }
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

// Upload a data URL (jpeg) to storage, return { url, path }
export async function uploadImage(sb, dataUrl) {
  const base64 = dataUrl.split(',')[1];
  const buf = Buffer.from(base64, 'base64');
  const path = `${Date.now()}-${Math.random().toString(36).slice(2)}.jpg`;
  const { error } = await sb.storage.from(BUCKET).upload(path, buf, { contentType: 'image/jpeg' });
  if (error) throw new Error(error.message);
  const { data } = sb.storage.from(BUCKET).getPublicUrl(path);
  return { url: data.publicUrl, path };
}
