-- Destiny Corridors Trivia: number-aware name order for Bungie data.
-- Run once, after 001 to 004. Safe to run again.
--
-- The info base's Bungie data lists are sorted by name in the database. Plain
-- text order compares one character at a time, so lore books numbered in
-- their names came out as "1, 10, 11, 12 ... 2, 20". This gives the name
-- column an ICU collation with numeric ordering on, so runs of digits compare
-- as numbers: "1, 2, 3 ... 10, 11". Every "order=name" in the API picks it up
-- with no code change. The collation is deterministic, so search (ilike and
-- the trigram indexes from 004) works as before.
--
-- Changing the column's collation rebuilds the indexes on it (a few seconds).

begin;

create collation if not exists destinycorridors_natural (provider = icu, locale = 'en-u-kn');

alter table destinycorridors_manifest
  alter column name type text collate destinycorridors_natural;

commit;

analyze destinycorridors_manifest;
