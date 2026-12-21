-- Dry run for migrations/014_destinycorridors_manifest_dedupe.sql: what it
-- would delete from destinycorridors_manifest, without changing anything.
-- Every query here is a plain SELECT. Run them BEFORE applying 014.
--
-- Run each query on its own (select its text, then Run): the Supabase SQL
-- editor shows only the last result of a run. Each query repeats the same
-- rule as 014, word for word, so it can run alone:
--   a duplicate is a row with bd_kind set and a name, with the same game,
--   bd_kind, btrim(name), coalesce(description, '') and coalesce(icon, '')
--   as another; per group, ordered by is-referenced desc, is-in-the-game's-
--   latest-sync desc (synced_at = the newest synced_at of that game's rows),
--   length(data::text) desc, hash asc, the first row stays and every later
--   row that is not referenced goes.
-- "Referenced" means named in the `bungie` column of one of the 16 curated
-- tables below. 014 finds those tables by looking for every
-- destinycorridors_ table with a jsonb `bungie` column; query (d) checks
-- that this list is still all of them.
--
--   (g) first: each game's rows by synced_at. The latest-sync step assumes
--       that nearly all of a game's rows share its newest synced_at (one
--       sync run writes them all with one time) and that the rest are
--       copies of older runs that Bungie has since dropped
--   (a) per game and kind: rows now, rows deleted, rows left
--   (b) 20 sample groups: the hash that stays and the hashes that go
--   (c) curated references whose row would be deleted: must return zero
--       rows
--   (c2) for information: hashes migration 010 once wrote that 014 would
--       delete (only matters if 010 is ever run again)
--   (d) tables with a bungie column missing from this file: zero rows
--   (e) how many hashes inside other rows' data would move to the copy that
--       stays
--   (f) a deleted vendor copy's screens, per vendor that stays: how many are
--       left with no listed parent, and how many of those look the same as
--       a screen the vendor that stays already lists


-- (g) Each game's rows by when they were last synced. Expect one row per
-- game with is_latest_sync true holding nearly all of that game's rows;
-- any older lines are rows Bungie no longer has (an earlier run stored
-- them and no run since wrote them). If a game's rows are spread over
-- several times for another reason, stop and look before applying 014.
select manifest.game, manifest.synced_at, count(*) as rows_count,
  manifest.synced_at = max(manifest.synced_at) over (partition by manifest.game) as is_latest_sync
from destinycorridors_manifest manifest
group by manifest.game, manifest.synced_at
order by manifest.game, manifest.synced_at;


-- (a) Per game and kind: rows now, rows that would be deleted, rows left.
with references_found as materialized (
  select reference.key as game, reference.value ->> 'def' as definition,
    case when (reference.value ->> 'hash') ~ '^[0-9]{1,18}$' then (reference.value ->> 'hash')::bigint end as hash
  from (
    select bungie from destinycorridors_releases union all
    select bungie from destinycorridors_history union all
    select bungie from destinycorridors_lore_timeline union all
    select bungie from destinycorridors_destinations union all
    select bungie from destinycorridors_characters union all
    select bungie from destinycorridors_classes union all
    select bungie from destinycorridors_elements union all
    select bungie from destinycorridors_subclasses union all
    select bungie from destinycorridors_species union all
    select bungie from destinycorridors_factions union all
    select bungie from destinycorridors_activities union all
    select bungie from destinycorridors_bosses union all
    select bungie from destinycorridors_vendors union all
    select bungie from destinycorridors_facts union all
    select bungie from destinycorridors_weapons union all
    select bungie from destinycorridors_armor
  ) curated,
    jsonb_each(case when jsonb_typeof(curated.bungie) = 'object' then curated.bungie else '{}'::jsonb end) as reference
  where jsonb_typeof(reference.value) = 'object'
),
referenced_rows as (
  select distinct manifest.game, manifest.definition, manifest.hash
  from destinycorridors_manifest manifest
  join references_found reference
    on reference.game = manifest.game and reference.hash = manifest.hash
    and (reference.definition is null or reference.definition = manifest.definition)
),
latest_syncs as (
  select manifest.game, max(manifest.synced_at) as latest_synced_at
  from destinycorridors_manifest manifest
  group by manifest.game
),
candidates as (
  select manifest.game, manifest.definition, manifest.hash, manifest.bd_kind,
    btrim(manifest.name) as trimmed_name, coalesce(manifest.description, '') as description_text,
    coalesce(manifest.icon, '') as icon_text, length(manifest.data::text) as data_length,
    referenced_rows.hash is not null as is_referenced,
    manifest.synced_at = latest_syncs.latest_synced_at as is_latest_sync
  from destinycorridors_manifest manifest
  join latest_syncs on latest_syncs.game = manifest.game
  left join referenced_rows
    on referenced_rows.game = manifest.game and referenced_rows.definition = manifest.definition
    and referenced_rows.hash = manifest.hash
  where manifest.bd_kind is not null and manifest.name is not null
),
ranked as (
  select candidates.*, row_number() over duplicate_group as group_position
  from candidates
  window duplicate_group as (
    partition by candidates.game, candidates.bd_kind, candidates.trimmed_name, candidates.description_text, candidates.icon_text
    order by candidates.is_referenced desc, candidates.is_latest_sync desc, candidates.data_length desc, candidates.hash asc
  )
),
doomed as (
  select game, definition, hash from ranked where group_position > 1 and not is_referenced
)
select
  case when grouping(manifest.game) = 1 then '(both games)' else manifest.game end as game,
  case when grouping(manifest.bd_kind) = 1 then '(all kinds)'
    else coalesce(manifest.bd_kind, '(no kind, untouched)') end as kind,
  count(*) as rows_now,
  count(doomed.hash) as rows_deleted,
  count(*) - count(doomed.hash) as rows_left
from destinycorridors_manifest manifest
left join doomed
  on doomed.game = manifest.game and doomed.definition = manifest.definition and doomed.hash = manifest.hash
group by rollup (manifest.game, manifest.bd_kind)
order by grouping(manifest.game), manifest.game, grouping(manifest.bd_kind), rows_deleted desc, kind;


-- (b) 20 sample groups: the owner's three examples first (Arcadian Valley,
-- Earth, Echo Mesa), then the largest group of each kind, then the second
-- largest. kept_hashes is the row that stays (more than one only when
-- several copies are referenced); deleted_hashes go. stale_copies counts the
-- group's rows that are not from the game's latest sync.
with references_found as materialized (
  select reference.key as game, reference.value ->> 'def' as definition,
    case when (reference.value ->> 'hash') ~ '^[0-9]{1,18}$' then (reference.value ->> 'hash')::bigint end as hash
  from (
    select bungie from destinycorridors_releases union all
    select bungie from destinycorridors_history union all
    select bungie from destinycorridors_lore_timeline union all
    select bungie from destinycorridors_destinations union all
    select bungie from destinycorridors_characters union all
    select bungie from destinycorridors_classes union all
    select bungie from destinycorridors_elements union all
    select bungie from destinycorridors_subclasses union all
    select bungie from destinycorridors_species union all
    select bungie from destinycorridors_factions union all
    select bungie from destinycorridors_activities union all
    select bungie from destinycorridors_bosses union all
    select bungie from destinycorridors_vendors union all
    select bungie from destinycorridors_facts union all
    select bungie from destinycorridors_weapons union all
    select bungie from destinycorridors_armor
  ) curated,
    jsonb_each(case when jsonb_typeof(curated.bungie) = 'object' then curated.bungie else '{}'::jsonb end) as reference
  where jsonb_typeof(reference.value) = 'object'
),
referenced_rows as (
  select distinct manifest.game, manifest.definition, manifest.hash
  from destinycorridors_manifest manifest
  join references_found reference
    on reference.game = manifest.game and reference.hash = manifest.hash
    and (reference.definition is null or reference.definition = manifest.definition)
),
latest_syncs as (
  select manifest.game, max(manifest.synced_at) as latest_synced_at
  from destinycorridors_manifest manifest
  group by manifest.game
),
candidates as (
  select manifest.game, manifest.definition, manifest.hash, manifest.bd_kind,
    btrim(manifest.name) as trimmed_name, coalesce(manifest.description, '') as description_text,
    coalesce(manifest.icon, '') as icon_text, length(manifest.data::text) as data_length,
    referenced_rows.hash is not null as is_referenced,
    manifest.synced_at = latest_syncs.latest_synced_at as is_latest_sync
  from destinycorridors_manifest manifest
  join latest_syncs on latest_syncs.game = manifest.game
  left join referenced_rows
    on referenced_rows.game = manifest.game and referenced_rows.definition = manifest.definition
    and referenced_rows.hash = manifest.hash
  where manifest.bd_kind is not null and manifest.name is not null
),
ranked as (
  select candidates.*, row_number() over duplicate_group as group_position
  from candidates
  window duplicate_group as (
    partition by candidates.game, candidates.bd_kind, candidates.trimmed_name, candidates.description_text, candidates.icon_text
    order by candidates.is_referenced desc, candidates.is_latest_sync desc, candidates.data_length desc, candidates.hash asc
  )
),
groups as (
  select game, bd_kind, trimmed_name, description_text, icon_text,
    count(*) as copies,
    array_agg(hash order by group_position) filter (where group_position = 1 or is_referenced) as kept_hashes,
    array_agg(hash order by group_position) filter (where group_position > 1 and not is_referenced) as deleted_hashes,
    array_agg(data_length order by group_position) as data_lengths,
    bool_or(is_referenced) as has_reference,
    count(*) filter (where not is_latest_sync) as stale_copies
  from ranked
  group by game, bd_kind, trimmed_name, description_text, icon_text
  having count(*) filter (where group_position > 1 and not is_referenced) > 0
),
ordered_groups as (
  select groups.*,
    row_number() over (partition by game, bd_kind order by copies desc, trimmed_name) as place_in_kind
  from groups
)
select game, bd_kind as kind, trimmed_name as name, left(description_text, 60) as text_start,
  icon_text as icon, copies, kept_hashes, deleted_hashes, data_lengths, has_reference, stale_copies
from ordered_groups
order by
  (bd_kind = 'destinations' and trimmed_name in ('Arcadian Valley', 'Earth', 'Echo Mesa')) desc,
  place_in_kind, copies desc, game, bd_kind
limit 20;


-- (c) Must return ZERO rows: every curated reference whose manifest row
-- would be deleted. 014 never deletes a referenced row, so any row here
-- means this file and 014 disagree: do not apply 014.
with curated_references as (
  select curated.table_name, curated.slug, reference.key as game, reference.value ->> 'def' as definition,
    case when (reference.value ->> 'hash') ~ '^[0-9]{1,18}$' then (reference.value ->> 'hash')::bigint end as hash
  from (
    select 'releases' as table_name, slug, bungie from destinycorridors_releases union all
    select 'history', slug, bungie from destinycorridors_history union all
    select 'lore_timeline', slug, bungie from destinycorridors_lore_timeline union all
    select 'destinations', slug, bungie from destinycorridors_destinations union all
    select 'characters', slug, bungie from destinycorridors_characters union all
    select 'classes', slug, bungie from destinycorridors_classes union all
    select 'elements', slug, bungie from destinycorridors_elements union all
    select 'subclasses', slug, bungie from destinycorridors_subclasses union all
    select 'species', slug, bungie from destinycorridors_species union all
    select 'factions', slug, bungie from destinycorridors_factions union all
    select 'activities', slug, bungie from destinycorridors_activities union all
    select 'bosses', slug, bungie from destinycorridors_bosses union all
    select 'vendors', slug, bungie from destinycorridors_vendors union all
    select 'facts', slug, bungie from destinycorridors_facts union all
    select 'weapons', slug, bungie from destinycorridors_weapons union all
    select 'armor', slug, bungie from destinycorridors_armor
  ) curated,
    jsonb_each(case when jsonb_typeof(curated.bungie) = 'object' then curated.bungie else '{}'::jsonb end) as reference
  where jsonb_typeof(reference.value) = 'object'
),
references_found as materialized (
  select game, definition, hash from curated_references
),
referenced_rows as (
  select distinct manifest.game, manifest.definition, manifest.hash
  from destinycorridors_manifest manifest
  join references_found reference
    on reference.game = manifest.game and reference.hash = manifest.hash
    and (reference.definition is null or reference.definition = manifest.definition)
),
latest_syncs as (
  select manifest.game, max(manifest.synced_at) as latest_synced_at
  from destinycorridors_manifest manifest
  group by manifest.game
),
candidates as (
  select manifest.game, manifest.definition, manifest.hash, manifest.bd_kind,
    btrim(manifest.name) as trimmed_name, coalesce(manifest.description, '') as description_text,
    coalesce(manifest.icon, '') as icon_text, length(manifest.data::text) as data_length,
    referenced_rows.hash is not null as is_referenced,
    manifest.synced_at = latest_syncs.latest_synced_at as is_latest_sync
  from destinycorridors_manifest manifest
  join latest_syncs on latest_syncs.game = manifest.game
  left join referenced_rows
    on referenced_rows.game = manifest.game and referenced_rows.definition = manifest.definition
    and referenced_rows.hash = manifest.hash
  where manifest.bd_kind is not null and manifest.name is not null
),
ranked as (
  select candidates.*, row_number() over duplicate_group as group_position
  from candidates
  window duplicate_group as (
    partition by candidates.game, candidates.bd_kind, candidates.trimmed_name, candidates.description_text, candidates.icon_text
    order by candidates.is_referenced desc, candidates.is_latest_sync desc, candidates.data_length desc, candidates.hash asc
  )
),
doomed as (
  select game, definition, hash from ranked where group_position > 1 and not is_referenced
)
select curated_references.table_name, curated_references.slug, curated_references.game,
  doomed.definition, doomed.hash
from curated_references
join doomed
  on doomed.game = curated_references.game and doomed.hash = curated_references.hash
  and (curated_references.definition is null or curated_references.definition = doomed.definition)
order by curated_references.table_name, curated_references.slug;


-- (c2) For information, not a safety check: the hashes migration 010 wrote
-- into curated rows that 014 would delete. 014 protects only what the
-- curated tables hold now, so a row here means the curated row has since
-- been linked to another copy (or 010's insert never ran). It only matters
-- if 010 is ever run again, which would link the row to a deleted copy.
with curated_references as (
  select curated.table_name, curated.slug, reference.key as game, reference.value ->> 'def' as definition,
    case when (reference.value ->> 'hash') ~ '^[0-9]{1,18}$' then (reference.value ->> 'hash')::bigint end as hash
  from (
    select 'releases' as table_name, slug, bungie from destinycorridors_releases union all
    select 'history', slug, bungie from destinycorridors_history union all
    select 'lore_timeline', slug, bungie from destinycorridors_lore_timeline union all
    select 'destinations', slug, bungie from destinycorridors_destinations union all
    select 'characters', slug, bungie from destinycorridors_characters union all
    select 'classes', slug, bungie from destinycorridors_classes union all
    select 'elements', slug, bungie from destinycorridors_elements union all
    select 'subclasses', slug, bungie from destinycorridors_subclasses union all
    select 'species', slug, bungie from destinycorridors_species union all
    select 'factions', slug, bungie from destinycorridors_factions union all
    select 'activities', slug, bungie from destinycorridors_activities union all
    select 'bosses', slug, bungie from destinycorridors_bosses union all
    select 'vendors', slug, bungie from destinycorridors_vendors union all
    select 'facts', slug, bungie from destinycorridors_facts union all
    select 'weapons', slug, bungie from destinycorridors_weapons union all
    select 'armor', slug, bungie from destinycorridors_armor
  ) curated,
    jsonb_each(case when jsonb_typeof(curated.bungie) = 'object' then curated.bungie else '{}'::jsonb end) as reference
  where jsonb_typeof(reference.value) = 'object'
),
references_found as materialized (
  select game, definition, hash from curated_references
),
referenced_rows as (
  select distinct manifest.game, manifest.definition, manifest.hash
  from destinycorridors_manifest manifest
  join references_found reference
    on reference.game = manifest.game and reference.hash = manifest.hash
    and (reference.definition is null or reference.definition = manifest.definition)
),
latest_syncs as (
  select manifest.game, max(manifest.synced_at) as latest_synced_at
  from destinycorridors_manifest manifest
  group by manifest.game
),
candidates as (
  select manifest.game, manifest.definition, manifest.hash, manifest.bd_kind,
    btrim(manifest.name) as trimmed_name, coalesce(manifest.description, '') as description_text,
    coalesce(manifest.icon, '') as icon_text, length(manifest.data::text) as data_length,
    referenced_rows.hash is not null as is_referenced,
    manifest.synced_at = latest_syncs.latest_synced_at as is_latest_sync
  from destinycorridors_manifest manifest
  join latest_syncs on latest_syncs.game = manifest.game
  left join referenced_rows
    on referenced_rows.game = manifest.game and referenced_rows.definition = manifest.definition
    and referenced_rows.hash = manifest.hash
  where manifest.bd_kind is not null and manifest.name is not null
),
ranked as (
  select candidates.*, row_number() over duplicate_group as group_position
  from candidates
  window duplicate_group as (
    partition by candidates.game, candidates.bd_kind, candidates.trimmed_name, candidates.description_text, candidates.icon_text
    order by candidates.is_referenced desc, candidates.is_latest_sync desc, candidates.data_length desc, candidates.hash asc
  )
),
doomed as (
  select game, definition, hash from ranked where group_position > 1 and not is_referenced
),
migration_010_references (table_name, slug, game, definition, hash) as (
  values
    ('migration 010', 'vendor', 'd2', 'DestinyVendorDefinition', 2190858386::bigint),
    ('migration 010', 'vendor', 'd2', 'DestinyVendorDefinition', 3347378076),
    ('migration 010', 'vendor', 'd1', 'DestinyVendorDefinition', 174528503),
    ('migration 010', 'vendor', 'd1', 'DestinyVendorDefinition', 459708109),
    ('migration 010', 'destination', 'd2', 'DestinyDestinationDefinition', 2388758973),
    ('migration 010', 'activity', 'd1', 'DestinyActivityDefinition', 2316484115),
    ('migration 010', 'faction', 'd1', 'DestinyFactionDefinition', 3641985238)
)
select migration_010_references.table_name, migration_010_references.slug, migration_010_references.game,
  doomed.definition, doomed.hash
from migration_010_references
join doomed
  on doomed.game = migration_010_references.game and doomed.hash = migration_010_references.hash
  and doomed.definition = migration_010_references.definition
order by migration_010_references.game, doomed.hash;


-- (d) Must return ZERO rows: a destinycorridors_ table with a jsonb `bungie`
-- column that the queries above do not read (014 itself would still find
-- it).
select table_class.relname as table_not_in_this_file
from pg_class table_class
join pg_namespace table_schema on table_schema.oid = table_class.relnamespace
join pg_attribute table_column on table_column.attrelid = table_class.oid
where table_schema.nspname = 'public'
  and table_class.relkind in ('r', 'p')
  and table_class.relname like 'destinycorridors\_%'
  and table_column.attname = 'bungie'
  and table_column.atttypid = 'jsonb'::regtype
  and not table_column.attisdropped
  and table_class.relname not in (
    'destinycorridors_releases', 'destinycorridors_history', 'destinycorridors_lore_timeline',
    'destinycorridors_destinations', 'destinycorridors_characters', 'destinycorridors_classes',
    'destinycorridors_elements', 'destinycorridors_subclasses', 'destinycorridors_species',
    'destinycorridors_factions', 'destinycorridors_activities', 'destinycorridors_bosses',
    'destinycorridors_vendors', 'destinycorridors_facts', 'destinycorridors_weapons', 'destinycorridors_armor'
  );


-- (e) Hashes inside the remaining rows' data that name a deleted copy and
-- would move to the copy that stays, per field (contents and parents count
-- list entries; the parents of rows with no kind, a vendor's screens, do
-- not move).
with references_found as materialized (
  select reference.key as game, reference.value ->> 'def' as definition,
    case when (reference.value ->> 'hash') ~ '^[0-9]{1,18}$' then (reference.value ->> 'hash')::bigint end as hash
  from (
    select bungie from destinycorridors_releases union all
    select bungie from destinycorridors_history union all
    select bungie from destinycorridors_lore_timeline union all
    select bungie from destinycorridors_destinations union all
    select bungie from destinycorridors_characters union all
    select bungie from destinycorridors_classes union all
    select bungie from destinycorridors_elements union all
    select bungie from destinycorridors_subclasses union all
    select bungie from destinycorridors_species union all
    select bungie from destinycorridors_factions union all
    select bungie from destinycorridors_activities union all
    select bungie from destinycorridors_bosses union all
    select bungie from destinycorridors_vendors union all
    select bungie from destinycorridors_facts union all
    select bungie from destinycorridors_weapons union all
    select bungie from destinycorridors_armor
  ) curated,
    jsonb_each(case when jsonb_typeof(curated.bungie) = 'object' then curated.bungie else '{}'::jsonb end) as reference
  where jsonb_typeof(reference.value) = 'object'
),
referenced_rows as (
  select distinct manifest.game, manifest.definition, manifest.hash
  from destinycorridors_manifest manifest
  join references_found reference
    on reference.game = manifest.game and reference.hash = manifest.hash
    and (reference.definition is null or reference.definition = manifest.definition)
),
latest_syncs as (
  select manifest.game, max(manifest.synced_at) as latest_synced_at
  from destinycorridors_manifest manifest
  group by manifest.game
),
candidates as (
  select manifest.game, manifest.definition, manifest.hash, manifest.bd_kind,
    btrim(manifest.name) as trimmed_name, coalesce(manifest.description, '') as description_text,
    coalesce(manifest.icon, '') as icon_text, length(manifest.data::text) as data_length,
    referenced_rows.hash is not null as is_referenced,
    manifest.synced_at = latest_syncs.latest_synced_at as is_latest_sync
  from destinycorridors_manifest manifest
  join latest_syncs on latest_syncs.game = manifest.game
  left join referenced_rows
    on referenced_rows.game = manifest.game and referenced_rows.definition = manifest.definition
    and referenced_rows.hash = manifest.hash
  where manifest.bd_kind is not null and manifest.name is not null
),
ranked as (
  select candidates.*, row_number() over duplicate_group as group_position,
    first_value(candidates.hash) over duplicate_group as keeper_hash,
    first_value(candidates.definition) over duplicate_group as keeper_definition
  from candidates
  window duplicate_group as (
    partition by candidates.game, candidates.bd_kind, candidates.trimmed_name, candidates.description_text, candidates.icon_text
    order by candidates.is_referenced desc, candidates.is_latest_sync desc, candidates.data_length desc, candidates.hash asc
  )
),
doomed as (
  select game, definition, hash, keeper_hash, keeper_definition
  from ranked
  where group_position > 1 and not is_referenced
),
moved as (
  select game, definition, hash::text as hash_text, keeper_hash
  from doomed
  where keeper_definition = definition
),
survivors as (
  select manifest.game, manifest.definition, manifest.hash, manifest.name, manifest.description,
    manifest.bd_kind, manifest.data
  from destinycorridors_manifest manifest
  left join doomed
    on doomed.game = manifest.game and doomed.definition = manifest.definition and doomed.hash = manifest.hash
  where doomed.hash is null
),
pointers as (
  select fields.field_name, fields.target_definition, survivors.game, survivors.data ->> fields.field_name as hash_text
  from survivors
  cross join (values
    ('placeHash', 'DestinyPlaceDefinition'),
    ('destinationHash', 'DestinyDestinationDefinition'),
    ('defaultFreeroamActivityHash', 'DestinyActivityDefinition'),
    ('factionHash', 'DestinyFactionDefinition'),
    ('loreHash', 'DestinyLoreDefinition'),
    ('previewVendorHash', 'DestinyVendorDefinition'),
    ('defaultDamageTypeHash', 'DestinyDamageTypeDefinition')
  ) as fields (field_name, target_definition)
  where jsonb_typeof(survivors.data -> fields.field_name) = 'number'
  union all
  select 'contents', 'DestinyInventoryItemDefinition', survivors.game, item.element ->> 'hash'
  from survivors
  cross join lateral jsonb_array_elements(
    case when jsonb_typeof(survivors.data -> 'contents') = 'array' then survivors.data -> 'contents' else '[]'::jsonb end
  ) as item (element)
  where jsonb_typeof(item.element -> 'hash') = 'number'
  union all
  select 'parents', 'DestinyVendorDefinition', survivors.game, parent.element #>> '{}'
  from survivors
  cross join lateral jsonb_array_elements(
    case when jsonb_typeof(survivors.data -> 'parents') = 'array' then survivors.data -> 'parents' else '[]'::jsonb end
  ) as parent (element)
  where jsonb_typeof(parent.element) = 'number' and survivors.bd_kind is not null
)
select pointers.game, pointers.field_name, count(*) as hashes_moved
from pointers
join moved
  on moved.game = pointers.game and moved.definition = pointers.target_definition and moved.hash_text = pointers.hash_text
group by pointers.game, pointers.field_name
order by pointers.game, pointers.field_name;


-- (f) A deleted vendor copy's screens. 014 does not move a screen's parents
-- (the info base lists a vendor's screens by them), so a screen whose every
-- parent is a deleted copy is no longer listed anywhere. Per vendor that
-- stays: how many such screens, how many of them look the same as a screen
-- already listed under it (same trimmed name, text and items, after the
-- items move: these would have shown twice had they moved), and how many
-- do not (these drop out of sight with their deleted vendor). Zero rows:
-- no screen loses its place.
with references_found as materialized (
  select reference.key as game, reference.value ->> 'def' as definition,
    case when (reference.value ->> 'hash') ~ '^[0-9]{1,18}$' then (reference.value ->> 'hash')::bigint end as hash
  from (
    select bungie from destinycorridors_releases union all
    select bungie from destinycorridors_history union all
    select bungie from destinycorridors_lore_timeline union all
    select bungie from destinycorridors_destinations union all
    select bungie from destinycorridors_characters union all
    select bungie from destinycorridors_classes union all
    select bungie from destinycorridors_elements union all
    select bungie from destinycorridors_subclasses union all
    select bungie from destinycorridors_species union all
    select bungie from destinycorridors_factions union all
    select bungie from destinycorridors_activities union all
    select bungie from destinycorridors_bosses union all
    select bungie from destinycorridors_vendors union all
    select bungie from destinycorridors_facts union all
    select bungie from destinycorridors_weapons union all
    select bungie from destinycorridors_armor
  ) curated,
    jsonb_each(case when jsonb_typeof(curated.bungie) = 'object' then curated.bungie else '{}'::jsonb end) as reference
  where jsonb_typeof(reference.value) = 'object'
),
referenced_rows as (
  select distinct manifest.game, manifest.definition, manifest.hash
  from destinycorridors_manifest manifest
  join references_found reference
    on reference.game = manifest.game and reference.hash = manifest.hash
    and (reference.definition is null or reference.definition = manifest.definition)
),
latest_syncs as (
  select manifest.game, max(manifest.synced_at) as latest_synced_at
  from destinycorridors_manifest manifest
  group by manifest.game
),
candidates as (
  select manifest.game, manifest.definition, manifest.hash, manifest.bd_kind,
    btrim(manifest.name) as trimmed_name, coalesce(manifest.description, '') as description_text,
    coalesce(manifest.icon, '') as icon_text, length(manifest.data::text) as data_length,
    referenced_rows.hash is not null as is_referenced,
    manifest.synced_at = latest_syncs.latest_synced_at as is_latest_sync
  from destinycorridors_manifest manifest
  join latest_syncs on latest_syncs.game = manifest.game
  left join referenced_rows
    on referenced_rows.game = manifest.game and referenced_rows.definition = manifest.definition
    and referenced_rows.hash = manifest.hash
  where manifest.bd_kind is not null and manifest.name is not null
),
ranked as (
  select candidates.*, row_number() over duplicate_group as group_position,
    first_value(candidates.hash) over duplicate_group as keeper_hash,
    first_value(candidates.definition) over duplicate_group as keeper_definition
  from candidates
  window duplicate_group as (
    partition by candidates.game, candidates.bd_kind, candidates.trimmed_name, candidates.description_text, candidates.icon_text
    order by candidates.is_referenced desc, candidates.is_latest_sync desc, candidates.data_length desc, candidates.hash asc
  )
),
doomed as (
  select game, definition, hash, keeper_hash, keeper_definition
  from ranked
  where group_position > 1 and not is_referenced
),
moved as (
  select game, definition, hash::text as hash_text, keeper_hash
  from doomed
  where keeper_definition = definition
),
survivors as (
  select manifest.game, manifest.definition, manifest.hash, manifest.name, manifest.description,
    manifest.bd_kind, manifest.data
  from destinycorridors_manifest manifest
  left join doomed
    on doomed.game = manifest.game and doomed.definition = manifest.definition and doomed.hash = manifest.hash
  where doomed.hash is null
),
screens as (
  select survivors.game, survivors.hash, btrim(survivors.name) as trimmed_name,
    coalesce(survivors.description, '') as description_text, survivors.data -> 'parents' as parents,
    array(
      select distinct coalesce(moved.keeper_hash::text, item.element ->> 'hash')
      from jsonb_array_elements(
        case when jsonb_typeof(survivors.data -> 'contents') = 'array' then survivors.data -> 'contents' else '[]'::jsonb end
      ) as item (element)
      left join moved
        on moved.game = survivors.game and moved.definition = 'DestinyInventoryItemDefinition'
        and moved.hash_text = item.element ->> 'hash'
      where jsonb_typeof(item.element -> 'hash') = 'number'
      order by 1
    ) as item_hashes
  from survivors
  where survivors.definition = 'DestinyVendorDefinition' and survivors.data ->> 'vendorKind' = 'screen'
    and jsonb_typeof(survivors.data -> 'parents') = 'array'
),
screen_parents as (
  select screens.game, screens.hash as screen_hash, parent.element #>> '{}' as parent_hash_text
  from screens
  cross join lateral jsonb_array_elements(screens.parents) as parent (element)
  where jsonb_typeof(parent.element) = 'number'
),
orphaned as (
  select distinct screens.game, screens.hash as screen_hash, moved.keeper_hash
  from screens
  join screen_parents on screen_parents.game = screens.game and screen_parents.screen_hash = screens.hash
  join moved
    on moved.game = screen_parents.game and moved.definition = 'DestinyVendorDefinition'
    and moved.hash_text = screen_parents.parent_hash_text
  where not exists (
    select 1
    from screen_parents other_parent
    left join moved other_moved
      on other_moved.game = other_parent.game and other_moved.definition = 'DestinyVendorDefinition'
      and other_moved.hash_text = other_parent.parent_hash_text
    where other_parent.game = screens.game and other_parent.screen_hash = screens.hash
      and other_moved.hash_text is null
  )
),
judged as (
  select orphaned.game, orphaned.keeper_hash, orphaned.screen_hash,
    exists (
      select 1
      from screens listed
      join screen_parents listed_parent
        on listed_parent.game = listed.game and listed_parent.screen_hash = listed.hash
      where listed.game = orphan_screen.game and listed.hash <> orphan_screen.hash
        and listed_parent.parent_hash_text = orphaned.keeper_hash::text
        and listed.trimmed_name = orphan_screen.trimmed_name
        and listed.description_text = orphan_screen.description_text
        and listed.item_hashes = orphan_screen.item_hashes
    ) as looks_the_same
  from orphaned
  join screens orphan_screen on orphan_screen.game = orphaned.game and orphan_screen.hash = orphaned.screen_hash
)
select judged.game, judged.keeper_hash as vendor_that_stays, keeper.name as vendor_name,
  count(*) as screens_left_without_parent,
  count(*) filter (where judged.looks_the_same) as same_as_a_listed_screen,
  count(*) filter (where not judged.looks_the_same) as not_listed_elsewhere
from judged
join destinycorridors_manifest keeper
  on keeper.game = judged.game and keeper.definition = 'DestinyVendorDefinition' and keeper.hash = judged.keeper_hash
group by judged.game, judged.keeper_hash, keeper.name
order by count(*) filter (where not judged.looks_the_same) desc, judged.game, keeper.name;
