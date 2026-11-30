import { NextResponse } from 'next/server';
import { db, uploadImage, BUCKET } from '../../../../lib/supabase';
export const dynamic = 'force-dynamic';

export async function PUT(req, { params }) {
  try {
    const b = await req.json();
    const sb = db();
    const { data: old } = await sb.from('students').select('image_path').eq('id', params.id).single();
    const patch = { name: b.name, class_name: b.className, section: b.section, roll: b.roll };
    if (b.image?.startsWith('data:')) {
      const up = await uploadImage(sb, b.image);
      patch.image_url = up.url; patch.image_path = up.path;
      if (old?.image_path) await sb.storage.from(BUCKET).remove([old.image_path]);
    } else if (!b.image) {
      patch.image_url = null; patch.image_path = null;
      if (old?.image_path) await sb.storage.from(BUCKET).remove([old.image_path]);
    }
    const { data, error } = await sb.from('students').update(patch).eq('id', params.id).select().single();
    if (error) throw new Error(error.message);
    return NextResponse.json(data);
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function DELETE(_req, { params }) {
  try {
    const sb = db();
    const { data: old } = await sb.from('students').select('image_path').eq('id', params.id).single();
    if (old?.image_path) await sb.storage.from(BUCKET).remove([old.image_path]);
    const { error } = await sb.from('students').delete().eq('id', params.id);
    if (error) throw new Error(error.message);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
