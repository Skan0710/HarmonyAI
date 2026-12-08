-- The song list (GET /api/songs) filters on is_published and sorts by one of
-- created_at, play_count, release_year or title. With 250k+ songs and no index
-- on those columns, every page sorted the whole table and hit the statement
-- timeout. Partial indexes cover only published songs, the rows the list reads.

create index if not exists idx_songs_published_created_at
  on public.songs (created_at desc) where is_published;

create index if not exists idx_songs_published_play_count
  on public.songs (play_count desc) where is_published;

create index if not exists idx_songs_published_release_year
  on public.songs (release_year desc) where is_published;

create index if not exists idx_songs_published_title
  on public.songs (title) where is_published;
