# Scripts

## sync-bungie.mjs

Copies selected definitions from Bungie's manifest (destinations, places,
activities, classes, damage types, races, factions, vendors, every item,
lore) into the `destinycorridors_manifest` table, then links your
curated info base rows to them by exact name. It needs Node 20 or newer and
no packages.

### 1. Get a Bungie API key

1. Go to https://www.bungie.net/en/Application and sign in.
2. Choose **Create New App**.
3. Give it a name, for example "Destiny Corridors Trivia".
4. Website: `https://corridors.uwuapps.org`
5. OAuth Client Type: **Not Applicable**. Leave **Redirect URL** empty and
   every **Scope** box unticked: the sync only reads Bungie's public manifest
   with the API key, and never signs anybody in.
6. Origin Header: `https://corridors.uwuapps.org`
7. Agree to the terms and create the app.
8. Copy the **API Key** from the app's page. Keep it private: do not paste it
   into a file in this repository.

### 2. Run it on Windows (PowerShell)

Set the three values for this window only, from the repository root:

```powershell
$env:BUNGIE_API_KEY = "paste your Bungie API key"
$env:SUPABASE_URL = "https://your-project.supabase.co"
$env:SUPABASE_SERVICE_KEY = "paste your Supabase service role key"
```

Try a dry run first. It downloads and counts everything but writes nothing:

```powershell
node scripts/sync-bungie.mjs --dry-run
```

Then the real run:

```powershell
node scripts/sync-bungie.mjs
```

Options:

- `--game both` (the default), `--game d2` or `--game d1`.
- `--dry-run` writes nothing.

The Supabase values are in your project under Project Settings, API. The
service role key can read and write everything, so only ever put it in your
own terminal. Closing the window forgets all three values.

The run prints how many rows each definition gave, how many curated rows were
linked, and how many were skipped because a name matched more than one
definition or none. Running it again is safe: rows are updated in place.

Destiny 1's manifest only comes as a zipped SQLite database, which the script
unzips and reads with Node's built-in `node:sqlite`. That needs Node 22.5 or
newer, and Node prints an "ExperimentalWarning: SQLite" line, which is
harmless. On an older Node the script skips D1 and says so. The D1 run also
keeps the Grimoire cards, Destiny 1's lore.

With both games (the default), the run also rebuilds the info base's
**weapons** and **armour** tables: every exotic and legendary item, one row per
name, the Destiny 1 and Destiny 2 versions merged. Each has its flavour text,
its lore (Destiny 2 lore, or a Destiny 1 Grimoire card of the same name), its
type, rarity and element or class, and for weapons the foundry that made it
(Destiny 2's foundry mark; most exotics, raid weapons and every Destiny 1
weapon have none). Variants such as "(Adept)" fold into the base item. Run
`migrations/003_destinycorridors_gear.sql` and
`migrations/006_destinycorridors_weapon_foundry.sql` once first.

The info base's **Bungie data** tab shows everything this script stores in
`destinycorridors_manifest`, searched and paged by the server. A curated row's
"Bungie manifest" line links to its entry there.

Bungie keeps vendors, the packs they sell and the pages inside a vendor's menu
all as vendors. The script tells them apart (`data.vendorKind`: `vendor`,
`bundle` or `screen`), and stores what each offers (`data.contents`) and, for
Destiny 2, the vendors and screens it sits inside (`data.parents`). Items get
a type group (`data.category`) for the Items filter. Pictures are kept as
Bungie paths (`icon`, and `data.image` or `data.screenshot`); the weapons,
armour and curated rows carry theirs in their `bungie` references.

If Bungie rejects the key, the run stops with Bungie's own reason (for example
`ApiInvalidOrExpiredKey`): check the key was pasted whole.

### 3. How often

Run it after each new Destiny release or season, once the new content is live,
so new places, activities and gear appear. Curated rows you add by hand pick
up their Bungie links on the next run if the names match exactly.

## Tests

Node 20 or newer, no packages. Run from the repository root:

| Command | What it checks |
| --- | --- |
| `node scripts/test-engine.mjs` | The game engine: seeds, sessions, scoring, logs, the server's judge, and the start, finish and replay endpoints against a fake database. Run it after any engine change. |
| `node scripts/test-destinillion.mjs` | Destinillion: name matching, the prompt catalogue against the fixtures, rarity, how a Daily set is chosen, the rules, the judge, and the server hooks with and without migration 007. |
| `node scripts/test-destinillion-api.mjs` | Destinillion's Daily fairness rules, through the real start, turn, finish, context and replay endpoints against an in-memory fake database: the seed cannot rebuild the set, nothing new after the reset, one ranked run per address and per browser, replays locked by seed, a start across the reset, turn calls racing, and migration 009's data fix. |
| `node scripts/test-weekly.mjs` | The weekly reset parser, against `fixtures/weekly-sheet.csv`. |

Destinillion's fixtures are in `fixtures/destinillion/`:

- `live.json` is the live info base, cut to the columns the prompts read.
  Refresh it after the info base changes (read-only GET requests, never a
  write):
  `SUPABASE_URL=... SUPABASE_SERVICE_KEY=... node scripts/fixtures/destinillion/refresh.mjs`.
  The test fails if a template that played before stops playing.
- `after-008.json` is the curated tables as migration 008 leaves them. It is
  a one-off snapshot: `after-008.mjs` made it from a rows file that was
  written while the migration was made and is not in the repository, so it
  cannot be made again from what is committed. Now that 008 is applied,
  refresh `live.json` instead (it then holds the same rows) and move the
  test's `WAITING_FOR_008` list into `PLAYING_LIVE`, as the test's header
  says. The test's `with009Fixes` adds the rows migration 009 should bring;
  once 009 is applied and `live.json` refreshed, its `WAITING_FOR_009` list
  moves into `PLAYING_LIVE` too.
