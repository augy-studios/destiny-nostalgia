-- Destiny Corridors Trivia: fixes to info base rows for Destinillion, found
-- after 008 was run.
--
-- Run after 008, in the Supabase SQL editor. Safe to run again: plain
-- updates, so a second run writes the same values.
--
--   - Valus Ta'aurc is the boss of the Destiny 1 strike Cerberus Vae III
--     (Bungie's Destiny 1 activity "Cerberus Vae III" and grimoire card
--     "Valus Ta'aurc"), and comes back in Destiny 2 as the Cabal final
--     opponent of Dares of Eternity. His row said Destiny 2 only and tied him
--     to Dares of Eternity, so "Name a strike boss" refused him and
--     Cerberus Vae III had no boss for "a raid, dungeon or strike with a boss
--     from the Cabal". A boss row has one activity, so it now points at the
--     strike, and lists both games.
--
-- No schema change: only existing columns are written. Each update only
-- runs when the activity it points at exists (it is added by 008).

begin;

update destinycorridors_bosses
set
  games = array['d1', 'd2']::text[],
  activity_slug = 'cerberus-vae-iii',
  summary = 'The Cabal commander of the Siege Dancers, fought in his land tank in the Destiny 1 strike Cerberus Vae III on Mars. He comes back in Destiny 2 as the Cabal final opponent of Dares of Eternity.',
  source_urls = array[
    'https://www.destinypedia.com/Valus_Ta%27aurc',
    'https://www.destinypedia.com/Cerberus_Vae_III',
    'https://www.destinypedia.com/Dares_of_Eternity'
  ]::text[],
  updated_at = now()
where slug = 'valus-taaurc'
  and exists (select 1 from destinycorridors_activities where slug = 'cerberus-vae-iii');

commit;
