# Vault of Glass: Oracles encounter (and the Templar oracle step), as rules a program can use

Research notes for an original practice memory game. Use our own abstract art (glowing orbs or
plain shapes on a plain arena) and our own synthesized tones. Do not use Bungie art, audio, models or level layouts.
Musical pitches and the general "watch the order, then repeat it" idea are fine to reuse. The recorded
chime samples are not, so synthesize tones with WebAudio.

Confidence tags: **[2+]** means two or more independent sources agree. **[1]** means one source only.
**[unconfirmed]** means no source found and the value is a design default.

---

## 1. Positions (7 oracle spots)

- There are **7 oracle spawn spots**: three on the left side, three on the right side and one in the middle. **[2+]**
  (Destinypedia walkthrough: "seven places, three on each side and one in the middle"; slategraysimple guide;
  Shacknews; seismic-d2 sherpa notes.)
- The standard community callouts are **L1, L2, L3, M (Mid), R1, R2, R3**. **[2+]** Number 1 is the spot
  closest to the arena entrance and number 3 is the far end, next to the Templar's platform. **[2+]**
  The cabotmc fan oracle trainer uses exactly these seven button labels.
- Teams vary. Some say "front/middle/back left", and seismic-d2's notes also call some spots "hiddens".
  One Shacknews line says "L1 to L3 and R1 to R4", which gives 8 spots and is almost certainly a typo.
- Destinypedia's D1 walkthrough describes each spot:
  | Callout | Rough location | Note |
  |---|---|---|
  | M  | centre of the stage, across from the cleansing pool | C |
  | L1 | left, on top of a small flight of stairs behind the left conflux | D |
  | R1 | just right of the centre oracle | E |
  | L2 | left edge of the left conflux area, by a small wall | F# |
  | R2 | back-right corner of the right conflux area | G |
  | L3 | left of the Templar's platform | A |
  | R3 | right of the Templar's platform | B-flat |

  For the game this only needs a symbolic layout: 3 spots on a left column, 1 in the centre and 3 on a right
  column, numbered from the bottom of the screen (front) to the top (back).

## 2. Sound and pitch per spot

- **Each spot always plays its own fixed note.** **[2+]** A Reddit "Oracle's Hymn" thread (2014) says each spawn
  point always has the same note of the scale. Destinypedia gives the note-to-spot table above.
- The seven notes are **C D E F# G A B-flat**, which is the C Lydian dominant ("acoustic") scale. **[2+]**
  (Destinypedia's note list, plus a Bungie forum thread that names the scale.) One forum post just says
  "C Lydian". That is the same set of notes apart from the B-flat.
- Suggested synthesized pitches (equal temperament, octave 5 for a bell-like sound):
  M C5 523.25 Hz, L1 D5 587.33, R1 E5 659.25, L2 F#5 739.99, R2 G5 783.99, L3 A5 880.00, R3 Bb5 932.33.
  Use a soft sine or triangle tone with a quick attack and a 0.6-0.9 s decay, so each spot is clearly
  recognisable by ear. This is our own timbre, not the game's sample.
- Unconfirmed: whether the 2021 Destiny 2 reprise kept exactly this note-to-spot mapping. A fan comment says
  Atheon's oracles use "the same pitches minus R3", which suggests the mapping was reused.
- Destinypedia's D1 page says "lower notes appearing first and higher notes appearing last". In the D2
  reprise the order is random, so do not use this rule. Pitch is only a memory aid.

## 3. Rounds (Destiny 2 reprise, 2021, the version to model)

- **5 waves, sized 3, 4, 5, 6 and 7 oracles.** **[2+]** (TheGamer, Shacknews, slategraysimple, Destinypedia Templar page:
  "repeats 5 times, with the number of Oracles rising from 3 to 7".) The final wave uses all 7 spots.
  - Outlier: Dexerto says it "starts with one Oracle ... then two ... up to seven". No other source agrees, so ignore it.
- **The set and order are random.** **[2+]** Destinypedia (Templar page): oracles "spawn one by one in a random
  order". Other guides say the order is randomised each run. Each wave picks **N distinct spots** (no spot twice in one
  wave) in a random order.
- **Each wave is a fresh random order. It does not add one step to the previous wave's order like Simon says.**
  **[unconfirmed but strongly implied]** No source describes a cumulative order, and Destinypedia and the guides call each
  wave's order random. Suggested design: fresh random order every wave. A "Simon" variant could be an
  optional extra mode.

### Display pattern within a wave **[2+]**
1. Wave start. (In game, the feed says "The Oracles prepare to sing their refrain".)
2. **First pass:** the wave's oracles appear **one at a time**, in order. Each one flashes briefly at its spot and
   plays its chime. They **cannot be damaged** during the preview. (Destinypedia Templar page: "cannot be damaged";
   slategraysimple: "immune".)
3. **Second pass:** the **same order plays again**, the same way. Players use it to confirm what they saw.
   (seismic-d2: "order is shown twice, then all the oracles of that sequence appear at once"; Destinypedia:
   "After two rounds of this, they all spawn at once"; slategraysimple; TheGamer.)
4. **All N oracles appear at once** and become shootable. (The feed says "The Templar summons the Oracles".)
5. Players must destroy them **in the order shown**. Each correct kill removes that oracle.
6. When all N are destroyed in order within the time limit, the wave is cleared ("The Oracles recognize their refrain"),
   and there is a short break with enemy adds before the next wave.

This matches the user's description: "first, second, third, then first, second, third again, then all of
them appear, and you shoot them in order."

### Timing
- **Gap between preview chimes:** not stated in any source. **[unconfirmed]** Design default: **about 0.9-1.2 s
  per oracle** (a flash of about 0.6 s, then a short pause), about 1.5 s between the two passes and about 1 s before
  all of them appear.
- **Kill window once all appear:** Destinypedia (D1) says "ten to fifteen seconds"; another wiki says 15 seconds. **[2+ for D1, D2 unconfirmed]**
  TheGamer (D2): "You don't get extra time for destroying more Oracles". So the window is **the same for every wave**,
  which makes later waves harder. Design default: **12 s** for all waves (or 15 s on an easy setting).

### Fail conditions
- **Shooting an oracle out of order**, or **not destroying all of them before the window ends**, means the wave fails. **[2+]**
  - Every player gets **"Marked for Negation"**. (Destinypedia D2, TheGamer, slategraysimple, Shacknews.)
  - Marked players must step into the **central pool of light** to cleanse, or they die when the Templar casts
    the **Ritual of Negation** a few seconds later. If nobody cleanses, the team wipes.
  - The pool has limited uses. Sources disagree: "deactivates after one use, so cleanse together" (slategraysimple),
    "has a cooldown" (TheGamer), "disappears if overused" (Destinypedia D1).
  - **After a failure, the same wave plays again with the exact same sequence** (TheGamer: "If you fail an Oracle
    wave, the exact same sequence will play again afterward"). **[1]** Shacknews and Dexerto just say the team "wipes" and has to
    "re-do the encounter". Both can be true: a failure you cleanse in time leads to a replay of the same wave, and a failure
    you do not cleanse leads to a full wipe and restart.
- Unconfirmed: whether a wrong shot ends the wave instantly or the remaining oracles stay up. Slategraysimple says
  "the wave ends", so a wrong shot fails the wave immediately.

### Suggested game state machine
```
IDLE -> WAVE_INTRO(n) -> PREVIEW(pass=1) -> PREVIEW(pass=2) -> ACTIVE(timer=12s, nextIndex=0)
ACTIVE: tap spot s
   if s == seq[nextIndex]: remove s; nextIndex++; if nextIndex == len -> WAVE_CLEAR
   else if s is a live oracle: WAVE_FAIL("wrong order")
   else (empty spot): ignore (or a small penalty)
ACTIVE timeout -> WAVE_FAIL("too slow")
WAVE_CLEAR -> if n == 5 -> RUN_COMPLETE else WAVE_INTRO(n+1)
WAVE_FAIL -> CLEANSE (in practice mode: lose a life, or just replay)
          -> same wave, SAME seq (rule from TheGamer)
seq for wave n = random sample of (n+2) distinct spots out of 7, in random order
```

### Worked example
- Wave 1 (3 oracles): seq = [L3, R2, M] (TheGamer's own example callout). The preview plays A, G, C, then A, G, C again.
  All three appear. The player must hit L3, then R2, then M within the window.
  Hitting R2 first fails the wave and marks the team. After cleansing, wave 1 replays [L3, R2, M].
- Wave 2 (4): a fresh random order, for example [R1, L1, R3, L2]. This is not [L3, R2, M] plus one more.
- Wave 5 (7): a permutation of all seven, for example [M, R3, L1, L2, R1, L3, R2].

### Scoring ideas (leaderboard)
Score by waves cleared without failure, total time from "all appear" to the last kill, and the number of
retries. A perfect run is 5 waves with 0 fails. There is no extra time on bigger waves, so the window is a
fixed difficulty knob.

## 4. "The Only Oracle for You" challenge (D2 weekly challenge on this encounter)

- Rule: **no oracle spot may be destroyed more than once by the same player** over the whole encounter.
  Kyber's Corner: "Players cannot destroy the same oracle more than once." Shacknews: "players must not kill the same
  Oracle twice". **[2+]** The scope is described per player in one source and team-wide in another, but in
  practice it is per player. With 6 players, 7 spots and 5 waves, the community solution is that each player holds
  one spot and everyone **rotates clockwise one spot after every wave, even if their spot did not spawn**.
  One player covers two adjacent spots (usually L1 and L2) and rotates as a pair. (Shacknews.)
- A fail happens the moment a player destroys a spot they have already destroyed earlier in the encounter. A common cause is
  covering for a dead teammate.
- A solo practice version could track the spots this player has destroyed over the run. With only one player,
  the rule cannot be met across 25 kills, so it only makes sense in a party mode: give each party member a set of
  spots, rotate after each wave, and fail if the same player hits the same spot twice.

## 5. The Templar fight (the encounter after Oracles)

- **D2 reprise:** each oracle set has **3 oracles** in random order (**4 during the enrage phase** per Destinypedia).
  They appear one by one in a preview and must then be killed **in order of appearance**. (Shacknews: "defeat them in the order
  they appeared"; Destinypedia walkthrough: the change from D1 is "in order of appearance".) **[2+]**
  The display presumably uses the same shown-twice pattern. A Destinypedia revision note mentions "spawn in an order
  twice". **[1]**
  A wrong order or a timeout marks the team. The Relic/Aegis **no longer cleanses** in D2, so players use the central pool (TheGamer, Destinypedia).
  Oracle sets come back on a timer even when teleports are blocked.
- **D1 original (2014):** Oracles appeared whenever the Templar teleported, in the same seven spots. Missing any
  meant Marked for Negation, and the Relic holder's Aegis bubble cleansed it (with a cooldown). The order did not matter in D1.
  Wave counts are contradictory: the Destinypedia Oracles page gives "two waves of three, two of five, two of seven,
  one of nine" (39 total), while the walkthrough page gives 3, 3, 5, 5, ?, 9, 9. In D1 hard mode and Age of Triumph the oracles turned red
  ("Prophecy of Doom").

## 6. Destiny 1 (2014) Oracle encounter vs D2

- In D1 the oracles chimed and appeared, and you had to destroy **all of them quickly, in any order**. **[2+]** TheGamer: "Unlike Destiny 1,
  Oracles spawn in a sequence". Destinypedia's walkthrough says the D2 change is the order requirement. TheGamer also says D1 had
  **3 waves** where D2 has 5. **[1]** Per-wave counts for D1 were not confirmed.
- For the practice game, model the **D2 rules**, which are the ordered memory version.

## 7. Disagreements and gaps (summary)

1. Wave sizes: 3-4-5-6-7 (most sources) vs 1-2-...-7 (Dexerto only).
2. What happens after a failure: the same sequence replays (TheGamer) vs a full wipe and restart (Dexerto, Shacknews). The difference is whether the team cleanses in time.
3. Cleanse pool limit: one use, a cooldown, or "disappears if overused".
4. The exact chime spacing and the exact kill timer are not published for D2. 10-15 s comes from D1 sources.
5. Whether the D2 reprise kept the D1 note-to-spot mapping is not confirmed directly.
6. "The Only Oracle for You" scope: per player (most guides, in practice) vs a raid-wide wording on one wiki summary.
7. Whether each wave's order is cumulative: no source says so, and all call it random, so treat it as fresh each wave.
8. Shacknews "R1 to R4" is a likely typo for R1 to R3.
9. D1 Templar oracle wave counts differ between two Destinypedia pages.

## Sources
- Destinypedia, Vault of Glass (raid)/Walkthrough: https://www.destinypedia.com/Vault_of_Glass_(raid)/Walkthrough
- Destinypedia, Templar: https://www.destinypedia.com/Templar
- Destinypedia, Oracles: https://www.destinypedia.com/Oracles
- TheGamer VoG guide: https://www.thegamer.com/destiny-2-vault-of-glass-raid-guide/
- Shacknews VoG raid guide: https://shacknews.com/article/124508/vault-of-glass-raid-guide-destiny-2
- Shacknews, The Only Oracle For You: https://shacknews.com/article/125290/the-only-oracle-for-you-vault-of-glass-raid-challenge-destiny-2
- seismic-d2 sherpa notes: https://seismic-d2.github.io/sherpanotes/vog
- slategraysimple guide (copy of a Dot Esports-style guide): https://slategraysimple.pages.dev/posts/destiny-2-how-to-beat-the-oracles-encounter-in-the-vault-of-glass
- Kyber's Corner VoG: https://kyberscorner.com/destiny2/vaultofglass/
- Dexerto VoG guide (outlier on wave sizes): https://www.dexerto.com/destiny/ultimate-destiny-2-vault-of-glass-raid-guide-1578682/
- Digital Trends D1 VoG guide: https://www.digitaltrends.com/gaming/destiny-vault-of-glass-raid-guide/
- Bungie forum thread on the oracle scale (C Lydian dominant): https://www.bungie.net/pl/Forums/Post/104625708
- Fan oracle sound trainer (L1-L3/M/R1-R3 labels): https://oracles.cabotmc.dev
- Search snippet of r/DestinyTheGame "The Oracle's Hymn" thread (each spawn point has a fixed note); the page itself could not be fetched.

---

## Fact-check (independent second pass, 2026-12-21)

Method: I re-read the main sources and added ones the first pass did not use. The new sources are d2.destinygamewiki.com (a Destiny 2 wiki), grindout.com, the Kyber's Corner challenge text, Digital Trends' D1 guide and the source code of two fan tools: the cabotmc "Egg's Oracle Trainer" page and the PyrexPi/prophet GitHub repo, which detects oracle notes by ear in D2. I also used search snippets of the r/raidsecrets "Oracle sound trainer" thread (nk8sqt, May 2021). Reddit, Fandom, Gamepur, Prima and Dot Esports blocked direct fetches, so those count only where a search snippet quoted them.

Verdict key: **CONFIRMED** means 2+ independent sources. **WRONG** means the claim is wrong, and the correct rule is given. **UNCONFIRMED** means no second source, or the sources conflict.

### Positions and sounds
| # | Claim | Verdict | Notes |
|---|---|---|---|
| 1 | 7 spots: 3 left, 3 right, 1 middle | **CONFIRMED** | Destinypedia walkthrough, d2.destinygamewiki ("one in the middle, three in the leftmost part..."), grindout ("seven fixed locations"), Digital Trends D1. |
| 2 | Callouts L1-L3, M, R1-R3. 1 is near the entrance/mid, 3 is next to the Templar's platform | **CONFIRMED** | Destinypedia table (L3/R3 "of the Templar's platform"), the cabotmc trainer's button coordinates (L3 and R3 drawn at the top/far end, M, L1 and R1 at the bottom/near end), and prophet's position numbering (below). Shacknews "R1 to R4" really is in the article and is a typo. |
| 3 | Note per spot: M=C, L1=D, R1=E, L2=F#, R2=G, L3=A, R3=Bb | **CONFIRMED for D2 as well** (upgrades the doc's "unconfirmed for D2") | 1) The Destinypedia D1 table. 2) A D2-era r/raidsecrets comment (May 2021): "mid is the lowest pitch (C) and it goes up in a zigzag: R1 E, L1 D, R2 G, L2 F#, R3 B-flat, L3 A", which names the scale as C Lydian dominant. 3) prophet's `templar.json` (the 7-note map used for the Oracles/Templar's Well encounter) gives A:1, F:2, D:3, C:4, E:5, G:6, B:7. That is left-to-right L3, L2, L1, M, R1, R2, R3, so it matches the table exactly. prophet writes "F" and "B" without accidentals, which is probably a limitation of its pitch detector. Treat F# and Bb as correct. |
| 4 | Scale is C Lydian dominant | **CONFIRMED** | Destinypedia ("possibly C Lydian-Mixolydian", which is the same scale as Lydian dominant) and the Reddit comment. |
| 5 | Atheon uses "the same pitches minus R3" | **CONFIRMED (weakly)** | prophet's `atheon.json` has 6 notes, C D E F G A, with no B. This doesn't matter for the Oracles game. |
| 6 | D1 "lower notes first, higher notes last" does not apply to D2; the order is random | **CONFIRMED** | Destinypedia Templar page: "spawn one by one in a random order". The Reddit "zigzag" comment is about pitch by spot, not about spawn order. |

### Rounds
| # | Claim | Verdict | Notes |
|---|---|---|---|
| 7 | 5 waves sized 3, 4, 5, 6, 7 | **CONFIRMED** | Destinypedia Templar page ("from 3 to 7"), d2.destinygamewiki ("first wave contains three... second four... third five... six... the last wave spawns all of them"), grindout, TheGamer, Shacknews ("Defeat 3 Oracles" ... "Defeat 7 Oracles"). Dexerto's "starts with a single Oracle" is really what that article says. It is an outlier and wrong. |
| 8 | Each wave uses N distinct spots | **CONFIRMED (by inference)** | Wave 5 = 7 = all spots (d2 wiki: "spawns all of them"). prophet removes repeated notes within a wave (`dict.fromkeys`), and that only works if no spot repeats within a wave. Every guide describes one oracle per spot. |
| 9 | Each wave's order is fresh and random, not cumulative like Simon says | **UNCONFIRMED, but no counter-evidence** | No source describes a cumulative order. prophet resets its note list after a 16 s gap and builds each wave from scratch. That fits a fresh order, but it does not prove one. Keep the fresh order as the default. |
| 10 | Preview: one at a time, in order, immune to damage | **CONFIRMED** | Destinypedia Templar ("spawn one by one... cannot be damaged"), d2 wiki ("display the sequence twice... while immune"), Gamepur snippet ("fake spawn twice"). |
| 11 | The preview plays **twice** before all of them spawn | **CONFIRMED** | Destinypedia Templar ("After doing this twice"), d2 wiki, seismic-d2, grindout ("after two chime cycles"), TheGamer ("chime plays twice"), Gamepur. Note that each preview pass is **visual and audio**: the oracle shows at its spot *and* chimes. Dexerto: "briefly appear then fade away". A game can offer an audio-only mode as a harder variant. |
| 12 | Then all N appear at once and must be destroyed in the order shown | **CONFIRMED** | Every source agrees. |
| 13 | A wrong-order kill or a timeout fails the wave and marks everyone for Negation | **CONFIRMED** | d2 wiki: "Destroying a wrong Oracle or failing to destroy all in time marks the whole team for negation". Also grindout, TheGamer, Shacknews and Destinypedia. |
| 14 | After a fail, the **same sequence** plays again | **CONFIRMED** (upgrades the doc's [1]) | TheGamer ("the exact same sequence will play again afterward") and a Gamepur snippet ("will mark every fireteam member... and repeat the last sequence"). Dexerto's "re-do the encounter" and Shacknews' "will eventually wipe" describe what happens if the team does not cleanse. The doc's reconciliation holds: a cleansed fail replays the same wave and sequence, and a fail nobody cleanses wipes the team and restarts the encounter. Whether a new attempt after a wipe gets new random sequences is **UNCONFIRMED**. prophet's README says to restart its program after an Oracles fail, which hints that the order can change. |
| 15 | A wrong shot ends the wave instantly (the remaining oracles vanish) | **UNCONFIRMED** | Only slategraysimple supports it. The d2 wiki and the others only say the team is marked. For the game, failing instantly on the first wrong shot is the right choice either way: the wave is already lost. |
| 16 | No extra time on bigger waves | **CONFIRMED (one D2 source) + design** | Only TheGamer states it outright. No source gives a scaling timer. |
| 17 | Kill window of 10-15 s | **UNCONFIRMED for D2** | Destinypedia's "ten to fifteen seconds" is in the **D1** section. A Fandom snippet says 15 s, version unclear. The d2 wiki says only "in time". Keep a 12 s default (15 s on easy) and label it a design choice. |
| 18 | Gap between preview chimes | **UNCONFIRMED** | No source gives one. In the cabotmc trainer each clip plays the moment the previous one ends (`onEnded -> next()`), so the clip length sets the spacing. That is a fan's design, not game data. |
| 19 | Cleanse at the central pool, which has a limited use | **CONFIRMED that the pool exists; the limit is UNCONFIRMED** | TheGamer ("pool has a cooldown"), grindout ("central plate"), d2 wiki ("pool of light below the Templar"). One use, a cooldown or "disappears" (Destinypedia, D1): the sources still disagree. |
| 20 | Kill feed lines: "The Oracles prepare to sing their refrain", "The Templar summons the Oracles", "The Oracles recognize their refrain" | **CONFIRMED that the lines exist; the order is UNCONFIRMED** | All three appear on a Destinypedia list of raid messages. No source confirms which beat each line marks in D2, and none should be used verbatim anyway. Write our own flavour text instead. |

### The Only Oracle for You
| # | Claim | Verdict | Notes |
|---|---|---|---|
| 21 | The rule is that no player destroys the same oracle twice | **CONFIRMED, and it is per player** | d2 wiki: "completed when **no player** in the raid destroys the same Oracle more than once". Kyber's Corner: "Players cannot destroy the same oracle more than once". Shacknews says the same. The "raid-wide" reading the doc mentions is just ambiguous wording. The rule applies to each player. |
| 22 | Rotate clockwise after every wave, even if your spot did not spawn; one player covers 2 spots (L1+L2) | **CONFIRMED (Shacknews; another guide snippet also says "keep moving even if you didn't shoot")** | This is a team strategy, not a game rule. The game should enforce only #21. |
| 23 | 25 kills in total (3+4+5+6+7) | **CONFIRMED (arithmetic)** | |

### Templar and D1 sections
| # | Claim | Verdict | Notes |
|---|---|---|---|
| 24 | D2 Templar: sets of 3 oracles, killed in order of appearance | **CONFIRMED** | Destinypedia Templar, TheGamer ("Each Oracle set consists of three Oracles"), Shacknews, the d2 wiki ("only in groups of three"), grindout. |
| 25 | D2 Templar enrage: 4 oracles | **UNCONFIRMED [1]** | Destinypedia only. |
| 26 | Templar oracles respawn on a timer even when teleports are blocked | **CONFIRMED [1+]** | Destinypedia Templar, plus a r/raidsecrets guide snippet ("Oracles spawn on a timer"). |
| 27 | Relic/Aegis no longer cleanses in D2 | **CONFIRMED [1 direct]** | Destinypedia Templar ("relic shield no longer cleanses"). The d2 wiki names the pool as the cleanse. |
| 28 | "In D1 hard mode and Age of Triumph the oracles turned red (Prophecy of Doom)" | **WRONG / misattributed** | Destinypedia's Oracle page says **yellow** oracles (Mark of Negation) are the Templar fight and **red** oracles (Prophecy of Doom, an instant team wipe) are the **Atheon** fight. The D1 hard mode change for the Templar that Destinypedia does list is that two oracles spawn at the start, and if neither is killed in time the team is Marked twice. Remove the red-oracle line or move it to Atheon. |
| 29 | D1 had "3 waves" in the Oracles phase | **CONFLICTING** | TheGamer says D2 has "five waves... instead of three". Digital Trends' D1 guide says the oracle phase had **seven waves**, "in increasing numbers with each wave". Destinypedia's Oracles page says the "Templar's fight" had 39 oracles as 2x3, 2x5, 2x7 and 1x9. That is also seven waves, but 9 > 7 spots, so it may be the Templar boss phase. Unresolved, and it does not affect the D2 model. |
| 30 | D1 order did not matter | **CONFIRMED** | TheGamer ("Unlike Destiny 1, Oracles spawn in a sequence"), Destinypedia D2-changes section. |

### Corrections to apply to the game spec
1. Mark the note-to-spot mapping as confirmed for D2. Keep M=C, L1=D, R1=E, L2=F#, R2=G, L3=A, R3=Bb.
2. The rule that a fail replays the same sequence now has two sources. Keep `WAVE_FAIL -> same wave, SAME seq`. After a full restart (all lives gone), generate fresh sequences. That part is a design choice.
3. Section 5: delete or move the "red oracles in hard mode/AoT" sentence. Red oracles belong to Atheon.
4. Section 6: change "D1 had 3 waves [1]" to "D1 wave count disputed (3 per TheGamer vs 7 per Digital Trends/Destinypedia)".
5. The preview is visual and audio at the same time. Default mode: flash plus tone. Optional "ears only" mode: tone with no flash, which is harder and is what experienced callers train for.
6. Timing (preview spacing, 12 s kill window) remains a design choice. Say so in the UI or in the code comments.

### Asset note for the coordinator (not a rule)
- The cabotmc "Egg's Oracle Trainer" (https://oracles.cabotmc.dev) still exists. Its page loads one sound clip per spot from `cut/L1.mp3`, `cut/L2.mp3`, `cut/L3.mp3`, `cut/M.mp3`, `cut/R1.mp3`, `cut/R2.mp3` and `cut/R3.mp3`. They appear to be clips of the in-game chimes. I did **not** download them. They are Bungie audio hosted by a fan, so the project's "no Bungie audio" rule means the user has to decide whether to use them. Synthesized tones at the confirmed pitches above avoid that question. That trainer always uses 3 oracles, plays the sequence once (with a Replay button) and does not score timing.
- PyrexPi/prophet (GitHub) is an open-source tool that listens to game audio and prints the oracle order. Its JSON maps confirm the pitch table, but it has no audio files to reuse.

### Sources added in this pass
- d2.destinygamewiki.com, Vault of Glass: https://d2.destinygamewiki.com/wiki/Vault_of_Glass
- grindout VoG guide: https://grindout.com/destiny-2/guides/vault-of-glass
- Kyber's Corner VoG challenges: https://kyberscorner.com/destiny2/vaultofglass/
- Digital Trends D1 VoG guide: https://www.digitaltrends.com/gaming/destiny-vault-of-glass-raid-guide/
- Destinypedia Oracle page (yellow vs red oracles, 39-oracle count): https://destinypedia.com/Oracle
- PyrexPi/prophet (templar.json, atheon.json, main.py): https://github.com/PyrexPi/prophet
- cabotmc Oracle Trainer page source: https://oracles.cabotmc.dev
- r/raidsecrets "Oracle sound trainer" thread (search snippet only): https://www.reddit.com/r/raidsecrets/comments/nk8sqt/oracle_sound_trainer/
- Gamepur oracle order guide (search snippet only): https://www.gamepur.com/guides/destiny-2-vault-of-glass-oracle-order-and-how-to-destroy-them-templars-well
- Dexerto (re-checked; "a single Oracle will spawn" confirmed as the outlier): https://www.dexerto.com/destiny/ultimate-destiny-2-vault-of-glass-raid-guide-1578682/
