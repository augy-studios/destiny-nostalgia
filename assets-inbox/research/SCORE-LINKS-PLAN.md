# Score links: "Share my score" shares a short link to the score page

Plan for branch `score-links` (worktree `/home/user/score-share-wt`). Two
builders with no shared files, then the integrator. Everything here follows
`docs/code-style.md` (whole-word camelCase, no ternaries, no `??` / `?.`, no
`&&` / `||` as control flow or defaults, braces always, a comment above every
function). All player-facing text is friendly and casual, British spelling,
no colon chains, no em dashes.

## 0. What the owner asked for, and decided

- "Share my score" shares a **short link** that opens the player's score
  page. No more text dump (the "1 Legendary, 2 Legendary, 3 Uncommon ..."
  message goes away completely).
- **Every game.** Destinillion's link opens the flight log (each prompt, the
  answer, right or wrong, tier, distance, the route). Every other game's link
  opens its score page: the total, each question with the answer and the
  right one (the game's own `summaryHtml`), and the How it adds up table.
  Both have a "Play this game" button. "Share the replay" is unchanged.
- **Daily spoilers.** A Destinillion Daily link opened before that day's
  17:00 UTC reset shows the distance, tiers and route, but the prompts and
  answers stay hidden behind a friendly note. After the reset the whole log
  shows. Unlimited, practice, party, past days and every other game show
  everything at once. Enforced by the **server**: the hidden parts are never
  sent to a browser before the reset.
- **Message:** the score plus the link.
  - Daily (today): `I flew 3,414 million km in today's Destinillion. See my flight log:` + link
  - Unlimited: `I flew 3,414 million km in Destinillion. See my flight log:` + link
  - Other games: `I scored 8,420 in Close Up. See my game:` + link
  - Share sheet where there is one (`shareOrCopy` in `js/ui.js`), otherwise
    copy, with a friendly toast. If the link cannot be made, say so plainly.
    Never fall back to the old text.
- **Unit:** Destinillion's distance shows as **million km** everywhere a
  distance number shows. Display only: stored numbers, scores, boards and
  rules never change (no rescale, no `rulesVersion` bump).

## 1. The link: `/s/<id>`

`https://corridors.uwuapps.org/s/AbC1234`: `/s/` and 7 characters from the
replay id alphabet (`ABCDEFGHIJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789`,
checked with `/^[A-Za-z0-9]{7}$/`). Same length as a replay link
(`/?r=AbC1234`).

Why a path and not `/?s=`:

- **Link previews.** Chat apps read the page's tags without running script.
  A path rewrite (`/s/:id` to `/api/page?score=:id`) is one plain
  `vercel.json` line, the same shape as `/games/:game`. A query on `/` would
  need a `has` rewrite with a capture on the site's root, which is easy to
  get wrong and also catches the root page itself.
- It cannot clash with the replay reader (`?r=` / `?watch=`) or party links
  (`?join=`), and `openLinks` in `js/app.js` can tell them apart by path.

How it fits:

| Piece | Change | Owner |
|---|---|---|
| `main-site/vercel.json` | rewrite `{ "source": "/s/:id", "destination": "/api/page?score=:id" }` (first in the list); function entry `"api/score/save.js": { "includeFiles": "js/{engine,games}/**", "maxDuration": 15 }` | server |
| `main-site/api/page.js` | `query.score` gives a score preview (section 5) and `addressOf` gives `/s/<id>` | server |
| `main-site/js/router.js` | comment only: add `/s/<id>  a shared score (see app.js)` to the address list. `viewFromPath()` already gives "home" for `/s/...`, and `isOwnLink` already sends links to `/s/...` through a page load, which is fine | browser |
| `main-site/js/app.js` | `openLinks` opens the score view for `/s/<id>`; the `onRoute` handler reopens it on back and forward; `showView` hides `#view-score` like `#view-replay` (section 6) | browser |
| `main-site/sw.js` | `SITE_PATHS` gets `s\/[A-Za-z0-9]{7}\/?` so the worker answers `/s/<id>` with the cached shell (rule 2 in its header: a network page would pair a new index.html with cached modules); precache list gets the new browser modules. VERSION is not touched (the lead bumps it) | integrator |

`SITE_PATHS` becomes:

```js
const SITE_PATHS = /^\/(?:(?:games|infobase|boards|party|account|join)(?:\/.*)?|r(?:\/[A-Za-z0-9]+)?\/?|s\/[A-Za-z0-9]{7}\/?)$/;
```

This is one line outside the precache list. It is required; flag it to the
lead with the integration.

## 2. Storage: a new table, migration 013

New file `migrations/015_destinycorridors_score_links.sql`. The replays
table is **not** reused:

- A replay is `seed + context + packed log`, and today's Daily replay is
  refused outright (`daily_locked`). A score link for today's Daily has to be
  accepted and stored, with parts held back until the reset. Putting that in
  the replays table would mean replays rows that must never be served as
  they are, next to `GET /api/replay`, which serves rows whole and caches
  them as immutable.
- Destinillion's page needs the server's verdict on every prompt (rarity
  share, tier, the other answers). A replay of an online run cannot give
  that later: the games row (with the full context) is pruned after 2 days
  (`destinycorridors_prune`), and the browser only ever held a redacted
  context. So the summary must be worked out and kept at the moment of
  sharing.
- Different limits, different cache rules, different id meaning. A separate
  table keeps both simple.

```sql
-- Destiny Corridors Trivia: score pages behind short links, /s/<id>.
--
-- Run in the Supabase SQL editor, after 012 (it needs only 001). Safe to
-- run again.
--
-- "Share my score" keeps a finished game's score page here. The server
-- works the page out itself when the link is made (it replays the game's
-- log, and for an online game reads the game's own row), so nothing the
-- browser says about the score is kept. Nothing about who played is kept:
-- no client key, no game id, no name, no address.
--
--   id            the 7 characters after /s/
--   game          the game id from the registry
--   summary       the score page's public part (the total, tiers, the
--                 route, for most games the whole page)
--   hidden_parts  the parts kept back until hidden_until: today's Daily
--                 prompts and answers. null for everything else
--   hidden_until  when hidden_parts may be shown: the end of that Daily
--                 set's day (17:00 UTC). null when nothing is held back
--   digest        sha-256 (hex) the API makes from the game, so the same
--                 finished game shared twice gets the same id
--
-- Kept indefinitely, like replays.

begin;

create table if not exists destinycorridors_score_links (
  id text primary key check (id ~ '^[A-Za-z0-9]{7}$'),
  game text not null check (game ~ '^[a-z0-9-]{2,40}$'),
  summary jsonb not null check (octet_length(summary::text) <= 120000),
  hidden_parts jsonb check (hidden_parts is null or octet_length(hidden_parts::text) <= 60000),
  hidden_until timestamptz,
  digest text not null unique check (digest ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now()
);

-- Keeps a score page and returns its id: the new row's, or the id the same
-- digest already has. null when p_id is taken by another page (the API then
-- tries a new id), as destinycorridors_save_replay does.
create or replace function destinycorridors_save_score_link(
  p_id text, p_game text, p_digest text, p_summary jsonb, p_hidden_parts jsonb, p_hidden_until timestamptz)
returns text
language plpgsql
volatile
as $$
declare
  v_id text;
begin
  insert into destinycorridors_score_links (id, game, summary, hidden_parts, hidden_until, digest)
  values (p_id, p_game, p_summary, p_hidden_parts, p_hidden_until, p_digest)
  on conflict do nothing;
  select s.id into v_id from destinycorridors_score_links s where s.digest = p_digest;
  return v_id;
end;
$$;

-- Same access model as every other table: row level security on, no
-- policies, so only the service role key (the site's API) can read or write.
alter table destinycorridors_score_links enable row level security;
-- A second guard, as 012 does: the browser roles get no grant on it at all.
revoke all on destinycorridors_score_links from anon, authenticated;

revoke all on function destinycorridors_save_score_link(text, text, text, jsonb, jsonb, timestamptz) from public, anon, authenticated;
grant execute on function destinycorridors_save_score_link(text, text, text, jsonb, jsonb, timestamptz) to service_role;

commit;
```

(`on conflict do nothing` with no target covers both the id and the digest.
When only the id clashed, the select finds nothing for this digest and
returns null; a digest clash returns the existing id.)

`migrations/README.md` row:

| `015_destinycorridors_score_links.sql` | Score pages behind short links (`/s/<id>`) for "Share my score": the server works each page out when the link is made and keeps it, holding back today's Daily prompts and answers until the 17:00 UTC reset. Nothing about who played is kept. Row level security on, no policies, no grants to the browser roles. Without it, "Share my score" says the link couldn't be made and everything else plays as before. Run it after 012. Not applied yet | Yes |

## 3. Server code

### 3.1 Files

| File | What |
|---|---|
| `main-site/api/score/save.js` | `POST /api/score/save` (new) |
| `main-site/api/score/index.js` | `GET /api/score?id=<id>` (new). Imports no game modules |
| `main-site/api/_lib/score-summary.js` | builds a summary from a finished game (needs `js/games`, used by save.js only) |
| `main-site/api/_lib/score-reply.js` | `scorePageReply(row, nowMilliseconds)` and `scoreCacheHeader(reply, nowMilliseconds)`: pure, no game modules, used by index.js |
| `main-site/api/_lib/replay-context.js` | `refuseTodaysSet` and `contextForSeed`, moved word for word out of `api/replay/save.js` so both save endpoints share one copy. `api/replay/save.js` imports them; its behaviour must not change (the replay checks in `scripts/test-destinillion-api.mjs` must still pass) |
| `main-site/api/_lib/breakdown.js` | `presentBreakdown(result)`, moved word for word out of `api/game/finish.js` (finish.js imports it), so the score page's How it adds up is exactly the finish reply's |
| `main-site/js/games/destinillion-route.js` | two exports, added **first** (the browser builder imports them): `export const DISTANCE_UNIT = "million km";` and `export function distanceText(distance)` that gives `"3,414 million km"` (`Math.round`, `toLocaleString("en-GB")`, 0 for anything that is not a finite number of at least 0) |

### 3.2 `POST /api/score/save`

Two kinds of request. Reply `{ id }` and nothing else.

**A. A game the server finished** (it had a ticket and `/api/game/finish`
accepted it): `{ game_id, client_key }`. The browser sends nothing about the
game itself; everything comes from the row.

1. `uuid(body.game_id)`, `clientKey(body.client_key)`.
2. `await limit(request, "score-link", 600, 30)` (the replay save's limit).
3. Read `destinycorridors_games?id=eq.<id>&select=client_key,game,rules_version,seed,context,custom_seed,log,score,finished_at,verified`.
4. None: 404 `not_found` "We can't find that game." Another browser's:
   403 `not_yours` "That game was played in a different browser." Not
   finished, not verified or no log: 409 `not_finished` "Finish the game
   first, then you can share it."
5. `gameOf(row.game)`, `seedFor`, `readLog(row.log)`, then
   `replayLog(definition, seed, row.context, log)` (not strict, so a game
   finished just before a rules change still reads). No result, or
   `result.score !== row.score`: 409 `rules_changed` "This game was played
   on an older version, so we can't make a link for it."
6. `ranked = !row.custom_seed`, `checked = true`.
7. Summary by kind (3.4). Digest: sha-256 hex of `game|<game_id>`. The game
   id is only ever hashed; it is not stored.

**B. A game the server never saw** (offline, or a party game: no ticket):
`{ game, seed, context, packed }`, the same body as `POST /api/replay/save`,
checked the same way:

1. `gameOf`, `seedFor`, `cleanContext(body.context, 8000)`,
   `refuseTodaysSet(definition, context)` (403 `daily_locked` for a context
   naming today or later), `packed` must be text, `readLog`.
2. `await limit(request, "score-link", 600, 30)`.
3. `context = await contextForSeed(definition, seed, sentContext)`: today's
   (or a later) Daily seed is 403 `daily_locked`; an earlier day's Daily
   seed uses that day's stored set, never the browser's.
4. `replayLog(...)`; not over: 400 `bad_replay` "You can only share a
   finished game." A Destinillion context without prompts (a redacted one):
   400 `bad_replay` "We can't make a link for this game."
5. `ranked = false`, `checked = false`.
6. Digest: sha-256 hex of `log|<game>|<seed text>|<JSON of the kept context>|<packed>`.

Then, for both: the summary JSON longer than 120,000 characters is 413
`too_big`. Save through `callRemoteProcedure("destinycorridors_save_score_link", { p_id: newId(), p_game, p_digest, p_summary, p_hidden_parts, p_hidden_until })`,
three tries on an id clash, exactly like the replay save. Without migration
013 the call fails and the endpoint answers 502 (the browser says the link
couldn't be made).

The browser picks A when the run has a ticket and the finish was verified,
B when it has no ticket, and refuses itself otherwise (section 6.2). The
same game always goes the same way, so the same game shared twice gets the
same id (and the browser also keeps the link per finished game).

### 3.3 What today's Daily set's secrecy needs (nothing is weakened)

- Path A for today's Daily is allowed, but only for the browser that played
  it (client key), only after finish.js accepted it (so every turn was
  handed out and locked by the server, on time, before the reset), and the
  hidden parts go to the database only, never into the save reply.
- Path B keeps every replay rule: today's daily seed and any context that
  names today are refused, a past day's seed uses the stored set.
- `GET /api/game/context`, `api/destinillion/*`, `pastDailyContext`,
  `start.js`, `finish.js` checks, `api/replay/*` are untouched (only the two
  helper moves in 3.1, word for word).
- `api/page.js` reads only `summary` fields (never `hidden_parts`).
- The day's seed is never stored in a Daily summary (`set` is null for
  Daily), so a score link never hands out a day's seed early either.

### 3.4 The summary (`api/_lib/score-summary.js`)

`export function buildSummary(definition, seed, context, replay, { ranked, checked, packed })`
returns `{ summary, hiddenParts, hiddenUntil }`. Flight games are listed by
id, as `DAILY_GAMES` is in `api/_lib/daily.js`:
`const FLIGHT_GAMES = new Set(["destinillion", "destinillion-unlimited"]);`.
JSON field names are whole words (this is new data, not one of the short-key
formats).

**Flight log (Destinillion, Daily and Unlimited).** From the full context
and the replayed final state, with `promptView` and `revealView` from
`js/games/destinillion.js`, for every turn index from 0 to the run's total:

```js
summary = {
  version: 1,
  kind: "flight",
  game: "destinillion",          // or "destinillion-unlimited"
  mode: "d",                     // context.m: "d" Daily, "u" Unlimited
  day: "2026-12-21",             // contextDay(context), or null
  score: 3414,                   // result.score (equals the sum of the distances)
  ranked: true,
  checked: true,
  total: 8,                      // prompts, bonus included
  set: null,                     // Unlimited: issuedSeedOf(context) when it has one, else seed.text. Daily: always null
  turns: [                       // one per prompt, public fields only
    { isBonus: false, isRight: true, tier: "legendary", tierLabel: "Legendary", distance: 667 },
    ...
  ],
};
hiddenParts = {
  turns: [                       // same order, the rest of each row
    { prompt: "Name an Exotic hand cannon", kind: "weapon",
      answer: "Thorn",           // the name sent, or null
      ending: null,              // a miss: "tries" when tries >= MAX_SENDS, else "time"
      shareBasisPoints: 210, count: 4, players: 412, validCount: 14,
      commonIds: [...], rarerIds: [...], exampleIds: [...],
      rightAnswer: null, explanation: null },   // the bonus only
    ...
  ],
};
hiddenUntil = dayWindow(day).end.toISOString()   // mode "d" with a day; null otherwise
```

Only the fields the flight log draws are kept (no image addresses, no
template ids, no `isEarly`, no `isFirstEver`). "Time ran out while you were
away" (`late`) cannot be told after the finish (finish.js overwrites the
turn checkpoint), so a late prompt reads "Time ran out", which is true. A
past day's Daily (pasted seed) still gets `hiddenUntil`, already in the
past, so it shows at once.

Should the hidden parts be split out even for Unlimited (never hidden)?
Yes: always split, `hiddenUntil` null. One shape, one reader.

**Every other game ("engine").** The same pieces a replay keeps, plus the
server's working:

```js
summary = {
  version: 1, kind: "engine", game: "close-up-exotic", score: 8420, ranked: true, checked: true,
  breakdown: presentBreakdown(result),   // what the finish reply gives
  seed: "CUE-XXXX-XXXX", context: { ... }, packed: "...",
};
hiddenParts = null; hiddenUntil = null;
```

The browser rebuilds the final state from `seed + context + packed` with the
same rules it plays with (as the replay viewer does) to draw the game's own
`summaryHtml`, and draws How it adds up from `breakdown`. This holds nothing a
replay link does not already show. A daily game that is not a flight game
(there is none today) is refused with 403 `daily_locked` until its day is
over (`refuseTodaysSet` on the kept context), because only the flight log
knows how to hide parts.

### 3.5 `GET /api/score?id=<id>`

1. Id must match `/^[A-Za-z0-9]{7}$/`, else 400 `bad_id`.
2. `await limit(request, "score-read", 60, 120)`.
3. Read `destinycorridors_score_links?id=eq.<id>&select=game,summary,hidden_parts,hidden_until`.
   None: 404 `not_found` "We couldn't find that score."
4. `reply = scorePageReply(row, Date.now())`; set
   `Cache-Control` from `scoreCacheHeader(reply, Date.now())`; return reply.

`scorePageReply` builds the reply field by field from fixed lists, never by
spreading a row:

- `isHidden = hidden_until !== null && Date.parse(hidden_until) > now`
  (the server's clock, as turn.js decides `day_over`).
- Flight: `{ game, kind, mode, day, score, ranked, checked, total, set,
  isHidden, revealsAt, turns }`. `revealsAt` is `hidden_until` while hidden,
  else null. Each turn is the five public fields, plus (only when not
  hidden) the thirteen hidden fields from `hidden_parts.turns[index]`
  (`PUBLIC_TURN_FIELDS`, `HIDDEN_TURN_FIELDS` constants).
- Engine: `{ game, kind, score, ranked, checked, breakdown, seed, context,
  packed, isHidden: false, revealsAt: null }`.

Never in a reply: `hidden_parts` while hidden, the digest, the id of the
games row, the client key, a name.

Cache headers (`scoreCacheHeader`):

| State | `Cache-Control` |
|---|---|
| Nothing held back (or the reset has passed) | `public, max-age=3600, s-maxage=31536000, immutable` (as `GET /api/replay`: the page never changes again) |
| Held back, `secondsLeft = floor((hidden_until - now) / 1000)` at least 1 | `public, max-age=<min(60, secondsLeft)>, s-maxage=<min(3600, secondsLeft)>`, with **no** `immutable` and **no** `stale-while-revalidate`, so no cache keeps the hidden version past the reset |
| Held back but less than a second left | `no-store` |

Before the reset the full page is never made, so no cache can hold it; after
the reset a held-back copy expires by the reset at the latest (edge) and
within a minute of it (browser). The service worker never caches `/api/`
(rule 4 in `sw.js`).

### 3.6 Link previews (`api/page.js`)

`query.score` (7 characters, else the site's usual tags). Reads only
`destinycorridors_score_links?id=eq.<id>&select=game,kind:summary->>kind,score:summary->score,mode:summary->>mode,day:summary->>day&limit=1`.
Never `hidden_parts`, never `turns`. The picture is the game's art.

- Flight: title `Flew 3,414 million km in Destinillion` (Daily:
  `in the Destinillion Daily`), description `This Guardian made it to the
  Dreadnaught. Open the flight log to see how the journey went, prompt by
  prompt.` (the stop from `STOPS[stopIndexForDistance(score)].title`,
  sentence-cased as the play module's `sentenceTitle` does; at 0 `This
  Guardian's ship stayed at the Tower.`; past `ROUTE_END` `This Guardian
  flew right past Kepler and out of the solar system.`). Unit from
  `distanceText` / `DISTANCE_UNIT`.
- Engine: title `8,420 points in Close Up: Exotic`, description `See how
  the game went, picture by picture, then have a go yourself.` (the game's
  `turnName`, "question" when it has none).
- `addressOf`: `https://corridors.uwuapps.org/s/<id>`.
- `CACHE_HEADER` stays: a preview never holds anything that is hidden.

## 4. The score page for Destinillion: the flight log

Reuse `summaryHtml` in `js/play/destinillion.js`, given options:
`summaryHtml(run, { isShared = false, isHidden = false } = {})`. The shared
page builds a run-like object from the reply, which `runReveals`,
`runPromptView` and `runEnding` already read:

```js
const run = {
  definition: getGame(page.game),
  context: { v: 1, m: page.mode, d: page.day, n: page.total },   // the client context's shape: no prompts
  seed: parsed page.set or null,
  ticket: null, custom: true, party: false,
  destinillion: { reveals, prompts, endings },   // from page.turns
};
```

Each reveal is `{ index, total, isBonus, isRight, tier, tierLabel, distance,
base: distance, answer, shareBasisPoints, count, players, validCount,
commonIds, rarerIds, exampleIds, rightAnswer, explanation }` (hidden fields
undefined while hidden); `prompts[index]` is `{ text: turn.prompt, kind:
turn.kind }` or null; `endings[index]` is `turn.ending`. `isCountedDaily`
is false (no ticket), so no "So far" counts and no stats call.

With `isShared`:

- heading `Flight log` (not "Your flight log"), the Answer column is
  `Answer` (not "Your answer"), the headline speaks of the player in the
  third person: `This Guardian flew 3,414 million km and reached the
  Dreadnaught, Saturn's rings.` (0: `This Guardian's ship stayed at the
  Tower.`; past the end: `This Guardian flew 7,300 million km, which is 300
  million km past Kepler and beyond the edge of the system.`).
- no Share my score button, no streak, no "further than", no count note.
  The Players note keeps its Daily or Unlimited wording, minus the "So far"
  sentence (already so without a ticket).
- the line under the heading: Daily `The Daily set for 21 December 2026`,
  Unlimited `Unlimited, set DNU-XXXX-XXXX`.
- a muted line when `!page.checked`: `This one was played offline or in a
  party, so our server didn't check it.`

With `isHidden` as well, each row keeps `#`, Tier and Distance; the Prompt
cell says `Hidden until the reset`, the Answer cell `Hidden`, Players
nothing; no Other answers disclosures. Under the table:

> These are today's Daily prompts, so we're keeping them and the answers
> hidden until the next set comes in at 17:00 UTC (in 3 h 12 min). Play
> today's Daily to see the prompts for yourself, or come back after the
> reset.

`bindSharedSummary(element, page, { onReveal })` (new export) wires the
Other answers disclosures (move the loop out of `bindSummary` into a shared
`bindOtherAnswers(element, run, reveals)` that both call) and, while
hidden, refreshes the countdown every 30 seconds; once `revealsAt` has
passed it swaps the note for `The reset's been. See the answers` (a button
that calls `onReveal`, which loads the page again). Returns `{ destroy }`.

`routeHtml` and the tier chips need no change: they draw from distances and
tiers, which are public.

## 5. The score page for every other game

From `js/play/host.js`, exported for the score view (no behaviour change for
the live score page):

- `export async function loadPlayModule(gameId)`: the play module, or null.
- `export function workingHtml(gameDefinition, breakdown, { isShared = false } = {})`:
  the How it adds up section, moved out of `showResults` word for word.
  Shared wording: `That's 7,654 points. With ×1.10 for 10 pictures and
  ×1.00 for the pace (2:31.4 thinking), it comes to 8,420.`
- `export function scoreTotalHtml(gameDefinition, score, { isShared = false } = {})`:
  `<strong>8,420</strong> points`; a game with `scoreUnit`: `You flew
  <strong>3,414</strong> million km`, shared `Flew <strong>3,414</strong>
  million km`.

The score view rebuilds the finished state in the browser:

```js
const seed = parseSeed(page.seed);
const log = await unpackLog(page.packed);
const { traceResult } = evaluate(definition, seed, page.context, log);
const state = traceResult.path[traceResult.path.length - 1].state;
const run = { definition, seed, context: page.context, session: { state, turnCount: definition.turnCount(state) }, ticket: null, custom: true, party: false };
```

then draws `playModule.summaryHtml(run, { isShared: true })` (Flavour Text,
Close Up and Timeline read only `run.session.state`; Timeline's "You placed"
column reads `Placed` when shared) and `workingHtml(definition,
page.breakdown, { isShared: true })`. If the rebuild throws (a much older
game), the page keeps the total and How it adds up and says `We couldn't
show every question for this one, but the score is the one our server
worked out.` A game with no `summaryHtml` (Oracles and Verity, when they
land) gets the total and How it adds up and nothing else breaks.

## 6. Browser code

### 6.1 Files

| File | What |
|---|---|
| `main-site/js/engine/score-message.js` | new, no DOM: `readScoreLinkPath(pathname)` (`{ kind: "short", id }`, `{ kind: "damaged" }` or null) and `scoreShareMessage({ definition, score, day, today })` (6.3) |
| `main-site/js/engine/share.js` | `scoreLink(run, result)` and `shareScoreLink({ run, result })` (6.2) |
| `main-site/js/engine/score-view.js` | new: `openScoreLink(id)`, `closeScoreView()` (6.4) |
| `main-site/js/app.js` | `openLinks`, `onRoute`, `showView` (6.4) |
| `main-site/js/router.js` | comment only |
| `main-site/js/play/host.js` | Share my score for every game, through `shareScoreLink`; remove `scoreShareText`; the three exports in section 5; the unit |
| `main-site/js/play/destinillion.js` | `summaryHtml` options, `bindSharedSummary`, `bindOtherAnswers`; the flight log's own button calls `shareScoreLink`; remove `shareText` and the "It has no prompts or answers" copy line; the unit everywhere (section 7) |
| `main-site/js/play/destinillion-journey.js`, `main-site/js/games/destinillion.js`, `main-site/js/engine/replay-view.js`, `main-site/js/leaderboard.js`, `main-site/js/play/party-play.js`, `main-site/js/play/timeline.js` | the unit (section 7), Timeline's shared column |
| `main-site/css/play.css` | the score view and the units (`.score-view`, `.dn-meter-unit`, `.dn-distance-unit`, `.dn-hidden-cell`, `.dn-hidden-note`, the slot legend); 390 px wide must not scroll sideways |
| `scripts/test-destinillion.mjs` | unit assertions for `boardHtml` (section 8) |
| `scripts/test-score-message.mjs` | new: the message and path reader |

### 6.2 Sharing (`js/engine/share.js`)

```js
// The short link to a finished game's score page: { url }. Kept per result,
// so pressing the button again reuses it. Throws an ApiError with a message
// fit to show.
export async function scoreLink(run, result)
```

- `run.ticket` and `result.verified`: `POST /api/score/save { game_id: run.ticket.game_id, client_key: clientKey() }`.
- no `run.ticket` (offline, party): `{ game: run.definition.id, seed: run.seed.text, context: run.context, packed: result.packed }`.
- a ticket but no verified finish: throw `ApiError(0, "not_sent", "Your score hasn't reached our server yet, so we can't make a link for it.")`.
- the url is `new URL("/s/" + id, location.origin)`. A WeakMap from result to
  the promise; a failed promise is dropped so it can be tried again.

```js
// Shares a finished game's score link with the share sheet, or copies it,
// and says what happened.
export async function shareScoreLink({ run, result })
```

`shareOrCopy({ title: "Destiny Corridors Trivia: " + title, text: message, url })`.
Toasts:

| What happened | Toast |
|---|---|
| copied | `Link copied. Paste it wherever you like.` (ok) |
| shared or cancelled | none |
| copy failed | `Couldn't copy the link. Give it another go.` (error) |
| offline (`code "offline"`) | `You need a connection to make a link for your score.` (error) |
| not sent | the ApiError's own message (error) |
| anything else | `errorText(error, "We couldn't make a link for your score. Give it another go in a moment.")` (error) |

No text fallback, ever. The button is disabled while the link is being made.

### 6.3 The message (`js/engine/score-message.js`)

`scoreShareMessage({ definition, score, day, today })`:

- `definition.scoreUnit` set (Destinillion):
  - daily definition, `day === today`: `I flew 3,414 million km in today's Destinillion. See my flight log:`
  - daily definition, another day: `I flew 3,414 million km in the Destinillion Daily for 20 December 2026. See my flight log:`
  - Unlimited: `I flew 3,414 million km in Destinillion. See my flight log:`
  - score 0: `My ship stayed at the Tower in today's Destinillion. See my flight log:` (and the two other endings likewise)
- otherwise: `I scored 8,420 in Close Up: Exotic. See my game:` (the played
  definition's title, en-GB thousands separators).

`shareOrCopy` copies `text + " " + url`, which gives exactly the owner's
example.

### 6.4 The score view (`js/engine/score-view.js`) and routing

- `<section id="view-score">`, made on first use in `#main`, taking the page
  over like `#view-replay` (hide the showing sections, remember them).
- `openScoreLink(id)`: a loading card (`Loading the score`), then `GET
  /api/score?id=`. Errors: offline `You need a connection to open this
  score.`; 404 `We couldn't find that score. The link might be cut off.`;
  anything else `That score didn't load. Give it another go in a moment.`;
  a game this build doesn't have `This score is for a game this version of
  the site doesn't have yet. Try reloading the page.`; a damaged id
  `That score link looks broken or cut off.`
- Layout: page head (`Shared score` section label, the game's title), the
  score panel (`Journey` or `Score`, a badge `Ranked` / `Not ranked`, the
  total from `scoreTotalHtml(..., { isShared: true })`, the not-checked line,
  and the button row: `<a class="btn btn-primary" href="/games/<page.game>">`
  with the play icon and `Play this game`), then section 4 or 5.
  `/games/<variant id>` already opens the base game with that choice picked.
- `closeScoreView()`: stops its timers (`bindSharedSummary`'s destroy),
  empties and hides the section, puts the hidden sections back.
- `js/app.js`:
  - `openLinks`: before the replay check, `readScoreLinkPath(location.pathname)`;
    a short one opens `openScoreLink(id)`, a damaged one shows the broken
    link message in the view.
  - the `onRoute` handler: on a `/s/<id>` path call `openScoreLink(id)`,
    otherwise `closeScoreView()` when it is open, then the usual view switch.
  - `showView` hides `#view-score` next to `#view-replay`.
- Back from `/games/...` to `/s/<id>` reopens the page (fetched again,
  answered from the HTTP cache).

### 6.5 The live score page

- `host.js` shows `Share my score` for every game (keeps `ownsScoreShare`
  for Destinillion, whose flight log keeps its own button; both call
  `shareScoreLink({ run, result })`).
- Today's Daily: the replay and seed buttons stay hidden until the reset
  (unchanged). The locked note gains a sentence: `Share my score works now,
  and it keeps the prompts and answers hidden until then.`
- Party score pages: Share my score makes a path B link.

## 7. "million km": every place a Destinillion distance shows

`scoreUnit: DISTANCE_UNIT` on Destinillion's `sharedRules` (both
definitions). Engine-wide code reads `definition.scoreUnit`; Destinillion's
own code uses `distanceText`. Tables put the unit in the column heading and
keep bare numbers in the cells. AU lines stay as they are (they say where the
ship is, not how far it flew).

| Where | Now | After |
|---|---|---|
| `play/destinillion.js` `rulesHtml` tier list | `so you fly 667 to 1,000.` | `so you fly 667 to 1,000 million km.` |
| `mountIntro` played-today line | `You flew 3,550 today` | `You flew 3,550 million km today` |
| top bar (`.dn-distance`) | `Distance 3,414` | `Distance 3,414 million km` (a `.dn-distance-unit` span after the value) |
| meter (`.dn-meter-value`) | `3,414` over `9.5 AU from the Sun` | `3,414` with a smaller `million km` (`.dn-meter-unit`), AU line unchanged |
| flight log slots (`.dn-slot-distance`) | `+667` | `+667`, with one legend line under the strip: `Distances are in million km` (spoken text: `flew 667 million km`) |
| gain toast (both places) | `+667` | `+667 million km` |
| screen reader lines | `You flew 667. That's 3,414 in total.` | `You flew 667 million km. That's 3,414 million km in total.` |
| journey's end card | `3,414 · 9.5 AU from the Sun` | `3,414 million km · 9.5 AU from the Sun` |
| finish message, announce | `You flew 3,414. ...` | `You flew 3,414 million km. ...` |
| `placeCard` | `300 past Kepler`, `1,234 to go` | `300 million km past Kepler`, `1,234 million km to go` |
| `placeWords` past the end | `300 past Kepler` | `300 million km past Kepler` |
| `journeyLabel` and the initial `aria-label` | `distance 1,720` | `distance 1,720 million km` |
| `headlineText` | `You flew 3,550 and reached ...` | `You flew 3,550 million km and reached ...` |
| flight log table | `Distance` / `+667` | `Distance (million km)` / `+667` |
| `play/destinillion-journey.js` `showPlace` | `300 past Kepler` | `300 million km past Kepler` |
| `games/destinillion.js` `boardHtml` (replays) | `worth +667`, `(+300 boost)` | `worth +667 million km`, `(+300 million km boost)` |
| `games/destinillion.js` `journeyHtml` (replays) | `The ship has flown 1,234 and reached ...` | `The ship has flown 1,234 million km and reached ...` (and the past-Kepler sentence) |
| `play/host.js` score total | `You flew <strong>3,413</strong>` | `You flew <strong>3,413</strong> million km` |
| `engine/replay-view.js` subtitle | `Flew 3,550`, `Augy flew 3,550` | `Flew 3,550 million km`, `Augy flew 3,550 million km` |
| `leaderboard.js` `headFor` | `Distance`, `Total distance`, `Best` | `Distance (million km)`, `Total distance (million km)`, `Best (million km)` (only when the game has `scoreUnit`) |
| `play/party-play.js` standings | `Distance` | `Distance (million km)` |
| share message, score view, link previews | new | `3,414 million km` |

`furtherText` ("flew at least as far") and the stats endpoint have no
number and stay.

## 8. Tests

### 8.1 Server: `scripts/test-score-links.mjs` (new)

Same style as `scripts/test-destinillion-api.mjs` (a `check(name, fn)`
runner, a hand-moved clock on `Date.now`, an in-memory PostgREST stand-in
over `globalThis.fetch` with `games`, `rate_limits`, `destinillion_days`,
`replays`, `score_links` and the RPCs, `scripts/fixtures/destinillion/live.json`).
Copy what is needed from that file; do not import it. Checks:

1. Daily, path A: start, play every prompt through the real turn endpoint,
   finish, save. Read at 12:00 UTC on the day: `isHidden` true, `revealsAt`
   is 17:00 UTC; the reply JSON (stringified) holds **none** of the day's
   prompt texts, template ids, answer names, answer ids or the day's seed;
   each turn has exactly the five public fields; `Cache-Control` has
   `s-maxage` at most the seconds to the reset, no `immutable`, no
   `stale-while-revalidate`. At 16:59:59.5: `no-store`. At 17:00:00: every
   field, the prompts match the stored set, the header is immutable.
2. The same game saved twice: the same id, one row. Another client key: 403.
   An unfinished row: 409 `not_finished`. A missing row: 404.
3. Path B: today's Daily seed 403 `daily_locked`; any seed with a context
   naming today 403; yesterday's seed with forged shares in the context
   keeps the stored set (tiers follow the stored shares).
4. Unlimited online (server-picked set, 60 seconds): path A, `set` is the
   context's `s`, everything visible at once, `ranked` false.
5. An engine game (build a context with the game's own `buildContext` from
   fixture rows, play it with `GameSession`, put a finished verified row in
   the fake, as finish.js would): the reply's `breakdown` deep-equals
   `presentBreakdown` of the judged result; `score` equals the row's.
   Path B of the same game: `checked` false.
6. A log that is not over, or tampered: 400. The 31st save in ten minutes:
   429. A summary over 120,000 characters: 413.
7. No reply (save or read) carries `client_key`, `game_id`, `digest` or
   `hidden_parts`.
8. `api/page.js` with `score=<id>`: the title has `million km`, no prompt
   text; a bad id gives the site's usual tags.
9. `scoreCacheHeader` and `scorePageReply` as plain functions, around the
   boundary.

Also run, unchanged and passing: `node scripts/test-engine.mjs`,
`node scripts/test-destinillion-api.mjs` (replay and finish helpers moved),
`node scripts/test-destinillion.mjs`, `node scripts/test-destinillion-security.mjs`.

Migration check (local Postgres only, never the live database): a fresh
database with 001 to 013 (`setup-db.sh` style, copied under
`/tmp/claude-0/s/883262768916/scratchpad/scorelinks/`), 013 run twice;
`has_table_privilege('anon', 'destinycorridors_score_links', 'select')` and
the same for `authenticated` are false; the RPC saves, dedupes by digest,
returns null on an id clash.

### 8.2 Browser-side

- `scripts/test-destinillion.mjs`: `boardHtml` of a locked right answer
  includes `million km`; `journeyHtml` past Kepler says `million km past`.
- `scripts/test-score-message.mjs` (new): every message in 6.3, thousands
  separators, `readScoreLinkPath` for `/s/AbC1234`, `/s/AbC1234/`, `/s/abc`
  (damaged), `/games` (null).

### 8.3 Browser checks (Playwright, scratch only)

Harness: copy `/tmp/claude-0/s/883262768916/scratchpad/wording/harness/app-server.mjs`
(and `fake-postgrest.mjs`) to `/tmp/claude-0/s/883262768916/scratchpad/scorelinks/`,
point `ROOT` at `/home/user/score-share-wt/main-site`, add the `/s/<id>`
rewrite to `rewrite()`, use a fresh database with 001 to 013, ports 4760 to
4779 only. Run with `NODE_PATH=/opt/node-tools/node_modules node script.cjs`,
with clipboard permission granted.

1. Unlimited online: play a run, Share my score: the clipboard is exactly
   `I flew <n> million km in Destinillion. See my flight log: http://127.0.0.1:<port>/s/<7>`.
   Press it again: the same link, no second save request.
2. Open the link in a fresh context: heading `Flight log`, every prompt and
   answer, tiers, the route, `Play this game` goes to
   `/games/destinillion-unlimited` with Unlimited picked.
3. Daily before the reset: the link page shows tiers, distances and the
   route, the note, no prompt text anywhere in the DOM or in the
   `/api/score` response body. Move the harness clock past 17:00 UTC
   (`/__test/clock`), wait for the button or reload: everything shows.
4. Close Up (or Flavour Text) ranked: link page has the total, The pictures
   table, How it adds up, `Play this game`; the message is `I scored <n> in
   Close Up. See my game: <url>`.
5. Offline (`context.setOffline(true)`) on a finished game's score page:
   Share my score shows `You need a connection to make a link for your
   score.` and the clipboard is unchanged. A game played offline and shared
   once back online gets a link, and its page has the not-checked line.
6. A party game (two pages, Unlimited) shares a working link.
7. Units: the meter and top bar say `million km`; the Destinillion board
   headings; the replay subtitle.
8. `curl /s/<id>`: `og:title` has `million km`, no prompt text.
9. Back and forward between `/s/<id>` and `/games/...`; Esc and tab order on
   the score view; 390 px wide, light and dark: no sideways scroll, the
   flight log rows become cards.
10. Console has no errors on every page above.

## 9. Who does what (no file is in two lists)

**Builder 1, server.** Owns:
`migrations/015_destinycorridors_score_links.sql`, `migrations/README.md`,
`main-site/api/score/save.js`, `main-site/api/score/index.js`,
`main-site/api/_lib/score-summary.js`, `main-site/api/_lib/score-reply.js`,
`main-site/api/_lib/replay-context.js`, `main-site/api/_lib/breakdown.js`,
`main-site/api/replay/save.js`, `main-site/api/game/finish.js` (the two
moves only), `main-site/api/page.js`, `main-site/vercel.json`,
`main-site/js/games/destinillion-route.js` (`DISTANCE_UNIT`,
`distanceText`, **done first**), `scripts/test-score-links.mjs`, the
harness copy and the migration check under the scratchpad.

**Builder 2, browser.** Owns:
`main-site/js/engine/score-message.js`, `main-site/js/engine/share.js`,
`main-site/js/engine/score-view.js`, `main-site/js/app.js`,
`main-site/js/router.js`, `main-site/js/play/host.js`,
`main-site/js/play/destinillion.js`, `main-site/js/play/destinillion-journey.js`,
`main-site/js/play/timeline.js`, `main-site/js/play/party-play.js`,
`main-site/js/games/destinillion.js` (display text and `scoreUnit` only; no
rules change, no `rulesVersion` change), `main-site/js/engine/replay-view.js`,
`main-site/js/leaderboard.js`, `main-site/css/play.css`,
`scripts/test-destinillion.mjs`, `scripts/test-score-message.mjs`, the
Playwright scripts under the scratchpad. Until the server lands, build
against the reply shapes in 3.2 and 3.5.

**Integrator (after both).** `main-site/sw.js`: `SITE_PATHS` (section 1)
and the precache list (`/js/engine/score-message.js`,
`/js/engine/share.js` is already there, `/js/engine/score-view.js`), VERSION
left to the lead. `README.md`, `main-site/README.md` and `scripts/README.md`
(the new endpoints, the `/s/` link, the new tests, migration 013). Runs
every test in 8.1 and 8.2 and the browser checks in 8.3 against the joined
code.

## 10. Left out on purpose

- No names on score pages (the live score page shows none either, beyond
  "Added under <name>" to the player themselves).
- No "Watch the replay" on the shared page (the owner asked for the score
  page; the replay stays its own link).
- No live "So far" counts or "further than" line on shared pages (they keep
  changing and need the player's own game row).
- Old replay links and the old `/games/destinillion` share text: replays
  untouched; the old text simply stops being made.
