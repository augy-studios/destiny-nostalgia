-- Destiny Corridors Trivia: weapons and armour in the info base.
--
-- Run after 002, in the Supabase SQL editor. Safe to run again.
--
-- Two tables in the same shape as the other info base tables, for every
-- exotic and legendary weapon and armour piece in Destiny 1 and Destiny 2.
-- They are not typed by hand: scripts/sync-bungie.mjs fills them from
-- Bungie's manifest (run it with both games, the default), one row per name,
-- with a Destiny 1 and a Destiny 2 version of the same item merged.
--
--   summary   the in-game flavour text
--   lore      Destiny 2 lore, or the matching Destiny 1 Grimoire card
--   details   where the lore came from, other elements, variants such as
--             "Adept" or "Timelost" folded into this row
--   bungie    {"d1": {"def": ..., "hash": ...}, "d2": {...}}
--
-- No images, by design.

begin;

create table if not exists destinycorridors_weapons (
  id bigint generated always as identity primary key,
  slug text not null unique,
  name text not null,
  games text[] not null default '{}' check (games <@ array['d1', 'd2']::text[]),
  summary text,
  details jsonb not null default '{}',
  source_urls text[] not null default '{}',
  bungie jsonb not null default '{}',
  sort_order int not null default 0,    -- exotics first
  tier text check (tier in ('Exotic', 'Legendary')),
  weapon_type text,                     -- "Hand Cannon", "Sniper Rifle", ...
  element_slug text,                    -- elements.slug, when it has one element
  lore text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists destinycorridors_armor (
  id bigint generated always as identity primary key,
  slug text not null unique,
  name text not null,
  games text[] not null default '{}' check (games <@ array['d1', 'd2']::text[]),
  summary text,
  details jsonb not null default '{}',
  source_urls text[] not null default '{}',
  bungie jsonb not null default '{}',
  sort_order int not null default 0,    -- exotics first
  tier text check (tier in ('Exotic', 'Legendary')),
  armor_type text,                      -- "Helmet", "Gauntlets", "Hunter Cloak", ...
  class_slug text,                      -- classes.slug, null when any class can wear it
  lore text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- The info base pages through these in this order.
create index if not exists destinycorridors_weapons_order on destinycorridors_weapons (sort_order, name, id);
create index if not exists destinycorridors_armor_order on destinycorridors_armor (sort_order, name, id);
create index if not exists destinycorridors_weapons_updated on destinycorridors_weapons (updated_at desc);
create index if not exists destinycorridors_armor_updated on destinycorridors_armor (updated_at desc);

-- Same access model as every other table: row level security on, no
-- policies, so only the service role key (the site's API and the sync
-- script) can read or write.
alter table destinycorridors_weapons enable row level security;
alter table destinycorridors_armor enable row level security;

commit;
