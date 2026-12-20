-- Destiny Corridors Trivia: each weapon's foundry, the armoury that made it.
--
-- Run after 005, in the Supabase SQL editor. Safe to run again.
--
-- scripts/sync-bungie.mjs fills it from the "foundry.<id>" traits of Bungie's
-- Destiny 2 items, as a display name ("Häkke", "Omolon", "SUROS" ...). It is
-- null when Bungie marks no foundry, which is so for most exotics, raid
-- weapons and every Destiny 1 weapon. The Flavour Text game asks for the
-- foundry only when it is known.

begin;

alter table destinycorridors_weapons add column if not exists foundry text;

commit;
