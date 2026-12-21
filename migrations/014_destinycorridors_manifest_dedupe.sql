-- Destiny Corridors Trivia: one row per entry in the info base's Bungie data.
-- Run once, after 013. Safe to run again.
--
-- Bungie often keeps the same entry under several hashes: reissued weapons,
-- an ornament's copies, an activity's difficulty versions, a destination
-- such as Earth or Echo Mesa twice. scripts/sync-bungie.mjs copied every one
-- into destinycorridors_manifest, so the Bungie data tab listed them twice
-- or more. This deletes the extra copies, and the sync leaves them out from
-- now on (the same rule, in scripts/manifest-dedupe.mjs: change both
-- together).
--
-- Duplicates: rows with the same game, the same Bungie data kind (bd_kind,
-- from 004), the same name with the spaces at its ends trimmed off
-- (btrim), the same text and the same picture (a missing text or picture is
-- the same as an empty one). Rows with no kind (a vendor's screens) are not
-- touched. Entries that differ in any of these, such as a reissue with new
-- art, all stay, and so do Bungie's own unfinished placeholder entries
-- unless they are exact copies of each other.
--
-- In each group one row stays, picked in this order:
--   1. a row the info base refers to: a `bungie` column ({"d1"|"d2": {"def",
--      "hash", ...}}) of any destinycorridors_ table (the curated tables,
--      weapons and armour). A referenced row is never deleted, so a group
--      with two referenced rows keeps both
--   2. a row from the game's latest sync (synced_at is the newest of that
--      game's rows). Every row one sync run writes for a game has the same
--      synced_at, so this only sets apart a copy an earlier run stored that
--      Bungie has since dropped: it loses to the copy Bungie still has, so
--      the next sync does not write that copy again only for this to delete
--      it again
--   3. the row with the most data, length(data::text)
--   4. the lowest hash
--
-- Other rows' data may name a deleted copy (an activity's destinationHash, an
-- item's loreHash, a vendor's contents and parents ...). Those hashes are
-- moved to the row that stays, which has the same name, text and picture;
-- a contents or parents list then keeps the first of any repeats. The one
-- exception is the parents of a row with no kind (a vendor's screens): the
-- info base lists a vendor's screens by their parents, so moving a deleted
-- vendor's screens onto the vendor that stays could list the same screen
-- twice there. Those screens keep naming the deleted vendor and simply stop
-- being listed (their contents still move).
--
--   destinycorridors_manifest_dedupe()
--       -> {"deleted": n, "references_moved": n}
--       does all of the above. This file runs it once; the sync calls it at
--       the end of every run, after its own writes, so a copy left in the
--       table by an earlier run (one Bungie has since dropped) goes too
--
-- The Bungie data counts (destinycorridors_bungie_counts from 004) are
-- counted from the table each time they are asked for, so they are right as
-- soon as this has run. Deleting some 15,000 rows takes a few seconds.
-- assets-inbox/research/DEDUPE-DRY-RUN.sql shows what this would delete,
-- without changing anything.

begin;

create or replace function destinycorridors_manifest_dedupe()
returns jsonb
language plpgsql
volatile
set search_path = public
as $$
declare
  v_table record;
  v_references text := '';
  v_keepers jsonb;
  v_deleted int := 0;
  v_moved int := 0;
  v_count int;
  v_field record;
begin
  -- Every reference to a manifest row in a `bungie` column, as rows of
  -- (game, definition, hash). A reference without a definition counts for
  -- every definition with that hash; one whose hash is not a whole number
  -- counts for nothing.
  for v_table in
    select table_class.relname as table_name
    from pg_class table_class
    join pg_namespace table_schema on table_schema.oid = table_class.relnamespace
    join pg_attribute table_column on table_column.attrelid = table_class.oid
    where table_schema.nspname = 'public'
      and table_class.relkind in ('r', 'p')
      and table_class.relname like 'destinycorridors\_%'
      and table_column.attname = 'bungie'
      and table_column.atttypid = 'jsonb'::regtype
      and not table_column.attisdropped
    order by table_class.relname
  loop
    if v_references <> '' then
      v_references := v_references || ' union all ';
    end if;
    v_references := v_references || format(
      $reference$
        select reference.key as game,
          reference.value ->> 'def' as definition,
          case when (reference.value ->> 'hash') ~ '^[0-9]{1,18}$' then (reference.value ->> 'hash')::bigint end as hash
        from %I curated,
          jsonb_each(case when jsonb_typeof(curated.bungie) = 'object' then curated.bungie else '{}'::jsonb end) as reference
        where jsonb_typeof(reference.value) = 'object'
      $reference$,
      v_table.table_name
    );
  end loop;
  if v_references = '' then
    v_references := 'select null::text as game, null::text as definition, null::bigint as hash where false';
  end if;

  -- Rank each duplicate group and delete the rows that go, in one statement.
  -- Returns, for the deleted rows whose keeper has the same definition,
  -- {"<game>:<definition>:<hash>": <keeper hash>}, used below to move
  -- references.
  execute format(
    $rank$
      with references_found as materialized (
        %s
      ),
      referenced_rows as (
        select distinct manifest.game, manifest.definition, manifest.hash
        from destinycorridors_manifest manifest
        join references_found reference
          on reference.game = manifest.game
          and reference.hash = manifest.hash
          and (reference.definition is null or reference.definition = manifest.definition)
      ),
      latest_syncs as (
        select manifest.game, max(manifest.synced_at) as latest_synced_at
        from destinycorridors_manifest manifest
        group by manifest.game
      ),
      candidates as (
        select manifest.game, manifest.definition, manifest.hash, manifest.bd_kind,
          btrim(manifest.name) as trimmed_name,
          coalesce(manifest.description, '') as description_text,
          coalesce(manifest.icon, '') as icon_text,
          length(manifest.data::text) as data_length,
          referenced_rows.hash is not null as is_referenced,
          manifest.synced_at = latest_syncs.latest_synced_at as is_latest_sync
        from destinycorridors_manifest manifest
        join latest_syncs on latest_syncs.game = manifest.game
        left join referenced_rows
          on referenced_rows.game = manifest.game
          and referenced_rows.definition = manifest.definition
          and referenced_rows.hash = manifest.hash
        where manifest.bd_kind is not null and manifest.name is not null
      ),
      ranked as (
        select candidates.*,
          row_number() over duplicate_group as group_position,
          first_value(candidates.hash) over duplicate_group as keeper_hash,
          first_value(candidates.definition) over duplicate_group as keeper_definition
        from candidates
        window duplicate_group as (
          partition by candidates.game, candidates.bd_kind, candidates.trimmed_name, candidates.description_text, candidates.icon_text
          order by candidates.is_referenced desc, candidates.is_latest_sync desc, candidates.data_length desc, candidates.hash asc
        )
      ),
      doomed as (
        select ranked.game, ranked.definition, ranked.hash, ranked.keeper_hash, ranked.keeper_definition
        from ranked
        where ranked.group_position > 1 and not ranked.is_referenced
      ),
      deleted as (
        delete from destinycorridors_manifest manifest
        using doomed
        where manifest.game = doomed.game
          and manifest.definition = doomed.definition
          and manifest.hash = doomed.hash
        returning doomed.game, doomed.definition, doomed.hash, doomed.keeper_hash, doomed.keeper_definition
      )
      select count(*)::int,
        coalesce(
          jsonb_object_agg(deleted.game || ':' || deleted.definition || ':' || deleted.hash, deleted.keeper_hash)
            filter (where deleted.keeper_definition = deleted.definition),
          '{}'::jsonb
        )
      from deleted
    $rank$,
    v_references
  ) into v_deleted, v_keepers;

  if v_keepers = '{}'::jsonb then
    return jsonb_build_object('deleted', v_deleted, 'references_moved', 0);
  end if;

  -- Hash fields at the top of a row's data that name another entry.
  -- The same list as SCALAR_REFERENCE_FIELDS in scripts/manifest-dedupe.mjs.
  for v_field in
    select * from (values
      ('placeHash', 'DestinyPlaceDefinition'),
      ('destinationHash', 'DestinyDestinationDefinition'),
      ('defaultFreeroamActivityHash', 'DestinyActivityDefinition'),
      ('factionHash', 'DestinyFactionDefinition'),
      ('loreHash', 'DestinyLoreDefinition'),
      ('previewVendorHash', 'DestinyVendorDefinition'),
      ('defaultDamageTypeHash', 'DestinyDamageTypeDefinition')
    ) as fields (field_name, target_definition)
  loop
    update destinycorridors_manifest manifest
    set data = jsonb_set(
      manifest.data,
      array[v_field.field_name],
      v_keepers -> (manifest.game || ':' || v_field.target_definition || ':' || (manifest.data ->> v_field.field_name))
    )
    where jsonb_typeof(manifest.data -> v_field.field_name) = 'number'
      and v_keepers ? (manifest.game || ':' || v_field.target_definition || ':' || (manifest.data ->> v_field.field_name));
    get diagnostics v_count = row_count;
    v_moved := v_moved + v_count;
  end loop;

  -- A vendor's contents, [{"hash": <item>, "name", "type"}, ...]: each
  -- deleted item becomes the item that stays, and the first entry of each
  -- item is kept when two now name the same one.
  update destinycorridors_manifest manifest
  set data = jsonb_set(manifest.data, '{contents}', (
    select coalesce(jsonb_agg(kept.element order by kept.position), '[]'::jsonb)
    from (
      select distinct on (moved.dedupe_key) moved.position, moved.element
      from (
        select item.position,
          case when lookup.keeper_hash is null then item.element
            else jsonb_set(item.element, '{hash}', lookup.keeper_hash) end as element,
          case when jsonb_typeof(item.element -> 'hash') = 'number'
            then coalesce(lookup.keeper_hash #>> '{}', item.element ->> 'hash')
            else 'at ' || item.position end as dedupe_key
        from jsonb_array_elements(manifest.data -> 'contents') with ordinality as item (element, position)
        cross join lateral (
          select case when jsonb_typeof(item.element -> 'hash') = 'number'
            then v_keepers -> (manifest.game || ':DestinyInventoryItemDefinition:' || (item.element ->> 'hash')) end as keeper_hash
        ) lookup
      ) moved
      order by moved.dedupe_key, moved.position
    ) kept
  ))
  where jsonb_typeof(manifest.data -> 'contents') = 'array'
    and exists (
      select 1
      from jsonb_array_elements(manifest.data -> 'contents') as item (element)
      where jsonb_typeof(item.element -> 'hash') = 'number'
        and v_keepers ? (manifest.game || ':DestinyInventoryItemDefinition:' || (item.element ->> 'hash'))
    );
  get diagnostics v_count = row_count;
  v_moved := v_moved + v_count;

  -- A vendor's parents, [<vendor hash>, ...]: the same, for vendors. Not for
  -- rows with no kind (a vendor's screens, see the top of this file).
  update destinycorridors_manifest manifest
  set data = jsonb_set(manifest.data, '{parents}', (
    select coalesce(jsonb_agg(kept.element order by kept.position), '[]'::jsonb)
    from (
      select distinct on (moved.dedupe_key) moved.position, moved.element
      from (
        select parent.position,
          coalesce(lookup.keeper_hash, parent.element) as element,
          case when jsonb_typeof(parent.element) = 'number'
            then coalesce(lookup.keeper_hash, parent.element) #>> '{}'
            else 'at ' || parent.position end as dedupe_key
        from jsonb_array_elements(manifest.data -> 'parents') with ordinality as parent (element, position)
        cross join lateral (
          select case when jsonb_typeof(parent.element) = 'number'
            then v_keepers -> (manifest.game || ':DestinyVendorDefinition:' || (parent.element #>> '{}')) end as keeper_hash
        ) lookup
      ) moved
      order by moved.dedupe_key, moved.position
    ) kept
  ))
  where jsonb_typeof(manifest.data -> 'parents') = 'array'
    and manifest.bd_kind is not null
    and exists (
      select 1
      from jsonb_array_elements(manifest.data -> 'parents') as parent (element)
      where jsonb_typeof(parent.element) = 'number'
        and v_keepers ? (manifest.game || ':DestinyVendorDefinition:' || (parent.element #>> '{}'))
    );
  get diagnostics v_count = row_count;
  v_moved := v_moved + v_count;

  return jsonb_build_object('deleted', v_deleted, 'references_moved', v_moved);
end;
$$;

revoke all on function destinycorridors_manifest_dedupe() from public, anon, authenticated;
grant execute on function destinycorridors_manifest_dedupe() to service_role;

select destinycorridors_manifest_dedupe();

commit;

-- Fresh statistics after the delete.
analyze destinycorridors_manifest;
