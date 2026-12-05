-- Search index for lyrics. Filled by `npm run lyrics:index`; never exposed in full to clients.
-- An empty `lyrics` value means "looked up, none found" so it isn't fetched again.
create table if not exists song_lyrics_index (
  song_id uuid primary key references songs(id) on delete cascade,
  lyrics text not null default '',
  embedding jsonb,
  updated_at timestamptz not null default now()
);

alter table song_lyrics_index enable row level security;
