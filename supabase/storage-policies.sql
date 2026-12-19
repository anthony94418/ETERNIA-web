-- =========================================================================
-- ETERNIA 2.0 — BUCKETS PRIVADOS DE STORAGE Y POLÍTICAS RLS
-- Estructura de rutas: <space_id>/<user_id>/<archivo>
-- =========================================================================

-- 1. Crear buckets privados (public = false)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'eternia-memories',
  'eternia-memories',
  false,
  52428800, -- 50 MB máximo por archivo
  array[
    'image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif',
    'video/mp4', 'video/webm', 'video/quicktime'
  ]
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'eternia-chat',
  'eternia-chat',
  false,
  26214400, -- 25 MB máximo por adjunto
  array[
    'image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif',
    'video/mp4', 'video/webm', 'video/quicktime'
  ]
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- 2. Políticas de acceso para eternia-memories
drop policy if exists "eternia_memories_read" on storage.objects;
create policy "eternia_memories_read" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'eternia-memories'
    and (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
    and public.is_space_member(((storage.foldername(name))[1])::uuid)
  );

drop policy if exists "eternia_memories_upload" on storage.objects;
create policy "eternia_memories_upload" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'eternia-memories'
    and (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
    and public.is_space_member(((storage.foldername(name))[1])::uuid)
    and (storage.foldername(name))[2] = auth.uid()::text
  );

drop policy if exists "eternia_memories_delete" on storage.objects;
create policy "eternia_memories_delete" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'eternia-memories'
    and (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
    and public.is_space_member(((storage.foldername(name))[1])::uuid)
    and (storage.foldername(name))[2] = auth.uid()::text
  );

-- 3. Políticas de acceso para eternia-chat
drop policy if exists "eternia_chat_read" on storage.objects;
create policy "eternia_chat_read" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'eternia-chat'
    and (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
    and public.is_space_member(((storage.foldername(name))[1])::uuid)
  );

drop policy if exists "eternia_chat_upload" on storage.objects;
create policy "eternia_chat_upload" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'eternia-chat'
    and (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
    and public.is_space_member(((storage.foldername(name))[1])::uuid)
    and (storage.foldername(name))[2] = auth.uid()::text
  );

drop policy if exists "eternia_chat_delete" on storage.objects;
create policy "eternia_chat_delete" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'eternia-chat'
    and (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
    and public.is_space_member(((storage.foldername(name))[1])::uuid)
    and (storage.foldername(name))[2] = auth.uid()::text
  );