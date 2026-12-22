# Verity (Salvation's Edge, encounter 4): the outside "Dissection" job

Research notes for an original practice mini-game. This covers the logic only. Use our own abstract art and names, not Bungie assets.

Confidence tags used below:
- **[C]** confirmed by 2 or more independent sources
- **[S]** stated by a single source
- **[D]** derived by me, checked with a brute-force solver (`/tmp/claude-0/s/883262768916/scratchpad/verity_sim/bfs.py`)
- **[?]** unconfirmed or disputed

---

## 1. Encounter context (only what the outside game needs)

- The six players split at random into 3 **inside** (solo-room) players and 3 **outside** players. [C] (Destinypedia, Total Apex, Traveler's Chosen)
  - Destinypedia says standing on the glass-wall side before the split tends to decide who goes inside. [S]
- There are 3 statues at the front of the outside room, one per inside player, in the order **Left, Middle, Right (L/M/R)**. [C]
- Each outside statue holds a **3D object**. Each inside statue holds a **2D shape**. [C]
- The inside team calls out its three statue shapes from left to right, for example "C S T" or "Circle Triangle Square". [C] (LFCarry, saffronrust, GameRant, Traveler's Chosen)
  - The callout is always one of each shape, so it is a permutation of C, S and T. [C/D]
    - Every worked example in every source is a permutation.
    - The reddit "dunk the callout left to right" shortcut only makes sense if it is.
    - The target set must also contain exactly two of each 2D shape (see section 4), which forces it.
- The encounter starts by interacting with the glowing statues. That starts a **3:30 wipe timer called "Imminent End"**. [C] (Destinypedia, Total Apex, Yardbarker)
  - The timer stops or vanishes once all the inside players have escaped. [C] (Destinypedia, Traveler's Chosen)
- Inside players cannot escape through the glass wall until the outside statues are correct. [C] (Total Apex, Yardbarker, Traveler's Chosen)
- There are 3 full rotations, and then the encounter ends. [C]

## 2. The shapes

**2D shapes (tokens):** Circle **C**, Square **S**, Triangle **T**.

**3D objects** are an unordered pair of 2D shapes, which gives six objects. [C]

| Pair | 3D name | Kind |
|---|---|---|
| C + C | Sphere | pure (doubled) |
| S + S | Cube | pure |
| T + T | Pyramid (tetrahedron) | pure |
| C + S | Cylinder | mixed |
| C + T | Cone | mixed |
| S + T | Prism (triangular prism) | mixed |

The naming is disputed [?]:
- GameRant, LFCarry, TheGamer and saffronrust say Pyramid = T+T and Prism = S+T.
- PCGamesN and GuardianSherpa call T+T a "D4" and call S+T a "pyramid" (thinking of a square-based pyramid).
- The community and the in-game convention is **T+T = Pyramid, S+T = Prism**.

For our game, always show the two component icons on the object, so that the names never matter.

## 3. Target rule (normal mode)

For each position i (L/M/R), the outside statue must become **the mixed object made of the two 2D shapes that are NOT the inside statue's shape at the same position**. [C] (LFCarry, saffronrust, PCGamesN, Shacknews, GameRant, Traveler's Chosen, Yardbarker)

| Inside shape at that position | Outside target |
|---|---|
| Circle | Prism (S+T) |
| Square | Cone (C+T) |
| Triangle | Cylinder (C+S) |

Equivalently, the target must not contain the inside shape and must not be a pure (doubled) object.

**Example:** the callout "C S T" gives the targets L = Prism, M = Cone, R = Cylinder.

Because the callout is a permutation, the solved state always holds exactly two C, two S and two T across the 3 statues. [D]

## 4. Starting state

- The sources don't say exactly how the start is generated. [?]
  - The jigzahoy verity-solver lets you pick any of the 6 objects for each outside statue.
- Swaps never change how many of each 2D shape exist (section 5). The target always has two of each. So **any solvable start must contain exactly two C, two S and two T across the 3 statues.** [D]
  - Every example start in the guides follows this. Examples: cone/cube/cone; cone/prism/cylinder; sphere/cube/pyramid.
  - We should generate only such starts.
- There are **21** distinct starting layouts with two of each (L/M/R ordered). [D]
- Is a start ever already solved? I found no source on this. [?]
  - In combinatorial terms, 1 of the 21 layouts is already solved for any given callout.
  - Recommendation: the generator rejects 0-swap starts, and optionally 1-swap starts on harder difficulties.
- Do outside statues re-randomize each rotation? TheGamer's Varied Geometry note says "if round two starts with simple shapes" it takes 3 swaps. That implies each round has a fresh, random start that can include pure objects. [S/?]
  - It does not carry over the last round's solution.

## 5. Getting a shape and dissecting (the legal move)

### 5.1 Source of 2D shapes (outside)

- Outside players kill **Hive Knights** in the outside room, and a killed knight drops a 2D shape that a player picks up. [C] (PCGamesN, Shacknews, Charlie Intel, GuardianSherpa, Yardbarker, Total Apex)
- Yardbarker and Total Apex say the outside room has **three** Hive Knights. [S, same author family]
  - PCGamesN says killing all three spawns an **Unstoppable Ogre**, and killing the Ogre spawns three new Knights.
  - Destinypedia says the outside team "has access to all shapes" but must fight Unstoppable Ogres after each dissection.
  - Charlie Intel says you kill Unstoppable Ogres so that Knights spawn.
  - So: the knight waves are gated by Unstoppable Ogres. [C on the Ogre gating; exact cadence ?]
- The dropped shape is a visible pickup, so you can see what you are grabbing. [C]
  - The sources don't say whether each outside knight has a fixed shape (for example one C, one S and one T per wave) or a random one. "Access to all shapes" suggests every shape is available each wave. [?]
- Knights are named differently: "Splintered Curator" (the inside knights on Destinypedia), "Boomer Knights" (Charlie Intel) and "Taken Knights" (Destructoid, as quoted in search snippets). [?]
- Holding limit for outside players: no source states it. [?]
  - Inside, picking up two shapes merges them into a 3D "aura". [C]
  - Every outside example has the player holding one shape at a time.
  - **Game rule: hold one 2D shape at a time.**

### 5.2 Dissect = half of a swap

- At a statue, the prompt is **"Dissect"**. [C] (PCGamesN, GameRant)
- **Precondition:** you can dissect a statue only with a 2D shape that the statue's 3D object already contains. [C] (Total Apex, Yardbarker, saffronrust)
- **The first dissection** marks that component (shape x at statue A) for removal. **The second dissection** marks shape y at statue B. The two marked components then **swap**: A loses x and gains y, and B loses y and gains x. [C] (LFCarry, saffronrust, Shacknews, Yardbarker, Total Apex, PCGamesN, GuardianSherpa)
  - The shape you carried is used up by the dissection. [S, implied]
- Dissections pair up in the order they happen across the whole outside team: "two dissections in a row swap" (PCGamesN, GuardianSherpa).
  - Whether one player must do both halves is not stated. Most teams use one dedicated "dissector". [C on the dedicated role (LFCarry, Destinypedia); ? on whether it is required]
- Edge cases the sources don't cover [?]:
  - x = y. That would be a no-op swap.
  - A = B. A same-statue pair, which would be a no-op.
  - A time limit between the two halves.
  - Suggested game rules:
    - Allow x = y but have it waste a swap. Teaching point: a "dead swap".
    - Forbid A = B, or treat the second half as cancelling the first.
    - No timeout between halves.

**Worked move (saffronrust, Yardbarker):**
- Start: L = Cone (C+T) and M = Cube (S+S).
- Dissect T at L, then S at M.
- Result: L becomes C+S (Cylinder) and M becomes S+T (Prism).

## 6. Optimal solving

### 6.1 Formal model (enough to code)

- **State:** three unordered pairs `[ {a,b}, {c,d}, {e,f} ]` over {C,S,T}, with two of each symbol in total.
- **Move:** `swap(i, x, j, y)` where:
  - i ≠ j
  - x ∈ statue i and y ∈ statue j
  - x ≠ y (otherwise the move does nothing)
  - Effect: remove x from i, remove y from j, add y to i, add x to j.
  - The player performs this as 2 dissections: (i, x) and then (j, y).
- **Goal (normal):** statue k = {C,S,T} minus {callout[k]} for k = L, M, R.
- **Minimum swaps:** BFS over the 21 states is trivial.
  - A greedy rule also always matches BFS in my test [D]: pick the swap that most reduces the number of misplaced tokens.
  - A token is misplaced if it is in a statue's surplus compared with the target.

### 6.2 How many swaps (normal mode) [D]

Over all 6 callouts × 21 starts (126 cases):

| Min swaps | Cases |
|---|---|
| 0 | 6 |
| 1 | 54 |
| 2 | 60 |
| 3 | 6 |

- The maximum is **3 swaps (6 dissections)**.
- It happens only when **all three statues start pure AND each statue is the double of its own callout shape**. Example: callout C S T with start Sphere / Cube / Pyramid.
- If all three statues start pure in any other arrangement, it takes exactly 2 swaps.
- If any statue starts pure, the solve always takes at least 1 swap. One pure statue means 1 or 2 swaps.
- How this compares with the community "2-swap / 3-swap" talk (LFCarry, TheGamer): you need 3 swaps only for the all-pure, all-matching start. Two swaps is the common case.
- **Formula:** min swaps = (misplaced tokens) − (number of 2-for-1 swaps available).
  - A swap that sends x where it is needed and brings back y where it is needed fixes 2 tokens.
  - Any leftover 3-cycle of misplaced tokens costs 2 swaps.
  - Observed (misplaced, swaps) pairs: (2,1), (3,2), (4,2), (6,3).

### 6.3 Human-friendly strategy

1. Work out the targets from the callout. Each statue needs "the other two".
2. For each statue, list what it has in excess: a copy of its callout shape, or the duplicate half of a pure object. Also list what it lacks.
3. First, do swaps where both sides win. Find statues A and B where A has a spare x that B lacks and B has a spare y that A lacks, then dissect x at A and y at B.
4. Any remaining misplaced tokens form a 3-way cycle. Clear it with 2 swaps by swapping along the cycle.

The reddit shortcut (r/raidsecrets, "Dissecting in Verity trivialized", July 2024) works like this:
- Dissect the callout shapes in order left to right, each at its own statue: the callout's first shape at L, the second at M, the third at R.
- Then dissect once more on whichever statue is or was pure.
- The commenter admits there are 2 exceptions, which I could not read. It is a mnemonic, not a complete algorithm. [S/?]
- Use BFS for scoring the par.

### 6.4 Worked examples (produced by the solver, all optimal) [D]

**A. Callout C S T. Start: Cone / Cube / Cone. Targets: Prism / Cone / Cylinder. 2 swaps.**
1. Dissect C at L, then S at M. The statues become Prism / Cylinder / Cone.
2. Dissect S at M, then T at R. The statues become Prism / Cone / Cylinder. Solved.

**B. Callout T S C. Start: Cone / Prism / Cylinder. Targets: Cylinder / Cone / Prism. 2 swaps.**
1. Dissect C at L, then S at M. The statues become Prism / Cone / Cylinder.
2. Dissect T at L, then C at R. The statues become Cylinder / Cone / Prism. Solved.

**C. Callout C S T. Start: Sphere / Cube / Pyramid (the worst case). 3 swaps.**
1. Dissect C at L, then S at M. The statues become Cylinder / Cylinder / Pyramid.
2. Dissect C at L, then T at R. The statues become Prism / Cylinder / Cone.
3. Dissect S at M, then T at R. The statues become Prism / Cone / Cylinder. Solved.

**D. Callout S T C. Start: Sphere / Prism / Prism. Targets: Cone / Cylinder / Prism. 1 swap.**
1. Dissect C at L, then T at M. The statues become Cone / Cylinder / Prism. Solved.

**E. Callout C S T. Same start as D (Sphere / Prism / Prism). 2 swaps.**
1. Dissect C at L, then S at M. The statues become Cylinder / Cone / Prism.
2. Dissect C at L, then T at R. The statues become Prism / Cone / Cylinder. Solved.

## 7. Challenge: "Varied Geometry"

- This is Verity's rotating encounter challenge. It also exists on Master, as Sportskeeda's "Master ... fourth encounter challenge guide: Varied Geometry". [C]
- **Rule:** you can't reuse the same set of 3D solutions in back-to-back rounds. [C] (TheGamer, Laughica, search summaries of Sportskeeda)
  - The standard way to do it: rounds 1 and 3 are normal, and **round 2 uses only pure objects (Sphere, Cube, Pyramid)**. [C] (TheGamer, Laughica, YouTube clear note, jigzahoy solver)
  - Mixed objects may appear mid-solve, but nobody may leave holding one. [S] (TheGamer, Laughica)
- **Challenge target** (my formalisation [D]):
  - Each statue becomes a pure object that does not contain its callout shape.
  - The three statues are all different: one sphere, one cube and one pyramid.
  - That leaves exactly 2 valid assignments per callout, namely the two cyclic shifts.
- The jigzahoy solver's challenge mode uses **"shift right"**: callout C S T gives TT / CC / SS. [S] In other words, each statue takes the double of the callout shape one position to its left, wrapping around.
  - The other shift (SS / TT / CC) also satisfies the rule on paper. Which one the inside team uses depends on how they pass shapes, so the team must agree on it. [?]
  - TheGamer suggests a different rule of thumb: "the symbol that stays determines the shape". [S]
- **Swap counts** [D]:
  - If any valid assignment is accepted: 0–4 swaps. 4 swaps happens only when the start is all-pure and matches the callout (for example C S T with Sphere / Cube / Pyramid).
  - With the fixed shift-right assignment: distribution {0: 6, 1: 18, 2: 48, 3: 42, 4: 12} over 126 cases.
  - TheGamer's "usually two, three if round two starts with simple shapes" roughly matches, but understates the rare 4-swap case.
- **Challenge example, shift-right.** Callout C S T, start Prism / Cone / Cylinder, target Pyramid / Sphere / Cube.
  1. Dissect S at L, then T at M. The statues become Pyramid / Cylinder / Cylinder.
  2. Dissect S at M, then C at R. The statues become Pyramid / Sphere / Cube. Solved.
- Do not confuse this with "**Equal Distribution**", the other Verity challenge listed in search results: never deposit into the same statue twice in a row. It mainly concerns inside deposits. [S/?]

## 8. Master mode

- Master raises enemy level, adds Champions and adds modifiers. TimeSaver says the mechanics are identical. [S]
- No source I found describes a Verity-specific puzzle change on Master. [?]
- Destinypedia's trivia notes that some Barrier and Unstoppable enemy variants are absent in Master raid-wide. That conflicts with "adds Champions", and I left it unresolved. [?]
- For our game, "Master" can just be a stricter timer or a harder generator.

## 9. Failure and pressure conditions

- **Imminent End:** a 3:30 timer from the start of the encounter. When it expires, the whole team wipes. [C] (Destinypedia, Total Apex, Yardbarker; GameRant mentions a "Light Fading" timer after real deaths)
  - The timer is paused once all three inside players escape. [C]
- **Wrong final state:** the inside players can't exit, which eventually leads to the timer wipe. [C]
  - Charlie Intel says that if the statues are dissected wrongly, the inside knights won't drop the shapes the inside players need. In other words, the outside state feeds the inside room's shape drops. [S]
- **Witness "Catatonic Decimation":** the Witness freezes or "kills" the inside players. [C]
  - Several sources say this happens after about 6 inside deposits. [S×3, same family]
  - Destinypedia says it happens once an inside player has cleared their shape.
  - The outside team then carries each Ghost to the correct statue or pedestal to revive that player. Depositing at the wrong statue kills the depositor. [C] (Destinypedia, GameRant, PCGamesN)
- **After escape:** the reunited team kills adds and Unstoppable Ogres. Then five of six players are frozen, and the survivor revives the rest, reading the pedestals left to right, under a **1:00 timer**. [C]
- **"Dissection" buff:** no source names a buff by this name. The only named effects are Imminent End, Catatonic Decimation, the inside 3D "aura", and the Unstoppable champion modifier. [?]
- **Outside-specific fail state for a practice game (our own design):** exceed the time budget, or exceed par + N swaps.

## 10. Suggested practice-game spec (original design, abstract art)

- **Per round:**
  1. Random callout (a permutation of C, S, T).
  2. Random start from the 21 two-of-each layouts, excluding already-solved starts.
  3. Compute the par with BFS.
- **UI loop:**
  1. "Defeat" one of three token sources (abstract targets marked ●, ■, ▲) to pick up that token. Hold one at a time.
  2. Tap a statue that contains that token: that is the first half.
  3. Get a second token and tap a second statue: the second half, and the swap animates.
  4. After every swap, check whether the state is solved.
- **Optional pressure:** after every swap, a "heavy" source must be cleared (several taps or a hold) before new tokens appear. This mirrors the Unstoppable Ogre gating.
- **Rounds:** 3 rounds, with a timer per round (for example 3:30 total, to echo the 3:30 wipe timer).
  - Varied Geometry toggle: round 2 uses the pure-object target. Accept either cyclic shift, or fix shift-right.
- **Score:** time, plus a penalty of (swaps − par).
- **Party:**
  - Race: everyone gets the same seed, and the fastest correct solve wins.
  - Co-op: all players share one swap buffer, so dissections pair up in the global order, just like the raid.

---

## Fact-check (independent pass, 2026-12-21)

Sources used for this pass. I tried to use different ones from the write-up where I could.
- Destinypedia, Salvation's Edge page, Verity section (current revision).
- Destiny 2 game wiki (d2.destinygamewiki.com), Salvation's Edge page.
- Blueberries.gg, Salvation's Edge challenges page.
- TheGamer, raid challenges guide. This was used to check the challenge list.
- PCGamesN guide (re-read), and Shacknews guide (re-read).
- Traveler's Chosen Verity page.
- murphyandhislaw.com "Salvation's Edge: Verity" (a tongue-in-cheek but mechanically detailed blog).
- ATP (@All_The_Players) post on X about Varied Geometry. I read this as a search snippet only.
- **xant-tv Verity Simulator** (xant-tv.github.io/verity-simulator). I read its shipped JS bundle directly, so its rules below are exact code, not paraphrase.
- Reddit r/raidsecrets threads. I saw these only as search snippets, because Reddit and its mirrors were blocked or down.
- multicalculators.com Verity calculator. This looks like a derived, SEO-style page, so I give it low weight.
- I re-ran my own brute-force solver: `/tmp/claude-0/s/883262768916/scratchpad/fc_bfs.py`.

Verdict key: **CONFIRMED**, **WRONG** (the correct rule follows), **UNCONFIRMED**, **PARTLY** (the core is right but a detail needs changing).

### A. The big corrections

**FC-1. Starting-state constraint (section 4): WRONG / incomplete. This is the most important fix.**

The real start is much tighter than "any layout with two of each shape". The evidence says **every outside statue starts out containing its own callout shape**:
- An r/raidsecrets comment (seen as a snippet) says "each statue is guaranteed to have at least one of the inside shape on the outside 3d shape". A second comment repeats it: statues "are guaranteed to hold at least one shape matching the callout".
- The xant-tv simulator generates the start exactly this way: `statue[i] = callout[i] + p[i]`, where `p` is a random permutation of C, S and T.
- The d2 wiki says "a common approach is to deposit the called-out shape into its matching statue to start dissection". That only works if every statue contains its callout shape.
- Murphy's blog says the opening pass is "feeding each statue its own shape".
- The reddit "dunk the callout left to right" shortcut also needs it.

What follows from this:
- There are **6 possible starts per callout, not 21.** Each one is `{callout[i], p[i]}` for some permutation `p`.
- Two of each shape across the three statues follows automatically, so the write-up's conservation argument is still right.
- **A start is never already solved**, because every statue holds the forbidden shape. The "reject 0-swap starts" rule isn't needed.
- Some of the write-up's examples are impossible in the real raid:
  - **Example D**: callout S T C with Sphere at L. A sphere has no S.
  - **The challenge example in section 7**: callout C S T with Prism at L. A prism has no C.
  - Examples A, B, C and E are legal starts.
- **Generator fix:** `callout = shuffle(C,S,T); p = shuffle(C,S,T); statue[i] = {callout[i], p[i]}`.
- Confidence: high but not official. It rests on two community sources plus a simulator that encodes it, and it matches the community swap counts (FC-2). No Bungie source states it.

**FC-2. Swap-count distribution (section 6.2): WRONG under the real start.**

I re-ran BFS over the 36 legal (callout, start) pairs. The results were:

| Min swaps | Cases | When |
|---|---|---|
| 0 | 0 | never |
| 1 | 0 | never |
| 2 | 30 | everything except the case below |
| 3 | 6 | all three statues pure and each one a double of its own callout shape (`p = callout`), for example C S T with Sphere / Cube / Pyramid |

- Lower bound: each statue must lose its callout shape, and each swap touches only 2 statues. So at least 2 swaps are always needed.
- This matches what players say: "2 swaps (4 dunks) normally, 3 if all three are the bad doubles" (TheGamer, LFCarry, reddit "4th dunk").
- multicalculators' "1 solved / 9 / 10 / 1 out of 21" is the same flawed 21-layout model. Its agreeing with the write-up is not independent confirmation.
- Par for scoring: par = 2 swaps, or 3 for the all-matching-pure start.

**FC-3. Target rule (section 3): PARTLY. The "mixed object" target is the standard convention, not the game's rule.**

Here is what the game actually checks:
- Outside statue *i* must **not contain** callout shape *i*. Sources:
  - Destinypedia: "make sure the Guardians do not have the shape their statues are holding".
  - d2 wiki: "Modify each statue's 3D object so it no longer contains the 2D shape called out for that position".
  - Shacknews: "The Outside statue must not hold a shape that is being held by its partner on the Inside".
  - Blueberries: "the only rule is that the dissected 3D shapes cannot contain the 2D shape that the player is holding in the solo room".
- **The inside player's 3D buff must match that statue's 3D object.** This is a lock-and-key check (Blueberries, Shacknews, Destructoid as quoted in a snippet, ATP, and xant-tv's "Overall Match" check).
- So pure objects **are** legal answers. A Triangle player could leave with a Sphere, a Cube or a Cylinder (Blueberries). ATP says "You ARE allowed to leave with pure, doubled-up shapes". Varied Geometry depends on this.
- Normal teams use the mixed complement because the standard inside trade (give away your own shape, receive the other two) produces it.
- multicalculators says "Spheres, cubes and pyramids are never correct at the end". That is **wrong** for the game, though true for the standard strategy.
- For our game:
  - Keep "mixed complement" as the **Normal-mode target**, labelled as the standard team plan.
  - Since we don't simulate the inside team, the outside win check = the target set chosen for the round.
  - The "not a pure object" line in section 3 should say "by convention", not "rule".
- Under the real start, BFS gives the same counts for "any non-containing target" as for the mixed target ({2:30, 3:6}).

### B. Rule-by-rule verdicts

**Section 1: context**
- Random 3 inside / 3 outside split: **CONFIRMED** (Destinypedia, d2 wiki: "Three random players").
- "The glass-wall side decides who goes inside": **UNCONFIRMED**. The current Destinypedia text just says "randomly split".
- Statues: **PARTLY**. There are 3 front statues holding the 3D objects. There are **also 6 player-likeness statues** (one per player, used for Ghost revives). Destinypedia: "six statues mirror each player and their Ghost", plus "three glowing statues… in front of a projector wall".
- Outside statues hold 3D objects and inside statues hold 2D shapes: **CONFIRMED** (Shacknews, d2 wiki, Murphy).
- The callout is left to right and is a permutation of C, S and T: **CONFIRMED**. The d2 wiki example is "SCT", and xant-tv generates the callout as a shuffled permutation.
- Imminent End wipe timer starts on the statue interaction: **CONFIRMED** (Destinypedia, d2 wiki).
  - 3:30 length: Destinypedia only. Murphy says "3 minute timer" loosely, and the d2 wiki gives no length. Keep 3:30 but tag it [S].
- The timer stops once all inside players are out: **CONFIRMED** (d2 wiki: "pauses during intermission"; Traveler's Chosen: "the timer will stop").
- Inside players can't escape until the outside statue is right: **CONFIRMED** (d2 wiki: the inside player waits for "the Outside Team [to confirm] your statue is correctly dissected" before taking the final two shapes and forming the buff).
- 3 rotations, then the encounter ends: **CONFIRMED** (Destinypedia "three times total", PCGamesN, Shacknews, d2 wiki).

**Section 2: shapes and names**
- Six objects as unordered pairs: **CONFIRMED**. xant-tv encodes C=1, T=2, S=4 and the object = the sum.
- Naming: **CONFIRMED as disputed**.
  - xant-tv calls T+T a "tetrahedron" and S+T a "prism".
  - PCGamesN calls S+T a "pyramid". It says inside T, C, S → outside "cylinder, pyramid, cone".
  - Keep showing the component icons.

**Section 4: other start notes**
- "Do outside statues re-randomize each round": **UNCONFIRMED**. It is plausible, because each round needs a fresh callout. TheGamer's "if the team starts with simple shapes in round two" suggests a fresh random start. Under FC-1, any round can start with doubles. Re-randomize each round.

**Section 5.1: shape source and holding**
- Outside Hive Knights drop 2D shapes: **CONFIRMED** (d2 wiki, PCGamesN, Murphy).
- 3 knights per wave, then an Unstoppable Ogre, and killing it respawns the knights: **CONFIRMED**. Sources:
  - **Corrected 22 Dec 2026: it is TWO Unstoppable Ogres** (the owner, Destinypedia's Salvation's Edge page and the Vaexil guide). Both must die before the three knights come back. PCGamesN's single ogre is out of date.
  - PCGamesN: "Once all three Knights are killed, an Unstoppable Ogre spawns. Killing it spawns three new Knights."
  - A reddit snippet: "killing all three knights in the main room will spawn an unstoppable champion, which will respawn the knights".
  - The d2 wiki: Unstoppable Ogres spawn outside after the knights die.
  - xant-tv: "Kill Ogres" is enabled only once all knights are dead.
  - Shacknews' "Whenever a shape is sent, it also sends an Ogre to the player" and the d2 wiki's "Revenant Ogres" are the **inside** rooms. Don't mix them up.
- Each wave holds one of each shape: **UNCONFIRMED in-game, [S] by simulator**. xant-tv models each wave as a shuffled C, S, T, one shape per knight.
  - Game consequence: a 2-swap solve needs 4 shapes, often with repeats. A wave of 3 gives one of each, so the dissector usually needs at least one Ogre kill mid-solve.
  - That is a good pressure source for our game.
- Hold one shape at a time: **CONFIRMED, and stronger than stated**.
  - Picking up a second 2D shape **fuses the two into a 3D object**, which can't be used to dissect (d2 wiki, Murphy, a guide snippet: "Don't pick up more than one shape at a time").
  - Dunking that 3D object clears it and returns the shapes to the knights (Murphy; d2 wiki: "You can reset it by dunking it into a statue").
  - Game rule: picking up a second token makes a "fused" token that can only be discarded.
- Knight naming: not relevant. "Splintered Curator" is the inside knight.

**Section 5.2: Dissect**
- Prompt "Dissect"; you can dissect only with a shape the statue contains: **CONFIRMED** (PCGamesN, d2 wiki: "You cannot deposit a shape into a statue whose 3D object doesn't contain that shape"; Murphy: "your offering has been denied"; xant-tv disables the button).
- Two successive dissections swap the two staged shapes: **CONFIRMED** (PCGamesN, Shacknews, d2 wiki, Murphy: "After a successive dunk, the two staged dissections will be swapped"; xant-tv code).
- The carried shape is used up: **CONFIRMED** (xant-tv clears the held shape on every dunk, and Murphy agrees).
- **A = B (second dunk on the same statue): WRONG as "optional". It is forbidden.**
  - Murphy, in bold: "You cannot swap with the volume previously dissected."
  - xant-tv disables Dissect on the staged statue.
  - Rule: the second dunk must be on a different statue. A same-statue dunk is refused, not used as a cancel.
- x = y (same shape on both statues): **UNCONFIRMED** in-game. xant-tv allows it as a no-op swap. Keep "allowed, wasted swap".
- No timeout between halves: **UNCONFIRMED**. No source mentions one, and xant-tv has none.
- Pairing is global across the outside team, and a dedicated dissector is convention, not a requirement: **CONFIRMED** as convention (Murphy, d2 wiki, Destructoid snippet: "one person to Dissection and the other two on clearing duty"). No source says a second player can't do the second half. UNCONFIRMED that it's allowed.

**Section 6: solving**
- The formal model of the move: **CONFIRMED**. Add "j ≠ i is enforced by the game".
- Min-swap table: **WRONG**. See FC-2.
- Reddit shortcut and its "2 exceptions": now **RESOLVED** by my solver over the 6 real starts for callout C S T.
  - The shortcut: dunk c[L]@L, then c[M]@M (swap 1), then c[R]@R, then one more dunk (swap 2).
  - It works for 4 of the 6 starts. The two exceptions are:
    - (a) the all-pure matching start, which needs 3 swaps;
    - (b) **the right statue is the pure one** (for example Cylinder / Cylinder / Pyramid). The L/M opening swap turns L and M into two doubles, so it can't finish in 4 dunks.
  - Where it works, the 4th dunk is: with one pure statue at L or M, that statue's double shape; with no pure statue, the shape the R-swap partner needs.
  - That fits the reddit poster's "two exceptions", so the snippet source holds up.
- Worked examples A, B, C and E: **CONFIRMED** legal and optimal under the real start.
  - D: **impossible start** (FC-1).
  - Replacement for D, showing exception (b): callout C S T, start Cylinder / Cylinder / Pyramid, targets Prism / Cone / Cylinder.
    1. Dissect C at L, then T at R. The statues become Prism / Cylinder / Cone.
    2. Dissect S at M, then T at R. The statues become Prism / Cone / Cylinder. Solved in 2 swaps.
    - The dunk order L, R, M, R never hits a statue twice in a row.

**Section 7: Varied Geometry**
- Rule: **CONFIRMED**. TheGamer: "For each round, you cannot use the same solutions (3D shapes) back-to-back."
  - Blueberries states it more strictly: you can't reuse a 3D shape to exit "until all six have been used".
  - The ATP example (Triangle: Cylinder, Sphere, Cylinder) shows round 3 may repeat round 1.
  - So "back-to-back" is the safe reading: round 2 ≠ round 1, and round 3 ≠ round 2.
- Round 2 is pure Sphere / Cube / Pyramid: **CONFIRMED** (Blueberries, TheGamer, ATP).
- One of each pure object in round 2: **CONFIRMED** by derivation. Conservation forces it, and Blueberries lists sphere, cube and pyramid.
- Which assignment to use: **PARTLY**. The game accepts **any** pure, non-containing assignment, as long as the inside players' buffs match (Blueberries, ATP).
  - ATP's published key is **by shape**: Circle→Cube, Square→Pyramid, Triangle→Sphere (C→SS, S→TT, T→CC). For callout C S T that gives SS / TT / CC, which is the write-up's "other shift", not jigzahoy's shift-right.
  - Teams just agree on one. In our game, accept either valid assignment, or show the key.
- Swap counts: **WRONG** (they come from the 21-start model). Under the real start:
  - Any pure assignment: {2:12, 3:18, 4:6} over 36 cases.
  - One fixed cyclic key: {2:6, 3:24, 4:6}.
  - The maximum is still 4, for the all-matching-pure start.
  - TheGamer's "two swaps for most" understates round 2. Most round-2 cases need 3.
- **Equal Distribution: WRONG on scope.**
  - It is confirmed as Verity's other challenge (TheGamer: "Your fireteam cannot deposit on the same statue twice in a row").
  - It covers the **whole fireteam's deposits, including outside dunks** (Boosting Ground: dissectors must not dunk on the statue last used, including just after an inside deposit on it).
  - Within one swap the game already forces different statues. Across swaps, the second dunk of swap k and the first dunk of swap k+1 must be on different statues.
  - My solver checked whether this costs anything outside: it never raises the minimum ({2:30, 3:6} unchanged), but it rules out some move orders.
  - Optional hard-mode rule for our game.

**Section 8: Master**
- "Mechanics identical on Master": **UNCONFIRMED** beyond TimeSaver. No source describes a puzzle change.
- The Destinypedia trivia about missing Champion types is about specific Champion variants and doesn't conflict with "adds Champions". Treat it as minor.

**Section 9: failure conditions**
- Imminent End expiry wipes the team: **CONFIRMED** (d2 wiki: "If the timer reaches zero, the fireteam wipes").
- A wrong final state means no exit: **CONFIRMED** (lock-and-key, FC-3).
- Charlie Intel's "wrong dissection means inside knights won't drop the needed shapes": **UNCONFIRMED**. The d2 wiki only says inside players take their final two shapes *after* the outside confirms.
- Catatonic Decimation timing: **UNCONFIRMED and contested**.
  - "~6 inside deposits": no independent source found.
  - Destinypedia: once any inside player completes their task.
  - d2 wiki: "periodically".
  - PCGamesN (early guide): periodic, sometimes outside players first, and all inside players on the "third kill event".
  - Not needed for the outside-only game.
- Wrong Ghost statue kills the depositor: **CONFIRMED** (d2 wiki, PCGamesN). PCGamesN adds that **depositing in the wrong order (not left to right)** also kills.
- Five of six frozen, then the survivor revives the rest within 1:00: **CONFIRMED** (d2 wiki: "one minute to revive the others"; PCGamesN).
- No buff named "Dissection": **CONFIRMED** absent. The inside buff is just called a "3D buff" (d2 wiki) or a 3D shape. "Aura" is not a source term.

### C. Changes to the practice-game spec (section 10)
1. Use the FC-1 generator: 6 starts per callout, never pre-solved. Par is 2, or 3 for the all-matching-pure start (4 for Varied Geometry round 2 in the worst case). Compute it by BFS.
2. Forbid a second dunk on the staged statue. Grey the statue out, as xant-tv does.
3. Token sources: 3 per wave (one each of ●, ■, ▲, in random order). A "heavy" Ogre target must be cleared before the next wave. Picking up a second token makes an unusable fused token, which can only be dumped.
4. Normal target = mixed complement, labelled as the standard plan. Varied Geometry round 2 = the pure key. Accept any valid key, or show ATP's shape-based key.
5. Optional Equal Distribution toggle: never dunk the same statue twice in a row.

## Added 22 December 2026

- Knight places: [vaexil.tv's Salvation's Edge guide](https://vaexil.tv/destiny2/guides/raids/salvations-edge)
  (verified by its author on 30 July 2026) says the outside knights always give the same shape in the same
  place: left Circle, middle Triangle, right Square. The site owner says the same from playing.
- The outside statues standing in a half circle (45, 90 and 45 degrees) is on the owner's word: no guide
  found describes their layout.
