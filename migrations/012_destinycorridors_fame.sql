-- Destiny Corridors Trivia: a "wiki fame" score for every Destinillion answer.
--
-- Run in the Supabase SQL editor, after 011 (it does not need any other
-- migration). Safe to run again.
--
-- Before enough players have answered a prompt, Destinillion's rarity comes
-- from a starting guess worked out from the data (in both games, Destiny 1
-- only, vaulted, launch content and so on). This table gives that guess one
-- more thing to go on: how famous each answer is on the two big Destiny
-- wikis, Destinypedia and the Destiny Fandom wiki. Gjallarhorn, Thorn, Oryx
-- and the Vault of Glass are linked from hundreds of wiki articles and score
-- near 1; a little-known Legendary scores near 0.
--
-- It is not typed by hand: scripts/sync-fame.mjs fills it (with --write),
-- reading the wikis' public API. Run that script again now and then to keep
-- it fresh.
--
--   kind        the table the answer comes from: weapons, armor, characters,
--               bosses, activities, destinations, releases, subclasses,
--               factions, species, or supers (the Super names inside
--               subclasses rows)
--   slug        the answer's slug in that table. For supers, which have no
--               table of their own, the Super's name as a slug ("nova-bomb")
--   fame        0 to 1, compared within the same kind only (see the formula
--               at the top of scripts/sync-fame.mjs). An answer with no wiki
--               page gets a low default
--   backlinks   how many wiki articles link to the answer's page(s), both
--               wikis added together
--   page_bytes  the length of the answer's longest wiki page, in bytes
--   wiki_title  the page the answer was matched to (the Destinypedia title
--               when there is one, otherwise the Fandom title)
--   source      which wikis had a page: 'destinypedia', 'fandom', 'both' or
--               'none'
--
-- Nothing here belongs to anyone, but the table is read by the server only
-- (with the service role key) and is not sent to browsers as it is: the
-- server blends fame into Destinillion's starting rarity guess (Supers left
-- out), and a set's shares are all a browser ever sees of it. A day's set is
-- frozen with its shares when it is first played, so running the script in
-- the middle of a day never changes that day's scores.
-- Without this table, or with it empty, Destinillion plays exactly as
-- before.

begin;

create table if not exists destinycorridors_fame (
  kind text not null check (kind in (
    'weapons', 'armor', 'characters', 'bosses', 'activities', 'destinations',
    'releases', 'subclasses', 'supers', 'factions', 'species'
  )),
  slug text not null check (char_length(slug) between 1 and 200),
  fame real not null default 0 check (fame >= 0 and fame <= 1),
  backlinks int not null default 0 check (backlinks >= 0),
  page_bytes int not null default 0 check (page_bytes >= 0),
  wiki_title text check (wiki_title is null or char_length(wiki_title) <= 300),
  source text not null default 'none' check (source in ('destinypedia', 'fandom', 'both', 'none')),
  updated_at timestamptz not null default now(),
  primary key (kind, slug)
);

-- Same access model as every other table: row level security on, no
-- policies, so only the service role key (the site's API and the sync
-- script) can read or write.
alter table destinycorridors_fame enable row level security;

-- A second guard: the browser roles get no grant on it at all.
revoke all on destinycorridors_fame from anon, authenticated;

commit;
