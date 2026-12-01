-- 北大親子讀經班：資料表、私有照片桶與 RLS 權限
-- 請在 Supabase SQL Editor 以管理員身分執行一次。

create extension if not exists pgcrypto;

create table if not exists public.family_introductions (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) <= 80),
  photo_path text not null,
  member_description text not null check (char_length(member_description) <= 500),
  biggest_gain text not null check (char_length(biggest_gain) <= 1000),
  is_approved boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.family_introductions enable row level security;

drop policy if exists "Anyone can submit family introductions" on public.family_introductions;
create policy "Anyone can submit family introductions"
on public.family_introductions for insert to anon, authenticated
with check (
  is_approved = false
  and char_length(name) between 1 and 80
  and char_length(member_description) between 1 and 500
  and char_length(biggest_gain) between 1 and 1000
);

drop policy if exists "Public can view approved introductions" on public.family_introductions;
create policy "Public can view approved introductions"
on public.family_introductions for select to anon, authenticated
using (is_approved = true);

drop policy if exists "Authenticated admins can view all introductions" on public.family_introductions;
create policy "Authenticated admins can view all introductions"
on public.family_introductions for select to authenticated
using (true);

drop policy if exists "Authenticated admins can update introductions" on public.family_introductions;
create policy "Authenticated admins can update introductions"
on public.family_introductions for update to authenticated
using (true) with check (true);

drop policy if exists "Authenticated admins can delete introductions" on public.family_introductions;
create policy "Authenticated admins can delete introductions"
on public.family_introductions for delete to authenticated
using (true);

-- 私有照片桶：照片不會有永久公開網址，網站以限時簽名網址顯示。
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('family-photos', 'family-photos', false, 8388608, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set
  public = false,
  file_size_limit = 8388608,
  allowed_mime_types = array['image/jpeg','image/png','image/webp'];

drop policy if exists "Anyone can upload family photos" on storage.objects;
create policy "Anyone can upload family photos"
on storage.objects for insert to anon, authenticated
with check (bucket_id = 'family-photos');

drop policy if exists "Public can view approved family photos" on storage.objects;
create policy "Public can view approved family photos"
on storage.objects for select to anon, authenticated
using (
  bucket_id = 'family-photos'
  and exists (
    select 1 from public.family_introductions f
    where f.photo_path = storage.objects.name and f.is_approved = true
  )
);

drop policy if exists "Authenticated admins can view all family photos" on storage.objects;
create policy "Authenticated admins can view all family photos"
on storage.objects for select to authenticated
using (bucket_id = 'family-photos');

drop policy if exists "Authenticated admins can delete family photos" on storage.objects;
create policy "Authenticated admins can delete family photos"
on storage.objects for delete to authenticated
using (bucket_id = 'family-photos');

-- 安全提醒：請在 Supabase Auth 關閉公開註冊，只由管理員建立管理帳號。
-- 前端只能使用 publishable/anon key，絕不可放 service_role key。
