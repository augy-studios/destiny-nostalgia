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

Bungie keeps many entries under several hashes (a reissued weapon, an
ornament's copies, Earth twice). The run stores one row per entry, by the
rule in `scripts/manifest-dedupe.mjs` (the same as
`migrations/014_destinycorridors_manifest_dedupe.sql`): rows of one game
with the same Bungie data kind, name (spaces at the ends trimmed), text and
picture (missing and empty are the same) are copies. The copy the info base
refers to stays (any curated table's `bungie` column, weapons and armour
included; such a row is never deleted), else one from the game's latest sync
(newest `synced_at`), else the one with the most data, else the lowest hash.
The other copies are left out of the upsert and deleted if an earlier run
stored them, and hashes in other rows that named them (an activity's
destination, an item's lore, a vendor's contents ...) point at the copy that
stays; the weapons and armour tables refer to it too. A vendor screen's
parents are not changed, so a deleted vendor copy's screens stop being listed
instead of showing twice under the vendor that stays. At the end the run
calls 014's `destinycorridors_manifest_dedupe()`, which applies the same rule
to the whole table, so a copy an earlier run stored that Bungie has since
dropped goes as well: it is not from the latest sync, so it loses to the copy
Bungie still has, and the next run does not write that copy only to see it
deleted again (without 014 the run says so and goes on). Placeholder entries ("bug sdickins about ...") stay unless they are
exact copies. The run prints how many copies it left out. A name that only
matched copies of one entry now links its curated row.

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

Every **exotic** also gets its exotic perks and, for Destiny 2 weapons, its
catalysts, in the row's `details` (`scripts/exotic-perks.mjs` holds the rules
and is checked by `scripts/test-exotic-perks.mjs`):

- `details.perks` is `{ d2: [...], d1: [...] }`, a game left out when it has
  none. A perk is `{ name, text, icon, column }`; `column` (1 or 2) is only on
  the exotic class items, whose perks are rolled.
- `details.catalysts` is a list of `{ name, perks, stats, how, goals }`, empty
  parts left out: `stats` is `{ "Stability": 20 }`, `goals` is
  `[{ text: "Targets defeated", count: 500 }]`. Exotics with several catalysts
  to pick from list them all. The first exotics' catalyst perks are only on a
  finished copy of the catalyst that no socket lists; it is found by its slot
  and name together, and its stats win.
- Destiny 2 perks come from the item's sockets, leaving out any trait that
  three or more ordinary items can have. Destiny 1 perks come from the talent
  grid: the steps no legendary or lower item has. Bungie marks neither, so
  after a big update look over the new exotics. The Khvostov 7G-0X's sights and
  firing modes are left out by name (`NOT_EXOTIC_STEPS`).
- Names, texts and numbers are the game's own. Pictures inside a text, numbers
  the game fills in while you play, empty catalyst sockets, kill trackers and
  copies are taken out; the names of buttons stay, in square brackets.
- `--exotics-file <path>` also writes them to a JSON file (with `--dry-run`
  nothing else is written). `migrations/019_destinycorridors_exotic_perks.sql`
  puts the same data into the rows without a sync.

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

## sync-fame.mjs

Works out a "wiki fame" score, 0 to 1, for every answer Destinillion can use
(weapons, Exotic armour, characters, bosses, activities, destinations,
releases, subclasses, Supers, factions and species), from the two big Destiny
wikis, Destinypedia and the Destiny Fandom wiki: how many wiki articles link
to the answer's page (leaving out links that come from navigation boxes) and
how long the page is, on a log scale and compared only with answers of the
same kind. Destinypedia leads: the Fandom wiki's score is used only for an
answer Destinypedia has no page for, at half weight. Links through a
redirect ("Zavala") count. It gives Destinillion's starting rarity guess one
more thing to go on (the server blends it in once the table has rows; see
"Rarity" in `main-site/README.md`): Gjallarhorn, Thorn, Oryx and the Vault of Glass score near 1, a
little-known Legendary between 0.1 and 0.2, and an answer with no page on
either wiki 0.05 in the files but no row in the table (no page found is
more often a gap in the wikis or the matching than a sign of an obscure
answer, so the game gives it its kind's median, as for an answer added
since the last run; re-run the script after each info base migration). The formula and how answers are matched to pages are explained at the
top of the script. Node 20 or newer, no packages.

It reads the info base with read-only GET requests and asks the wikis'
public API politely (one request at a time, at most two a second, a plain
User-Agent that gives the site's public address as the contact and no personal details, longer waits on HTTP 429 and 5xx). A
full run asks the wikis about 2,000 times and takes about twenty minutes.

Set `SUPABASE_URL` and `SUPABASE_SERVICE_KEY` as for sync-bungie.mjs (no
Bungie key needed), then try a dry run first. It writes nothing to the
database, only a JSON file (and a CSV file with `--csv`) to look through:

```powershell
node scripts/sync-fame.mjs --dry-run --out fame.json --csv fame.csv --cache fame-cache
```

(`fame.json`, `fame.csv` and `fame-cache/` in the repository folder are in
`.gitignore`; any other folder works too.)

Once `migrations/012_destinycorridors_fame.sql` has been run, the real run
also upserts every score into `destinycorridors_fame` (one row per kind and
slug; running it again updates the rows in place), then deletes the rows it
did not write (answers renamed, merged or deleted since an earlier run):

```powershell
node scripts/sync-fame.mjs --write --cache fame-cache
```

Options:

- `--dry-run` (the default) writes nothing to the database.
- `--write` also upserts the scores into `destinycorridors_fame` and then
  deletes rows for answers that are gone.
- `--out file.json` where the JSON file goes (default: `fame.json` in the
  system's temporary folder).
- `--csv file.csv` also writes a CSV file (kind, slug, name, wiki title,
  backlinks, page bytes, fame).
- `--cache folder` keeps every wiki reply in that folder and reuses it, so a
  second run (for example the `--write` after a dry run) does not ask the
  wikis again. Delete the folder to read the wikis afresh. Keep it out of the
  repository.

Run it again after a big release or a few seasons, once the wikis have
caught up, so new answers get a score (until then a new answer is treated as
of middling fame). A run in the middle of a day never changes that day's
Destinillion scores: the day's set is frozen when it is first played.

## close-up-aims.mjs

Works out where Close Up aims its zoom on each weapon's screenshot and writes
`main-site/js/games/close-up-aims.js`. It downloads every screenshot the
weapons table points to (once: they are kept in a cache folder), finds the
weapon in each (the parts that stand out from the smooth grey backdrop), and
picks up to three aims whose ×16 view is mostly weapon with some detail in
it, and whose ×10 and ×6 views show the weapon well too. Needs Node 20 or
newer and ffmpeg, and the same `SUPABASE_URL` and `SUPABASE_SERVICE_KEY` as
above. It only reads from the database.

```powershell
node scripts/close-up-aims.mjs
```

Options:

- `--cache folder` keeps the screenshots there (default: a folder in the
  system's temporary folder). A second run downloads only new ones.
- `--out file` writes the module somewhere else.
- `--report file.json` also writes every screenshot's aims and scores.

Run it again after a sync brings in new weapons. Until then a new weapon's
picture is aimed the old way (right of centre, a little above the middle).
A full run takes a few minutes.

A view that is flat (a plain stock, a black receiver in shadow) or mostly
glow is only used when a picture has nothing better. A few screenshots the
analysis still gets wrong have aims picked by hand in `HAND_PICKED_AIMS` at
the top of the script; add to that list if a new weapon's views look wrong.

A screenshot that bungie.net no longer has (404 or 410) loses its aims. One
that could not be downloaded or decoded this time keeps the aims it already
has in the module. If more than 5% fail, or the weapons table gives no
screenshots, the run writes nothing and ends with an error, so a bad run
never empties the module.

## bake-warpriest.mjs

Models the Warpriest's bones and the broken rocks of his hall, and writes them
into `main-site/images/warpriest/clay-1-high.bin`, `-medium.bin` and
`-low.bin`. Working them out takes seconds, so the game's 3D room loads them
instead. The models are in `scripts/warpriest-clay/`: `bones.mjs`, `rocks.mjs`
and the tools they share, `clay.mjs`. Node 20 or newer, no packages:

```sh
node scripts/bake-warpriest.mjs
```

Run it after every change there. Browsers keep these files for a long time, so
once a set has been published, a new one needs the next number: raise
`CLAY_VERSION` in `main-site/js/play/warpriest-scene-clay.js` and change the
three lines in `sw.js`.

## Tests

Node 20 or newer, no packages. Run from the repository root:

| Command | What it checks |
| --- | --- |
| `node scripts/test-engine.mjs` | The game engine: seeds, sessions, scoring, logs, the server's judge, and the start, finish and replay endpoints against a fake database. Run it after any engine change. |
| `node scripts/test-destinillion.mjs` | Destinillion: name matching, the prompt catalogue against the fixtures, rarity, how a Daily set is chosen, the rules, the judge, and the server hooks with and without migration 007. |
| `node scripts/test-destinillion-api.mjs` | Destinillion's Daily fairness rules, through the real start, turn, finish, context and replay endpoints against an in-memory fake database: the seed cannot rebuild the set, nothing new after the reset, one ranked run per address and per browser, replays locked by seed, a start across the reset, turn calls racing, a prompt whose time ran out scoring 0 while the run goes on, a reload carrying on with the server's time, only Unlimited taking more than 20 seconds a prompt, and migration 009's data fix. |
| `node scripts/test-destinillion-security.mjs` | The stats endpoint gives live counts only for this browser's own finished ranked Daily run, worked out from the stored log (never from the request), and the daily set's random choices come from the server's secret HMAC stream, so prompt 1 cannot give away the rest; past days, Unlimited and practice sets stay deterministic. |
| `node scripts/test-destinillion-practice.mjs` | Which Destinillion Unlimited runs count toward the answer percentages (migration 011), through the real start, turn, finish, stats and context endpoints against an in-memory fake database: online runs get a redacted set their ticket seed cannot rebuild; a run counts once, with the Daily's tally, only when every turn was timed by the server and every answer came within 20 seconds; pasted seeds, party and offline sets never count; there is no daily cap (a 4th and 5th run from one address count) and a game still counts only once; without 011 nothing breaks; the Daily keeps its frozen counts; a counted practice run still gets no live counts from stats. |
| `node scripts/test-destinillion-fame.mjs` | Wiki fame (migration 012) in Destinillion's starting rarity guess, on the saved live rows and through the real server library against an in-memory fake database: without fame every set is exactly as before; a famous answer leans Common and an obscure one rarer while which templates play is unchanged; real counts still take over; bad rows are dropped and Supers never moved; a row with no score gets its table's median; a fame sync mid-day changes neither a stored day's set nor an instance's kept one; fame never reaches the browser. |
| `psql -d <test database> -f scripts/test-destinillion-practice.sql` | Migration 011's function itself, on a throwaway Postgres database with 001 to 007 and 011 run (never the live one): its refusals, the tally, that only one version of the function exists after running 011 over both older drafts, and who may call it. Runs in a transaction that is rolled back and prints `failures` (should be 0). |
| `node scripts/test-destinillion-loading.mjs` | How much Destinillion's flight loads on each kind of device: the class a device gets, that the player's own setting is never exceeded, that every plan of maps fits under its class's memory ceiling, and that every planned file exists and is kept for offline play. |
| `node scripts/test-destinillion-route.mjs` | Destinillion's route (`js/games/destinillion-route.js`): the stops are in order with distinct distances, every stop has what the scene and the name cards need, and the helpers (`stopIndexForDistance`, `nextStopAfter`, `describeDistance`) behave at the start, between stops, on a stop and past the end. |
| `node scripts/test-destinillion-start.mjs` | Between Play and Destinillion's first prompt: when the loading screen is skipped, that its bar never goes back, how crashes and slow runs make the next game lighter, and that a party's clock starts again after loading. |
| `node scripts/test-oracles.mjs` | Oracles: the same seed gives the same waves, the preview schedule, the 12 second window, the wrong-order ranked end and the same-order practice replay, a full run through a `GameSession` and the server's judge, and the stamp and too-fast checks of `verify-oracles.js`. |
| `node scripts/test-score-picture.mjs` | The pictures shared scores and fishing trips show: every game has a card, the kept score and counts, that no answer is on one, and the fallback when it can't be drawn. |
| `node scripts/test-soundtrack.mjs` | The Soundtrack game's rules: how the questions, wrong releases (that no two on offer clash), years and clips are chosen, the same seed giving the same game, the composer limit and shares, a perfect track being 1000 with and without the game part, damaged contexts, songs and composers an admin added, a full run through the engine and the server's judge, and the board's HTML. |
| `node scripts/test-soundtrack-data.mjs` | The Soundtrack catalogue: unique ids, known releases and composers, track numbers, lengths, cover pictures, and that every release can be given three fair wrong answers. |
| `node scripts/test-soundtrack-api.mjs` | Soundtrack's server side against a fake Supabase: clip tokens (and that a page can't send a plain clip reference), `/api/clip` decoded again and checked by pitch, and that `/api/orbit-music` sends only orbit tracks and the ponds' tracks, who may do what on `/api/admin/soundtrack`, with adding songs and composers and taking them back. Needs ffmpeg. |
| `node scripts/test-soundtrack-upload.mjs` | The upload page's MP3 reader (bit rates, tag versions, damaged files) and its matching of files to tracks in many naming styles, and what it makes of a song or composer that isn't on the list. Takes about 30 seconds; the MP3 reader's part is skipped without ffmpeg. |
| `node scripts/test-verity.mjs` | Verity: the shapes and solver, all 36 inside deals, the exit rule, Dissect, Ghosts and Full encounter, bots, that `viewFor` never holds a hidden field, a views-only player winning every mode, and the judge and `verify-verity.js` stamp checks. |
| `node scripts/test-macrocosm.mjs` | Macrocosm: layouts, a perfect run from views, slow players, what a kill shows and for how long, a party saved under the old rules, every slip and wipe, lining up the middle, the pace of quick and slow runs, putting a planet back, somebody who picks one up and then idles, replays, hidden data, bots alone on 200 seeds, button mashing and the clock check. |
| `node scripts/test-the-vault.mjs` | The Vault: the locks, a perfect run from the views alone, every kind of mistake, timeouts, replays, views that leak nothing, 200 bot games, and the stamp check. |
| `node scripts/test-crypt-security.mjs` | Crypt Security: a perfect run from views alone, a beginner who only follows the hints, random moves and malformed values, every mistake and timeout, replays, that co-op views don't leak, 200 seeds of bots, and the judge. |
| `node scripts/test-solve-the-riddle.mjs` | Solve the Riddle: the floor and every way of the light, lights that stay on and locked side by side (every chain of ways), the draws, runs from views, lore and hints for every way somebody may build, every move, hidden data, bots that only know what was seen (150 seeds), button mashing, replays and the judge. |
| `node scripts/test-hexahedron.mjs` | Hexahedron: the turning room, a perfect run from views alone, slow players, every slip and lost side, replays, hidden data, bots, button mashing and the clock check. |
| `node scripts/test-shuro-chi.mjs` | Shuro Chi: the plates for each wall, the crystals and beams, her attack and the Essence, the song, used plates, the Phalanx, slips and points, bots and who's told what in the puzzle room, what `viewFor` keeps back, and the server's stamp checks. |
| `node scripts/test-warpriest.mjs` | Warpriest: the reading, the Brand, the Oculus, bots, whole runs from views alone, that a view never holds a hidden thing, the stamp checks, and that the 3D room's baked shapes can be read. |
| `node scripts/test-iatros.mjs` | Iatros: the count and the lag test, runs from views (perfect, ordinary, slow, wild and idle), every rule, bots in parties of one to four, people who go away and come back, a guest on a slow line, hidden data, button mashing, replays, and the judge against honest drummers, phones that hang and made-up times. |
| `node scripts/test-reestablish-power.mjs` | Reestablish Power: the town and its cables, runs from views and from hints alone, every rule, hidden data, bots that only know what was seen (120 parties), button mashing, replays and the judge. |
| `node scripts/test-coop.mjs` | Co-op party play (`js/play/coop-core.js`): guardian order, intent cleaning, views per guardian with no seed, a leaver becoming a bot, over a fake game and the real Verity games. |
| `node scripts/test-sound.mjs` | The sound player (`js/sound.js`) with a fake audio element: silent until switched on, every sound name and level, the volume (also through a gain node), nothing while the tab is hidden, a missing file or no audio support staying silent, and that no oscillator or synthesis is used. Also Destinillion's orbit music player: one whole track at a time, the pause, and trying again after a bad connection. |
| `node scripts/test-fishing.mjs` | Fishing's rules and data: the 32 fish from Destiny 2 against `assets-inbox/research/fishing/fish.json`, our own 101 with their weapons' rarities, odds and weights, hook judging, the state machine on a fake clock, the Focused Fishing meter, the journal on a fake storage, the party message wire, and static checks (Three.js names, code style, sound slots, no registry game). Add `--with-site` to also check `sw.js` precaches every fishing file. |
| `node scripts/test-fishing-sounds.mjs` | Fishing's sounds (`js/fishing/fishing-sounds.js`) against a fake Web Audio context and fetch: the water recordings are shipped and under 600 KB, nothing is fetched or made while sound is off, the water and splash load first, each pond's water layers loop, every water moment plays and lets go of its nodes, the session's moments stand in until the scene sends its own, the rain and storm loops follow the weather, thunder after a flash, leaving and switching ponds stopping every loop, cue and timer, low quality, the stand-ins when files can't load, and staying silent without Web Audio. |
| `node scripts/test-explore.mjs` | Explore: the maps (ids, starts, music that can be had, no game's name in anything players read), the orb's flight, the view from far away, following others, the messages, the water shader's wake, and the code style. Each part is a file in `scripts/explore-tests/`. |
| `node scripts/test-explore-live.mjs` | Who sees whom on a map, with a pretend Realtime service and a pretend party: seats and copies, how few messages are sent, idle players, and the host taking the party to another map or leaving. |
| `node scripts/test-weekly.mjs` | The weekly reset parser, against `fixtures/weekly-sheet.csv`. |
| `node scripts/test-exotic-perks.mjs` | The info base's exotic perks and catalysts: cleaning their texts, and shaping them from a few real manifest entries (`fixtures/exotic-manifest.json`): ordinary traits left out, a weapon's versions merged, old catalysts told in parts, with the perks of the finished copy, several catalysts, stat bonuses, the class items' two columns, Destiny 1's talent grids. Also how the page reads and draws them, with old saved rows, and the names a search finds them by. |
| `node scripts/test-manifest-dedupe.mjs` | The Bungie data duplicate rule, on a throwaway local Postgres 16 database it makes and drops (never the live one; the server in `/home/pgtest` on port 55432 by default, started if it is down, or set `DEDUPE_TEST_PGHOST`, `DEDUPE_TEST_PGPORT`, `DEDUPE_TEST_PGUSER`): migration 014 and the dry run queries against a hand-made manifest (a referenced copy, two referenced copies, null and empty text and pictures, trimmed names, other pictures, other games, placeholders, rows with no kind, data lengths with emoji, escapes and big numbers, moved hashes, a vendor screen's parents left alone, running it twice, copies an earlier run left that lose to the copy Bungie still has), that the dry run's safety check (c) is empty and can fail, `scripts/manifest-dedupe.mjs` keeping exactly the same rows, and `sync-bungie.mjs` itself against a fake Bungie and database (what it upserts, deletes and links, nothing written on a dry run, and nothing left for 014 to delete). |
| `node scripts/test-patch-notes.mjs` | The patch notes: that `PATCHNOTES.md` is in the right format, that `main-site/patch-notes.json` matches it and holds no date, that `sw.js` and `vercel.json` never serve an old copy of it, that versions and dates fall, and that the `VERSION` in `sw.js` has its entry. |
| `node scripts/test-fame.mjs` | The wiki fame score in `sync-fame.mjs`, without asking any wiki or database: the formula on made-up answers (log scale, each kind on its own, Destinypedia first and Fandom alone at half weight, no page), the titles an answer is looked up under (accented spellings, places before "of the"), pages that are about something else (a bracketed note, a Crucible map, an emblem, a noted version beside a plain page), a malformed source link, the requests `--write` sends (upserts, then deleting rows it did not write), that answers with no page are not stored, and the User-Agent's public contact. |

Destinillion's fixtures are in `fixtures/destinillion/`:

- `live.json` is the live info base, cut to the columns the prompts read.
  Refresh it after the info base changes (read-only GET requests, never a
  write):
  `SUPABASE_URL=... SUPABASE_SERVICE_KEY=... node scripts/fixtures/destinillion/refresh.mjs`.
  The test fails if a template that played before stops playing.
  It now holds the rows after migrations 008 and 009 (both applied). The
  weapon and armour rows have no slug column (the prompts never read it).
- `test-destinillion.mjs` plays `live.json` as it is (`PLAYING_LIVE`, the
  templates that play now) and through `with010Fixes`, which applies exactly
  what migration 010 (not applied yet) changes; `WAITING_FOR_010` lists the
  six templates 010 turns on. Once 010 is applied, refresh `live.json`, move
  `WAITING_FOR_010` into `PLAYING_LIVE`, and `with010Fixes` then changes
  nothing.
- `after-008.json` is the curated tables as migration 008 left them, before
  009. It is a one-off snapshot (`after-008.mjs` made it from a rows file
  that is not in the repository) and is now read only by
  `test-destinillion-api.mjs`, whose migration 009 check needs the rows from
  before 009: keep it.

## build-patch-notes.mjs

`PATCHNOTES.md` in the project root lists every version, grouped by date. The
Patch notes page (`/patch-notes`) shows version numbers only, and only what
players would notice. After raising `VERSION` in `main-site/sw.js`:

1. Add the version at the top of `PATCHNOTES.md`, under today's date. Write
   `### v183 (small)` when players won't notice it. The page leaves it out, and
   only says "v183 only has small fixes." while nothing bigger is newer.
   Lines starting `Behind the scenes:` or `Admin:` never show on the page.
2. Run `node scripts/build-patch-notes.mjs`, which checks the format and writes
   `main-site/patch-notes.json` (never edit that one by hand).
3. Run `node scripts/test-patch-notes.mjs`.
