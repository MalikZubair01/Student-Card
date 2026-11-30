import { NextResponse } from 'next/server';
import { db, uploadImage } from '../../../lib/supabase';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const { data, error } = await db().from('students').select('*').order('created_at', { ascending: true });
    if (error) throw new Error(error.message);
    return NextResponse.json(data);
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    const b = await req.json();
    const sb = db();
    let image_url = null, image_path = null;
    if (b.image?.startsWith('data:')) ({ url: image_url, path: image_path } = await uploadImage(sb, b.image));
    const { data, error } = await sb.from('students')
      .insert({ name: b.name, class_name: b.className, section: b.section, roll: b.roll, image_url, image_path })
      .select().single();
    if (error) throw new Error(error.message);
    return NextResponse.json(data);
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
