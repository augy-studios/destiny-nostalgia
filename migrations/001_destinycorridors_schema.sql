-- Destiny Corridors Trivia (corridors.uwuapps.org) schema, in the shared
-- uwuapps Supabase project. Paste into the Supabase SQL editor and run once.
-- Safe to run again: everything is "if not exists", "or replace" or
-- "on conflict do nothing".
--
-- Access model: only the Vercel functions in main-site/api touch these
-- tables, with the service role key. Row level security is on with no
-- policies, so the anon key reads and writes nothing.
--
-- Never edit this file once it has been run. Changes go in a new numbered
-- file after it.

-- ---------------------------------------------------------------------------
-- Rate limits
-- ---------------------------------------------------------------------------

-- Fixed window counters, keyed by a bucket such as "login:<hashed ip>".
create table if not exists destinycorridors_rate_limits (
  bucket text primary key,
  window_start timestamptz not null,
  hits int not null
);

-- True while the bucket is under its limit. One statement, so two hits at
-- once cannot both read the old count.
create or replace function destinycorridors_hit(p_bucket text, p_window_seconds int, p_max int)
returns boolean
language sql
volatile
as $$
  insert into destinycorridors_rate_limits as r (bucket, window_start, hits)
  values (p_bucket, now(), 1)
  on conflict (bucket) do update set
    window_start = case
      when r.window_start < now() - make_interval(secs => p_window_seconds) then now()
      else r.window_start end,
    hits = case
      when r.window_start < now() - make_interval(secs => p_window_seconds) then 1
      else r.hits + 1 end
  returning hits <= p_max;
$$;

-- ---------------------------------------------------------------------------
-- Accounts: register, then wait for an admin to approve
-- ---------------------------------------------------------------------------

-- Accounts are only for people who write questions and for admins. Playing
-- needs no account; the leaderboard uses a name saved in the browser.
create table if not exists destinycorridors_users (
  id uuid primary key default gen_random_uuid(),
  username text not null unique check (username ~ '^[a-z0-9_]{3,30}$'),
  display_name text not null check (char_length(display_name) between 1 and 40),
  email text not null unique,
  password_hash text not null,          -- bcrypt
  is_approved boolean not null default false,
  is_admin boolean not null default false,
  approved_by uuid references destinycorridors_users(id) on delete set null,
  approved_at timestamptz,
  last_login_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Sessions. The browser holds a random token; only its SHA-256 is stored, so
-- a leaked table cannot be replayed as logins.
create table if not exists destinycorridors_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references destinycorridors_users(id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index if not exists destinycorridors_sessions_user on destinycorridors_sessions (user_id);
create index if not exists destinycorridors_sessions_expires on destinycorridors_sessions (expires_at);

-- The first admin. After registering on the site, run this once with your
-- own username:
-- update destinycorridors_users set is_admin = true, is_approved = true, approved_at = now()
-- where username = 'your_username';

-- ---------------------------------------------------------------------------
-- The info base
-- ---------------------------------------------------------------------------
-- One table per kind of thing. Every table shares the same core columns so
-- one API route can serve them all:
--   slug          stable id, lowercase-hyphenated, e.g. "european-dead-zone"
--   name          display name
--   games         which games it belongs to: {d1}, {d2} or {d1,d2}
--   summary       one or two sentences in our own words
--   details       anything else, as JSON
--   source_urls   where the facts came from
--   bungie        Bungie manifest references, e.g. {"d2": {"def": "DestinyDestinationDefinition", "hash": 123}}
--   sort_order    for lists with a natural order
-- References to other info base rows are slugs, not foreign keys, so seed
-- data and the Bungie sync can load in any order.

create table if not exists destinycorridors_releases (
  id bigint generated always as identity primary key,
  slug text not null unique,
  name text not null,
  games text[] not null default '{}' check (games <@ array['d1', 'd2']::text[]),
  summary text,
  details jsonb not null default '{}',
  source_urls text[] not null default '{}',
  bungie jsonb not null default '{}',
  sort_order int not null default 0,
  kind text not null check (kind in ('game', 'expansion', 'dlc', 'season', 'episode', 'event', 'update', 'other')),
  released_on date,
  ended_on date,
  year_label text,                      -- "Year 1", "Year 7"
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Real world history: the studio, the releases, the business, the community.
create table if not exists destinycorridors_history (
  id bigint generated always as identity primary key,
  slug text not null unique,
  name text not null,                   -- the headline
  games text[] not null default '{}' check (games <@ array['d1', 'd2']::text[]),
  summary text,
  details jsonb not null default '{}',
  source_urls text[] not null default '{}',
  bungie jsonb not null default '{}',
  sort_order int not null default 0,
  occurred_on date,
  kind text not null default 'other' check (kind in ('studio', 'release', 'business', 'community', 'vault', 'media', 'other')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- The in-universe timeline, in story order.
create table if not exists destinycorridors_lore_timeline (
  id bigint generated always as identity primary key,
  slug text not null unique,
  name text not null,
  games text[] not null default '{}' check (games <@ array['d1', 'd2']::text[]),
  summary text,
  details jsonb not null default '{}',
  source_urls text[] not null default '{}',
  bungie jsonb not null default '{}',
  sort_order int not null default 0,    -- story order
  era text,                             -- "Golden Age", "Dark Age", "The Last City"
  when_text text,                       -- in-universe date, if known, as written
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists destinycorridors_destinations (
  id bigint generated always as identity primary key,
  slug text not null unique,
  name text not null,
  games text[] not null default '{}' check (games <@ array['d1', 'd2']::text[]),
  summary text,
  details jsonb not null default '{}',
  source_urls text[] not null default '{}',
  bungie jsonb not null default '{}',
  sort_order int not null default 0,
  body text,                            -- the planet, moon or place it is on
  kind text,                            -- "patrol zone", "social space", "planet", ...
  introduced_in text,                   -- releases.slug
  vaulted_in text,                      -- releases.slug, if removed from the game
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists destinycorridors_characters (
  id bigint generated always as identity primary key,
  slug text not null unique,
  name text not null,
  games text[] not null default '{}' check (games <@ array['d1', 'd2']::text[]),
  summary text,
  details jsonb not null default '{}',
  source_urls text[] not null default '{}',
  bungie jsonb not null default '{}',
  sort_order int not null default 0,
  aliases text[] not null default '{}',
  species text,                         -- species.slug
  affiliation text,                     -- factions.slug, or free text
  role text,
  first_appearance text,                -- releases.slug
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists destinycorridors_classes (
  id bigint generated always as identity primary key,
  slug text not null unique,
  name text not null,
  games text[] not null default '{}' check (games <@ array['d1', 'd2']::text[]),
  summary text,
  details jsonb not null default '{}',
  source_urls text[] not null default '{}',
  bungie jsonb not null default '{}',
  sort_order int not null default 0,
  role text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Damage types and the powers behind them: Arc, Solar, Void, Stasis, Strand,
-- Kinetic, Prismatic.
create table if not exists destinycorridors_elements (
  id bigint generated always as identity primary key,
  slug text not null unique,
  name text not null,
  games text[] not null default '{}' check (games <@ array['d1', 'd2']::text[]),
  summary text,
  details jsonb not null default '{}',
  source_urls text[] not null default '{}',
  bungie jsonb not null default '{}',
  sort_order int not null default 0,
  kind text,                            -- "light", "darkness", "kinetic", "both"
  introduced_in text,                   -- releases.slug
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists destinycorridors_subclasses (
  id bigint generated always as identity primary key,
  slug text not null unique,
  name text not null,
  games text[] not null default '{}' check (games <@ array['d1', 'd2']::text[]),
  summary text,
  details jsonb not null default '{}',
  source_urls text[] not null default '{}',
  bungie jsonb not null default '{}',
  sort_order int not null default 0,
  class_slug text,                      -- classes.slug
  element_slug text,                    -- elements.slug
  introduced_in text,                   -- releases.slug
  supers text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Playable races, enemy species and others: Human, Awoken, Exo, Eliksni,
-- Hive, Vex, Cabal, Taken, Scorn, Dread and so on.
create table if not exists destinycorridors_species (
  id bigint generated always as identity primary key,
  slug text not null unique,
  name text not null,
  games text[] not null default '{}' check (games <@ array['d1', 'd2']::text[]),
  summary text,
  details jsonb not null default '{}',
  source_urls text[] not null default '{}',
  bungie jsonb not null default '{}',
  sort_order int not null default 0,
  kind text,                            -- "playable", "enemy", "ally", "other"
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists destinycorridors_factions (
  id bigint generated always as identity primary key,
  slug text not null unique,
  name text not null,
  games text[] not null default '{}' check (games <@ array['d1', 'd2']::text[]),
  summary text,
  details jsonb not null default '{}',
  source_urls text[] not null default '{}',
  bungie jsonb not null default '{}',
  sort_order int not null default 0,
  kind text,                            -- "city faction", "enemy house", "order", ...
  species_slug text,                    -- species.slug, for enemy factions
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Raids, dungeons, strikes, campaigns, PvP and PvE modes.
create table if not exists destinycorridors_activities (
  id bigint generated always as identity primary key,
  slug text not null unique,
  name text not null,
  games text[] not null default '{}' check (games <@ array['d1', 'd2']::text[]),
  summary text,
  details jsonb not null default '{}',
  source_urls text[] not null default '{}',
  bungie jsonb not null default '{}',
  sort_order int not null default 0,
  kind text,                            -- "raid", "dungeon", "strike", "campaign", "pvp mode", "pve mode", ...
  destination_slug text,                -- destinations.slug
  introduced_in text,                   -- releases.slug
  released_on date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists destinycorridors_bosses (
  id bigint generated always as identity primary key,
  slug text not null unique,
  name text not null,
  games text[] not null default '{}' check (games <@ array['d1', 'd2']::text[]),
  summary text,
  details jsonb not null default '{}',
  source_urls text[] not null default '{}',
  bungie jsonb not null default '{}',
  sort_order int not null default 0,
  species_slug text,                    -- species.slug
  activity_slug text,                   -- activities.slug, where it is fought
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists destinycorridors_vendors (
  id bigint generated always as identity primary key,
  slug text not null unique,
  name text not null,
  games text[] not null default '{}' check (games <@ array['d1', 'd2']::text[]),
  summary text,
  details jsonb not null default '{}',
  source_urls text[] not null default '{}',
  bungie jsonb not null default '{}',
  sort_order int not null default 0,
  location text,                        -- destinations.slug, or free text
  character_slug text,                  -- characters.slug, if the vendor is one
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Standalone facts, for "did you know" and trivia.
create table if not exists destinycorridors_facts (
  id bigint generated always as identity primary key,
  slug text not null unique,
  name text not null,                   -- a short title
  games text[] not null default '{}' check (games <@ array['d1', 'd2']::text[]),
  summary text,                         -- the fact itself
  details jsonb not null default '{}',
  source_urls text[] not null default '{}',
  bungie jsonb not null default '{}',
  sort_order int not null default 0,
  category text,                        -- "lore", "development", "gameplay", "community", ...
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Raw definitions from Bungie's manifest, filled by scripts/sync-bungie.mjs.
-- Weapons, armour and everything else the curated tables do not cover live
-- here, ready for later games.
create table if not exists destinycorridors_manifest (
  game text not null check (game in ('d1', 'd2')),
  definition text not null,             -- "DestinyInventoryItemDefinition"
  hash bigint not null,
  name text,
  description text,
  icon text,                            -- path on https://www.bungie.net
  data jsonb not null,
  synced_at timestamptz not null default now(),
  primary key (game, definition, hash)
);

create index if not exists destinycorridors_manifest_name on destinycorridors_manifest (game, definition, lower(name));

-- ---------------------------------------------------------------------------
-- The question bank
-- ---------------------------------------------------------------------------

-- Written on the site by approved accounts. A question from an admin goes
-- live at once; anyone else's waits as "pending" until an admin approves it.
create table if not exists destinycorridors_questions (
  id uuid primary key default gen_random_uuid(),
  category text not null check (category in ('location', 'boss', 'lore', 'weapon', 'armor', 'character', 'activity', 'general')),
  games text[] not null default '{}' check (games <@ array['d1', 'd2']::text[] and cardinality(games) >= 1),
  prompt text not null check (char_length(prompt) between 3 and 300),
  image_path text,                      -- object path in the destinycorridors-questions bucket
  image_credit text check (image_credit is null or char_length(image_credit) <= 80),
  choices jsonb not null check (jsonb_typeof(choices) = 'array' and jsonb_array_length(choices) between 2 and 6),
  answer smallint not null check (answer >= 0 and answer < 6),
  explanation text check (explanation is null or char_length(explanation) <= 600),
  infobase_ref text,                    -- "<table>:<slug>", e.g. "destinations:european-dead-zone"
  requires text,                        -- releases.slug of paid content needed; null = free to play
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  review_note text check (review_note is null or char_length(review_note) <= 300),
  created_by uuid references destinycorridors_users(id) on delete set null,
  reviewed_by uuid references destinycorridors_users(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (answer < jsonb_array_length(choices))
);

create index if not exists destinycorridors_questions_status on destinycorridors_questions (status, category);
create index if not exists destinycorridors_questions_author on destinycorridors_questions (created_by, created_at desc);

-- Question images. Public to read, so games and the offline cache can load
-- them directly; written only through signed upload URLs from the API.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('destinycorridors-questions', 'destinycorridors-questions', true, 5242880,
        array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- Games, the leaderboard and replays
-- ---------------------------------------------------------------------------
-- The rules of each game are not in here. The API rebuilds every finished
-- game from its seed and its action log with the same code the browser plays
-- with, checks its timing against the server's clock, scores it, and only
-- then stores the result.

-- A game started while online. started_at is the server's clock.
create table if not exists destinycorridors_games (
  id uuid primary key default gen_random_uuid(),
  game text not null check (game ~ '^[a-z0-9-]{2,40}$'),   -- the game type, from the registry
  rules_version int not null,
  seed text not null,
  custom_seed boolean not null,         -- true: a seed the player pasted, never ranked
  context jsonb not null default '{}',  -- what the server handed the game at start, e.g. question ids
  client_key text not null,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  log text,                             -- the packed action log, as finished
  score int check (score is null or score >= 0),
  turns int,
  duration_ms int,
  undos int,
  verified boolean not null default false,
  submitted boolean not null default false
);

create index if not exists destinycorridors_games_started on destinycorridors_games (started_at);

create table if not exists destinycorridors_leaderboard (
  id bigint generated always as identity primary key,
  game text not null,
  name text not null,
  score int not null check (score >= 0),
  turns int not null,
  duration_ms int not null,
  game_id uuid not null unique references destinycorridors_games(id) on delete cascade,
  started_at timestamptz not null,
  ended_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index if not exists destinycorridors_lb_name on destinycorridors_leaderboard (game, lower(name), score desc);

-- Each name's best game, per game type. The earliest of an equal top score
-- wins.
create or replace view destinycorridors_leaderboard_best
with (security_invoker = true) as
select distinct on (game, lower(name)) game, name, score, turns, duration_ms, created_at
from destinycorridors_leaderboard
order by game, lower(name), score desc, created_at asc;

-- Every ranked game added up per name, per game type.
create or replace view destinycorridors_leaderboard_total
with (security_invoker = true) as
select
  game,
  (array_agg(name order by created_at desc))[1] as name,
  sum(score)::bigint as total,
  count(*)::int as games,
  max(score) as best,
  max(created_at) as last_at
from destinycorridors_leaderboard
group by game, lower(name);

-- Puts a verified, finished game on the board under a name.
create or replace function destinycorridors_submit(p_game_id uuid, p_client_key text, p_name text)
returns table (status text, best_score int, rank bigint, total bigint, games int, total_rank bigint)
language plpgsql
volatile
as $$
#variable_conflict use_column
declare
  v_game destinycorridors_games%rowtype;
  v_best int;
  v_best_at timestamptz;
  v_total bigint;
  v_games int;
begin
  select * into v_game from destinycorridors_games where id = p_game_id for update;
  if not found then
    return query select 'not_found'::text, null::int, null::bigint, null::bigint, null::int, null::bigint; return;
  end if;
  if v_game.client_key <> p_client_key then
    return query select 'not_yours'::text, null::int, null::bigint, null::bigint, null::int, null::bigint; return;
  end if;
  if v_game.finished_at is null or not v_game.verified then
    return query select 'unfinished'::text, null::int, null::bigint, null::bigint, null::int, null::bigint; return;
  end if;
  if v_game.custom_seed then
    return query select 'custom_seed'::text, null::int, null::bigint, null::bigint, null::int, null::bigint; return;
  end if;
  if v_game.submitted then
    return query select 'already_submitted'::text, null::int, null::bigint, null::bigint, null::int, null::bigint; return;
  end if;
  if v_game.finished_at < now() - interval '1 hour' then
    return query select 'expired'::text, null::int, null::bigint, null::bigint, null::int, null::bigint; return;
  end if;

  -- One name cannot be in two places at once: no two of its ranked games
  -- may overlap in time.
  perform pg_advisory_xact_lock(hashtext('destinycorridors_submit:' || lower(p_name)));
  if exists (
    select 1 from destinycorridors_leaderboard l
    where lower(l.name) = lower(p_name)
      and l.started_at < v_game.finished_at
      and l.ended_at > v_game.started_at
  ) then
    return query select 'overlap'::text, null::int, null::bigint, null::bigint, null::int, null::bigint; return;
  end if;

  update destinycorridors_games set submitted = true where id = p_game_id;
  insert into destinycorridors_leaderboard (game, name, score, turns, duration_ms, game_id, started_at, ended_at)
  values (v_game.game, p_name, v_game.score, v_game.turns, v_game.duration_ms, p_game_id, v_game.started_at, v_game.finished_at);

  select b.score, b.created_at into v_best, v_best_at
  from destinycorridors_leaderboard_best b
  where b.game = v_game.game and lower(b.name) = lower(p_name);

  select t.total, t.games into v_total, v_games
  from destinycorridors_leaderboard_total t
  where t.game = v_game.game and lower(t.name) = lower(p_name);

  return query select
    'ok'::text,
    v_best,
    (select count(*) + 1 from destinycorridors_leaderboard_best b
      where b.game = v_game.game and (b.score > v_best or (b.score = v_best and b.created_at < v_best_at))),
    v_total,
    v_games,
    (select count(*) + 1 from destinycorridors_leaderboard_total t
      where t.game = v_game.game and t.total > v_total);
end;
$$;

-- Replays behind short links: /?r=<id>. The same game shared twice gets the
-- same id, through the digest. Kept indefinitely.
create table if not exists destinycorridors_replays (
  id text primary key check (id ~ '^[A-Za-z0-9]{7}$'),
  game text not null,
  seed text not null,
  context jsonb not null default '{}',
  packed text not null check (length(packed) <= 60000),
  digest text not null unique,          -- md5 of game, seed, context and packed, set by the save function
  created_at timestamptz not null default now()
);

create or replace function destinycorridors_save_replay(p_id text, p_game text, p_seed text, p_context jsonb, p_packed text)
returns text
language plpgsql
volatile
as $$
declare
  v_digest text := md5(p_game || '|' || p_seed || '|' || p_context::text || '|' || p_packed);
  v_id text;
begin
  insert into destinycorridors_replays (id, game, seed, context, packed, digest)
  values (p_id, p_game, p_seed, p_context, p_packed, v_digest)
  on conflict do nothing;
  select r.id into v_id from destinycorridors_replays r where r.digest = v_digest;
  return v_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Housekeeping
-- ---------------------------------------------------------------------------

-- Called now and then by the API: old rate limit windows, expired sessions,
-- and games nobody finished or ranked.
create or replace function destinycorridors_prune()
returns void
language sql
volatile
as $$
  delete from destinycorridors_rate_limits where window_start < now() - interval '1 day';
  delete from destinycorridors_sessions where expires_at < now();
  delete from destinycorridors_games g
  where g.started_at < now() - interval '2 days'
    and not g.submitted;
$$;

-- ---------------------------------------------------------------------------
-- Lock it all down
-- ---------------------------------------------------------------------------

alter table destinycorridors_rate_limits enable row level security;
alter table destinycorridors_users enable row level security;
alter table destinycorridors_sessions enable row level security;
alter table destinycorridors_releases enable row level security;
alter table destinycorridors_history enable row level security;
alter table destinycorridors_lore_timeline enable row level security;
alter table destinycorridors_destinations enable row level security;
alter table destinycorridors_characters enable row level security;
alter table destinycorridors_classes enable row level security;
alter table destinycorridors_elements enable row level security;
alter table destinycorridors_subclasses enable row level security;
alter table destinycorridors_species enable row level security;
alter table destinycorridors_factions enable row level security;
alter table destinycorridors_activities enable row level security;
alter table destinycorridors_bosses enable row level security;
alter table destinycorridors_vendors enable row level security;
alter table destinycorridors_facts enable row level security;
alter table destinycorridors_manifest enable row level security;
alter table destinycorridors_questions enable row level security;
alter table destinycorridors_games enable row level security;
alter table destinycorridors_leaderboard enable row level security;
alter table destinycorridors_replays enable row level security;

revoke all on function destinycorridors_hit(text, int, int) from public, anon, authenticated;
revoke all on function destinycorridors_submit(uuid, text, text) from public, anon, authenticated;
revoke all on function destinycorridors_save_replay(text, text, text, jsonb, text) from public, anon, authenticated;
revoke all on function destinycorridors_prune() from public, anon, authenticated;
grant execute on function destinycorridors_hit(text, int, int) to service_role;
grant execute on function destinycorridors_submit(uuid, text, text) to service_role;
grant execute on function destinycorridors_save_replay(text, text, text, jsonb, text) to service_role;
grant execute on function destinycorridors_prune() to service_role;
