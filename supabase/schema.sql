-- =========================================================================
-- ETERNIA 2.0 — ETAPA 2: GALERÍA COMPARTIDA, CHAT, FAVORITOS, RLS Y REALTIME
-- Requiere haber ejecutado antes: supabase/stage1-auth.sql
-- =========================================================================

-- Helper para actualizar automáticamente updated_at
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- =========================================================================
-- 1. MEMORIES (Galería compartida: fotos, videos y enlaces externos)
-- =========================================================================
create table if not exists public.memories (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references public.private_spaces(id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete cascade,
  title text not null check (length(trim(title)) between 1 and 140),
  description text default '',
  category text not null default 'momentos'
    check (category in ('momentos', 'viajes', 'fechas', 'cartas', 'musica', 'lugares', 'otros')),
  media_type text not null
    check (media_type in ('image', 'video', 'external_image', 'external_video', 'external_link')),
  storage_path text,          -- Ruta en el bucket privado eternia-memories
  external_url text,          -- URL externa validada (https://)
  mime_type text,
  file_size_bytes bigint check (file_size_bytes is null or file_size_bytes > 0),
  memory_date date not null default current_date,
  is_deleted boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint memories_source_check check (
    (media_type in ('image', 'video') and storage_path is not null)
    or
    (media_type in ('external_image', 'external_video', 'external_link') and external_url is not null and external_url ~* '^https://')
  )
);

create index if not exists idx_memories_space_date on public.memories(space_id, memory_date desc, created_at desc);
create index if not exists idx_memories_category on public.memories(space_id, category);
create index if not exists idx_memories_created_by on public.memories(created_by);

drop trigger if exists trg_memories_updated_at on public.memories;
create trigger trg_memories_updated_at
  before update on public.memories
  for each row execute function public.set_updated_at();

-- =========================================================================
-- 2. MEMORY_COMMENTS (Comentarios en cada recuerdo)
-- =========================================================================
create table if not exists public.memory_comments (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references public.private_spaces(id) on delete cascade,
  memory_id uuid not null references public.memories(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  content text not null check (length(trim(content)) between 1 and 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_memory_comments_memory on public.memory_comments(memory_id, created_at asc);
create index if not exists idx_memory_comments_space on public.memory_comments(space_id);

drop trigger if exists trg_memory_comments_updated_at on public.memory_comments;
create trigger trg_memory_comments_updated_at
  before update on public.memory_comments
  for each row execute function public.set_updated_at();

-- =========================================================================
-- 3. MEMORY_REACTIONS (Reacciones tipo emoji por recuerdo)
-- =========================================================================
create table if not exists public.memory_reactions (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references public.private_spaces(id) on delete cascade,
  memory_id uuid not null references public.memories(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  reaction text not null check (reaction in ('heart', 'star', 'sparkle', 'tear', 'fire', 'hug')),
  created_at timestamptz not null default now(),
  unique (memory_id, user_id, reaction)
);

create index if not exists idx_memory_reactions_memory on public.memory_reactions(memory_id);
create index if not exists idx_memory_reactions_space on public.memory_reactions(space_id);

-- =========================================================================
-- 4. USER_FAVORITES (Favoritos personales por usuario dentro del espacio)
-- =========================================================================
create table if not exists public.user_favorites (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references public.private_spaces(id) on delete cascade,
  memory_id uuid not null references public.memories(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (memory_id, user_id)
);

create index if not exists idx_user_favorites_user on public.user_favorites(user_id, created_at desc);
create index if not exists idx_user_favorites_memory on public.user_favorites(memory_id);

-- =========================================================================
-- 5. MESSAGES (Chat privado en tiempo real)
-- =========================================================================
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references public.private_spaces(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  reply_to_id uuid references public.messages(id) on delete set null,
  body text default '' check (length(body) <= 2500),
  message_type text not null default 'text'
    check (message_type in ('text', 'image', 'video', 'link', 'mixed')),
  is_deleted boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_messages_space_created on public.messages(space_id, created_at desc);
create index if not exists idx_messages_sender on public.messages(sender_id);

drop trigger if exists trg_messages_updated_at on public.messages;
create trigger trg_messages_updated_at
  before update on public.messages
  for each row execute function public.set_updated_at();

-- =========================================================================
-- 6. MESSAGE_ATTACHMENTS (Adjuntos de fotos/videos/enlaces en el chat)
-- =========================================================================
create table if not exists public.message_attachments (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references public.private_spaces(id) on delete cascade,
  message_id uuid not null references public.messages(id) on delete cascade,
  uploaded_by uuid not null references auth.users(id) on delete cascade,
  attachment_type text not null check (attachment_type in ('image', 'video', 'link')),
  storage_path text,          -- Ruta en el bucket privado eternia-chat
  external_url text,
  mime_type text,
  file_name text,
  file_size_bytes bigint check (file_size_bytes is null or file_size_bytes > 0),
  created_at timestamptz not null default now(),
  constraint message_attachments_source_check check (
    (attachment_type in ('image', 'video') and storage_path is not null)
    or
    (attachment_type = 'link' and external_url is not null and external_url ~* '^https://')
  )
);

create index if not exists idx_message_attachments_msg on public.message_attachments(message_id);
create index if not exists idx_message_attachments_space on public.message_attachments(space_id);

-- =========================================================================
-- POLÍTICAS RLS (Row Level Security) — Solo los 2 integrantes autorizados
-- =========================================================================
alter table public.memories enable row level security;
alter table public.memory_comments enable row level security;
alter table public.memory_reactions enable row level security;
alter table public.user_favorites enable row level security;
alter table public.messages enable row level security;
alter table public.message_attachments enable row level security;

-- MEMORIES
drop policy if exists "memories_select_member" on public.memories;
create policy "memories_select_member" on public.memories
  for select to authenticated
  using (public.is_space_member(space_id));

drop policy if exists "memories_insert_member" on public.memories;
create policy "memories_insert_member" on public.memories
  for insert to authenticated
  with check (public.is_space_member(space_id) and created_by = auth.uid());

drop policy if exists "memories_update_author" on public.memories;
create policy "memories_update_author" on public.memories
  for update to authenticated
  using (public.is_space_member(space_id) and created_by = auth.uid())
  with check (public.is_space_member(space_id) and created_by = auth.uid());

drop policy if exists "memories_delete_author" on public.memories;
create policy "memories_delete_author" on public.memories
  for delete to authenticated
  using (public.is_space_member(space_id) and created_by = auth.uid());

-- MEMORY_COMMENTS
drop policy if exists "comments_select_member" on public.memory_comments;
create policy "comments_select_member" on public.memory_comments
  for select to authenticated
  using (public.is_space_member(space_id));

drop policy if exists "comments_insert_member" on public.memory_comments;
create policy "comments_insert_member" on public.memory_comments
  for insert to authenticated
  with check (public.is_space_member(space_id) and user_id = auth.uid());

drop policy if exists "comments_update_author" on public.memory_comments;
create policy "comments_update_author" on public.memory_comments
  for update to authenticated
  using (public.is_space_member(space_id) and user_id = auth.uid())
  with check (public.is_space_member(space_id) and user_id = auth.uid());

drop policy if exists "comments_delete_author" on public.memory_comments;
create policy "comments_delete_author" on public.memory_comments
  for delete to authenticated
  using (public.is_space_member(space_id) and user_id = auth.uid());

-- MEMORY_REACTIONS
drop policy if exists "reactions_select_member" on public.memory_reactions;
create policy "reactions_select_member" on public.memory_reactions
  for select to authenticated
  using (public.is_space_member(space_id));

drop policy if exists "reactions_insert_member" on public.memory_reactions;
create policy "reactions_insert_member" on public.memory_reactions
  for insert to authenticated
  with check (public.is_space_member(space_id) and user_id = auth.uid());

drop policy if exists "reactions_delete_author" on public.memory_reactions;
create policy "reactions_delete_author" on public.memory_reactions
  for delete to authenticated
  using (public.is_space_member(space_id) and user_id = auth.uid());

-- USER_FAVORITES
drop policy if exists "favorites_select_own" on public.user_favorites;
create policy "favorites_select_own" on public.user_favorites
  for select to authenticated
  using (public.is_space_member(space_id) and user_id = auth.uid());

drop policy if exists "favorites_insert_own" on public.user_favorites;
create policy "favorites_insert_own" on public.user_favorites
  for insert to authenticated
  with check (public.is_space_member(space_id) and user_id = auth.uid());

drop policy if exists "favorites_delete_own" on public.user_favorites;
create policy "favorites_delete_own" on public.user_favorites
  for delete to authenticated
  using (public.is_space_member(space_id) and user_id = auth.uid());

-- MESSAGES
drop policy if exists "messages_select_member" on public.messages;
create policy "messages_select_member" on public.messages
  for select to authenticated
  using (public.is_space_member(space_id));

drop policy if exists "messages_insert_member" on public.messages;
create policy "messages_insert_member" on public.messages
  for insert to authenticated
  with check (public.is_space_member(space_id) and sender_id = auth.uid());

drop policy if exists "messages_update_author" on public.messages;
create policy "messages_update_author" on public.messages
  for update to authenticated
  using (public.is_space_member(space_id) and sender_id = auth.uid())
  with check (public.is_space_member(space_id) and sender_id = auth.uid());

drop policy if exists "messages_delete_author" on public.messages;
create policy "messages_delete_author" on public.messages
  for delete to authenticated
  using (public.is_space_member(space_id) and sender_id = auth.uid());

-- MESSAGE_ATTACHMENTS
drop policy if exists "attachments_select_member" on public.message_attachments;
create policy "attachments_select_member" on public.message_attachments
  for select to authenticated
  using (public.is_space_member(space_id));

drop policy if exists "attachments_insert_member" on public.message_attachments;
create policy "attachments_insert_member" on public.message_attachments
  for insert to authenticated
  with check (public.is_space_member(space_id) and uploaded_by = auth.uid());

drop policy if exists "attachments_delete_author" on public.message_attachments;
create policy "attachments_delete_author" on public.message_attachments
  for delete to authenticated
  using (public.is_space_member(space_id) and uploaded_by = auth.uid());

-- =========================================================================
-- ACTIVAR SUPABASE REALTIME EN LAS TABLAS COMPARTIDAS
-- =========================================================================
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'memories'
  ) then
    alter publication supabase_realtime add table public.memories;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'memory_comments'
  ) then
    alter publication supabase_realtime add table public.memory_comments;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'memory_reactions'
  ) then
    alter publication supabase_realtime add table public.memory_reactions;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'messages'
  ) then
    alter publication supabase_realtime add table public.messages;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'message_attachments'
  ) then
    alter publication supabase_realtime add table public.message_attachments;
  end if;
end $$;
