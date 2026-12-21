-- Destiny Corridors Trivia: score pages behind short links, /s/<id>.
--
-- Run in the Supabase SQL editor, after 014 (it needs only 001). Safe to
-- run again.
--
-- "Share my score" keeps a finished game's score page here. The server
-- works the page out itself when the link is made (it replays the game's
-- log, and for an online game reads the game's own row), so nothing the
-- browser says about the score is kept. Nothing about who played is kept:
-- no client key, no game id, no name, no address.
--
--   id            the 7 characters after /s/
--   game          the game id from the registry
--   summary       the score page's public part (the total, tiers, the
--                 route, for most games the whole page)
--   hidden_parts  the parts kept back until hidden_until: today's Daily
--                 prompts and answers. null for everything else
--   hidden_until  when hidden_parts may be shown: the end of that Daily
--                 set's day (17:00 UTC). null when nothing is held back
--   digest        HMAC-SHA256 (hex) the API makes from the game under a key
--                 made from the service key, so the same finished game
--                 shared twice gets the same id, and nobody with only the
--                 database can match a link to its game
--
-- Kept indefinitely, like replays.

begin;

create table if not exists destinycorridors_score_links (
  id text primary key check (id ~ '^[A-Za-z0-9]{7}$'),
  game text not null check (game ~ '^[a-z0-9-]{2,40}$'),
  summary jsonb not null check (octet_length(summary::text) <= 120000),
  hidden_parts jsonb check (hidden_parts is null or octet_length(hidden_parts::text) <= 60000),
  hidden_until timestamptz,
  digest text not null unique check (digest ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now()
);

-- Keeps a score page and returns its id: the new row's, or the id the same
-- digest already has. null when p_id is taken by another page (the API then
-- tries a new id), as destinycorridors_save_replay does.
create or replace function destinycorridors_save_score_link(
  p_id text, p_game text, p_digest text, p_summary jsonb, p_hidden_parts jsonb, p_hidden_until timestamptz)
returns text
language plpgsql
volatile
as $$
declare
  v_id text;
begin
  insert into destinycorridors_score_links (id, game, summary, hidden_parts, hidden_until, digest)
  values (p_id, p_game, p_summary, p_hidden_parts, p_hidden_until, p_digest)
  on conflict do nothing;
  select s.id into v_id from destinycorridors_score_links s where s.digest = p_digest;
  return v_id;
end;
$$;

-- Same access model as every other table: row level security on, no
-- policies, so only the service role key (the site's API) can read or write.
alter table destinycorridors_score_links enable row level security;
-- A second guard, as 012 does: the browser roles get no grant on it at all.
revoke all on destinycorridors_score_links from anon, authenticated;

revoke all on function destinycorridors_save_score_link(text, text, text, jsonb, jsonb, timestamptz) from public, anon, authenticated;
grant execute on function destinycorridors_save_score_link(text, text, text, jsonb, jsonb, timestamptz) to service_role;

commit;
