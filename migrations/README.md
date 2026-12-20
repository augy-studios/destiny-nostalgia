# Migrations

SQL for the shared uwuapps Supabase project. Run each file once, in order,
by pasting it into the Supabase SQL editor (Dashboard, SQL Editor, New
query) and pressing Run.

**Never edit a file once it has been run.** A change goes in a new file
with the next number.

| File | What it does | Safe to run again |
|---|---|---|
| `001_destinycorridors_schema.sql` | Every table, view and function, the question image bucket, and row level security | Yes |
| `002_destinycorridors_infobase_seed.sql` | The curated info base: releases, history, lore timeline, destinations, species, factions, characters, vendors, classes, elements, subclasses, activities, bosses and facts | Yes, existing rows are left alone |
| `003_destinycorridors_gear.sql` | Empty weapons and armour tables for the info base. `scripts/sync-bungie.mjs` fills them | Yes |
| `004_destinycorridors_bungie_counts.sql` | Faster Bungie data counts and searches: a kind and an item type column on the manifest table, trigram search indexes, and one function that counts every kind and type at once. The site works without it, just slower | Yes |
| `005_destinycorridors_natural_names.sql` | Number-aware name order for Bungie data, so numbered lore sorts 1, 2, 3 ... 10 rather than 1, 10, 11 ... 2. Gives the manifest's name column an ICU collation with numeric ordering | Yes |
| `006_destinycorridors_weapon_foundry.sql` | A `foundry` column on the weapons table (Häkke, Omolon, SUROS ...), filled by `scripts/sync-bungie.mjs`. The Flavour Text game asks for it when it is known. The site works without it; the foundry part is then never asked | Yes |
| `007_destinycorridors_destinillion.sql` | Destinillion's daily sets (frozen the first time each day is played, so everyone that day is scored on the same rarity numbers), answer counts for rarity, the functions that read and record them, and one daily-board entry per name per day. Without it, Destinillion still plays: the daily set is rebuilt from the date with a key only the server has, rarity is the data guess alone, nothing is counted, and the API checks the one-entry-per-name rule itself | Yes |
| `008_destinycorridors_destinillion_data.sql` | More info base rows (characters, bosses, vendors, activities across every faction) and fixes to existing rows, for Destinillion's prompts | Yes |
| `009_destinycorridors_destinillion_fixes.sql` | Fixes to info base rows found after 008 (Valus Ta'aurc is the Destiny 1 Cerberus Vae III strike boss, in both games). Needs 008 first; without it nothing changes | Yes |

## After 001: make yourself an admin

1. Open the site, go to Account, and create an account.
2. Run this in the SQL editor with your username:

```sql
update destinycorridors_users
set is_admin = true, is_approved = true, approved_at = now()
where username = 'your_username';
```

3. Sign in. You can now approve other accounts and review questions from the
   Account page.

## Notes

- Every table is prefixed `destinycorridors_` and has row level security on
  with no policies. Only the site's API, using the service role key, can
  read or write them.
- Question images live in the public Storage bucket
  `destinycorridors-questions`, created by 001.
- The Bungie manifest table (`destinycorridors_manifest`) is filled by
  `scripts/sync-bungie.mjs`, not by a migration. See `scripts/README.md`.
- Destinillion's counts hold totals only (template id, answer id, how many
  players), never who gave them. A finished daily run is counted once, one
  run per browser per day, and at most two counted runs per address per day
  (the address is hashed, kept in the rate limit table for a day). The API
  also hands out only one ranked daily run a day per address (see
  `main-site/api/_lib/daily-plays.js`), so in practice it is one. So one
  address adds at most one or two answers a day to any prompt, and the
  data guess keeps the weight of 20 players in every share, so a handful of
  fake runs cannot set an answer's rarity.
