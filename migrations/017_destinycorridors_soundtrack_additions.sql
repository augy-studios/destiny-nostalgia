-- Destiny Corridors Trivia: songs and composers an admin adds to the
-- Soundtrack game's list, on top of the ones that ship with the site
-- (main-site/js/games/soundtrack-tracks.js and soundtrack-catalogue.js).
--
-- Run in the Supabase SQL editor, after 016. Safe to run again.
--
-- One row for each thing that was added. kind says what it is:
--
--   composer   id: the composer's id             data: { name }
--   release    id: the release's slug            data: { name, game, year }
--   track      id: the track's id                data: { release, title, composers, seconds, disc, number }
--   credit     id: "<track id>/<composer id>"    data: { composer }
--              one more composer on a track that is on the list already
--
--   track_id   the track a "track" or "credit" row is about, else null
--
-- The API (main-site/api/_lib/soundtrack-additions.js) checks everything it
-- writes here. A game keeps the names it was made with, so taking a row out
-- never changes a game that was already played.

begin;

create table if not exists destinycorridors_soundtrack_additions (
  kind text not null check (kind in ('composer', 'release', 'track', 'credit')),
  id text not null check (length(id) between 1 and 130),
  track_id text check (length(track_id) <= 60),
  data jsonb not null check (jsonb_typeof(data) = 'object' and octet_length(data::text) <= 4000),
  added_by uuid references destinycorridors_users(id) on delete set null,
  added_at timestamptz not null default now(),
  primary key (kind, id),
  check ((kind in ('track', 'credit')) = (track_id is not null))
);

-- Same access model as every other table: row level security on, no
-- policies, and no grant to the browser roles, so only the site's API can
-- read or write.
alter table destinycorridors_soundtrack_additions enable row level security;
revoke all on destinycorridors_soundtrack_additions from anon, authenticated;

commit;
