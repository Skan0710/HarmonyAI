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
