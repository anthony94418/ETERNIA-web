-- =========================================================================
-- ETERNIA 2.0 — ETAPA 1: AUTENTICACIÓN, ESPACIO PRIVADO (MÁX. 2) Y RLS
-- =========================================================================

create extension if not exists pgcrypto;

-- 1. Espacios privados
create table if not exists public.private_spaces (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'ETERNIA',
  secret_code_hash text not null,
  max_members smallint not null default 2 check (max_members = 2),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Perfiles de usuario
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  avatar_url text,
  role_label text not null default 'Viajero',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Membresía al espacio privado (máximo 2 integrantes)
create table if not exists public.space_members (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references public.private_spaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  member_role text not null default 'member' check (member_role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  unique (space_id, user_id)
);

-- 4. Invitaciones privadas (para la segunda persona)
create table if not exists public.space_invitations (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references public.private_spaces(id) on delete cascade,
  invited_email text not null,
  token_hash text not null unique,
  created_by uuid references auth.users(id) on delete set null,
  expires_at timestamptz not null default (now() + interval '7 days'),
  used_at timestamptz,
  created_at timestamptz not null default now()
);

-- Índices
create index if not exists idx_space_members_user on public.space_members(user_id);
create index if not exists idx_space_members_space on public.space_members(space_id);
create index if not exists idx_invitations_email on public.space_invitations(lower(invited_email));

-- Trigger: impedir estrictamente más de 2 integrantes en un espacio
create or replace function public.enforce_max_two_members()
returns trigger
language plpgsql
as $$
declare
  current_count integer;
begin
  select count(*) into current_count
  from public.space_members
  where space_id = new.space_id;

  if current_count >= 2 then
    raise exception 'Este universo privado ya alcanzó el límite máximo de 2 personas.';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_enforce_max_two_members on public.space_members;
create trigger trg_enforce_max_two_members
  before insert on public.space_members
  for each row execute function public.enforce_max_two_members();

-- Helper RLS: verificar si el usuario autenticado pertenece al espacio
create or replace function public.is_space_member(p_space_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1
    from public.space_members sm
    where sm.space_id = p_space_id
      and sm.user_id = auth.uid()
  );
$$;

-- Helper RLS: verificar si un usuario pertenece al mismo espacio que el usuario actual
create or replace function public.shares_space_with(p_user_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1
    from public.space_members mine
    join public.space_members theirs on mine.space_id = theirs.space_id
    where mine.user_id = auth.uid()
      and theirs.user_id = p_user_id
  );
$$;

-- Trigger automático para crear perfil al registrarse
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''), split_part(new.email, '@', 1))
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- =========================================================================
-- RPCs DE SEGURIDAD (Validación en servidor, nunca en JS del navegador)
-- =========================================================================

-- A) Validar código secreto antes de permitir acceder al flujo de invitación
create or replace function public.verify_eternia_secret(p_secret_code text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_space public.private_spaces%rowtype;
  v_count integer;
begin
  if p_secret_code is null or length(trim(p_secret_code)) < 4 then
    return jsonb_build_object('valid', false, 'reason', 'invalid_code');
  end if;

  select * into v_space
  from public.private_spaces
  order by created_at asc
  limit 1;

  if not found then
    return jsonb_build_object('valid', false, 'reason', 'space_not_initialized');
  end if;

  if v_space.secret_code_hash <> crypt(trim(p_secret_code), v_space.secret_code_hash) then
    return jsonb_build_object('valid', false, 'reason', 'invalid_code');
  end if;

  select count(*) into v_count
  from public.space_members
  where space_id = v_space.id;

  return jsonb_build_object(
    'valid', true,
    'space_id', v_space.id,
    'space_full', (v_count >= 2)
  );
end;
$$;

-- B) Reclamar membresía tras autenticarse (solo si hay invitación válida o si es el primer creador)
create or replace function public.claim_space_access(
  p_secret_code text,
  p_invite_token text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_email text;
  v_space public.private_spaces%rowtype;
  v_count integer;
  v_invite public.space_invitations%rowtype;
begin
  if v_uid is null then
    raise exception 'Debes iniciar sesión primero.';
  end if;

  select email into v_email from auth.users where id = v_uid;

  select * into v_space
  from public.private_spaces
  order by created_at asc
  limit 1;

  if not found then
    raise exception 'El espacio privado aún no ha sido inicializado en Supabase.';
  end if;

  -- Si ya es miembro, devolver acceso
  if exists (
    select 1 from public.space_members
    where space_id = v_space.id and user_id = v_uid
  ) then
    return jsonb_build_object('ok', true, 'space_id', v_space.id, 'already_member', true);
  end if;

  -- Validar código secreto en servidor
  if p_secret_code is null or v_space.secret_code_hash <> crypt(trim(p_secret_code), v_space.secret_code_hash) then
    raise exception 'Código secreto incorrecto.';
  end if;

  select count(*) into v_count
  from public.space_members
  where space_id = v_space.id;

  if v_count >= 2 then
    raise exception 'Acceso denegado: este universo ya tiene sus dos integrantes.';
  end if;

  -- Primer integrante: queda como owner
  if v_count = 0 then
    insert into public.space_members (space_id, user_id, member_role)
    values (v_space.id, v_uid, 'owner');
    update public.private_spaces set created_by = v_uid where id = v_space.id;
    return jsonb_build_object('ok', true, 'space_id', v_space.id, 'role', 'owner');
  end if;

  -- Segundo integrante: requiere invitación válida para su correo
  if p_invite_token is null or length(trim(p_invite_token)) < 8 then
    raise exception 'Se requiere un token de invitación privado válido.';
  end if;

  select * into v_invite
  from public.space_invitations
  where space_id = v_space.id
    and lower(invited_email) = lower(v_email)
    and used_at is null
    and expires_at > now()
    and token_hash = encode(digest(trim(p_invite_token), 'sha256'), 'hex')
  limit 1;

  if not found then
    raise exception 'Invitación inválida, expirada o no corresponde a este correo.';
  end if;

  insert into public.space_members (space_id, user_id, member_role)
  values (v_space.id, v_uid, 'member');

  update public.space_invitations
  set used_at = now()
  where id = v_invite.id;

  return jsonb_build_object('ok', true, 'space_id', v_space.id, 'role', 'member');
end;
$$;

-- C) Generar invitación privada (solo el owner del espacio puede llamarla)
create or replace function public.create_partner_invitation(p_partner_email text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_space_id uuid;
  v_raw_token text;
begin
  if v_uid is null then
    raise exception 'No autenticado.';
  end if;

  select space_id into v_space_id
  from public.space_members
  where user_id = v_uid and member_role = 'owner'
  limit 1;

  if v_space_id is null then
    raise exception 'Solo el creador del universo puede generar la invitación.';
  end if;

  if (select count(*) from public.space_members where space_id = v_space_id) >= 2 then
    raise exception 'Ya existen dos integrantes en este espacio.';
  end if;

  v_raw_token := encode(gen_random_bytes(16), 'hex');

  insert into public.space_invitations (space_id, invited_email, token_hash, created_by)
  values (
    v_space_id,
    lower(trim(p_partner_email)),
    encode(digest(v_raw_token, 'sha256'), 'hex'),
    v_uid
  );

  return jsonb_build_object(
    'ok', true,
    'invited_email', lower(trim(p_partner_email)),
    'invite_token', v_raw_token,
    'expires_in_days', 7
  );
end;
$$;

-- Permitir ejecución controlada a usuarios anónimos/autenticados
revoke all on function public.verify_eternia_secret(text) from public;
grant execute on function public.verify_eternia_secret(text) to anon, authenticated;

revoke all on function public.claim_space_access(text, text) from public;
grant execute on function public.claim_space_access(text, text) to authenticated;

revoke all on function public.create_partner_invitation(text) from public;
grant execute on function public.create_partner_invitation(text) to authenticated;

-- =========================================================================
-- POLÍTICAS RLS
-- =========================================================================

alter table public.private_spaces enable row level security;
alter table public.profiles enable row level security;
alter table public.space_members enable row level security;
alter table public.space_invitations enable row level security;

-- private_spaces: solo miembros pueden ver su espacio
drop policy if exists "spaces_select_member" on public.private_spaces;
create policy "spaces_select_member" on public.private_spaces
  for select to authenticated
  using (public.is_space_member(id));

-- profiles: cada usuario ve/edita su perfil y ve el de su pareja en el espacio
drop policy if exists "profiles_select_own_or_partner" on public.profiles;
create policy "profiles_select_own_or_partner" on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.shares_space_with(id));

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- space_members: solo miembros del espacio pueden ver quién está dentro
drop policy if exists "members_select_space" on public.space_members;
create policy "members_select_space" on public.space_members
  for select to authenticated
  using (public.is_space_member(space_id));

-- space_invitations: solo el owner puede consultar invitaciones
drop policy if exists "invitations_select_owner" on public.space_invitations;
create policy "invitations_select_owner" on public.space_invitations
  for select to authenticated
  using (
    exists (
      select 1 from public.space_members sm
      where sm.space_id = space_invitations.space_id
        and sm.user_id = auth.uid()
        and sm.member_role = 'owner'
    )
  );

-- =========================================================================
-- INICIALIZACIÓN ÚNICA (CAMBIA 'TU_CODIGO_SECRETO_AQUI' ANTES DE EJECUTAR)
-- =========================================================================
-- insert into public.private_spaces (name, secret_code_hash)
-- values ('ETERNIA', crypt('TU_CODIGO_SECRETO_AQUI', gen_salt('bf', 12)));
