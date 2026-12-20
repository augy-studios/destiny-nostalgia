-- Destiny Corridors Trivia: faster Bungie data counts and searches.
-- Run once, after 001 to 003. Safe to run again.
--
-- The info base's Bungie data tab shows, for the current game and search, how
-- many entries each kind has (Lore, Items, Vendors and so on) and how many
-- items each type group has (Weapon, Shader and so on). Without this file the
-- API asks one count per kind and per group, some 30 requests, which takes a
-- second or more. With it, one call answers all of them.
--
--   bd_kind, bd_category   which Bungie data kind and item type group a row
--                          belongs to, worked out from the row as it is
--                          written, so counting never reads the JSON
--   trigram indexes        make "name or text contains a word" searches use an
--                          index, for these counts and for the lists
--   destinycorridors_bungie_counts(p_game, p_words)
--                          -> {"counts": {kind: n}, "types": {group: n}}
--
-- The kinds match BUNGIE_KINDS in main-site/api/infobase/index.js, and the
-- vendor kinds and item groups are set by scripts/sync-bungie.mjs. A vendor
-- screen (a page inside a vendor's menu) has no kind: it is never listed.
-- Adding the columns rewrites destinycorridors_manifest once (a few seconds).

begin;

alter table destinycorridors_manifest
  add column if not exists bd_kind text generated always as (
    case
      when definition in ('DestinyLoreDefinition', 'DestinyGrimoireCardDefinition') then 'lore'
      when definition = 'DestinyInventoryItemDefinition' then 'items'
      when definition = 'DestinyActivityDefinition' then 'activities'
      when definition = 'DestinyDestinationDefinition' then 'destinations'
      when definition = 'DestinyPlaceDefinition' then 'places'
      when definition = 'DestinyVendorDefinition' then
        case data ->> 'vendorKind' when 'vendor' then 'vendors' when 'bundle' then 'bundles' end
      when definition = 'DestinyFactionDefinition' then 'factions'
      when definition = 'DestinyRaceDefinition' then 'species'
      when definition = 'DestinyClassDefinition' then 'classes'
      when definition = 'DestinyDamageTypeDefinition' then 'elements'
    end
  ) stored;

alter table destinycorridors_manifest
  add column if not exists bd_category text generated always as (
    case when definition = 'DestinyInventoryItemDefinition' then data ->> 'category' end
  ) stored;

create index if not exists destinycorridors_manifest_bd
  on destinycorridors_manifest (bd_kind, bd_category, game);

-- pg_trgm is already on in the uwuapps project; this only makes sure.
create extension if not exists pg_trgm;

create index if not exists destinycorridors_manifest_name_trgm
  on destinycorridors_manifest using gin (name gin_trgm_ops);
create index if not exists destinycorridors_manifest_description_trgm
  on destinycorridors_manifest using gin (description gin_trgm_ops);

-- p_game: 'd1', 'd2' or anything else for both.
-- p_words: up to five words; an entry counts when every word is in its name
-- or its text, the same as the API's list search. The query is built with
-- each word as a literal so the trigram indexes can be used.
create or replace function destinycorridors_bungie_counts(p_game text default 'all', p_words text[] default '{}')
returns jsonb
language plpgsql
stable
set search_path = public
as $$
declare
  v_where text := 'bd_kind is not null';
  v_word text;
  v_result jsonb;
begin
  if p_game in ('d1', 'd2') then
    v_where := v_where || format(' and game = %L', p_game);
  end if;

  foreach v_word in array (coalesce(p_words, '{}'::text[]))[1:5] loop
    v_word := left(regexp_replace(coalesce(v_word, ''), '[%\\]', '', 'g'), 80);
    continue when v_word = '';
    v_where := v_where || format(' and (name ilike %1$L or description ilike %1$L)', '%' || v_word || '%');
  end loop;

  execute format(
    $q$
      with matched as (
        select bd_kind, bd_category from destinycorridors_manifest where %s
      ),
      kinds as (select bd_kind, count(*) as n from matched group by bd_kind),
      types as (
        select bd_category, count(*) as n from matched
        where bd_kind = 'items' and bd_category is not null
        group by bd_category
      )
      select jsonb_build_object(
        'counts', coalesce((select jsonb_object_agg(bd_kind, n) from kinds), '{}'::jsonb),
        'types', coalesce((select jsonb_object_agg(bd_category, n) from types), '{}'::jsonb)
      )
    $q$,
    v_where
  ) into v_result;

  return v_result;
end;
$$;

revoke all on function destinycorridors_bungie_counts(text, text[]) from public, anon, authenticated;
grant execute on function destinycorridors_bungie_counts(text, text[]) to service_role;

commit;

-- Fresh statistics for the new columns and indexes.
analyze destinycorridors_manifest;
