-- ============================================================================
-- Christmas Tree Gift App — Hardened Supabase Database & Storage Setup
-- ============================================================================
-- Features & security highlights:
-- 1. Visitors can create gifts and open a gift ONLY by exact 128-bit link_code.
-- 2. Visitors CANNOT list all gifts, list accounts, or list uploaded photos.
-- 3. Visitors CANNOT edit or delete gifts once created.
-- 4. Photos are restricted to images <= 1.5 MB with random UUID filenames.
-- 5. Server-side bcrypt password hashing (pgcrypto in `extensions` schema).
-- 6. Server-side brute-force lockout (5 failed attempts -> 5-minute cooldown).
-- 7. Backend audit log (`account_events`) and owner-only admin views
--    (`admin_dashboard_stats`, `admin_accounts_overview`) visible strictly
--    to the Supabase project owner (rituparnakundu03@gmail.com in Dashboard).
-- 8. Gifts expire after 31 December 2026 (2026-12-31T23:59:59Z).
-- ============================================================================

create extension if not exists pgcrypto with schema extensions;

-- ----------------------------------------------------------------------------
-- 1. Gift Trees
-- ----------------------------------------------------------------------------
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
  opened_count integer not null default 0 check (opened_count >= 0),
  last_opened_at timestamptz null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default '2026-12-31T23:59:59Z'::timestamptz
);

alter table public.gift_trees
  alter column expires_at set default '2026-12-31T23:59:59Z'::timestamptz;

alter table public.gift_trees
  add column if not exists recipient_username text null check (
    recipient_username is null
    or recipient_username ~ '^[a-z0-9._-]{3,24}$'
  );
alter table public.gift_trees
  add column if not exists opened_count integer not null default 0 check (opened_count >= 0);
alter table public.gift_trees
  add column if not exists last_opened_at timestamptz null;
alter table public.gift_trees
  add column if not exists creator_key_hash text null check (
    creator_key_hash is null
    or creator_key_hash ~ '^[0-9a-f]{64}$'
  );
alter table public.gift_trees
  add column if not exists parent_link_code text null check (
    parent_link_code is null
    or parent_link_code ~ '^[A-Za-z0-9_-]{16,64}$'
  );

create index if not exists idx_gift_trees_recipient_created
  on public.gift_trees (recipient_username, created_at desc)
  where recipient_username is not null;
create index if not exists idx_gift_trees_creator_key_hash
  on public.gift_trees (creator_key_hash)
  where creator_key_hash is not null;
create index if not exists idx_gift_trees_parent_link_code
  on public.gift_trees (parent_link_code)
  where parent_link_code is not null;
create index if not exists idx_gift_trees_expires_at on public.gift_trees (expires_at);
create index if not exists idx_gift_trees_created_at on public.gift_trees (created_at desc);

-- ----------------------------------------------------------------------------
-- 1b. Private Creator Notifications (strictly keyed by creator_key_hash)
-- ----------------------------------------------------------------------------
create table if not exists public.creator_notifications (
  id bigint generated always as identity primary key,
  creator_key_hash text not null check (creator_key_hash ~ '^[0-9a-f]{64}$'),
  event_type text not null check (event_type in ('gift_opened', 'tree_reply')),
  gift_link_code text not null check (gift_link_code ~ '^[A-Za-z0-9_-]{16,64}$'),
  reply_link_code text null check (
    reply_link_code is null
    or reply_link_code ~ '^[A-Za-z0-9_-]{16,64}$'
  ),
  actor_name text null,
  created_at timestamptz not null default now(),
  read_at timestamptz null
);

create index if not exists idx_creator_notifications_hash_created
  on public.creator_notifications (creator_key_hash, created_at desc);

-- Guarantee at most one first-open notification per gift link even under concurrency
create unique index if not exists idx_creator_notifications_first_open
  on public.creator_notifications (gift_link_code, event_type)
  where event_type = 'gift_opened';

alter table public.creator_notifications enable row level security;
revoke all on table public.creator_notifications from public, anon, authenticated;

-- Server-side SHA-256 helper for creator keys (never stores or compares raw keys)
create or replace function public.hash_creator_key(p_key text)
returns text
language sql
immutable
set search_path = public, extensions
as $$
  select encode(extensions.digest(convert_to(p_key, 'UTF8'), 'sha256'), 'hex');
$$;

revoke all on function public.hash_creator_key(text) from public, anon, authenticated;

alter table public.gift_trees enable row level security;
revoke all on table public.gift_trees from public, anon, authenticated;
grant insert on table public.gift_trees to anon, authenticated;

drop policy if exists "Allow anonymous gift creation" on public.gift_trees;
create policy "Allow anonymous gift creation"
  on public.gift_trees
  for insert
  to anon, authenticated
  with check (
    expires_at > now()
    and expires_at <= '2026-12-31T23:59:59Z'::timestamptz
    and opened_count = 0
    and last_opened_at is null
  );

-- ----------------------------------------------------------------------------
-- 2. Wish Accounts (Private — strictly accessed via SECURITY DEFINER RPCs)
-- ----------------------------------------------------------------------------
create table if not exists public.wish_accounts (
  username text primary key check (username ~ '^[a-z0-9._-]{3,24}$'),
  password_hash text not null,
  status text not null default 'active' check (status in ('active', 'disabled')),
  created_at timestamptz not null default now(),
  last_login_at timestamptz null,
  login_count integer not null default 0 check (login_count >= 0)
);

alter table public.wish_accounts
  add column if not exists status text not null default 'active' check (status in ('active', 'disabled'));
alter table public.wish_accounts
  add column if not exists last_login_at timestamptz null;
alter table public.wish_accounts
  add column if not exists login_count integer not null default 0 check (login_count >= 0);

create index if not exists idx_wish_accounts_created_at on public.wish_accounts (created_at desc);

alter table public.wish_accounts enable row level security;
revoke all on table public.wish_accounts from public, anon, authenticated;

-- ----------------------------------------------------------------------------
-- 3. Server-Side Login Rate Limiting / Lockout
-- ----------------------------------------------------------------------------
create table if not exists public.auth_attempts (
  username text primary key check (username ~ '^[a-z0-9._-]{3,24}$'),
  failed_attempts integer not null default 0 check (failed_attempts >= 0),
  window_started_at timestamptz not null default now(),
  locked_until timestamptz null,
  last_attempt_at timestamptz not null default now()
);

alter table public.auth_attempts enable row level security;
revoke all on table public.auth_attempts from public, anon, authenticated;

-- ----------------------------------------------------------------------------
-- 4. Backend Audit Log (Owner-only visibility in Supabase Dashboard)
-- ----------------------------------------------------------------------------
create table if not exists public.account_events (
  id bigint generated always as identity primary key,
  event_type text not null check (
    event_type in (
      'account_created',
      'login_success',
      'login_failed',
      'login_locked',
      'gift_created',
      'gift_opened'
    )
  ),
  username text null,
  link_code text null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_account_events_created_at
  on public.account_events (created_at desc);
create index if not exists idx_account_events_type_created
  on public.account_events (event_type, created_at desc);
create index if not exists idx_account_events_username
  on public.account_events (username, created_at desc)
  where username is not null;

alter table public.account_events enable row level security;
revoke all on table public.account_events from public, anon, authenticated;

-- Trigger: record every gift creation automatically
create or replace function public.log_gift_created_event()
returns trigger
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  insert into public.account_events (event_type, username, link_code, details)
  values (
    'gift_created',
    new.recipient_username,
    new.link_code,
    jsonb_build_object(
      'sender_name', new.sender_name,
      'tree_style', new.tree_style,
      'box_style', new.box_style,
      'has_photo', (new.photo_path is not null)
    )
  );
  return new;
end;
$$;

revoke all on function public.log_gift_created_event() from public, anon, authenticated;

drop trigger if exists trg_gift_trees_log_created on public.gift_trees;
create trigger trg_gift_trees_log_created
  after insert on public.gift_trees
  for each row
  execute function public.log_gift_created_event();

-- Helper: record failed login attempt with rolling 10-min window & 5-min lockout
create or replace function public.record_auth_failure(p_username text)
returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_attempts integer;
  v_locked_until timestamptz;
begin
  insert into public.auth_attempts (username, failed_attempts, window_started_at, last_attempt_at, locked_until)
  values (p_username, 1, now(), now(), null)
  on conflict (username) do update set
    failed_attempts = case
      when auth_attempts.window_started_at < now() - interval '10 minutes' then 1
      else auth_attempts.failed_attempts + 1
    end,
    window_started_at = case
      when auth_attempts.window_started_at < now() - interval '10 minutes' then now()
      else auth_attempts.window_started_at
    end,
    last_attempt_at = now(),
    locked_until = case
      when (
        case
          when auth_attempts.window_started_at < now() - interval '10 minutes' then 1
          else auth_attempts.failed_attempts + 1
        end
      ) >= 5 then now() + interval '5 minutes'
      else null
    end
  returning failed_attempts, locked_until into v_attempts, v_locked_until;

  insert into public.account_events (event_type, username, details)
  values (
    case when v_locked_until is not null then 'login_locked' else 'login_failed' end,
    p_username,
    jsonb_build_object(
      'failed_attempts', v_attempts,
      'locked_until', v_locked_until
    )
  );
end;
$$;

revoke all on function public.record_auth_failure(text) from public, anon, authenticated;

-- ----------------------------------------------------------------------------
-- 5. Public RPCs (tightly validated & granted explicitly to anon/authenticated)
-- ----------------------------------------------------------------------------

-- Fetch a single gift ONLY by exact link_code and track open count.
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
set search_path = public, extensions
as $$
declare
  v_row public.gift_trees%rowtype;
begin
  if p_link_code is null or p_link_code !~ '^[A-Za-z0-9_-]{16,64}$' then
    return;
  end if;

  update public.gift_trees g
  set
    opened_count = g.opened_count + 1,
    last_opened_at = now()
  where g.link_code = p_link_code
    and g.expires_at > now()
    and now() <= '2026-12-31T23:59:59Z'::timestamptz
  returning g.* into v_row;

  if not found then
    return;
  end if;

  insert into public.account_events (event_type, username, link_code, details)
  values (
    'gift_opened',
    v_row.recipient_username,
    v_row.link_code,
    jsonb_build_object('opened_count', v_row.opened_count)
  );

  -- Record a private first-open notification for the gift's creator
  if v_row.opened_count = 1 and v_row.creator_key_hash is not null then
    insert into public.creator_notifications (
      creator_key_hash,
      event_type,
      gift_link_code,
      actor_name
    )
    values (
      v_row.creator_key_hash,
      'gift_opened',
      v_row.link_code,
      v_row.sender_name
    )
    on conflict do nothing;
  end if;

  return query
  select
    v_row.link_code,
    v_row.sender_name,
    v_row.tree_style,
    v_row.decorations,
    v_row.box_style,
    v_row.wish,
    v_row.photo_path,
    v_row.created_at,
    v_row.expires_at;
end;
$$;

revoke all on function public.get_gift_tree(text) from public;
grant execute on function public.get_gift_tree(text) to anon, authenticated;

-- Create a gift atomically with optional private creator key & reply parent link
create or replace function public.create_gift_tree(
  p_link_code text,
  p_sender_name text,
  p_recipient_username text default null,
  p_tree_style text default 'classic-pine',
  p_decorations jsonb default '[]'::jsonb,
  p_box_style text default 'kraft-berry',
  p_wish text default '',
  p_photo_path text default null,
  p_expires_at timestamptz default '2026-12-31T23:59:59Z'::timestamptz,
  p_creator_key text default null,
  p_parent_link_code text default null
)
returns table (
  link_code text,
  created_at timestamptz,
  expires_at timestamptz
)
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_creator_hash text := null;
  v_parent_code text := null;
  v_parent_creator_hash text := null;
  v_clean_recipient text := null;
  v_created_at timestamptz;
  v_expires_at timestamptz;
begin
  if p_link_code is null or p_link_code !~ '^[A-Za-z0-9_-]{16,64}$' then
    raise exception 'Invalid link code';
  end if;
  if p_sender_name is null or char_length(trim(p_sender_name)) not between 1 and 40 then
    raise exception 'Invalid sender name';
  end if;
  if p_wish is null or char_length(trim(p_wish)) not between 1 and 500 then
    raise exception 'Invalid wish';
  end if;
  if p_expires_at <= now() or p_expires_at > '2026-12-31T23:59:59Z'::timestamptz then
    raise exception 'Invalid expiry timestamp';
  end if;

  if p_recipient_username is not null and trim(p_recipient_username) <> '' then
    v_clean_recipient := regexp_replace(lower(trim(p_recipient_username)), '^@+', '');
    if v_clean_recipient !~ '^[a-z0-9._-]{3,24}$' then
      raise exception 'Invalid recipient username';
    end if;
  end if;

  if p_creator_key is not null and char_length(trim(p_creator_key)) between 24 and 128 then
    v_creator_hash := public.hash_creator_key(trim(p_creator_key));
  end if;

  if p_parent_link_code is not null and trim(p_parent_link_code) ~ '^[A-Za-z0-9_-]{16,64}$' then
    v_parent_code := trim(p_parent_link_code);
    select g.creator_key_hash into v_parent_creator_hash
    from public.gift_trees g
    where g.link_code = v_parent_code
      and g.expires_at > now();
  end if;

  insert into public.gift_trees (
    link_code,
    sender_name,
    recipient_username,
    tree_style,
    decorations,
    box_style,
    wish,
    photo_path,
    expires_at,
    creator_key_hash,
    parent_link_code
  )
  values (
    p_link_code,
    trim(p_sender_name),
    v_clean_recipient,
    p_tree_style,
    coalesce(p_decorations, '[]'::jsonb),
    p_box_style,
    trim(p_wish),
    p_photo_path,
    p_expires_at,
    v_creator_hash,
    v_parent_code
  )
  returning gift_trees.created_at, gift_trees.expires_at into v_created_at, v_expires_at;

  -- Notify the original creator when a friend makes & shares a tree back
  -- (skip self-notifications if the same browser replies to its own gift)
  if v_parent_creator_hash is not null
     and (v_creator_hash is null or v_parent_creator_hash <> v_creator_hash) then
    insert into public.creator_notifications (
      creator_key_hash,
      event_type,
      gift_link_code,
      reply_link_code,
      actor_name
    )
    values (
      v_parent_creator_hash,
      'tree_reply',
      v_parent_code,
      p_link_code,
      trim(p_sender_name)
    );
  end if;

  return query select p_link_code, v_created_at, v_expires_at;
end;
$$;

revoke all on function public.create_gift_tree(
  text, text, text, text, jsonb, text, text, text, timestamptz, text, text
) from public;
grant execute on function public.create_gift_tree(
  text, text, text, text, jsonb, text, text, text, timestamptz, text, text
) to anon, authenticated;

-- Fetch notifications belonging strictly to the caller's private creator key
create or replace function public.get_creator_notifications(p_creator_key text)
returns table (
  id bigint,
  event_type text,
  gift_link_code text,
  reply_link_code text,
  actor_name text,
  created_at timestamptz,
  read_at timestamptz
)
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_hash text;
begin
  if p_creator_key is null or char_length(trim(p_creator_key)) not between 24 and 128 then
    return;
  end if;

  v_hash := public.hash_creator_key(trim(p_creator_key));

  return query
  select
    n.id,
    n.event_type,
    n.gift_link_code,
    n.reply_link_code,
    n.actor_name,
    n.created_at,
    n.read_at
  from public.creator_notifications n
  where n.creator_key_hash = v_hash
  order by n.created_at desc
  limit 50;
end;
$$;

revoke all on function public.get_creator_notifications(text) from public;
grant execute on function public.get_creator_notifications(text) to anon, authenticated;

-- Mark creator notifications as read (strictly scoped to caller's private key)
create or replace function public.mark_creator_notifications_read(
  p_creator_key text,
  p_ids bigint[] default null
)
returns integer
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_hash text;
  v_count integer;
begin
  if p_creator_key is null or char_length(trim(p_creator_key)) not between 24 and 128 then
    return 0;
  end if;

  v_hash := public.hash_creator_key(trim(p_creator_key));

  update public.creator_notifications n
  set read_at = now()
  where n.creator_key_hash = v_hash
    and n.read_at is null
    and (p_ids is null or n.id = any(p_ids));

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke all on function public.mark_creator_notifications_read(text, bigint[]) from public;
grant execute on function public.mark_creator_notifications_read(text, bigint[]) to anon, authenticated;

-- Register a new wish inbox account (bcrypt hash, never plaintext)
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
  v_created timestamptz;
begin
  if v_user !~ '^[a-z0-9._-]{3,24}$' then
    raise exception 'Invalid username';
  end if;
  if p_password is null or char_length(p_password) <> 4 or p_password ~ '\s' or p_password ~ '[\x00-\x1F\x7F]' then
    raise exception 'Password must be exactly 4 characters';
  end if;

  begin
    insert into public.wish_accounts (username, password_hash)
    values (v_user, crypt(p_password, gen_salt('bf', 10)))
    returning wish_accounts.created_at into v_created;
  exception
    when unique_violation then
      raise exception 'Username already taken';
  end;

  insert into public.account_events (event_type, username, details)
  values ('account_created', v_user, jsonb_build_object('source', 'web'));

  return query select v_user, v_created;
end;
$$;

revoke all on function public.register_wish_account(text, text) from public;
grant execute on function public.register_wish_account(text, text) to anon, authenticated;

-- Verify account credentials with server-side brute-force protection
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
  v_locked_until timestamptz;
  v_created timestamptz;
  v_login_count integer;
begin
  if v_user !~ '^[a-z0-9._-]{3,24}$' or p_password is null or char_length(p_password) <> 4 then
    return;
  end if;

  select a.locked_until into v_locked_until
  from public.auth_attempts a
  where a.username = v_user;

  if v_locked_until is not null and v_locked_until > now() then
    raise exception 'Too many failed attempts. Please wait a few minutes and try again.';
  end if;

  if not exists (select 1 from public.wish_accounts w where w.username = v_user) then
    perform public.record_auth_failure(v_user);
    raise exception 'Account not found';
  end if;

  if exists (select 1 from public.wish_accounts w where w.username = v_user and w.status <> 'active') then
    raise exception 'Account is disabled';
  end if;

  update public.wish_accounts w
  set
    last_login_at = now(),
    login_count = w.login_count + 1
  where w.username = v_user
    and w.status = 'active'
    and w.password_hash = crypt(p_password, w.password_hash)
  returning w.created_at, w.login_count into v_created, v_login_count;

  if not found then
    perform public.record_auth_failure(v_user);
    return;
  end if;

  delete from public.auth_attempts where auth_attempts.username = v_user;

  insert into public.account_events (event_type, username, details)
  values ('login_success', v_user, jsonb_build_object('login_count', v_login_count));

  return query select v_user, v_created;
end;
$$;

revoke all on function public.verify_wish_account(text, text) from public;
grant execute on function public.verify_wish_account(text, text) to anon, authenticated;

-- Fetch all active wishes addressed to the authenticated account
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
  v_locked_until timestamptz;
begin
  if v_user !~ '^[a-z0-9._-]{3,24}$' or p_password is null or char_length(p_password) <> 4 then
    return;
  end if;

  select a.locked_until into v_locked_until
  from public.auth_attempts a
  where a.username = v_user;

  if v_locked_until is not null and v_locked_until > now() then
    raise exception 'Too many failed attempts. Please wait a few minutes and try again.';
  end if;

  if not exists (
    select 1
    from public.wish_accounts w
    where w.username = v_user
      and w.status = 'active'
      and w.password_hash = crypt(p_password, w.password_hash)
  ) then
    perform public.record_auth_failure(v_user);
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
    and now() <= '2026-12-31T23:59:59Z'::timestamptz
  order by g.created_at desc
  limit 200;
end;
$$;

revoke all on function public.get_received_wishes(text, text) from public;
grant execute on function public.get_received_wishes(text, text) to anon, authenticated;

-- ----------------------------------------------------------------------------
-- 6. Owner-Only Admin Views (Supabase Dashboard -> Table Editor / SQL Editor)
--    Strictly inaccessible to anon/authenticated public visitors.
-- ----------------------------------------------------------------------------
create or replace view public.admin_dashboard_stats
with (security_invoker = true) as
select
  (select count(*) from public.wish_accounts) as total_accounts,
  (select count(*) from public.wish_accounts where last_login_at >= now() - interval '24 hours') as active_accounts_last_24h,
  (select count(*) from public.gift_trees) as total_gifts,
  (select count(*) from public.gift_trees where expires_at > now()) as active_gifts,
  (select count(*) from public.gift_trees where photo_path is not null) as gifts_with_photos,
  (select count(*) from public.gift_trees where recipient_username is not null) as gifts_addressed_to_accounts,
  (select coalesce(sum(opened_count), 0) from public.gift_trees) as total_gift_opens,
  (select coalesce(sum(login_count), 0) from public.wish_accounts) as total_logins,
  (select count(*) from public.account_events where event_type in ('login_failed', 'login_locked') and created_at >= now() - interval '24 hours') as failed_logins_last_24h,
  (select count(*) from public.auth_attempts where locked_until > now()) as currently_locked_usernames,
  (select max(created_at) from public.wish_accounts) as last_account_created_at,
  (select max(created_at) from public.gift_trees) as last_gift_created_at;

revoke all on public.admin_dashboard_stats from public, anon, authenticated;

create or replace view public.admin_accounts_overview
with (security_invoker = true) as
select
  w.username,
  w.status,
  w.created_at,
  w.last_login_at,
  w.login_count,
  count(g.id) as wishes_received,
  count(g.id) filter (where g.photo_path is not null) as wishes_with_photos_received,
  max(g.created_at) as last_wish_received_at,
  coalesce(aa.failed_attempts, 0) as recent_failed_attempts,
  aa.locked_until
from public.wish_accounts w
left join public.gift_trees g on g.recipient_username = w.username
left join public.auth_attempts aa on aa.username = w.username
group by w.username, w.status, w.created_at, w.last_login_at, w.login_count, aa.failed_attempts, aa.locked_until
order by w.created_at desc;

revoke all on public.admin_accounts_overview from public, anon, authenticated;

-- ----------------------------------------------------------------------------
-- 7. Storage Bucket for Gift Photos
-- ----------------------------------------------------------------------------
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
create policy "Allow anonymous photo upload"
  on storage.objects
  for insert
  to anon, authenticated
  with check (
    bucket_id = 'gift-photos'
    and name ~ '^[0-9a-f-]{36}\.(jpg|jpeg|png|webp|gif)$'
  );

-- Refresh PostgREST schema cache so all tables/RPCs are immediately available
notify pgrst, 'reload schema';

-- ----------------------------------------------------------------------------
-- 8. Optional Scheduled Cleanup After 31 December 2026 (pg_cron)
-- ----------------------------------------------------------------------------
-- select cron.schedule(
--   'delete-expired-christmas-gifts',
--   '0 3 * * *',
--   $$
--     delete from storage.objects
--     where bucket_id = 'gift-photos'
--       and name in (
--         select photo_path from public.gift_trees
--         where photo_path is not null
--           and (expires_at <= now() or now() > '2026-12-31T23:59:59Z'::timestamptz)
--       );
--     delete from public.gift_trees
--     where expires_at <= now() or now() > '2026-12-31T23:59:59Z'::timestamptz;
--   $$
-- );
