-- ============================================================================
-- Christmas Tree Gift App — Supabase Database & Storage Setup
-- ============================================================================
-- Run this script once in your Supabase SQL Editor.
-- Security highlights:
-- 1. Visitors can create gifts and open a gift ONLY by exact link_code.
-- 2. Visitors CANNOT list all gifts or list all photos.
-- 3. Visitors CANNOT edit or delete gifts once created.
-- 4. Photos are restricted to images <= 1.5 MB with random UUID filenames.
-- 5. Gifts expire after 31 January 2027 (2027-01-31T23:59:59Z).
-- ============================================================================

create extension if not exists pgcrypto;

create table if not exists public.gift_trees (
  id uuid primary key default gen_random_uuid(),
  link_code text not null unique check (link_code ~ '^[A-Za-z0-9_-]{16,64}$'),
  sender_name text not null check (char_length(sender_name) between 1 and 40),
  recipient_username text null check (
    recipient_username is null
    or recipient_username ~ '^[a-z0-9._-]{3,24}$'
  ),
  tree_style text not null check (tree_style in ('classic-pine', 'snowy-spruce', 'nordic-minimal')),
  decorations jsonb not null default '[]'::jsonb check (
    jsonb_typeof(decorations) = 'array'
    and jsonb_array_length(decorations) <= 60
  ),
  box_style text not null check (
    box_style in ('crimson-gold', 'emerald-cream', 'midnight-silver', 'kraft-berry', 'gingerbread-cream')
  ),
  wish text not null check (char_length(wish) between 1 and 500),
  photo_path text null check (
    photo_path is null
    or photo_path ~ '^[0-9a-f-]{36}\.(jpg|jpeg|png|webp|gif)$'
  ),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default '2027-01-31T23:59:59Z'::timestamptz
);

alter table public.gift_trees
  add column if not exists recipient_username text null check (
    recipient_username is null
    or recipient_username ~ '^[a-z0-9._-]{3,24}$'
  );

create index if not exists idx_gift_trees_link_code on public.gift_trees (link_code);
create index if not exists idx_gift_trees_recipient on public.gift_trees (recipient_username);
create index if not exists idx_gift_trees_expires_at on public.gift_trees (expires_at);

alter table public.gift_trees enable row level security;

-- Drop any old policies if re-running this script
drop policy if exists "Allow anonymous gift creation" on public.gift_trees;

-- Allow visitors to create a new gift, never edit or list all rows.
-- Note: There is intentionally NO SELECT, UPDATE, or DELETE policy for anon.
create policy "Allow anonymous gift creation"
  on public.gift_trees
  for insert
  to anon, authenticated
  with check (
    expires_at <= '2027-01-31T23:59:59Z'::timestamptz
  );

-- Fetch a single gift ONLY by exact link_code (prevents listing all gifts).
create or replace function public.get_gift_tree(p_link_code text)
returns table (
  link_code text,
  sender_name text,
  tree_style text,
  decorations jsonb,
  box_style text,
  wish text,
  photo_path text,
  created_at timestamptz,
  expires_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_link_code is null or p_link_code !~ '^[A-Za-z0-9_-]{16,64}$' then
    return;
  end if;

  return query
  select
    g.link_code,
    g.sender_name,
    g.tree_style,
    g.decorations,
    g.box_style,
    g.wish,
    g.photo_path,
    g.created_at,
    g.expires_at
  from public.gift_trees g
  where g.link_code = p_link_code
    and g.expires_at > now()
    and now() <= '2027-01-31T23:59:59Z'::timestamptz
  limit 1;
end;
$$;

revoke all on function public.get_gift_tree(text) from public;
grant execute on function public.get_gift_tree(text) to anon, authenticated;

-- ============================================================================
-- Recipient Accounts (Username + 4-Character Password) & Private Wish Inbox
-- ============================================================================
create table if not exists public.wish_accounts (
  username text primary key check (username ~ '^[a-z0-9._-]{3,24}$'),
  password_hash text not null,
  created_at timestamptz not null default now()
);

alter table public.wish_accounts enable row level security;
-- Intentionally NO anon/authenticated policies on wish_accounts:
-- all access happens strictly via SECURITY DEFINER functions below.

create or replace function public.register_wish_account(
  p_username text,
  p_password text
)
returns table (
  username text,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_user text := regexp_replace(lower(trim(coalesce(p_username, ''))), '^@+', '');
begin
  if v_user !~ '^[a-z0-9._-]{3,24}$' then
    raise exception 'Invalid username';
  end if;
  if p_password is null or char_length(p_password) <> 4 or p_password ~ '\s' then
    raise exception 'Password must be exactly 4 characters';
  end if;
  if exists (select 1 from public.wish_accounts a where a.username = v_user) then
    raise exception 'Username already taken';
  end if;

  return query
  insert into public.wish_accounts (username, password_hash)
  values (v_user, crypt(p_password, gen_salt('bf', 10)))
  returning wish_accounts.username, wish_accounts.created_at;
end;
$$;

revoke all on function public.register_wish_account(text, text) from public;
grant execute on function public.register_wish_account(text, text) to anon, authenticated;

create or replace function public.verify_wish_account(
  p_username text,
  p_password text
)
returns table (
  username text,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_user text := regexp_replace(lower(trim(coalesce(p_username, ''))), '^@+', '');
begin
  if v_user !~ '^[a-z0-9._-]{3,24}$' or p_password is null or char_length(p_password) <> 4 then
    return;
  end if;

  return query
  select a.username, a.created_at
  from public.wish_accounts a
  where a.username = v_user
    and a.password_hash = crypt(p_password, a.password_hash)
  limit 1;
end;
$$;

revoke all on function public.verify_wish_account(text, text) from public;
grant execute on function public.verify_wish_account(text, text) to anon, authenticated;

create or replace function public.get_received_wishes(
  p_username text,
  p_password text
)
returns table (
  link_code text,
  sender_name text,
  recipient_username text,
  tree_style text,
  decorations jsonb,
  box_style text,
  wish text,
  photo_path text,
  created_at timestamptz,
  expires_at timestamptz
)
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_user text := regexp_replace(lower(trim(coalesce(p_username, ''))), '^@+', '');
begin
  if v_user !~ '^[a-z0-9._-]{3,24}$' or p_password is null or char_length(p_password) <> 4 then
    return;
  end if;

  if not exists (
    select 1
    from public.wish_accounts a
    where a.username = v_user
      and a.password_hash = crypt(p_password, a.password_hash)
  ) then
    return;
  end if;

  return query
  select
    g.link_code,
    g.sender_name,
    g.recipient_username,
    g.tree_style,
    g.decorations,
    g.box_style,
    g.wish,
    g.photo_path,
    g.created_at,
    g.expires_at
  from public.gift_trees g
  where g.recipient_username = v_user
    and g.expires_at > now()
    and now() <= '2027-01-31T23:59:59Z'::timestamptz
  order by g.created_at desc
  limit 200;
end;
$$;

revoke all on function public.get_received_wishes(text, text) from public;
grant execute on function public.get_received_wishes(text, text) to anon, authenticated;

-- ============================================================================
-- Storage Bucket for Gift Photos
-- ============================================================================
-- Public bucket allows reading by exact random URL without granting list/SELECT
-- on storage.objects, so visitors cannot enumerate uploaded photos.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'gift-photos',
  'gift-photos',
  true,
  1572864, -- 1.5 MB
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Allow anonymous photo upload" on storage.objects;

-- Allow uploading a single random-UUID image file; no SELECT (listing), UPDATE, or DELETE.
create policy "Allow anonymous photo upload"
  on storage.objects
  for insert
  to anon, authenticated
  with check (
    bucket_id = 'gift-photos'
    and name ~ '^[0-9a-f-]{36}\.(jpg|jpeg|png|webp|gif)$'
  );

-- Refresh PostgREST schema cache so new/updated RPC functions are immediately available
notify pgrst, 'reload schema';

-- ============================================================================
-- Scheduled Cleanup After 31 January 2027
-- ============================================================================
-- You can delete expired records and storage objects after 2027-01-31 manually,
-- or enable pg_cron in Supabase and run:
--
-- select cron.schedule(
--   'delete-expired-christmas-gifts',
--   '0 3 * * *',
--   $$
--     delete from storage.objects
--     where bucket_id = 'gift-photos'
--       and name in (
--         select photo_path from public.gift_trees
--         where photo_path is not null
--           and (expires_at <= now() or now() > '2027-01-31T23:59:59Z'::timestamptz)
--       );
--     delete from public.gift_trees
--     where expires_at <= now() or now() > '2027-01-31T23:59:59Z'::timestamptz;
--   $$
-- );
