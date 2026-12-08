-- Paste into the Supabase SQL editor and run once. Safe to re-run: every statement is idempotent.
-- Same content as migrations/20261206*.sql and 20261208*.sql, in order. The backend needs SUPABASE_SERVICE_ROLE_KEY
-- set to read these tables, because row-level security is on and there are no policies.

begin;

-- ===== 20261206_add_notifications.sql
-- In-app notifications and the opt-in weekly new-release email digest.
create table if not exists notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  type text not null,
  title text not null,
  body text not null default '',
  link text,
  dedupe_key text not null,
  read_at timestamptz,
  emailed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, dedupe_key)
);

create index if not exists notifications_user_created_idx on notifications (user_id, created_at desc);

-- Default-deny, consistent with the RLS lockdown: only the backend's service role may access it.
alter table notifications enable row level security;

alter table users add column if not exists release_digest_opt_in boolean not null default false;


-- ===== 20261206b_add_user_integrations.sql
-- Third-party scrobbling connections. Tokens are encrypted by the backend before insert.
create table if not exists user_integrations (
  user_id uuid not null references users(id) on delete cascade,
  provider text not null check (provider in ('listenbrainz', 'lastfm')),
  token_encrypted text not null,
  username text not null default '',
  created_at timestamptz not null default now(),
  primary key (user_id, provider)
);

alter table user_integrations enable row level security;


-- ===== 20261206c_add_song_lyrics_index.sql
-- Search index for lyrics. Filled by `npm run lyrics:index`; never exposed in full to clients.
-- An empty `lyrics` value means "looked up, none found" so it isn't fetched again.
create table if not exists song_lyrics_index (
  song_id uuid primary key references songs(id) on delete cascade,
  lyrics text not null default '',
  embedding jsonb,
  updated_at timestamptz not null default now()
);

alter table song_lyrics_index enable row level security;


-- ===== 20261208_songs_sort_indexes.sql
-- The song list sorts 250k+ songs; without these it hits the statement timeout.
create index if not exists idx_songs_published_created_at on public.songs (created_at desc) where is_published;
create index if not exists idx_songs_published_play_count on public.songs (play_count desc) where is_published;
create index if not exists idx_songs_published_release_year on public.songs (release_year desc) where is_published;
create index if not exists idx_songs_published_title on public.songs (title) where is_published;


commit;

-- Check: should list all three tables with rls_enabled = true, and the new users column.
select c.relname as table_name, c.relrowsecurity as rls_enabled
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relname in ('notifications', 'user_integrations', 'song_lyrics_index');
select column_name from information_schema.columns
where table_schema = 'public' and table_name = 'users' and column_name = 'release_digest_opt_in';
