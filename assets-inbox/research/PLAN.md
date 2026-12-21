# PLAN: Oracles (Vault of Glass) and Verity (Salvation's Edge)

Build plan for six builders working at the same time in the worktree
/home/user/raid-games-wt (branch raid-games). DECISIONS.md wins over everything
here; this plan wins over the research notes and ENGINE.md. ENGINE.md section 0
("no Bungie art or audio") is overridden by DECISIONS.md: use the original assets.

Ground rules for every builder
- Work only in /home/user/raid-games-wt, only in the files you own (section 9).
  Never touch /home/user/destiny-nostalgia. No git commit, push, stash or reset.
- docs/code-style.md binds every line: whole-word camelCase, no ternaries, no `??`,
  no `?.`, no `&&`/`||` as control flow or defaults, braces always, no implicit-return
  arrows, a header comment per file and a comment above every function.
- Game modules (js/games/*) are pure: no DOM, no fetch, no Math.random, no Date.
- Player text: friendly, casual, short sentences ("Nice one!", "Out of time. The
  Witness got you.", "You can't leave yet: you still need a Square.").
- Scratch: /tmp/claude-0/s/883262768916/scratchpad/raidbuild/<builder letter>/.
  Ports: A none, B 4684-4685, C none, D 4686-4688, E 4689-4691, F 4681-4683.
- No new migration. Co-op runs over the existing peer-to-peer party link (section 7).
- Do not bump sw.js or edit index.js, verify.js, games.js, index.html, README: F does.
- Until F registers the games, nothing is in `GAMES` or `PLAY_MODULES`: A and C test
  their modules by importing them directly; B and D smoke-test on a scratch page (11).
- The worktree is based on d53a059, but origin/main has moved on (6736d86: Close Up
  aims, sw.js already v51, +121 lines in scripts/test-engine.mjs, scripts/README.md), and
  the fishing job is building on main at the same time (it will also touch host.js,
  index.js, sw.js, index.html, party*.js and css). Keep every edit to a shared file
  (host.js, party.js, party-play.js, index.js, sw.js, verify.js, test-engine.mjs,
  index.html, README) as small, additive hunks in one clearly marked place each, so the
  lead can bring the branch up to main without a hard merge.
- Each builder ends with a short report: files written, exports, anything the
  integrator must do, anything not done.

---

## 1. Games, ids, codes, boards

| id | code | title | variantLabel | ranked/board | turnName | party |
|---|---|---|---|---|---|---|
| `oracles` (base) | OR | Oracles | Ranked | yes, own board | wave | race |
| `oracles-practice` | ORP | Oracles: Practice | Practice | `unranked: true`, no board | wave | race |
| `verity` (base) | VD | Verity | Dissect | yes, own board | round | race + co-op (1-3) |
| `verity-inside` | VI | Verity: Inside | Inside | yes, own board | round | race + co-op (1-3) |
| `verity-ghosts` | VG | Verity: Ghosts | Ghosts | yes, own board | round | race + co-op (1-6) |
| `verity-full` | VF | Verity: Full encounter | Full encounter | yes, own board | cycle | race + co-op (1-3) |

Codes in use today: FT FA CU CUL CUE TL TL1 TL2 TLL TLM DN DNU, tests TD TY TYF. No clash
(seed bodies are a fixed 8 characters, so OR and ORP never read as each other; F checks
again at merge for any code the fishing game adds).
Base games: `variants` lists base first (`["oracles","oracles-practice"]`,
`["verity","verity-inside","verity-ghosts","verity-full"]`), `variantLegend: "Mode"`,
`art: "/images/games/oracles.webp"` / `"/images/games/verity.webp"`, a blurb. Variants
carry `variantOf`. The party lobby already labels a base game "title: variantLabel"
("Verity: Dissect", "Oracles: Ranked"; party.js renderRoom), variants by their own title.
Note: client.js words the practice note from variantLabel, so Practice runs read
"Practice sets are for practice, so they aren't ranked." js/engine is frozen; F tells the
lead (a one-line wording fix in client.js is the lead's call).
All six: `rulesVersion: 1`, `minTurnMilliseconds: 0` (the generic too_fast check is off;
the per-game checks in section 4 replace it), `canUndo() { return false; }`, no
`serverContext` (context-free: everything comes from `setup` and the seed).
Blurbs: Oracles "Watch the oracles sing, then shoot them in the same order."
Verity "Dissect statues, swap shapes between rooms and bring your team back."

### 1.1 Stamped actions (both games)
`apply` never sees the clock, but these games have timers and bots. So every logged
action carries its own game time: `t` = whole milliseconds since the game started, read
from `session.elapsed()` the moment before `session.act`. Rules:
- `validAction` refuses an action unless `Number.isInteger(action.t)`, `action.t >= state.t`
  (never goes back) and `action.t <= 7200000`.
- `validAction` also enforces the per-game minimum gap (Oracles: a shot less than
  `MIN_SHOT_GAP_MILLISECONDS` after the last accepted shot; Verity: a move other than `w`
  less than `MIN_ACTION_GAP_MILLISECONDS` after the same guardian's last move). A press
  that comes too soon is simply not taken, so an honest log can never hold a pair the
  judge would call too fast (two keys rolled together must not cost a whole ranked run).
- Every rule that depends on time (windows, timers, bot moves) reads `action.t`.
- The server checks each `t` against the log's own entry time (section 4), so the
  game's clock cannot drift from the log's clock, and the judge already holds the
  log's clock against the server's.
- The play module calls `autoAction(state, time)` (both games export it) every 200 ms
  and, if it returns an action, acts it. This is how timeouts, "oracles appear",
  phase changes and round ends get into the log at the right moment. It also calls it
  once right before acting any player press, so a press after a window closed sees the
  timeout first (and is then refused) instead of racing the loop.
- autoAction returns a complete action (`t` = the time passed in; Verity also `g:
  state.humans[0]`), which is acted as it is. Being `session.act` input, it is logged.

Stored keys (logs keep them forever; document them in the module header):
`k` kind, `t` time ms, `n` index, `s` statue/room index, `h` guardian index,
`p` pedestal index (0-5, shown 1-6), `c` callout text, `g` acting guardian (Verity only).

---

## 2. Oracles: rules (builder A)

Spots, in index order: `SPOTS = ["L1","L2","L3","M","R1","R2","R3"]` (0-6). Keys 1-7 map
to these indices. Tones: oracle-<spot>.mp3 (section 5).

Setup: `waves = WAVE_SIZES.map(size => shuffle([0..6], rng).slice(0, size))` with
`WAVE_SIZES = [3,4,5,6,7]`. Fresh random order each wave, distinct spots in a wave.

Constants (export them): `STEP_MILLISECONDS 1000` (one flash per second), `FLASH_MILLISECONDS 600`,
`LEAD_IN_MILLISECONDS 800`, `PASS_GAP_MILLISECONDS 1200`, `APPEAR_GAP_MILLISECONDS 1000`,
`WINDOW_MILLISECONDS 12000`, `BREAK_MILLISECONDS 2500` (after a cleared wave),
`CLEANSE_MILLISECONDS 3500` (practice, after a fail), `MIN_SHOT_GAP_MILLISECONDS 80`.

State (internal, not stored): `{ mode: "ranked"|"practice", waves, wave (0-4), phase,
phaseAt, activeAt, hits, lastShotAt, cleared: [bool x5], fails: [int x5], marks, endReason, t }`.
Phases: `intro` (wave not started), `preview`, `active`, `done`.

Actions:
| action | valid when | effect |
|---|---|---|
| `{k:"go",t}` | phase intro, and `t >= phaseAt + wait` where wait is 0 for the very first wave, BREAK after a clear, CLEANSE after a practice fail | phase preview, phaseAt = t |
| `{k:"r",t}` | phase preview and `t >= phaseAt + appearOffset(size)` | phase active, activeAt = t, hits 0 |
| `{k:"s",n,t}` | phase active, `t <= activeAt + WINDOW`, `t >= lastShotAt + MIN_SHOT_GAP` (first shot of a wave: no gap), n is a live oracle (in the wave, not yet shot); a spot that is not live is not a move (ignored, no penalty) | if n == waves[wave][hits]: hits+1; when hits == size the wave is cleared. Otherwise the wave fails ("wrong") |
| `{k:"x",t}` | phase active and `t > activeAt + WINDOW` | the wave fails ("slow") |
| `{k:"q",t}` | practice only, any phase but done | phase done, endReason "quit" |

Preview schedule for a wave of `size` (offsets from phaseAt): pass 1 flash i at
`LEAD_IN + i*STEP`, pass 2 flash i at `LEAD_IN + size*STEP + PASS_GAP + i*STEP`,
`appearOffset = LEAD_IN + 2*size*STEP + PASS_GAP + APPEAR_GAP`. Each flash lasts
FLASH ms and plays that spot's tone. Oracles cannot be shot during the preview.
Wave cleared: `cleared[wave] = true`; if wave 4, phase done ("won"); else wave+1, phase
intro, phaseAt = t. Wave failed: ranked: phase done, endReason "wrong"/"slow".
Practice: Marked for Negation: `fails[wave] += 1`, `marks += 1`, phase intro with the
same wave and the SAME order, phaseAt = t.

autoAction(state, time): preview and time >= appear: `{k:"r"}`; active and time > window
end: `{k:"x"}`; intro, wave > 0 or after a fail, and the wait has passed: `{k:"go"}`
(the very first "go" is the player's Start button). Returns the action with `t: time`.

Definition: `turnCount 5`, `currentTurn = wave` (5 once won), `isOver = phase done`,
`isTurnOpen = phase active` (only shooting time counts), `turnTargetMilliseconds 6000`.
turnOutcome(w): ranked: cleared ? 1000 : 0. practice: cleared ? max(250, 1000 - 250*fails[w]) : 0.
So a ranked score is "waves cleared, weighted by the engine's progress factor, times
speed". A ranked run ends at the first mistake or timeout; later waves score 0.

Exports of js/games/oracles.js: default `oracles`, named `oraclesPractice`, `SPOTS`,
`SPOT_NAMES` ("Left 1" ... "Middle" ... "Right 3"), `WAVE_SIZES`, the constants above,
`previewSchedule(state)` -> `{ flashes: [{ spot, pass, at }], appearAt }` (absolute game
ms, for the current wave), `liveSpots(state)` -> spot indices still up,
`oracleStatus(state, time)` -> `{ phase, wave, size, hits, windowEndsAt|null, marks,
fails, endReason, waitEndsAt|null }`, `autoAction(state, time)`, `describeAction(action)`
("Shot L2", "Out of time"), `checkStampedLog(traceResult)` -> `null | { code, message }`.

---

## 3. Verity: rules (builder C)

### 3.1 Shared model (js/games/verity-shapes.js)
- 2D shapes `C` circle, `S` square, `T` triangle. Solids are sorted two-letter strings:
  `CC` sphere, `SS` cube, `TT` pyramid, `CS` cylinder, `CT` cone, `ST` prism.
  `solidOf(a, b)`, `SOLID_NAMES`, `SHAPE_NAMES`, `needOf(shape)`, and the outside solver
  `minimumSwaps(statues, key)` -> integer and `dissectPlan(statues, key)` -> the halves
  in order, `[{ s, x }]` (BFS; the bot dissector and F's end-to-end run both use it).
- Module layout: keep the rules core (setup, advanceTo, validAction, apply) in its own
  helper (e.g. `verity-rules.js`) that verity-view.js and verity-bots.js import; verity.js
  only builds the four definitions and re-exports. No import cycles.
- Positions 0,1,2 = Left, Middle, Right. The key (the callout) is a permutation of C,S,T:
  `key[i]` is the shape the inside statue i holds, the same in every room.
- `needOf(keyShape)` = the solid of the two other shapes (C -> ST, S -> CT, T -> CS).
  This is the only target in every mode (owner's exit rule implies it; no pure-shape variant).
- Guardians 0-5. Guardian 0 is the solo player ("You"); in co-op, guardians 0..n-1 are
  the party in roster order (host first), the rest are bots. `state.humans` lists the
  human guardians. Bots act through the rules (3.7); nothing a bot does is logged.
- Looks (js/games/verity-looks.js): a constant `LOOKS = { shells: [...], helmets: [...] }`
  of at least 18 real Ghost shells and 18 real exotic helmets, each `{ name, icon }`
  with `icon` a bungie.net path. C fills it once from the D2 manifest
  (DestinyInventoryItemDefinition: itemTypeDisplayName "Ghost Shell"; "Helmet" with
  tierTypeName "Exotic") through the public manifest files or a read-only query of the
  live destinycorridors_manifest table (lead approves); if neither is reachable, ship
  plain named looks and say so in the report. Also `BOT_NAMES` (12 short friendly
  names), `GUARDIAN_COLOURS` (6 accessible colours), `iconUrl(path)`.
  Setup picks 6 distinct shells and 6 distinct helmets for the run with `shuffle`.
  Static list, so no serverContext and no context fetch for parties or replays.
- Everything random is drawn in setup for all 3 rounds up front: key, inside deal
  permutation `p`, outside start permutation `q`, 20 knight waves (each a shuffle of
  C,S,T), room order, solo role coin, event pedestal permutations, "who sees whom"
  cycles, survivor, and `botSeed` (one rng value). Bot timing jitter is
  `jitter(botSeed, round, guardian, step, range)`, a pure integer hash; no rng after setup.

Constants (export): `ROUND_MILLISECONDS 210000` (3:30), `REVIVE_MILLISECONDS 60000`,
`EVENT_A_SENDS 6`, `KNIGHTS_PER_WAVE 3`, `OGRE_HITS 3`, `BOT_INSIDE_STEP 2000` (+0-1000),
`BOT_DISSECT_STEP 3500` (+0-1500, per half), `BOT_CALL_DELAY 1500` (+0-2500),
`BOT_CARRY_STEP 2500` (+0-1000, pick up; same again to deposit), `BOT_KEY_DELAY 3000`,
`MIN_ACTION_GAP_MILLISECONDS 60`.

Every Verity action is `{ k, t, g, ... }`. `g` must be in `state.humans`, alive where the
action needs it, and own the role the action belongs to. Common actions:
- `{k:"go"}` starts the round from phase `intro` (any human). Clock and timer start here.
- `{k:"w"}` advances time only (logged by autoAction, with `g = humans[0]`, when a phase,
  round or the game would change, so the engine's turn and over events fire on time).
- `{k:"bot", h}` (co-op host only, `g` = humans[0]): human guardian h leaves; h is taken
  out of `state.humans` and a bot plays h from now. Invalid when h is the host or not human.

Phases: `intro`, `play`, `eventA` (Full), `eventB` (Ghosts rounds and Full), `done`.
A round ends `won` or `wipe`. A wipe ends the whole run (later rounds score 0).
The 3:30 timer wipes the team in every mode except Ghosts (60 s).

`advanceTo(state, time)` (pure, exported): processes, in time order, every bot step due
at or before `time` and every timer that expires, then sets `state.t = time`.
`validAction(state, action)` = stamp checks (1.1) and the move is legal in
`advanceTo(state, action.t)`; `apply` = advance, then the move. Cache the last advance.

### 3.2 Dissect (outside), mode of `verity`
Roles: outside guardians. Solo: you alone do everything outside. Co-op: 1-3 humans share
one hall, one swap buffer (dissections pair in global order) and one knight wave;
each has their own hand. Inside players are bots: they call the key at round start
(callout `{kind:"key"}` appears at go + BOT_KEY_DELAY).

Per round: `statues[i] = solidOf(key[i], q[i])` (every statue holds its own callout shape,
so it is never solved at the start). Targets `needOf(key[i])`. `par = minimumSwaps` by BFS
(2, or 3 when every statue is the double of its own callout shape).
| action | valid when | effect |
|---|---|---|
| `{k:"kill",n}` | knight n (0-2) of the current wave alive | knight dead, its shape lands on the floor as item id `waveCount * 3 + n` |
| `{k:"ogre"}` | all 3 knights dead | ogre hit; at OGRE_HITS the next knight wave spawns (the 20 drawn waves repeat from the first after the 20th) |
| `{k:"pick",n}` | floor item with id n exists, hand not fused | empty hand: hold that shape; holding a 2D shape: fuse into a solid (useless) |
| `{k:"dis",s}` | hand holds a 2D shape x, x is in statues[s], s != staged statue | no staged half: stage (s,x). Else swap the two halves: staged statue loses its x and gains this x; this statue the reverse; swaps += 1. Hand empties either way |
| `{k:"dump"}` | hand fused | hand empties, dumps += 1 |
Floor items keep their id until picked, so two co-op players picking at once never take
the wrong one. Round won the moment every statue equals its target with nothing staged. Score base
`max(400, 1000 - 150*(swaps - par) - 100*dumps)`. `turnTargetMilliseconds 60000`.

### 3.3 Inside, mode of `verity-inside`
Roles: rooms 0-2. Solo: you get one room (random each round from the seed), bots run the
other two. Co-op: humans fill rooms (seeded order), bots fill the rest. The outside team
is assumed to have the statues right in this mode, and there is no Event A here.

Room state: `holdings[r]` = list of `{ s: shape, o: origin room or -1 for the start }`,
`hand[r]` = null | 2D shape | fused solid, `received[r]` = set of non-own shapes
received from another room, `sends[r]`, `exited[r]`, `blocked[r]` (refused exits),
`drops[r]`. Deal: `holdings[r] = [key[r], p[r]]` (always holds its own shape; 36 deals).
| action | valid when | effect |
|---|---|---|
| `{k:"take",n}` | holdings[n] exists, hand not fused | moves it to the hand (2D) or fuses with the 2D already held (collect) |
| `{k:"send",s}` | hand is a 2D shape x, s != own room, s not exited | x goes to holdings[s] with o = own room; if x != key[s], add x to received[s]; sends += 1 |
| `{k:"drop"}` | hand not empty | hand shapes go back to holdings; drops += 1 |
| `{k:"exit"}` | room not exited | allowed: exited. Not allowed: blocked += 1 and `exitBlock` gives the reason (no other change) |
| `{k:"key",c}` | c is a permutation "CST" etc. | adds a key callout to the bar (any inside human) |

EXIT RULE (owner): a room may leave only when
1. `received[r]` holds both shapes of needOf(key[r]) (both non-own shapes RECEIVED), and
2. the hand holds the fused solid `needOf(key[r])` (both COLLECTED in the inventory), and
3. nothing else is left on the wall (`holdings[r]` empty). The owner's rule says when a
   player MAY leave; this is the research's "you can never leave with an extra shape in
   your stack", and it stops a room walking out with a shape another room still needs
   (which would soft-lock the round until the timer wipes it).
Full adds: 4. Event A has happened this cycle, and 5. outside statue r equals needOf(key[r]).
`exitBlock` codes, first failing: `needReceive`, `needCollect`, `needClear`, `waitEvent`,
`waitOutside`. The greedy trap (walls look right, nothing received) is refused by rule 1.
Round won when all three rooms exited. Base `max(400, 1000 - 100*blocked - 100*drops -
50*max(0, sends - 3))` for the player's room. `turnTargetMilliseconds 90000`.

### 3.4 Ghosts, mode of `verity-ghosts` (the 5-of-6 fake death)
Per round: `pedestalOf` = permutation of 6 pedestals; survivor `v`; the 5 dead form one
seeded cycle and each dead guardian sees exactly the next one's statue (never their own).
Solo role is RANDOM each round: a seeded coin; heads you (guardian 0) are the survivor,
tails a random bot is the survivor and you are dead. Co-op: survivor uniformly random.
Timer 60 s from go.
| action | valid when | effect |
|---|---|---|
| `{k:"carry",h}` | g alive, not already carrying a Ghost, h dead and its Ghost lying in the hall | g carries h's Ghost (a separate slot from the shape hand, so a Full dissector holding a shape can still carry) |
| `{k:"dep",p}` | g carries a Ghost, p looks empty to g (no living statue there) | right pedestal (pedestalOf[h] == p): h revives and can carry too. Wrong: wipe ("The Witness took that one badly.") |
| `{k:"call",h,p}` | g dead (or revived this event), has not called yet | adds callout "h is on p" to the bar; bots trust callouts, so a wrong call leads to a wrong deposit and a wipe |
Wrong deposit: the research's rule is "the depositor dies". In our model nobody would
see the dead depositor's statue, so the event could never be finished; ending the round
as a wipe at once is the same result, sooner. Say so in rulesHtml in one short line.
Visibility (what the view may contain): a living guardian sees statues of living
guardians only (own included) and every lying Ghost (shell icon). A dead guardian sees
the one statue it sees (helmet icon + pedestal), plus the roster. Everyone sees the
roster (name, shell, helmet) and the callouts bar.
Bots: each dead bot calls after BOT_CALL_DELAY; each living bot that is not carrying
picks the oldest callout whose Ghost still lies and nobody carries, carries it, then
deposits on the called pedestal (BOT_CARRY_STEP each). Bots never guess by elimination,
so a dead human's call is always needed.
Round won when all six are alive. Base 1000 if won. `turnTargetMilliseconds 30000`.

### 3.5 Full encounter, mode of `verity-full`
3 cycles. Each cycle: the 3:30 timer; inside and outside run at the same time.
- Roles: solo: a seeded coin per cycle puts you inside (a random room) or outside (the
  dissector). Co-op: humans are inside (seeded rooms), outside is always bots.
- Inside rooms follow 3.3 with exit rules 1-5. The first inside bot calls the key at
  go + BOT_KEY_DELAY; with no inside bot, outside bots wait for a human key callout (a
  wrong key makes them build the wrong statues: nobody can leave, the timer wipes you).
- Outside: 3.2 by the human dissector, or by the outside bot dissector (BFS plan, one
  dissection half per BOT_DISSECT_STEP, starts when a key callout exists).
- Event A: on the 6th inside send of the cycle the 3 inside guardians fall dead (phase
  eventA; inside moves are refused; outside dissecting goes on). Ghost rules from 3.4 with
  dead = the 3 inside guardians (a 3-cycle of who sees whom), carriers = the 3 outside
  guardians, fresh pedestal permutation, no own timer (the 3:30 keeps running). All three
  revived: back to phase play, inside resumes where it was.
- When all three rooms have exited: phase eventB, the 3:30 timer stops, Event B runs as
  3.4 (survivor: solo coin as in 3.4, co-op random), 60 s. All six alive: cycle won.
- Base per cycle: `max(400, 1000 - 100*blocked - 100*drops - 150*max(0, swaps - par))`
  using the player's room or dissect counters that cycle. `turnTargetMilliseconds 200000`.

### 3.6 Turn and score hooks (all Verity modes)
`turnCount 3`, `currentTurn = round`, `isOver = phase done`, `isTurnOpen = phase not intro
and not done`, `turnOutcome(w) = results[w].base` (0 for a wipe or an unplayed round).
autoAction(state, time) returns `{k:"w",t:time,g:state.humans[0]}` when `advanceTo` would change phase,
round, or end the game, and `null` otherwise (it never makes a player move).

### 3.7 Bots (js/games/verity-bots.js)
Inside room bot, one step per BOT_INSIDE_STEP, first rule that applies:
1. exit conditions met once its two needed shapes are collected (3.3 rules with the
   mode's extras): collect and leave (one step);
2. it holds a non-own shape x whose origin is not owner(x) (owner = the room whose key is
   x): send x to owner(x) ("gather");
3. it holds its own shape and there is another room o it has not given its shape to yet
   (lowest index first; each other room gets exactly one): send it to o ("give"; remember o);
4. otherwise wait.
This is the community "doubles" method. Tests prove that for all 36 deals three bots
finish, and that a human who plays doubles in any room finishes with two bots.
Outside bot dissector: follows the BFS plan from the current statues, one half per step.
Ghost bots: 3.4. Bots never act while their guardian is dead.

### 3.8 The view (js/games/verity-view.js) — the only thing a screen draws
`viewFor(state, guardian, time)` advances to `time` and returns plain JSON (under 8 KB)
holding ONLY what that guardian may see:
```
{ v: 1, mode, you, t, round, rounds: 3, phase, outcome: null|"won"|"wipe",
  timer: null | { endsAt, kind: "imminent"|"revive" },
  role: "outside"|"inside"|"survivor"|"dead"|"carrier"|"waiting",
  guardians: [{ name, shell: {name, icon}, helmet: {name, icon}, colour, isHuman, isAlive, isYou }],
  callouts: [{ from, kind: "key"|"ghost", shapes?: "CST", h?, p?, at }],   // last 20
  inside: null | { room, statues: [{ shape, isYou, isCleared }], holdings: ["C","T"],
           hand: null|"C"|"CT", received: ["S"], canTake: [bool], canSend: [bool,bool,bool],
           canExit, exitBlock: null|code, isExited, teammates: [{ room, isExited }] },
  outside: null | { statues: [{ solid, target?, stagedShape: null|"C" }], key: null|"CST",
           knights: [{ shape, isAlive }], ogre: { isUp, hitsLeft }, floor: [{ n, shape }],
           hand: null|"C"|"CS", canKill: [bool], canPick: [bool per floor item], canDissect: [bool],
           canDump, swaps },
  ghosts: null | { pedestals: [{ statue: null|guardian }], lying: [guardian],
           carrying: null|guardian, canCarry: [guardian], canDeposit: [bool x6],
           sees: null|{ h, p }, hasCalled },
  hint: null | "gatherToOwner"|"giveOwn"|"collect"|"leave"|"waitTeam"|"findKnight"|...,
  result: null | { score, rounds: [{ outcome, base }] } }
```
`inside.statues[i].isCleared` = the room has received key[i] (shape fades in your room).
C exports `HINT_CODES` and `EXIT_BLOCK_CODES` (arrays of every code a view can hold);
D writes one friendly line for each and a plain fallback for an unknown code, so C may
add codes later without breaking the screen.
`outside.key` is null until a key callout exists. A view never contains the seed,
pedestalOf, the who-sees-whom map, the deals, other rooms' holdings or hands, or a dead
guardian's statue for a living viewer. test-verity.mjs proves each of these.

### 3.9 Exports (js/games/verity.js)
default `verityDissect` (id "verity"), named `verityInside`, `verityGhosts`, `verityFull`;
`advanceTo`, `autoAction`, `viewFor`, `describeAction`, `checkStampedLog(traceResult)`,
`SHAPES`, `SOLID_NAMES`, `SHAPE_NAMES`, `HINT_CODES`, `EXIT_BLOCK_CODES`, the constants,
and `soloRoleOf(state, round)` -> "inside"|"outside"|"survivor"|"dead" (so tests and F's
browser run can pick seeds that give each solo role). Each of the four definitions also
has `coop: { maxPlayers, guardianCount: 6, contextFor(names) -> context, viewFor,
leaveAction(guardian) -> {k:"bot",h} }` with maxPlayers 3 (Dissect, Inside, Full) or 6
(Ghosts). `contextFor(names)` returns `{ h: names.length, n: names }` (keys documented);
setup reads `context.h` (default 1) and `context.n` (default none: guardian 0 is "You").
A ranked run is always solo: the server's stored context is `{}`.

---

## 4. Server re-judging

`judge()` (api/_lib/verify.js) already replays the log strictly through `validAction`, so
every rule above (windows, exit rule, deposits, timers) is checked on the server.
Bots and timers are pure functions of seed + log, so the server sees the same game.
Two extra per-game checks, each in its own file, called by F's two-line hook at the
end of `judge` (after `checkTurnDeadlines`):
- `api/_lib/verify-oracles.js`: `export function checkOraclesRun(gameDefinition, traceResult)`.
  Does nothing unless the id is `"oracles"` or `"oracles-practice"`. Calls
  `checkStampedLog` from js/games/oracles.js and throws
  `new HttpError(409, problem.code, problem.message)` for a problem.
- `api/_lib/verify-verity.js`: `export function checkVerityRun(gameDefinition, traceResult)`,
  the same for ids starting `verity`.
`checkStampedLog(traceResult)` (pure, in each game module) walks `traceResult.frames`;
for every move frame (kind "a") with entry `[time, "a", action]`:
- `stamp`: refuse unless `time - 1000 <= action.t <= time` (the stamp is read just
  before the session records the entry, so it is never later);
- `too_fast`: the gap on the stamps is already enforced by `validAction` (1.1), and the
  strict replay refuses a log that breaks it (400 bad_action). This check holds the LOG
  times too, so stamps cannot be spread out while the moves came in together: refuse when
  two Oracles `s` moves have entry times less than 40 ms apart (half the 80 ms gap), or two
  Verity moves by the same `g`, other than `w`, less than 30 ms apart (half of 60). An
  honest client stamps and records in the same task, so its entry gaps track its stamp
  gaps to within a few ms.
- Verity only: `coop`: refuse a judged run whose first state has more than one human
  (`frames[0].state.humans.length > 1`) or that holds any `bot` action.
Messages are friendly ("That game's clock doesn't add up.").

---

## 5. Assets

Source: assets-inbox/sourced (see MAPPING.md). Copy, never hotlink our own files.
Images webp, audio mp3 mono; keep each file under 120 KB (downscale with PIL/ffmpeg).

Oracles (B): `sounds/oracles/oracle-L1.mp3 ... oracle-R3.mp3` (the 7 real tones,
as is), `sounds/oracles/song.mp3` (oracle-song-reference, for the "Listen" demo on the
start page), `sounds/oracles/negation.mp3` (stand-in: alternates/vog-gorgon-alert.mp3),
`sounds/oracles/shatter.mp3` (stand-in: a 0.4 s glassy burst made with ffmpeg),
`sounds/oracles/clear.mp3` (stand-in: copy of sounds/destinillion/correct.mp3),
`sounds/oracles/CREDITS.md` ("Oracle tones: Bungie, Destiny 2 (Vault of Glass). Cut via
AtheonTrainer (f26) and Egg's Oracle Trainer." plus which files are stand-ins and the
clip the owner can record, from MAPPING section 3). `images/oracles/vog-bg.webp`,
`vog-bg-640.webp`, `vog-glyph.webp`, `oracle.webp` (reference / still view).
Verity (D): `images/verity/se-bg.webp`, `se-bg-640.webp`, `verity-statues-1280.webp`
(room backdrop and statue reference; recompress under 120 KB), `se-glyph.webp`,
`images/verity/shapes/<circle|square|triangle|sphere|cube|pyramid|cylinder|cone|prism>.webp`
renamed from the ChiriVulpes fan icons (check each by eye; MAPPING: orbicular circle,
quadrate square, trigon triangle, spheric, cuboid, pyramidic, cylindric, conoid,
trilateral = prism), credited in rulesHtml and `images/verity/CREDITS.md`.
Sounds (no Verity originals exist yet; stand-ins at final paths, listed in
`sounds/verity/CREDITS.md` with the clip to record): `take.mp3`, `send.mp3`,
`dissect.mp3`, `swap.mp3`, `wrong.mp3`, `wipe.mp3`, `revive.mp3`, `tick.mp3`, `leave.mp3`
(copies of sounds/destinillion/* or short ffmpeg tones).
Ghost shells and helmets: hotlinked bungie.net icons from `LOOKS` (C), drawn as HTML
`<img>` (onerror: the guardian's colour and initial). Gallery art (F):
`images/games/oracles.webp`, `images/games/verity.webp`, 960x540, a screenshot of our
game screen (which has the Bungie backdrop), under 60 KB.

Sound player: B extends js/sound.js `createSoundPlayer(options)` with an optional
`levels` map (name -> 0..1); without it the player keeps today's `SOUND_LEVELS`. B keeps
scripts/test-sound.mjs passing and adds a case for `levels`. D uses the same option.
Sound is optional everywhere: every tone and event also shows on screen.

---

## 6. Screens and Three.js scenes

Common pattern (copy from js/play/destinillion-journey.js):
- `canUseWebGl2()`; `const THREE = await import("/vendor/three/three.journey.r187.min.js")`
  inside try/catch; any failure -> the still (DOM/CSS) view with the same API.
- Call `warmDestinillionAssets(["/vendor/three/three.journey.r187.min.js"])` from
  js/offline-warm.js when the game screen opens, so it is kept for offline (the JOURNEY
  cache keeps it across versions).
- Canvas `aria-hidden="true"`, transparent, over a CSS backdrop image; sized by a
  ResizeObserver, devicePixelRatio capped at 2. `webglcontextlost`: pause, and if the
  context is not back in 3 s, swap to the still view. `dispose()` frees geometries,
  materials, textures, renderer, listeners, timers; safe twice.
- Reduced motion (the setting, `prefers-reduced-motion`, or `html[data-motion="off"]`,
  live): no camera moves or swoops, no flying shapes; changes are instant or a 150 ms
  fade. Nothing flashes faster than twice a second; flashes are a brightness ramp.
- Every action has a DOM button in the play module's control panel, keyboard reachable,
  with text a screen reader can use. The 3D view is only an extra way to click.
  Status lines use `aria-live="polite"`. Stable test hooks (F's e2e depends on them):
  buttons carry `data-act="<k>"` and, when indexed, `data-n="<index>"`; Oracles spot
  buttons `data-spot="L1"`; the live status `[data-status]`; the timer `[data-timer]`.
  Verity also: each outside statue `data-statue="<i>" data-solid="CT"` (and
  `data-target` once the key is known), the known key `[data-key]` ("CST"), each inside
  holding `data-holding="<n>" data-shape="C"`, the hand `[data-hand]`, a dead player's
  sight `[data-sees]` with `data-h` and `data-p`, and the solo role `[data-role]`
  (the view's `role`). Use the same names in the still (no WebGL) view.

### 6.1 Oracles ring (B): js/play/oracles-scene.js
`createOracleScene(container, { reducedMotion, onPick(spotIndex) })` -> Promise of
`{ setWave(spots), flash(spotIndex), showActive(spotIndices), shatter(spotIndex),
fail(), clear(), setReducedMotion(flag), resize(), pause(), resume(), dispose(), isWebGl() }`.
Layout (world units, camera at (0, 3.4, 9.5) looking at (0, 0.8, -1.5)):
L1 (-3.2,0,1.6) L2 (-3.7,0,-1.4) L3 (-3.1,0,-4.4) M (0,0,2.3) R1 (3.2,0,1.6) R2 (3.7,0,-1.4)
R3 (3.1,0,-4.4). Each oracle: emissive icosahedron core, two thin tilted torus rings,
an additive halo sprite (CanvasTexture radial gradient), a dark plinth with its label.
Idle: dim. flash: 120 ms rise, hold, 400 ms fall; halo grows. Active: all wave oracles lit
(slow pulse; steady with reduced motion). shatter: core hides, 10 shards fly out 450 ms
(fade with reduced motion). fail: one red wash, then dim. Picking: Raycaster on
pointerdown against enlarged invisible hit spheres. Backdrop: vog-bg.webp under a dark
gradient. Still view: seven CSS orbs in the same layout, same API.

### 6.2 Oracles screen (B): js/play/oracles.js
Exports `rulesHtml`, `play`, `mountIntro` (sound toggle like Destinillion, and a "Listen
to the song" button that plays song.mp3), `summaryHtml` (waves cleared, marks, best
shot speed). play(): top bar (Wave n of 5, Marks in practice, timer bar with "8 s left"
text in `[data-timer]`), the scene, the control panel: seven spot buttons laid out like
the ring (left column L3/L2/L1 top to bottom, M centre front, right column), keys 1-7,
a Start button (`data-act="go"`) for the first wave, Give up (`data-act="q"`) in practice.
Preview: the module follows `previewSchedule(state)` with timers: at each flash it calls
`scene.flash`, plays the tone, lights the matching button and writes the spot name into
`[data-status]` ("L2"). Spot buttons are disabled until active. A 200 ms loop calls
`autoAction`. On over: `over()`, then a "See your score" button calls `done()`.
Party race needs nothing extra. Styles: css/oracles.css (prefix `.or-`).

### 6.3 Verity screens (D): js/play/verity.js and scenes
- `js/play/verity-scene-common.js`: Three loader, still-view base, shape meshes:
  2D shapes as thin glowing extrusions; solids: SphereGeometry, BoxGeometry,
  TetrahedronGeometry (pyramid), CylinderGeometry, ConeGeometry, CylinderGeometry with 3
  radial segments (prism); a stylised stone statue (primitives) holding a shape at chest
  height, after verity-statues-1280.webp; knight and ogre figures (dark, simple).
- `js/play/verity-scene-inside.js` `createInsideScene(container, options)`: one room. Back
  wall shows the room's holdings as shadow shapes (cross-fade once a second; reduced
  motion: side by side); three small statues L/M/R holding the key shapes (yours lit and
  labelled "You"; cleared ones fade); two knights holding the shapes you can take; the
  shape in hand floats bottom centre (2D, or the fused solid); send = shape flies to the
  statue; leave = the glass wall breaks (fade with reduced motion).
- `js/play/verity-scene-hall.js` `createHallScene(container, options)`: the outside hall:
  three big statues with their solids (staged half glows), three knights with their shape
  above them, the ogre with hit pips, floor pickups, the hand; at the front six pedestals
  (1-6) with the statues this view may see and the Ghosts lying in the hall. Bungie
  shell/helmet icons go in HTML overlays placed with `projectToScreen` (no CORS textures).
- Both scenes: `{ update(view), setReducedMotion(flag), resize(), pause(), resume(),
  dispose(), isWebGl() }`, `options = { reducedMotion, onPick({ act, n }) }`.
- `js/play/verity.js`: `rulesHtml` (all four modes, the owner's exit rule in plain words,
  credits), `mountIntro` (sound toggle), `play`, `summaryHtml`. play() draws ONLY from
  views. Source of views: solo or co-op host: `viewFor(session.state, myGuardian,
  session.elapsed())` every 200 ms and after every change; co-op guest:
  `run.coop.onView`. Actions go through one `submit(action)`: guest ->
  `run.coop.sendIntent(action)`; otherwise
  `session.act({ ...action, t: session.elapsed(), g: myGuardian })` where myGuardian is
  0 solo and `run.coop.guardian` for the host. The 200 ms loop also acts
  `autoAction(...)` (solo and host only). Screen picks the inside scene when
  `view.inside` is set and the hall scene otherwise. The control panel has a button for
  every possible action in the view (take/send/drop/exit, kill/ogre/pick/dissect/dump,
  carry/deposit, key callout with three shape pickers, ghost callout with guardian and
  pedestal pickers), the roster card (name, shell, helmet), the callouts bar (newest
  first, "Bram is on 5", "Inside says C S T"), the timer and a friendly hint for
  `view.hint`/`exitBlock`. Styles: css/verity.css (prefix `.vy-`).

---

## 7. Party: race and co-op (builder E)

What exists: the party is peer to peer (js/party.js over js/engine/p2p.js, TURN creds
from api/turn.js); the host is authoritative; nothing about a party is stored in the
database. Race works today for any game with a play module: every device runs its own
session on the same seed; standings are `progress`/`standings` messages. Oracles and
Verity get race for free. Nothing about co-op needs the database: no migration 013.

### 7.1 Co-op design: host-authoritative, views pushed per player
- Only the host runs a GameSession. The host keeps the real seed; guests never get it.
  Each guest receives only the views for its own guardian, so a player only ever
  receives what their role may see.
- Lobby (party.js): when the chosen game has `definition.coop`, a "Play style" radio
  appears: "Race: same puzzle, fastest wins" / "Co-op: one team, one puzzle". Co-op with
  more players than `coop.maxPlayers` keeps Start disabled with a note ("Co-op Inside
  takes up to 3 players."). Remember the choice in localStorage
  `destinycorridors.party.style`.
- Start (co-op): the host makes the real seed and a decoy `tag = newSeed(code)`; no
  `partyContext` fetch (the games are context-free). It sets `lobby.seed = tag` (the
  lobby message broadcasts `lobby.seed` to every guest, and `partyState().seed` reads it,
  so the real seed must never be stored there), then sends `{ type: "start", game,
  seed: tag, context: {}, coop: 1 }` (new key `coop`; older builds ignore it and lack the
  game anyway; the guest's onGuestMessage reads `message.coop === 1`). Both sides'
  `emitStart` detail gets `seed: tag` and `coop: true`; the host's also `realSeed`, so
  party-play's `current.seed` is the tag on every device. Guardians: index in the host's
  start roster `hostPlayers()` (host 0, then seats in join order); the host builds the
  pid -> guardian map, and a guest learns its own guardian from the first view's `you`
  (a guest's `lobby.players` can lag a roster change, so it is not used for this). The
  host creates its session with the real seed and `context =
  definition.coop.contextFor(rosterNames)`.
- New export in party.js: `sendToPlayer(pid, message)` (host only; `host.send(message,
  seat.linkId)` inside the "game" envelope; same cleanData limits).
- Messages (inside `data`, all carry `tag` as `seed` so party-play's seed guard works):
  guest -> host `{ kind: "intent", seed: tag, action }` (action without t or g);
  host -> one guest `{ kind: "view", seed: tag, seq, view }`;
  host -> all `{ kind: "clock", seed: tag, t }` every 2 s;
  host -> all `{ kind: "coop-over", seed: tag, result }` once over.
- Host intent handling: drop unless `from` maps to a human guardian; `cleanIntent`
  (plain object, JSON <= 300 chars, `k` a short string, numbers integers, strips `t`
  and `g`); then `session.act({ ...action, t: session.elapsed(), g: guardianOf(from) })`.
  An invalid move is silently ignored (the next view shows the truth).
- Host view loop every 250 ms and after every session change: for each guest
  guardian, `view = definition.coop.viewFor(session.state, guardian, session.elapsed())`;
  send when its JSON (without `t`) differs from the last one sent to that guest.
- Guest: no session. `run.coop.onView(handler)`; local display time = `view.t` +
  time since it arrived (re-synced by `clock`). Guests send no `progress` messages.
- Over, co-op: the host sends `coop-over` with `result = { score, breakdown }`, where
  breakdown is the host's `session.localResult()` (3 turns, small). On a guest, play()
  calls `over()` when its view's phase is "done" and `done()` from its "See your score"
  button, as in solo; host.js's guest path makes `over()` a no-op and `done()` wait for
  `coop-over`, then draws the party score page from that result with Watch the replay,
  Share the replay and Copy seed left out (a guest has no seed and no log).
- A guest drops: party.js has no public "left" event, so the co-op host checks
  `partyState().players` on every tick (and E may add a small `onPartyRoster(handler)`
  export); a human guardian whose pid is gone gets `definition.coop.leaveAction(guardian)`
  (a bot takes the role) and a toast. The host leaves: guests see the existing "party
  ended" flow.
- Standings in co-op: one team row "Team" with rounds done and the team score, drawn
  by party-play.js for `coop` games. Race standings stay as they are.

### 7.2 Files and interfaces E provides
- `js/play/coop-core.js` (pure, testable in node): `guardianOrder(players)` -> pids,
  `cleanIntent(value)` -> action|null, `stampIntent(action, guardian, time)`,
  `viewKey(view)` (JSON without t), `createCoopHost({ definition, session, players, me,
  sendToPlayer, broadcast, now })` -> `{ onMessage(from, data), tick(), playerLeft(pid),
  destroy() }`, `createCoopGuest({ tag, sendToHost })` -> `{ onMessage(data),
  sendIntent(action), onView(handler), latestView(), destroy() }`.
- host.js `mountPartyGame(element, gameDefinition, { seed, context, top, onProgress,
  standingsHtml, onLobby, coop })`; with `coop` the run gets
  `run.coop = { isHost, guardian, sendIntent, onView }` (guest: `run.session` is null,
  `run.seed` is the tag, `guardian` is null until the first view, the host's finish
  flow is skipped and the score page uses `coop-over`'s result, see 7.1). showResults
  gets an option to hide the replay and seed buttons for this. E also adds the
  PLAY_MODULES entries (section 9).
- party-play.js routes `intent`/`view`/`clock`/`coop-over` to the co-op controller and
  draws the team row.

---

## 8. Callouts bar, roles and bots summary (what a tester checks)
| mode | solo role | co-op humans | bots |
|---|---|---|---|
| Oracles | shooter | race only | none |
| Dissect | the whole outside team | 1-3 outside, shared buffer | inside team (calls the key) |
| Inside | one room, random each round | 1-3 rooms | the other rooms |
| Ghosts | coin each round: survivor or one of the 5 dead | 1-6 guardians | the rest |
| Full | coin each cycle: inside (random room) or outside dissector | 1-3 inside | the rest, incl. outside |

---

## 9. File ownership (no file has two owners)

(A) oracles-logic: `main-site/js/games/oracles.js`, `main-site/api/_lib/verify-oracles.js`,
`scripts/test-oracles.mjs`.
(B) oracles-play: `main-site/js/play/oracles.js`, `main-site/js/play/oracles-scene.js`,
`main-site/css/oracles.css`, `main-site/sounds/oracles/*`, `main-site/images/oracles/*`,
`main-site/js/sound.js` (the `levels` option only), `scripts/test-sound.mjs`.
(C) verity-logic: `main-site/js/games/verity.js`, `main-site/js/games/verity-shapes.js`,
`verity-looks.js`, `verity-bots.js`, `verity-view.js` (more `verity-*.js` helpers allowed),
`main-site/api/_lib/verify-verity.js`, `scripts/test-verity.mjs`.
(D) verity-play: `main-site/js/play/verity.js`, `main-site/js/play/verity-scene-common.js`,
`verity-scene-inside.js`, `verity-scene-hall.js` (more `verity-scene-*.js` allowed),
`main-site/css/verity.css`, `main-site/sounds/verity/*`, `main-site/images/verity/*`.
(E) coop-party: `main-site/js/party.js`, `main-site/js/play/party-play.js`,
`main-site/js/play/host.js` (co-op paths AND these PLAY_MODULES entries: oracles,
oracles-practice -> ./oracles.js; verity, verity-inside, verity-ghosts, verity-full ->
./verity.js), `main-site/js/play/coop-core.js`, `main-site/css/party.css`,
`scripts/test-coop.mjs`. No migration.
(F) integrator (starts when A-E report): `main-site/js/games/index.js` (import and add
to GAMES after destinillionUnlimited: oracles, oraclesPractice, verityDissect,
verityInside, verityGhosts, verityFull), `main-site/api/_lib/verify.js` (two imports and
two calls at the end of judge, after `checkTurnDeadlines`, before the return), `main-site/js/games.js` (only if the gallery needs it),
`main-site/images/games/oracles.webp`, `verity.webp`, `main-site/index.html` (links for
css/oracles.css and css/verity.css), `main-site/sw.js` (VERSION +1 from whatever main has
at merge time: the worktree has v50 but origin/main is already v51 (6736d86), so this is
v52 or later, never v51; PRECACHE, each file by its exact name: /css/oracles.css,
/css/verity.css, /js/games/oracles.js, every /js/games/verity*.js, /js/play/oracles*.js,
/js/play/verity*.js, /js/play/coop-core.js, /images/games/oracles.webp,
/images/games/verity.webp, every /sounds/oracles/*.mp3 and /sounds/verity/*.mp3, the
nine /images/verity/shapes/*.webp, /images/oracles/vog-bg-640.webp,
/images/verity/se-bg-640.webp and any other image a screen draws on first open; the
larger backdrops are cached on first use by staticAsset; Three.js stays in JOURNEY via
warmDestinillionAssets), `main-site/README.md` (sections "Oracles", "Verity", "Co-op party
games"; update "Adding a game" for stamped actions), `scripts/test-engine.mjs` (registry
checks only), `scripts/README.md`, end-to-end scripts in F's scratch folder.

Nobody else edits: js/engine/*, api/game/*, js/leaderboard.js, js/settings.js, migrations.
If a builder finds it truly needs a change in a file it does not own, it stops and puts
the exact diff in its report for the lead.

---

## 10. Interfaces at a glance (what each builder may rely on before it exists)

From A (js/games/oracles.js): `default oracles`, `oraclesPractice`, `SPOTS`, `SPOT_NAMES`,
`WAVE_SIZES`, the timing constants, `previewSchedule(state)`, `liveSpots(state)`,
`oracleStatus(state, time)`, `autoAction(state, time)`, `describeAction(action)`,
`checkStampedLog(traceResult)`. From A (verify-oracles.js): `checkOraclesRun(definition, traceResult)`.
From B (js/sound.js): `createSoundPlayer({ baseUrl, levels, enabled, volume })` with the
existing `play(name)`, `setEnabled`, `setVolume`, `preload`, `dispose` methods unchanged.
From C (js/games/verity.js): the four definitions, `advanceTo`, `autoAction`, `viewFor`,
`describeAction`, `checkStampedLog`, `soloRoleOf`, `SHAPES`, `SHAPE_NAMES`, `SOLID_NAMES`,
`HINT_CODES`, `EXIT_BLOCK_CODES`, constants; from verity-shapes.js `solidOf`, `needOf`,
`minimumSwaps`, `dissectPlan`;
`definition.coop = { maxPlayers, guardianCount, contextFor, viewFor, leaveAction }`;
the View shape of 3.8 (D and E code against it; C may add fields, never rename).
From C (verify-verity.js): `checkVerityRun(definition, traceResult)`.
From D: nothing exported beyond the play module contract (host.js).
From E: `run.coop = { isHost, guardian, sendIntent(action), onView(handler) -> stop }`
(absent in solo and race; on a guest `run.session` is null and `guardian` comes from the
first view), `sendToPlayer(pid, message)` in party.js, coop-core exports of 7.2. For D's
offline development, a fake `run.coop` is fine.
Engine contract (unchanged): `run.session` (GameSession), `run.definition`, `run.party`,
`play(element, run, { over, done, leave })` -> `{ destroy }`.

---

## 11. Tests

Unit tests (node, no browser; each prints one line per check and exits non-zero on
failure; run `node scripts/test-engine.mjs` too before reporting):
- A `scripts/test-oracles.mjs`: same seed same waves; sizes 3-7, distinct spots; preview
  offsets; shots at exactly WINDOW valid, WINDOW+1 not; `x` refused early; wrong order
  ends ranked and replays the SAME order in practice; `go` waits; `r` too early refused;
  full ranked run through GameSession with a manual clock scored by `evaluate` and
  accepted by `judge` (elapsed = endTime + 500); `checkOraclesRun` refuses a moved stamp
  (409 stamp); shots stamped 50 ms apart are refused by validAction (judge: 400
  bad_action), and a forged log with stamps 80 ms apart but entry times 10 ms apart gets
  409 too_fast; ranked fail on wave 3 scores less
  than a clear; practice is unranked and has no board.
- C `scripts/test-verity.mjs`: 36 legal inside deals and 36 outside starts; BFS par
  distribution {2: 30, 3: 6}; dissect: same-statue second half refused, fuse, dump, swap
  examples A, B, C from verity-outside.md, floor ids stay put when another item is
  picked; inside: owner's exit rule (received both AND collected both), `needClear`
  (a room holding a third shape cannot leave), greedy trap refused, all 36 deals solved by 3 bots and by a scripted
  doubles player in each room with 2 bots, the 6-send rotation also exits; ghosts: one
  cycle, nobody sees their own statue, right deposit revives, wrong deposit wipes, timer
  wipes, a dead human's missing call stalls the round; Full: Event A on the 6th send,
  exit refused before it and before the outside statue matches, Event B after all
  exits, a complete 3-cycle run; privacy: for every role in every mode, `viewFor` JSON
  holds no hidden field (3.8 list) and no statue a viewer may not see; a "views only"
  autoplayer that reads only `viewFor` output wins every mode (proves the views carry
  enough); determinism; `judge` accepts a solo run of each mode; a same-guardian move
  30 ms after the last is refused by validAction; `checkVerityRun` refuses moved stamps,
  forged logs whose stamps are 60 ms apart but entry times 10 ms apart (409 too_fast),
  more than one human, and `bot` actions.
- B: test-sound.mjs (levels option). D: none in node; both do a Playwright smoke run on
  their ports with a copy of the harness (below, `ROOT` set to the worktree's main-site),
  including WebGL off (`--disable-webgl`) and reduced motion (`reducedMotion: "reduce"`).
  The games are not registered until F's step, so /games/oracles does not exist yet:
  serve a scratch smoke page with Playwright's `page.route("**/__smoke.html", ...)` whose
  module script imports the real play module and game module from the server, builds
  `seed = newSeed(definition.code)` (already parsed: `{ text, code, number }`) and
  `run = { definition, seed, context: {}, session: new GameSession(definition, seed, {}),
  party: false, custom: true, ticket: null }`, and calls
  `play(element, run, { over, done, leave })`. Until A or C has reported, B or D may route
  the game module to a stub kept in its scratch folder; the last smoke run uses the real one.
- E `scripts/test-coop.mjs`: guardian order; cleanIntent refuses big, nested or odd
  values and strips t/g; every coop-core check first runs against a tiny fake co-op
  game defined in the test (two roles, hidden numbers), so E is not blocked on C; then
  a host with 2 and with 6 fake guests over fake transports
  plays a Verity Inside and a Ghosts round to the end through intents only (these import
  C's verity.js; if C has not reported when E finishes, E says so and F runs them); each guest
  gets only views for its own guardian (no other guardian's hidden fields ever sent);
  a guest that leaves is replaced by a bot and the round still ends; seeds never appear
  in any guest message; race messages still work unchanged.

Integrator browser run (F, ports 4681-4683):
- Harness: copy /tmp/claude-0/s/883262768916/scratchpad/wording/harness/ to
  /tmp/claude-0/s/883262768916/scratchpad/raidbuild/F/harness/ and change `ROOT` in
  app-server.mjs to /home/user/raid-games-wt/main-site. Use a database built from
  migrations 001-012 (see its setup-db.sh). Postgres: user pgtest, port 55432.
- Solo, to the end, through the DOM control panel only (data-act hooks): Oracles Ranked
  (read each flash from `[data-status]`, shoot in order; then a deliberate mistake run),
  Oracles Practice (one fail, replay, finish), Verity Dissect (read statues and key from
  the panel, solve with the solver imported from verity-shapes.js in node), Inside,
  Ghosts (both roles: find seeds with `soloRoleOf` in node and paste them; a pasted seed
  is unranked, so check Add to leaderboard on a normal server-issued Ghosts run), Full.
  Each: score page shows, Add to leaderboard works for ranked ones, Watch the replay opens.
  Repeat one Oracles and one Verity run with WebGL disabled and with reduced motion.
- Party race: two browser contexts, host + guest, Oracles Ranked: both finish, standings
  show two rows.
- Co-op: two browser contexts, Verity Inside co-op: each sees its own room only, both
  leave, team row shows; then Ghosts co-op with 2 humans + 4 bots to the end.
- Offline: after one visit, reload with the network off; both games start (unranked
  note) and the 3D scene loads from cache.
- Run every scripts/test-*.mjs that does not need secrets, and `node --check` on every
  new file.
