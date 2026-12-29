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
| `009_destinycorridors_destinillion_fixes.sql` | One fix found after 008: Valus Ta'aurc is the boss of the Destiny 1 strike Cerberus Vae III (and comes back in Destiny 2's Dares of Eternity), so his row points at the strike and lists both games. Run it after 008 (without 008 it changes nothing). Applied to the live database | Yes |
| `010_destinycorridors_destinillion_more_fixes.sql` | More fixes to info base rows found after 008, each checked against Bungie's manifest or Destinypedia: Saint-14's first appearance (Curse of Osiris); Amanda Holliday was in Destiny 1 from its launch; Sloane, Asher Mir, Hawthorne, Eris Morn, Ana Bray and Osiris work with the Vanguard (Hawthorne is the Clan Steward, not a Hunter); Xûr, Hawthorne and Eris Morn (Destiny 1) sell in the Tower; Calus, the Witness, Xol, Nokris, Valus Thuun and Dendron as campaign bosses; the New Pacific Arcology is on Titan from Destiny 2's launch and was vaulted in Beyond Light; The Reef was in Destiny from the start (and is not a social space) while the Vestian Outpost opened in House of Wolves; the Eliksni Quarter is a social space and Felwinter Peak is not a patrol zone (its social space is the Iron Temple, and the game treats the two names as one answer); the Lighthouse, Destiny 1's social space on Mercury; the House of Judgment and the Shadow Legion; three source links that led to the wrong Destinypedia page (The Plaguelands, Titan, Pantheon). Turns on six more Destinillion prompts. Run it after 009; without 008 it still runs cleanly and skips any row whose activity, release or character is missing. Applied | Yes |
| `011_destinycorridors_destinillion_practice_counts.sql` | Destinillion's online Unlimited (practice) runs count toward the answer percentages, into the same counts as Daily runs and with the same weight: one function that counts a finished run once, only for a set the server picked for that run, with no daily cap per address (by choice). Needs 007 first. Without it those runs play the same and are not counted. Applied | Yes |
| `012_destinycorridors_fame.sql` | A "wiki fame" score (0 to 1) for every answer Destinillion can use, worked out from Destinypedia and the Destiny Fandom wiki (how many articles link to the answer's page, and its length), which the server blends into Destinillion's starting rarity guess (famous answers lean Common, obscure ones rarer; Supers left out; a day's set stays frozen). The table starts empty: `scripts/sync-fame.mjs --write` fills it (see `scripts/README.md`); run it again after any later migration that adds answers (until then a new answer gets the median fame of its kind). Row level security on, no policies, no grants to the browser roles. Without it, or with it empty, Destinillion plays exactly as before. Run it after 011. Applied | Yes |
| `013_destinycorridors_private_question_images.sql` | Makes the question image bucket private. Uploaded question pictures are only read through the API (`GET /api/image?id=`), which checks who may see each one and reads the file with the service key, so the bucket's public addresses stop working. Run it after 012. Applied | Yes |
| `014_destinycorridors_manifest_dedupe.sql` | One row per entry in the info base's Bungie data. Deletes the extra copies Bungie keeps of the same entry (about 15,000 rows, mostly Destiny 2 items, then activities and bundles): rows with the same game, kind, name (ends trimmed), text and picture (missing and empty count the same). In each group the row the info base refers to (any `bungie` column) stays, else one from the game's latest sync (so a copy Bungie has since dropped loses to the one it still has), else the one with the most data, else the lowest hash; a referenced row is never deleted. Hashes inside other rows' data that named a deleted copy (destinations, places, lore, factions, vendor contents and parents ...) move to the copy that stays, except a vendor screen's parents (a deleted vendor copy's screens stop being listed rather than show twice under the vendor that stays). Entries that differ in any of those (a reissue with new art), Bungie's placeholder entries that are not exact copies, rows with no kind and the curated tables are not touched. Adds `destinycorridors_manifest_dedupe()`, which `scripts/sync-bungie.mjs` calls at the end of each run (the sync also leaves the copies out by the same rule, `scripts/manifest-dedupe.mjs`). The Bungie data counts (004) are counted live, so they are right at once. Check it first with `assets-inbox/research/DEDUPE-DRY-RUN.sql` (read only). Run it after 013. Applied | Yes |
| `015_destinycorridors_score_links.sql` | Score pages behind short links (`/s/<id>`) for "Share my score": the server works each page out when the link is made and keeps it, holding back today's Daily prompts and answers until the 17:00 UTC reset. Nothing about who played is kept. Row level security on, no policies, no grants to the browser roles. Without it, "Share my score" says the link couldn't be made and everything else plays as before. Applied | Yes |
| `016_destinycorridors_soundtrack.sql` | The Soundtrack game's uploaded MP3s: a private bucket (`destinycorridors-soundtrack`, MP3 only, 40 MB a file) and a table of what is in it, with where each second starts in the file and how loud it is, so the API can send 5 second clips (and, since Destinillion plays them, the orbit tracks whole). Row level security on, no policies, no grants to the browser roles. Without it, no track counts as uploaded and the admin upload page says to run it. Applied | Yes |
| `017_destinycorridors_soundtrack_additions.sql` | Songs, releases and composers an admin adds to the Soundtrack game's list on the upload page, on top of the list that ships with the site. One table, one row for each addition. Row level security on, no policies, no grants to the browser roles. Without it the game and the uploads work, and the upload page says to run it. Applied | Yes |
| `018_destinycorridors_soundtrack_in_game.sql` | One column, `is_in_game`, on the uploaded soundtracks: an admin can untick a song so new Soundtrack games don't ask about it. Songs that were there already are ticked; the API saves new ones unticked. Without it the ticks don't show and every song is asked. Applied | Yes |
| `019_destinycorridors_exotic_perks.sql` | Exotic perks and exotic catalysts for every exotic weapon and armour piece in the info base, as `perks` and `catalysts` in each row's `details` (nothing else in it changes), and a new `updated_at` so browsers fetch the lists again. Made from Bungie's manifests by `scripts/sync-bungie.mjs --dry-run --exotics-file`; every later sync writes the same keys. No schema changes. Without it (and without a new sync) the pages look as before. Applied | Yes |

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
  With 014 it holds one row per entry: the sync leaves Bungie's extra
  copies out and then runs `destinycorridors_manifest_dedupe()`.
- Destinillion's counts hold totals only (template id, answer id, how many
  players), never who gave them. A finished daily run is counted once, one
  run per browser per day, and at most two counted runs per address per day
  (the address is hashed, kept in the rate limit table for a day). The API
  also hands out only one ranked daily run a day per address (see
  `main-site/api/_lib/daily-plays.js`), so in practice it is one. So one
  address adds at most one or two answers a day to any prompt from Daily
  runs, and the data guess keeps the weight of 20 players in every share,
  so a handful of fake runs cannot set an answer's rarity.
- With 011, online Unlimited runs count too: each finished game counts
  once, only when the server picked its set, timed every prompt and saw
  every answer within 20 seconds (party, offline and pasted-seed runs never
  count). There is no daily cap on counted runs per address, by choice, so a
  determined scripted player could shift counts by playing many real,
  server-timed runs (the turn endpoint's rate limit slows that down); the
  handful-of-fake-runs protection above applies to Daily runs only. These go into the same totals, so the
  counts are of runs rather than of people. Each day's Daily set keeps the
  counts as they stood when that day was first played, so practice answers
  only reach later days' sets.
