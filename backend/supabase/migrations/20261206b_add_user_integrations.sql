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
