# Destiny Corridors Trivia, the site

The Vercel project for [corridors.uwuapps.org](https://corridors.uwuapps.org):
a vanilla JS PWA (ES modules, no bundler, no build step) and its serverless
API in `api/`. Set **Root Directory** to `main-site` in Vercel.

A non-commercial fan project. Not affiliated with or endorsed by Bungie.

## Layout

| Path | What it is |
| --- | --- |
| `index.html` | The one page. `js/app.js` shows the view the path names: `/`, `/infobase`, `/infobase/<table>/<slug>`, `/boards`, `/party`, `/account`. |
| `js/router.js` | Paths without a `#`: history, back and forward, in-site links, and old `#view` links moved to paths. |
| `css/theme.css` | The UwU Apps theme, copied from `docs/uwuapps-theme.md` section 1. Edit the spec, then copy it again; do not edit this by hand. |
| `css/style.css` | The Destiny-style layer over the theme: retuned surface tokens (flat graphite panels, square corners), the Inter font, rarity colours (`[data-tier]` sets `--tier`), the top bar, the edge tray and the shared components. `home.css`, `engine.css`, `party.css`, `account.css`, `infobase.css`, `games.css` and `play.css` style their own views. |
| `fonts/` | Inter (variable, Latin and Latin Extended), self-hosted under the SIL Open Font Licence in `fonts/OFL.txt`. |
| `js/theme.js` | Brand swatch, light or dark, and time based mode (light 09:00 to 18:00). A copy of its pre-paint part sits inline in `index.html`. |
| `js/tray.js`, `js/update-bar.js`, `js/settings.js` | Edge tray, update bar and settings, after the specs in `docs/`. |
| `js/search-suggest.js` | The top bar search box's drop-down suggestions (see Search suggestions below). |
| `js/infobase.js` | The info base view. Keeps the last copy in IndexedDB so it reads offline. Its Bungie data tab reads the synced manifest a page at a time from the server, so that tab needs a connection. |
| `js/account.js` | Sign in, register, your questions, and the admin queues. |
| `js/party.js`, `js/engine/p2p.js`, `js/qr.js` | Multiplayer lobby over PeerJS, with join codes, links and QR. Guests try a direct STUN route first and, when it cannot open, once more through a Cloudflare TURN relay (`docs/CFTURN-p2p-spec.md`). |
| `js/games.js` | The game gallery (`/games`): a card per game in the registry. `/games/<id>` opens that game's page. |
| `js/play/` | A game's page: `host.js` shows how to play, the start panel, the game and the score; `<id>.js` is each game's own play screen; `party-play.js` plays a game in the party view, with the party's standings. |
| `js/leaderboard.js` | The leaderboards view. |
| `js/engine/` | The game engine: seeds, sessions, scoring rules, logs, replays, share links, the start panel. |
| `js/games/index.js` | The game registry: Flavour Text [Weapons] (`js/games/flavour-text.js`), Flavour Text [Armour] (`js/games/flavour-text-armour.js`) and Close Up (`js/games/close-up.js`). `js/games/flavour-core.js` holds what both Flavour Text games share, and `js/games/weapons.js` what the games read from the weapons and armour tables. |
| `api/` | Vercel functions. `api/_lib/` holds the shared helpers. |
| `sw.js` | The service worker. |

## Environment variables

Listed in `.env.example`. Set them in Vercel, Project Settings, Environment
Variables:

- `SUPABASE_URL`: the Supabase Project URL.
- `SUPABASE_SERVICE_KEY`: the service_role key. Only the functions use it;
  it never reaches a browser.
- `CF_TURN_KEY_ID`, `CF_TURN_API_TOKEN`: the Cloudflare Realtime TURN key
  (Cloudflare dashboard, Realtime, TURN Server). Without them `/api/turn`
  answers 503 and the party lobby stays STUN only.
- `TURN_ALLOWED_ORIGINS` (optional): extra origins, comma separated, that may
  call `/api/turn` besides this site.
- `TURN_DISABLED` (optional): any value switches the relay off, after a
  redeploy. Faster still: delete the TURN key in Cloudflare.

`/api/turn` is also rate limited by a Vercel Firewall rule: Request Path
equals `/api/turn`, Rate Limit by IP, 30 requests per 60 seconds, Deny.

All tables start with `destinycorridors_` and have row level security on with
no policies, so only the service key can read or write them. The schema is in
`../migrations/`.

## API

| Route | Method | What it does |
| --- | --- | --- |
| `/api/infobase?bundle=1` | GET | Every info base table at once, with an ETag, except weapons and armour. `?table=<name>` for one; `?manifest=<definition>&game=d1\|d2&q=` searches the synced Bungie manifest. |
| `/api/infobase?bungie=<kind>\|all&game=all\|d1\|d2&q=&page=<n>&size=10\|25\|50\|100` | GET | Bungie data: one page of the synced manifest, searched by name and text, with the `total`. Kinds: lore (D2 lore and D1 Grimoire cards), items (every item; `&category=<type group>` narrows them), activities, destinations, places, vendors (real vendors and kiosks), bundles (packs a vendor sells), factions, species, classes, elements. `&counts=1` instead gives the count per kind and the last sync time, `&counts=types` the items per type group; `&game=d1\|d2&hash=<n>` gives one entry in full: what it points at, what a vendor or bundle offers, the screens inside a vendor, where an item is offered, the items that carry a lore entry, and the curated rows that link to it. Pictures are Bungie paths, shown from www.bungie.net. |
| `/api/infobase?table=weapons\|armor&page=<n>` | GET | Weapons and armour, 500 rows a page (`more` says if another follows). `&version=1` instead gives a version that changes with each sync; the browser refetches all pages when it does and keeps them in IndexedDB. `&names=1` gives every name and nothing else (Close Up's guess suggestions). |
| `/api/questions` | GET | Approved questions, `?category= ?game= ?limit= ?offset=`. |
| `/api/questions/mine` | GET POST PATCH DELETE | Your own questions. Admin questions go live at once; everyone else's wait for review. |
| `/api/questions/upload` | POST | A one-time signed URL to upload a screenshot (png, jpeg or webp, up to 5 MB). |
| `/api/auth/register` | POST | Creates an account that waits for an admin. |
| `/api/auth/login` | POST | Signs in an approved account. `remember` gives 30 days, otherwise 12 hours. |
| `/api/auth/logout`, `/api/auth/me`, `/api/auth/password` | POST, GET, POST | Session basics. |
| `/api/admin/users` | GET PATCH DELETE | Admin: approve, revoke, make or remove admin, delete. |
| `/api/admin/questions` | GET PATCH DELETE | Admin: the review queue. |
| `/api/game/start` | POST | The start ticket for a ranked game: the seed, the context, the start time. |
| `/api/game/context` | GET | `?game=<id>&seed=<seed>`: a game's context (its questions) for a seed, with no ticket and nothing stored. The party host fetches it and hands it to every player. Rate limited. |
| `/api/game/finish` | POST | Replays the log, checks it and stores the score the server works out. |
| `/api/leaderboard` | GET | `?game=<id>&board=best\|total`, top 100. |
| `/api/leaderboard/name` | POST | Checks a display name. |
| `/api/leaderboard/submit` | POST | Puts a verified game on the board. |
| `/api/replay/save` | POST | Keeps a replay behind a short link, `/?r=<id>`. |
| `/api/replay` | GET | `?id=` gets a kept replay. |
| `/api/turn` | POST | Short-lived Cloudflare TURN credentials for the party lobby's relay fallback. Same site only, rate limited; 503 when switched off or not set up. |

Signed-in routes take `Authorization: Bearer <token>`. Only a hash of the
token is stored. Sign in, register and the game routes are rate limited.

`vercel.json` adds `js/engine/` and `js/games/` to the game and replay
functions with `includeFiles`, because the server runs the same rules code as
the browser.

### Link previews

Chat apps and social sites read a link's title, description and picture
without running any script. So `vercel.json` sends `/infobase/<table>/<slug>`,
`/infobase/bungie/<kind>/<entry>` and `/games/<id>` to `api/page.js`, which
returns `index.html` with its `<title>`, description, `og:` and `twitter:` tags
set for that page:

- The title is the row's name, then "| Destiny Corridors Trivia".
- The description is the row's summary. Weapons and armour get their tier and
  type first (for example "Exotic Warlock Chest Armor").
- The picture is the Bungie screenshot, shown as a large card. With no
  screenshot it falls back to the site's own `DCT-main.png`.
- Games use their title, blurb and gallery art.

A row that cannot be found, or a database error, gives the site's usual tags,
so the page always loads. `index.html` is added to the function with
`includeFiles`. Keep the tags in `index.html` in the same form
(`<meta property="og:title" content="...">` and so on), because `api/page.js`
finds them by those attributes.

## Adding a game

A game is one module, `js/games/<id>.js`, imported in `js/games/index.js` and
added to `GAMES`. The definition it exports is documented at the top of that
file. The short version:

- It must be pure: no DOM, no `fetch`, no `Math.random`, no `Date`. The server
  imports it to rebuild each game from its log and score it.
- `setup(seed, context, rng)` builds the state; `apply(state, action)` moves
  it on; `turnOutcome(state, i)` gives each finished turn a base of 0 to 1000.
- The engine does the rest: seeds, unlimited undo, scoring, the clock,
  replays, share links, leaderboards and the anti-cheat checks.
- Raise `rulesVersion` whenever setup or scoring changes, so old logs are not
  scored under new rules.

- A game that shows something between turns (an answer, say) defines
  `isTurnOpen(state)`: a turn's clock then runs only while it is open, so
  reading the answer is free.
- Its play screen is `js/play/<id>.js`, listed in `PLAY_MODULES` in
  `js/play/host.js`; the host does the page around it (how to play, start,
  score, leaderboard, replay and seed buttons).

Then add the new files to the `PRECACHE` list in `sw.js` and bump `VERSION`.

## Party games

When the host starts a game in the party lobby, it fetches the game's
context for the seed (`/api/game/context`, else the game's offline source)
and sends seed and context to every guest. Each device then plays the same
game on its own, at its own pace (`js/play/party-play.js`). Guests send the
host how many turns they have finished and, at the end, their score; the host
keeps the standings and sends them to everyone, shown under the game and on
the score page. Party scores are each device's own count: unverified, never
ranked. A player can step back to the lobby and return to the game.

## Flavour Text [Weapons]

`js/games/flavour-text.js`, seed code `FT`. Ten lines a game, each a weapon's
flavour text from the weapons table. For each line the player picks any of:

| Part | Choices | Points |
| --- | --- | --- |
| Name | 4 names | 350 |
| Look | 4 Destiny 2 screenshots | 250 |
| Element | 4 damage types (Kinetic, Arc, Solar, Void, Stasis, Strand) | 150 |
| Foundry | 4 foundries | 150 |
| Rarity | Legendary or Exotic | 100 |

- **Wrong answers never lose points.** A player may fill in one part or all
  five; a wrong pick simply earns nothing, and every right one adds its
  points. At least one pick is needed to lock in a line.
- A part that cannot be asked hands its points to the others, so a perfect
  line is always 1000 before speed and progress. Foundry is asked only when
  Bungie marks one (`foundry` column, migration 006; most exotics, raid
  weapons and Destiny 1 weapons have none). Look is asked only when the
  weapon has a Destiny 2 screenshot (the small icons give the rarity away by
  their background colour). Element is asked when the weapon has one
  (`element_slug`, from the Bungie sync; a few Destiny 1 weapons with more
  than one have none). A Destiny 1-only weapon is offered the four elements
  Destiny 1 had (Kinetic, Arc, Solar, Void); any other weapon, three of the
  other five.
- Games from before the element part (contexts without `p: 2`, rules
  version 1) still replay, with the points they were played for: 400, 300,
  200 and 100. The element is an extra field in the same context version, so
  a browser still on the older build can play new questions, without the
  element part, until it reloads.
- The wrong names are sound-alikes: weapons whose names share a word with the
  line, or whose own flavour text shares its rarer words. About seven lines in
  ten are chosen because such a trap exists. The pictures on offer are the
  decoy names' own where they have one.
- No time limit. The engine's speed factor is the system instead: the meter
  over the board drains from ×1.5 to ×1.0 at 20 seconds and on to ×0.5. The
  clock stops while the answer is shown (`isTurnOpen`).
- Undo is off (`canUndo` is false): answers are shown once locked in.
- The questions are built by `buildContext` from every weapon row, on the
  server at game start (`serverContext`), or offline from the info base's
  saved weapons (`localContext`; it needs the Weapons tab opened once online).
- Lines that appear on more than one weapon, or that name their own weapon,
  are never asked.

## Flavour Text [Armour]

`js/games/flavour-text-armour.js`, seed code `FA`. The same game for armour,
from the armour table. Both Flavour Text games are built by `makeFlavourGame`
in `js/games/flavour-core.js`; each gives it a config (its parts, points,
table and decoys).

| Part | Choices | Points |
| --- | --- | --- |
| Name | 4 names | 400 |
| Look | 4 Destiny 2 screenshots | 250 |
| Class | Titan, Hunter or Warlock | 150 |
| Slot | 4 of Helmet, Gauntlets, Chest Armour, Leg Armour, Class Item | 100 |
| Rarity | Legendary or Exotic | 100 |

- Armour has no element and no foundry.
- The wrong names never give the answer away. Armour names say a lot
  ("Cloak" is a Hunter's, "Bond" a Warlock's, "Boots" are leg armour), so
  the four names are always two classes by two slots: the answer, a piece of
  the answer's class in another slot, and two pieces of another class, one in
  each of those slots. Each class and each slot shows up twice, so counting
  them says nothing. In each place the piece with the strongest pull wins
  (one whose name or line shares words with this line, such as the same set
  for another class). The pictures are the decoy names' own, so they are
  balanced the same way, and the slot choices always include the decoys'
  slots.
- Everything else (no wrong-answer penalty, points handed on when a part is
  not asked, speed, undo off, offline play from the info base's saved armour)
  works as in Flavour Text [Weapons].

## Close Up

`js/games/close-up.js`, seed code `CU`. Ten pictures a game, each a weapon's
Destiny 2 screenshot zoomed far in on the weapon. The player types the
weapon's name; suggestions come from every weapon name (the info base's
saved weapons, else `GET /api/infobase?table=weapons&names=1`), never from
the game's own questions. Once the names have loaded, only a real weapon
name can be guessed, so a typo never costs a try.

| Zoom | 1 | 2 | 3 | 4 | 5 | 6 (whole picture) |
| --- | --- | --- | --- | --- | --- | --- |
| Scale | ×16 | ×10 | ×6 | ×3.5 | ×2 | ×1 |
| Points for a right guess | 1000 | 800 | 600 | 450 | 300 | 150 |

- Each wrong guess zooms out one step. A sixth wrong guess ends the picture
  with no points; **Give up** ends it at any time. Then the whole picture
  and the answer show, and the clock stops until the next picture.
- A guess is right when it is the weapon's name, or the same weapon under
  another code ("Bad News XF4354" for "Bad News"). Accents do not count
  ("Jotunn" is right for "Jötunn").
- The zoom centres on a point drawn from the seed, between 60% and 70%
  across and 39% and 48% down: Bungie's screenshots put the weapon right of
  centre, a little above the middle.
- Only weapons with a Destiny 2 screenshot, one per family. Speed scoring as
  in Flavour Text, with a 30 second target. Undo is off.
- **Weapons choice.** The start panel offers All, Legendary or Exotic. Each
  is a game of its own (`close-up` `CU`, `close-up-legendary` `CUL`,
  `close-up-exotic` `CUE`, built by `makeCloseUpGame`) with its own
  leaderboard and seed code, so a shared seed always replays the same
  choice. Only the base game shows in the gallery; the others carry
  `variantOf: "close-up"`. The last choice is remembered in local storage,
  and the party host can pick any of the three.
- **Missing pictures.** At game start the server checks each picture (and
  three spares) with a quick HEAD request and swaps any that Bungie no
  longer serves for the next weapon in line. If a picture still fails to
  load on the player's device, before the first guess on it, the game
  swaps in a spare weapon by itself (a `swap` action, at most three a game,
  shown in the replay). With no spare left it says the picture did not load,
  and the player can still guess or give up.

Run `node ../scripts/test-engine.mjs` after any engine change.

### Scoring

Each turn scores `base × progress × speed × undo`:

- **progress** rises from 1× on the first turn to 2× on the last.
- **speed** is 1.5× at 0 ms, 1× at the game's `turnTargetMs`, and never below
  0.5×.
- **undo** takes 0.08 off for each undo into that turn, never below 0.6.

The game total is then multiplied by **length** (+1% per extra turn, at most
1.25×) and **pace** (0.8× to 1.2× from the summed turn times). All sums are whole
numbers, so the browser and the server always agree. The constants are in
`js/engine/rules.js`.

### What is ranked

Only games that start with `/api/game/start` and finish with
`/api/game/finish`. Pasted seeds, offline games and party games play the same
but are never ranked. The server checks the clock and the minimum turn time
(400 ms), and one name cannot have two ranked games that overlap in time.

## Timeline

`js/games/timeline.js` (rules, context, `boardHtml`) and `js/play/timeline.js`
(the screen), seed codes `TL`, `TL1`, `TL2`, `TLL` and `TLM`. The player puts
a marker on a line and locks it in; the answer is revealed with how far off it
was, and that answer stays on the line as a labelled landmark. Ten questions a
game (fewer when the pool has fewer different questions, never fewer than 3).
One implementation makes five games with their own seeds and leaderboards,
chosen on one start panel (the same `variants` pattern as Close Up):

| Game | Id | Code | Questions |
| --- | --- | --- | --- |
| Timeline: Both | `timeline` | `TL` | every dated release |
| Timeline: Destiny 1 | `timeline-d1` | `TL1` | releases that include Destiny 1 (5 dated, so a 5 question game) |
| Timeline: Destiny 2 | `timeline-d2` | `TL2` | releases that include Destiny 2 |
| Timeline: Lore | `timeline-lore` | `TLL` | the lore timeline, by story order |
| Timeline: Mixed | `timeline-mixed` | `TLM` | five release and five lore questions, shuffled |

- **Dated line** (`destinycorridors_releases`): "When did X launch?", or for
  about a quarter of the questions (only for releases with an `ended_on`)
  "When did X end?". The line runs from the first of the month three months
  before the pool's earliest date to the first of the month after its latest
  date plus three months, so Destiny 1's line is short and precise. A release
  counts only with a valid `released_on`; an `ended_on` counts only when it is
  after the launch and not later than the newest `released_on` in the table
  (never today's date, so a game is the same on every day). Dates are stored as
  day numbers (days since 1970-01-01, UTC).
- **Lore line** (`destinycorridors_lore_timeline`): "Where does X fall in the
  story?". The events have no dates, so the line has one evenly spaced slot per
  event in `sort_order`, drawn as labelled era bands. A band is a run of events
  next to each other with the same `era`; the era only labels, it never orders
  (an era can come back as a second band). The marker snaps to slots, and its
  bubble names the era it sits in. A band's name is written under it only
  where it fits inside the band (from a 640px or 900px wide board for the
  narrower ones), so names never overlap; a key under the line lists the eras
  whose names are not shown, with their positions ("4 Collapse").
- **Scoring**, before the engine's speed (20 s target), progress, length and
  pace factors. Dated: 1000 within 14 days, then `1000 * ((365 - off) / 351)^2`
  down to 0 at 365 days off (a month off is about 880, six months about 190).
  Lore: `1000 * ((6 - off) / 6)^2` for `off` slots away, so 694, 444, 250, 111
  and 28, and 0 from 6. Undo is off.
- **Picking**: tap or drag the line (pointer events, `touch-action: none`), or
  use the nudge buttons or the arrow keys when the line has the focus (a week,
  or a slot on the lore line; Shift is a month, or five slots; Home and End go
  to the ends). Lock in or Enter confirms. The line is `role="slider"` with
  `aria-valuetext` ("14 Sep 2018", or "Position 12 of 30, Dark Age"), and the
  reveal is read out through a live region.
- **Context** `{ v, r, o, q }` (keys documented at the top of
  `js/games/timeline.js`): `r` the dated range, `o` the lore slots and bands, `q`
  the questions `{ n, s, t, d, w }`. A game keeps only the parts it needs, and a
  Mixed game's is about 2 to 3 KB (the replay limit is 8000 characters). The
  server reads only `slug,name,games,kind,released_on,ended_on` and
  `slug,name,sort_order,era,when_text`; the browser reads the info base's saved
  bundle (IndexedDB `destinycorridors` / `infobase` / key `bundle`, tables
  `releases` and `lore_timeline`), so it needs the info base opened once online.
  A stored context that does not add up throws "damaged".
- Replays: `describeAction` reads like "placed 14 Sep 2018 (2 weeks late)" or
  "placed position 12 of 30, Dark Age (2 events too early)", and `boardHtml`
  draws each frame. The gallery art is `/images/games/timeline.webp`.

## Weekly reset

Destiny 2's weekly rotation (featured raids and dungeons, the Grandmaster
strike, the PvP event, Pantheon) is read live from a public Google Sheet. It
is somebody else's work, so it is credited everywhere it shows: **"Schedule
from Llama's Sheets, made by Court"**, linking the sheet. Never remove the
credit line from the home card or the info base page.

- **Source:** the sheet's CSV export (`WEEKLY_CSV_URL` in
  `api/_lib/weekly-sheet.js`). `api/weekly.js` fetches it (5 second timeout),
  `parseWeeklySheet` reads it, and only the fields the site uses go out:
  `{ credit, notes, current, upcoming }` (every later week in the sheet, up to 104). The raw sheet is
  never sent on, and its text is treated as untrusted (control characters are
  removed, lengths capped, and every page escapes it again).
- **Parsing:** columns are found by header words ("Raid 1", "Dungeon 2",
  "PvP Event"...), not by position, and the start date column by its
  dd/mm/yyyy cells. The current week is the latest one whose reset
  (Tuesday 17:00 UTC) has passed, so row order and the archived weeks at the
  bottom of the sheet do not matter. A `★` after a name means Master difficulty.
- **Caching:** `Cache-Control: public, s-maxage=60, stale-while-revalidate=120`,
  so a change in the sheet shows within about a minute. The browser reuses a
  reply for a minute too.
- **Failure:** if Google is slow or down, or the sheet no longer looks like
  the schedule (no date column, no weeks, none of the expected columns, or no
  row for this week), the endpoint answers `503 { error }` with `no-store`.
  The home card then hides itself, and the info base page ("Weekly reset" tab,
  `/infobase/weekly-reset`) says the schedule is unavailable and offers a retry.
  The service worker never caches `/api/`, so offline it says it needs a
  connection: a saved schedule would show last week's rotation.
- **Test:** `node scripts/test-weekly.mjs` runs the parser against
  `scripts/fixtures/weekly-sheet.csv`, a saved copy of the sheet.

## Search suggestions

As you type in the top bar's search box, a list drops down under it
(`js/search-suggest.js`, styled in `css/style.css`) with what matches, in
groups: **Pages & games** (the site's views, the info base's tabs, every
game), **Info base** (the curated tables), **Weapons & armour** and
**Bungie data**. Click or tap a row, or move with the arrow keys and press
Enter, to go straight to that page; the last row, "Search everything for
...", does what Enter alone does (the Bungie data tab, every kind).

- **Where it comes from:** everything but Bungie data is read from the
  device: the game registry and the info base's saved copy in IndexedDB
  (`infobaseTables` and `infobaseGearRows` in `js/infobase.js`). It is
  indexed once, the first time the box is used, and again when the info
  base fires `dct:infobase-data` (new tables or gear lists saved). So it is
  instant and works offline. Bungie data is asked of
  `/api/infobase?bungie=all&match=name` a quarter of a second after the
  typing pauses and is left out when that fails. With `match=name` the
  server searches names only (not descriptions) and puts names that start
  with the text first; an item already listed as a weapon or armour piece is
  not repeated.
- **Order:** at least 2 characters. Whole name, then start of the name, then
  start of a word, then anywhere in it (accents, case and curly apostrophes
  ignored); then shorter names first. Each group shows at most 3 or 4, and 10
  in all: past that, the group with the weakest last row gives way first.
- **Pictures:** Bungie's icon where there is one; when it cannot load, the
  site's own icon for that kind of row shows instead.
- **Accessibility:** the ARIA 1.2 combobox pattern. The box keeps the focus
  and `aria-activedescendant` names the highlighted row; Escape closes the
  list (a second Escape clears the box), Tab closes it, and a polite live
  region says how many suggestions there are once the typing pauses.

## Moving background

A faint tilted marquee of "uwuCorridors" and "Destiny Corridors" sits behind
every page. It is one fixed layer (`.watermark` in `index.html`, styled at the
end of `css/style.css`) whose rows slide with CSS `transform` only: no script
runs it, and its words are CSS content, so they are not page text. Settings
has a "Moving background" choice (Moving, Still, Off), saved as
`moving_background` in the settings and set on `<html>` as `data-motion`
(the pre-paint script in `index.html` sets it first, so nothing flashes).
`prefers-reduced-motion: reduce` keeps it still; print and forced colours hide it.

## Offline

`sw.js` precaches the shell (HTML, CSS, JS, icons, manifest) and the self-hosted Inter font.
Question screenshots from Supabase Storage are cached the first time they are
seen. `/api/` is never cached by the service worker. The info base keeps its
own copy in IndexedDB, except its Bungie data tab (some 56,000 entries),
which is searched on the server and says so when offline.

**Bump `VERSION` in `sw.js` with every change to a file it caches**, or
visitors keep the old copy. The update bar then offers the new one.

## Local storage keys

All start with `destinycorridors.`: `settings`, `trayOpen`, `session`,
`clientKey`, `party`, `replaySpeed`, and `variant.<game id>` (the last
choice picked for a game with choices, such as Close Up's weapons).

## Running locally

Use `vercel dev`, with a `.env` copied from `.env.example`: it runs the API and
the rewrites in `vercel.json` that send `/games`, `/infobase`, `/boards`, `/party`,
`/account` and `/join` to the page. A plain static server (`python -m
http.server`) only serves `/`; the other paths give a 404 there.

When adding a view, add its path to the rewrites in `vercel.json` and to
`SITE_PATHS` in `sw.js`.
