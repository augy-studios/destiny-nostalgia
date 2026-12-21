# ENGINE.md: what a new game in destiny-nostalgia must provide

Repo: /home/user/destiny-nostalgia (HEAD 0bf10e1, SW VERSION `destinycorridors-v50`).
Every path below is relative to the repo root. Line numbers are from HEAD.

---

## 0. Before anything: originality of the two new games

The two requested games are practice puzzles modelled on raid mechanics (a
3D/2D shape-swap puzzle, a "which room has which symbol" callout puzzle, a
ghost-matching puzzle, and a sound-and-position memory sequence). Build them as
**original games**: their own names, their own shapes, art, look, levels and
sounds, with the encounter only as loose inspiration. Concretely:

- No Bungie art, screenshots, icons, ripped audio or in-game text. Draw the shapes,
  statues, rooms and "bells" as original SVG/CSS. Sounds: original or CC0 files
  (Destinillion already does this: `main-site/sounds/destinillion/CREDITS.md`,
  Freesound CC0 with credits). Do not try to fetch the raid's own sound files.
- Prefer original game titles (e.g. a shape-dissection puzzle and a chime-memory
  game with their own names) and describe them as "inspired by" the mechanic. The
  main session should tell the user this up front and, if they want the raid
  names, raise it with the picker.
- The gallery art (`art`, 16:9 `.webp`, 960x540) must be a screenshot of *our*
  game screen, as the existing ones are (`main-site/images/games/*.webp`).

---

## 1. Style rules that bind all new code (docs/code-style.md)

- Whole-word camelCase names (`index`, `element`, `button`, `event`, `error`,
  never `i`, `el`, `btn`, `e`, `err`). Constants UPPER_SNAKE of whole words.
  Booleans start with is/has/can/should.
- No `a ? b : c`, no `??`, no `?.`, no `&&`/`||` as control flow or defaults
  (fine inside an `if` condition). No `i++` inside expressions, no `!!x`
  (use `Boolean(x)`), no comma expressions, no assignments in conditions.
- Every `if/else/for/while` has braces. Arrow functions write `{ return ...; }`.
- Each file starts with a comment saying what it is for; every exported function
  and every function longer than a few lines has a plain-English comment above it.
- Stored data may use short keys (contexts, logs, actions) but each key must be
  documented where the format is defined and read into a named variable at once
  (example: Timeline context `{ v, r, o, q }`, `main-site/js/games/timeline.js:60-80`).
- Game rules in `main-site/js/games/` must be deterministic; run
  `node scripts/test-engine.mjs` after any change.
- API endpoints return only fields the site uses; never `select=*`.

Repo memory notes (from the memory index, not re-verified here): every change must
bump `VERSION` in `main-site/sw.js`; never edit applied migrations; commits go out as
Augy with no Claude attribution and are fast-forwarded to main; player-facing text
should be friendly and casual.

---

## 2. The registry and the definition object

`main-site/js/games/index.js` is imported by **browser and server**. A game module
must be pure: no DOM, no fetch (except inside the server-only/browser-only hooks),
no `Math.random`, no `Date` (index.js:1-5).

Register: write `main-site/js/games/<id>.js`, import it in index.js and add it to
`GAMES` (index.js:126-136; gallery order = array order):

```js
import timeline, { timelineDestiny1, ... } from "./timeline.js";      // index.js:132
export const GAMES = [flavourText, ..., destinillion, destinillionUnlimited];  // index.js:136
```

### 2.1 Required fields (index.js:9-45)

| Field | Type | Meaning |
|---|---|---|
| `id` | string, `^[a-z0-9-]{2,40}$` | Game id; also the DB `game` column (CHECK in migrations/001 line 404), URL `/games/<id>`, leaderboard key. |
| `code` | 1-4 capitals, first a letter (`/^[A-Z][A-Z0-9]{0,3}$/`, seed.js:266-268) | Seed prefix ("TL-BXK4-M9TR"). Must be unique; a variant has its own code. |
| `title` | string | Shown on gallery card, page head, start panel, party, share text. |
| `rulesVersion` | integer | Stored with each game row; finish refuses if it changed mid-game (finish.js:337-339); start refuses 409 `client_outdated` when the page sends a different one (start.js:299-308). Raise it on any scoring/setup change. |
| `turnTargetMilliseconds` | number | "Good" time for one turn; speed factor 1.5 at 0 ms, 1.0 at target, 0.5 at 3x target (rules.js:94-113). `0` = no speed scoring: Speed column and pace hidden on the score page (host.js:203). |
| `setup(seed, context, rng)` | -> state | Pure. `seed` = `{ text, code, number }`; `rng()` = uint32 mulberry32 seeded by `hashString(seed.text)` (rules.js:139-155, seed.js:196-247). Use `randomInteger(rng, n)` and `shuffle(list, rng)` from `engine/seed.js`. |
| `turnCount(state)` | -> integer | Number of turns. |
| `currentTurn(state)` | -> integer | 0-based; may equal turnCount when over. |
| `validAction(state, action)` | -> bool | Action must be plain JSON, at most 300 chars of JSON (record.js:14). |
| `apply(state, action)` | -> new state | Pure, never mutates. |
| `turnOutcome(state, turnIndex)` | -> `{ base }` | 0..1000 for a finished turn (clamped, rules.js:323-332). |
| `isOver(state)` | -> bool | |

### 2.2 Optional fields commonly used

| Field | Meaning / where read |
|---|---|
| `blurb` | One line for gallery card and page (games.js:36, host.js:419). Also the link-preview description (api/page.js:219-228). |
| `art` | `/images/games/<id>.webp`, 16:9, drawn 960x540 in the card (games.js:30-33); also the OG image (api/page.js:224-226). |
| `minTurnMilliseconds` | Quickest believable turn, default 400 (rules.js:52). Judge refuses 409 `too_fast` if any turn is quicker (verify.js:195-201). **Important for a memory game**: a turn whose answer input is fast (tapping 3 bells) may be legitimately quick; set this per game, and remember the clock only counts while `isTurnOpen` is true. |
| `turnName` | What one turn is called: "question", "picture", "prompt"; default "line" (host.js:85-100, replay.js:45-73, party standings). For these games: "round", "puzzle". |
| `canUndo(state)` | Default true; undo is logged and costs 80 per undo per turn, floor 600 (rules.js:115-118). Turn off (`return false`) when an answer is revealed after a move (Timeline does, timeline.js "canUndo() { return false; }"). |
| `isTurnOpen(state)` | The turn's clock runs only while true (rules.js:31-35, 249-309). Use it for a "watch the sequence" phase in a memory game, so playback time is not counted, and for the reveal between rounds. |
| `describeAction(action, state)` | Replay caption text (replay.js:45-73). Falls back to `JSON.stringify(action)`. |
| `render(element, state, info)` | Draws a replay frame; `info = { replay: true, index, steps, entry }` (replay-view.js:222,280). Without it the replay view is a generic text list. |
| `serverContext(seed)` | Server only. Builds data the game needs (questions...). Called from start.js:417-418 and context.js:18-21 (party). Must be deterministic from the seed if parties/replays should rebuild it. A pure procedural puzzle needs **no context at all**: generate everything in `setup` from `rng`. |
| `localContext(seed)` | Browser only fallback when offline (client.js:383-390). Not needed for a context-free game. |
| `flatScoring: true` | Progress factor and length multiplier fixed at 1000 (rules.js:27-30, 333-353); score page hides "How it adds up" (host.js:299). |
| `scoreLabel` | Only `"Distance"` is special-cased today (host.js:178-180, 279-283; party-play.js:82-86 uses any string as the column title). |
| `party: false` | Left out of the party lobby (party.js:244-252). |
| `unranked: true` | Never ranked: stored with `custom_seed=true` (start.js:422-424), no board tab (leaderboard.js:89-94), submit refused (client.js:524-526), note "…are for practice" (client.js:402-408). |
| `boards` | Leaderboard tabs; default `["best","total"]` (leaderboard.js:96-104). `"daily"` only for `daily` games. |
| `variants`, `variantLegend`, `variantOf`, `variantLabel` | See section 5. |
| `legacyValidAction` | Keeps replays saved under older, looser rules playable (rules.js:186-200). Not needed for a new game. |
| Daily / server-timed hooks | `daily`, `serverTurns`, `maxTurnMilliseconds`, `lateActionAllowed`, `clientContext`, `contextDay`, `buildDaily`, `afterFinish`, `issuedContext`, `issuedSeed`, `countedTurnMilliseconds`, `afterPracticeFinish`, `turnSecondsChoices`, `needsClientRulesVersion` (index.js:60-124). Destinillion-only machinery; the new games should not need any of them. Note `DAILY_GAMES` is a hard-coded set in `api/_lib/daily.js:14`. |

A minimal context-free definition (the shape the test game uses,
scripts/test-engine.mjs:26-66):

```js
const TEST = {
  id: "test-digits", code: "TD", title: "Test Digits", rulesVersion: 1,
  turnTargetMilliseconds: 5000,
  setup(seed, context, random) { ... randomInteger(random, 10) ... shuffle([...], random) },
  turnCount(state) { return state.targets.length; },
  currentTurn(state) { return state.guesses.length; },
  validAction(state, action) { return Number.isInteger(action) && ...; },
  apply(state, action) { return { ...state, guesses: [...state.guesses, action] }; },
  turnOutcome(state, turnIndex) { ... return { base }; },
  isOver(state) { return state.guesses.length >= state.targets.length; },
};
```

---

## 3. Sessions, logs, scoring and server re-judging

### 3.1 Browser session (engine/session.js)

`new GameSession(definition, seed, context, { clock })` (session.js:29-52).
- `act(action)`: rejects if locked/over/`!validAction`; pushes
  `[timeMs, "a", action]` to the log; emits `change`, `turn` (when turnsDone
  rises), `over` (session.js:131-149).
- `undo()`: pushes `[timeMs, "u"]` (session.js:153-162).
- `turnElapsed()` for a live speed meter (session.js:95-111).
- `finish()` locks and returns a copy of the log; `localResult()` scores locally.

The log is the only thing recorded. **Everything the server re-judges must be
derivable from seed + context + log.** Hidden information (e.g. the order the
bells rang) lives in the state built by `setup` from the seed. Anything the
player "sees" is a pure function of state; anything they do is an action.

### 3.2 Scoring (engine/rules.js:11-35, 316-361)

Per turn: `points = round(base * progress * speed * undo / 1e9)`;
progress 1000 -> 2000 across turns; speed 1500..500; undo 1000 - 80/undo, floor 600.
Game: `total = round(sum * length * pace / 1e6)`; length 1000 + 10/extra turn (max
1250); pace 1200..800 on summed open-turn time vs n * target. All integer maths.

Turn timing: a turn runs from when it opened (`isTurnOpen` true) or the previous
turn finished, to when `turnsDone` rises (rules.js:252-309).

### 3.3 Server path

1. `POST /api/game/start { client_key, game, rules, seed? }` (api/game/start.js:377-476):
   `gameOf(id)` (verify.js:29-38), new seed via `newSeed(code)`, `serverContext(seed)`
   if defined, `cleanContext` (<= 20000 chars JSON, verify.js:54-66), inserts a
   `destinycorridors_games` row, replies `{ game_id, seed, context, started_at, ranked }`.
2. Browser plays (`startGame` in engine/client.js:308-439; offline falls back to a
   local, unranked game).
3. `POST /api/game/finish { game_id, client_key, log }` (finish.js:308-409): reads
   row, checks owner, not finished, < 6 h, rulesVersion unchanged; `readLog`
   (packed text, MAX_PACKED 60000, record.js:13-17: max 2000 entries, max action
   JSON 300 chars, max 2 h); `judge()` (verify.js:179-204) replays the log with
   `isStrict`, refuses unfinished, 409 `clock` if the log claims more time than
   passed (+3 s), 409 `over_time`, 409 `too_fast` (minTurnMilliseconds), and turn
   deadlines for `maxTurnMilliseconds` games. Stores score/turns/duration/undos.
   Replies `{ score, breakdown, ranked }`.
4. `POST /api/leaderboard/submit { game_id, client_key, name }`
   (api/leaderboard/submit.js) puts a verified, non-custom row on the board via SQL
   functions from migration 001. **No per-game DB objects are needed**: tables and
   views are keyed by the `game` text column, so a new ranked game needs **no new
   migration**. Only add `013_...sql` if a game needs its own table (it should not).

Nothing in api/ needs touching for an ordinary new game: start/finish/context/
leaderboard all dispatch through `getGame`.

---

## 4. Play module (main-site/js/play/<id>.js) and host.js

Register the lazy import in `PLAY_MODULES` (host.js:38-78); `hasPlayPage(id)`
(host.js:81-83) gates the gallery Play button and party support. A variant needs
its own key pointing at the same module:

```js
"close-up-legendary": () => { return import("./close-up.js"); },   // host.js:49-51
```

Exports (host.js:7-24):

| Export | Required | Contract |
|---|---|---|
| `rulesHtml(gameDefinition)` | yes | HTML for "How to play" on the start page (covers every variant; the page is the base game's). |
| `play(element, run, { over, done, leave })` | yes | Draw and run the game. `run.session` is the GameSession, `run.definition` the played definition, `run.party` true in parties. Call `over()` the moment `session.over` (sends finish so the server clock stops) and `done()` when the player asks for the score. `leave()` returns to start page / lobby. Return `{ destroy }` that removes timers and listeners. Timeline's pattern: `session.on("over", () => { over(); })` and a Next button that calls `done()` when over (play/timeline.js:302-305, 416-418). |
| `summaryHtml(run, { isShared })` | no | Game's own look back, above "How it adds up". It is drawn again on the shared score page (`/s/<id>`, `js/engine/score-view.js`) with `isShared` true, so it must work from a rebuilt run with no live controls. |
| `mountIntro(element, gameDefinition)` | no | Extras under the start panel (Destinillion uses it for sound and time choice). |
| `bindSummary(element, run, result)` | no | Wire the summary's controls; return `{ destroy }`. |
| `ownsScoreShare` | no | `true` hides the host's Share my score button (host.js:287-290). |

"Share my score" makes a short `/s/<id>` link through `shareScoreLink` (`js/engine/share.js`); the words that go with it come from `js/engine/score-message.js`. There is no per-game share text hook.

Score page (host.js:197-401) already gives every game: status badge, Add to
leaderboard (ranked only), Play again, **Share my score**, Watch the replay,
Share the replay, Copy seed, and "How it adds up" (unless flatScoring). Party
variant replaces leaderboard and Play again with Back to the lobby plus standings.

Start panel (engine/start-panel.js:80-278): Play button, Paste a seed, and a radio
group of variants when the base game lists `variants`. The last choice is
remembered in `localStorage["destinycorridors.variant.<baseId>"]`. Play calls
`startGame(selectedId, seedText)`.

Sound: `main-site/js/sound.js` is **hard-wired to Destinillion's sound names**:
`SOUND_LEVELS` (sound.js:9-20) is a fixed map and `getElement(name)` ignores names
not in it (sound.js:118). A new game with sounds must either add its names to
`SOUND_LEVELS` (shared namespace, baseUrl per player: `createSoundPlayer({ baseUrl:
"/sounds/<game>/", enabled, volume })`) or, better, make the level map an option of
`createSoundPlayer`. Note `scripts/test-sound.mjs:59-62` asserts that every
`SOUND_LEVELS` name has a file in `main-site/sounds/destinillion/`, so adding names
to the shared map breaks that test unless it is generalised. Pattern for use:
destinillion.js:1185-1216 (player, `createSoundToggle` from js/sound-toggle.js,
`onSettingsChange`, unlock/preload on the Play gesture, settings `game_sound` and
`game_volume`). Sound must be optional: "anything a sound tells you also shows up on
screen" (destinillion.js:662). For a memory game this means the sequence must
also be shown visually (each bell lights up), both for accessibility and for
players with sound off; reduced motion should be honoured
(`prefers-reduced-motion`, destinillion.js:1218+).

Credits: add `main-site/sounds/<game>/CREDITS.md` like
`main-site/sounds/destinillion/CREDITS.md`, and credit in `rulesHtml`.

---

## 5. Variants with their own boards (one base game, several choices)

Pattern (timeline.js:837-1046, close-up.js, destinillion.js:1730-1855):

- One factory makes N definitions, each a **separate game**: own `id`, own `code`,
  own seeds, own leaderboard, own row in `GAMES`.
- Base game: `variants: [baseId, variantId, ...]` (base first), `variantLegend:
  "Mode"`, `variantLabel: "Dissect"`.
- Each other choice: `variantOf: baseId`, `variantLabel: "..."`.
- Variants are hidden from the gallery and home (games.js:20-22, home.js:68-70);
  `/games/<variantId>` opens the base page with that choice selected
  (games.js:106-111). The start panel shows the radio group; a pasted seed switches
  choice by its code (start-panel.js:198-214). The leaderboard has one game tab per
  non-unranked game, variants included (leaderboard.js:89-94).
- Every variant id needs a `PLAY_MODULES` entry (host.js), a separate sw.js entry is
  not needed per variant (same module files).
- A variant may differ in anything: `unranked`, `party`, `turnTargetMilliseconds`,
  `turnName`, `minTurnMilliseconds`. So "Verity" could be a base game with three
  choices (shape-swap puzzle, room callouts, ghost matching), each its own code and
  board, and any of them `party: false` or `unranked: true`.

Opting out of ranking: `unranked: true` (no board tab, stored as custom seed,
practice note). A game that is always ranked needs nothing. A practice game with
no leaderboard (the Oracle-style memory trainer, if the user prefers) is
`unranked: true`; it still scores and has Share my score.

---

## 6. Party mode as it exists: a race on the same seed

- Lobby: js/party.js, up to 8 players (party.js:33), host authoritative, P2P over
  WebRTC (engine/p2p.js; TURN fallback). Host picks a game from `partyGames()`
  (every game without `party: false`, party.js:244-252) and an optional seed.
- Start (party.js:553-631): host makes `newSeed(code)`, fetches `partyContext`
  (client.js:579-600; GET /api/game/context, no ticket, never ranked), checks
  context JSON <= 16000 chars (MAX_DATA_CHARS, party.js:36), then
  `host.send({ type: "start", game, seed, context })` and `emitStart(...)` locally.
- Every device runs `mountPartyGame` (host.js:556-621): its **own** GameSession on
  the **same seed and context**, at its own pace, `run.party = true`, no ticket,
  `custom: true`, never ranked, no autoSubmit.
- Standings (js/play/party-play.js): guests send
  `{ kind: "progress", seed, done, of, score }` after each turn and at the end; host
  validates (`cleanInteger`), keeps rows, broadcasts
  `{ kind: "standings", seed, rows }` (party-play.js:7-10, 130-156, 219-287). Order:
  finished by score, then turns done, then name. Scores are unverified.
- So **party = race, everyone same seed, independent sessions.** Any normal game
  (incl. a "Dissect race") gets party play for free once it has a play module.

### 6.1 Generic game messaging that already exists

```js
// party.js:1450-1481
export function onPartyStart(handler)    // ({ game, seed, context, players, isHost, me })
export function onPartyMessage(handler)  // ({ from, name, data }); from = pid or "host"
export function sendToParty(message)     // object <= 16000 chars JSON
export function partyState()             // { role, code, status, started, game, seed, me, relay, players }
```
Guest -> host only; host -> all guests; **the host does not relay guest messages**
(party.js:1464-1468), a game must rebroadcast. Messages travel inside the lobby's
`{ type: "game", data }` envelope; every message must be validated (party.js:9-12).
Wire keys (`type`, `pid`, `data`...) are a cross-version contract, never renamed.

### 6.2 What a CO-OP party game (shared puzzle, different info per player) needs

Nothing below exists yet:

1. **Role assignment**: a deterministic map from roster to roles (player 1 = room
   left, etc.). The start message carries `players` (ordered roster `{pid, name,
   host}`) and `me`, so roles can be derived on every device from `seed + players`
   with no new message, *if* the play module receives them. Today `mountPartyGame`
   (host.js:556) is passed only `{ seed, context, top, onProgress, standingsHtml,
   onLobby }`; `players`/`me` stop in party-play.js:173. They must be passed through
   into `run` (e.g. `run.party = { players, me, isHost, send, onMessage }`).
2. **A shared-state channel for game moves**: party-play.js owns `onPartyMessage`
   and only knows `progress`/`standings`. A co-op module needs its own message kinds
   (e.g. `{ kind: "move", seed, action }`), host-side validation with the game's own
   `validAction`, host rebroadcast to all guests, and a guard for the seed. Either
   party-play.js forwards unknown `kind`s to the mounted game, or the game subscribes
   directly via `onPartyMessage` (it would also receive progress messages; filter).
3. **One authoritative state**: simplest model is "host-authoritative lockstep": the
   host owns the single GameSession; guests send intended actions; host applies
   `session.act(action)` if valid and broadcasts the accepted action (with a sequence
   number) so every device applies the same action to its own replica session. All
   devices then have the same log and state; each device's play module **renders
   only the slice of state that player may see** (hidden info is a view concern; in a
   friendly party game, true secrecy is not needed since every device has the seed).
   Timestamps: only the host's clock is meaningful; guests' replica sessions must
   not be judged.
4. **Per-player knowledge**: the rules must expose who-sees-what (e.g.
   `visibleTo(state, role)`) so the play module draws the right view. A solo mode of
   the same game shows all roles to one player (or has the player switch rooms).
5. **Standings for co-op**: party-play.js's table is per player; a co-op game shows a
   team result. Add a `coop: true` definition flag that party-play.js reads to draw
   a single team row (or the game takes over the standings slot).
6. **Late join / drop**: roster changes mid-game (party.js onGuestLeft) must be
   handled: pause, reassign the role to the host, or end the round.
7. **Lobby constraints**: a co-op game with exactly N roles (e.g. max 3) needs the
   lobby to check player count before Start (party.js:553 has no such check; add a
   definition field like `partyPlayers: { min: 1, max: 3 }`).
8. **Protocol version**: new message kinds inside `data` do not need a
   `PROTOCOL_VERSION` bump (p2p.js), but a device without the game is already
   handled by party-play.js:179-185 ("This device doesn't have that game yet").
9. Co-op is never ranked (party games never are), so the server needs nothing.

---

## 7. Gallery cards and art

- Card markup: js/games.js:27-56 (art `<img width=960 height=540>` or gamepad icon,
  code badge, title, blurb, Play / Leaderboard / Play together). Only games without
  `variantOf` are cards (games.js:20-22).
- Art files: `main-site/images/games/<id>.webp` (existing: close-up, destinillion,
  flavour-text, flavour-text-armour, timeline; 16-25 KB each). Set `art:
  "/images/games/<id>.webp"` on the base definition (variants can share).
- Link previews: vercel.json:12 rewrites `/games/:game` to `/api/page?game=:game`,
  which uses `title`, `blurb`, `art` (api/page.js:218-228).

---

## 8. Service worker (main-site/sw.js)

- Bump `const VERSION = "destinycorridors-v50";` (sw.js:49) to v51+ on **every**
  change under main-site/ (sw.js:3-5).
- Add to `PRECACHE` (sw.js:74-166):
  - `/js/games/<new>.js` (and any helper modules) next to sw.js:119-130,
  - `/js/play/<new>.js` (and helpers) next to sw.js:131-140,
  - `/images/games/<new>.webp` next to sw.js:150-154,
  - every sound file `/sounds/<new>/<name>.mp3` next to sw.js:156-165 (small files
    are precached; range requests for `/sounds/` are served from cache,
    sw.js:341-347),
  - any new shared module (e.g. a generalised js/sound.js is already listed; a new
    `js/party-coop.js` would need adding),
  - any new CSS file (existing ones are listed at sw.js:76-85: theme, style, engine, party, account, infobase, home, games, play, sound). Game screens usually style in `/css/play.css` or a new file.
- Missing a precache entry is not fatal (reported only, sw.js:199-230), but the game
  then fails offline.

---

## 9. Tests to extend

- `scripts/test-engine.mjs` (2616 lines; run `node scripts/test-engine.mjs`): it
  imports `GAMES` and checks registry-wide invariants (e.g. sw-independent loops
  at 1465, 1867-1871). Add, per new game: determinism (same seed -> same setup
  across two `setupState` calls), a full play-through scored by `evaluate` and
  accepted by `judge` (`api/_lib/verify.js`) with a fake clock, rejection of
  illegal actions (`bad_action`), `too_fast` behaviour at `minTurnMilliseconds`,
  that every variant is in `GAMES` with a unique `code` and `id`, and that
  `variantOf` points at a base whose `variants` lists it (see Timeline checks
  around 1198-1470 and Close Up around 940-990 for the pattern: `playTimeline`
  helper drives a GameSession with a manual clock).
- `scripts/test-sound.mjs` if sound.js is generalised (it currently enumerates
  `SOUND_LEVELS` and the destinillion folder).
- For a co-op party layer, there is no party test today; a pure test of the
  role-assignment and host-validation logic (kept in a DOM-free module) is the
  feasible addition.
- Style is not linted; follow docs/code-style.md by hand.

---

## 10. Checklist for one new ordinary (race-able) game

1. `main-site/js/games/<id>.js`: pure definition(s), documented short keys.
2. Import and add to `GAMES` in `main-site/js/games/index.js`.
3. `main-site/js/play/<id>.js`: `rulesHtml`, `play` (+ optional `summaryHtml`,
   `mountIntro`, `bindSummary`).
4. `PLAY_MODULES` entries in `main-site/js/play/host.js` for the base and every variant.
5. Original art `main-site/images/games/<id>.webp`; original/CC0 sounds in
   `main-site/sounds/<id>/` with CREDITS.md; sound player generalised.
6. CSS for the game screen in `main-site/css/play.css` (or a new css file, then precached).
7. sw.js PRECACHE entries and VERSION bump.
8. Tests in `scripts/test-engine.mjs` (and test-sound.mjs if touched).
9. No migration and no API change needed unless the game adds server data.
