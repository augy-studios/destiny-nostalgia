-- Destiny Corridors Trivia: the uploaded MP3s behind the Soundtrack game.
--
-- Run in the Supabase SQL editor, after 015 (it needs only 001). Safe to
-- run again.
--
-- An admin uploads MP3s of official soundtrack tracks on the Account page.
-- The files go in a private bucket and nobody can read them from outside:
-- the site's API sends players 5 second clips only (GET /api/clip).
--
--   track_id      the track's id in main-site/js/games/soundtrack-tracks.js
--   storage_path  the file in the bucket, "<track id>/<uuid>.mp3"
--   bytes         the file's size
--   duration_ms   how long the track is
--   offsets       where the MP3 frame that sounds at each whole second
--                 starts in the file: offsets for second 0, 1, 2 and so on
--   levels        how loud each whole second is, in whole dB (-23, say), so
--                 the game can skip silence. Empty when not known
--   uploaded_by   the admin who uploaded it

begin;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('destinycorridors-soundtrack', 'destinycorridors-soundtrack', false, 41943040, array['audio/mpeg'])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create table if not exists destinycorridors_soundtrack_files (
  track_id text primary key check (track_id ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(track_id) <= 60),
  storage_path text not null unique,
  bytes integer not null check (bytes between 1 and 41943040),
  duration_ms integer not null check (duration_ms between 1 and 7200000),
  offsets integer[] not null check (cardinality(offsets) between 1 and 7201),
  levels smallint[] not null default '{}' check (cardinality(levels) <= 7201),
  uploaded_by uuid references destinycorridors_users(id) on delete set null,
  uploaded_at timestamptz not null default now()
);

-- Same access model as every other table: row level security on, no
-- policies, so only the service role key (the site's API) can read or write.
alter table destinycorridors_soundtrack_files enable row level security;
-- A second guard, as 012 does: the browser roles get no grant on it at all.
revoke all on destinycorridors_soundtrack_files from anon, authenticated;

commit;
