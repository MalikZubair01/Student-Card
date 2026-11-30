-- Run this once in Supabase: SQL Editor -> New query -> paste -> Run
create table if not exists students (
  id uuid primary key default gen_random_uuid(),
  name text,
  class_name text,
  section text,
  roll text,
  image_url text,
  image_path text,
  created_at timestamptz default now()
);
alter table students enable row level security; -- server uses service key, so no public policies

insert into storage.buckets (id, name, public)
values ('student-photos', 'student-photos', true)
on conflict (id) do nothing;
