# Verity, the third mechanic: the "fake death" ghost and statue match

Research note for an original practice mini-game. Everything below is a paraphrase of community guides. Nothing here copies Bungie art, audio or layouts.

## 1. What the owner is describing

The owner said: "6 guardians, 5 of the 6 are so-called killed, but not really. They can see each other's characters and match the ghosts with the characters."

This is the **ghost revive** mechanic of Verity, the 4th encounter of Salvation's Edge. Some guides call it "Catatonic Decimation" (Shacknews and Paracausality). Others call it the "false wipe" or "fake death" (Grindout and Charlie Intel).

- It is **not** the inside or outside shape puzzle.
- It interrupts that puzzle, and it also closes each cycle.
- It runs **twice per cycle**:
  - **Event A, mid-cycle.** The Witness "kills" the **3 inside players**.
  - **Event B, end of cycle.** The Witness "kills" **5 of the 6 players**. This is the version the owner described.
- The Master version adds no confirmed change to this mechanic. Master changes found so far are combat only: Ogres become Unstoppable Champions and Knights get Arc shields (Paracausality).

## 2. Setup the program needs

- **6 players.** Each one has a distinct look: armour or helmet, plus a unique Ghost shell. Every guide says to make looks distinct before starting, because the matching depends on it.
- **6 statues on pedestals at the start of the room**, near the rally flag. There is one per player, numbered **1 to 6 from left to right**. This is the community callout convention, not an in-game label (Paracausality and Gameplay.tips).
- The statue-to-pedestal assignment is **unknown to the players**. The puzzle is to find it.
- **Ghosts.** Each "dead" player leaves a Ghost (their shell) somewhere in the outside room, often at the back (PCGamesN).
- Being "dead" here does **not** use revive tokens and does **not** start the normal "Light fading" timer (GameRant and Gameplay.tips). Dead players spectate.

## 3. Visibility rules (the core of the puzzle)

These rules come from Baartd's guide, Paracausality, Gameplay.tips, GameRant and Total Apex.

1. **Living players cannot see the statues of dead players.** To them, those pedestals look empty or invisible. They can see the statues of living players.
2. **A dead player cannot see their own statue.**
3. **A dead player can see exactly one other dead player's statue.** Baartd, Paracausality and Total Apex all say "one". GameRant says "where one other dead player's statue is".
4. **Information flows by talking.** Each dead player calls out "Name, number", for example "Bram is on 5". A living player picks up the matching Ghost (found by its shell) and deposits it on that pedestal.
5. **A correct deposit revives that player at once.**
   - In Event A, they come back inside their own solo room and carry on.
   - In Event B, they come back in the main room.
   - A revived player can then pick up the Ghost of the player whose statue they saw, and deposit it themselves (Gameplay.tips and Total Apex). So they keep the knowledge they had while dead.

**Not confirmed:** how the game chooses which statue each dead player sees. "Each sees one other dead statue, never their own" fits a derangement, and for the puzzle to always be solvable every dead statue must be seen by someone. The cleanest model is a **single cycle**: d1 sees d2, d2 sees d3, ..., dn sees d1. That is my inference, not a sourced rule.

## 4. Event A: the 3-death interrupt (mid-cycle)

- **Trigger:** about 6 shape deposits in total, or between inside phase 2 and phase 3. A message says the Witness has noticed your efforts (Paracausality, Total Apex, Charlie Intel). It is *not* a random timer, though Shacknews calls it random.
- **Dead:** the 3 inside players.
- **Living:** the 3 outside players. They each take a Ghost and walk it to the front pedestals.
- **Info:** each of the 3 dead sees 1 of the other 2 dead statues and calls it out.
- **Done** when all 3 are revived (back in their solo rooms), and the shape puzzle resumes.

## 5. Event B: the 5-death intermission (end of each cycle). This is the owner's version.

**Trigger:**
- All 3 inside players have escaped through the glass wall, so all 6 are in the main room.
- The main wipe timer ("Imminent End") pauses.
- Adds spawn, including **2 Unstoppable Ogres or Champions**.
- When those are killed, the Witness "kills" **5 of 6** (Baartd, GameRant, Total Apex, PCGamesN).

**The lone survivor:**
- They know they are alive because they have no screen cracks and no death animation (Paracausality).
- They must do the first revive alone, using the dead players' callouts.
- Each revived player can then carry more Ghosts, so the work snowballs.

**Timer:** a short separate timer. Total Apex calls it "Imminent Wipe" at about **1:00**. When it runs out, everyone really dies (GameRant).

**Done when all 6 are alive:**
- The main timer resets (Total Apex says it starts at about **3:30**).
- 3 players are pulled inside again and the next cycle starts.
- **3 cycles** clear the encounter.

## 6. Win and fail rules for a program

**Win (one round)**
- Every Ghost is deposited on its owner's pedestal before the timer ends.

**Fail conditions (sources disagree on the penalty, see section 9)**
- **Timer reaches 0:** a full wipe. All sources agree on this.
- **Wrong deposit:** a Ghost put on a pedestal that is not its owner's. The listed penalty varies:
  - "instant death" (Grindout)
  - "kills that player" (Shacknews)
  - "kills the player who deposited" (GameRant)
  - "kills an outside player, while an inside player's Ghost just respawns them inside to retry" (PCGamesN)
  - Gameplay.tips lists it as a wipe or death cause.
- **Order (one source only):** PCGamesN says to deposit **in left-to-right order**, and that a wrong order kills an outside player. No other source mentions this, so use it only as an optional hard-mode rule.

## 7. Worked example (Event B, 5 dead)

**Players and secret pedestals**

| Player | Look | Pedestal |
|---|---|---|
| Ash | red, horned helm, spiked shell | 3 |
| Bram | blue, visor, round shell | 6 |
| Cyd | green, hood, star shell | 1 |
| Dov | gold, crown, square shell | 4 (survivor) |
| Eli | violet, mask, ring shell | 2 |
| Fen | white, crest, diamond shell | 5 |

**After the kill**
- Dov is alive and sees only pedestal 4, his own statue.
- Pedestals 1, 2, 3, 5 and 6 look empty to him.

**Who each dead player sees (one cycle)**

| Dead player | Sees | Callout |
|---|---|---|
| Ash | Cyd | "Cyd 1" |
| Cyd | Fen | "Fen 5" |
| Fen | Bram | "Bram 6" |
| Bram | Eli | "Eli 2" |
| Eli | Ash | "Ash 3" |

**Play**
1. Dov finds the star-shell Ghost (Cyd's) and deposits it on 1. Correct: Cyd revives and remembers "Fen 5".
2. Dov takes the round-shell Ghost (Bram's) to 6. At the same time, Cyd takes the diamond-shell Ghost (Fen's) to 5. Both correct: Fen remembers "Bram 6", which is already done. Bram remembers "Eli 2".
3. Bram takes Eli's ring shell to 2. Eli remembers "Ash 3", and someone takes the spiked shell to 3.
4. All 6 are alive. Round won.

**What a mistake looks like:** if Dov had put the ring shell (Eli's) on 3, that is a wrong deposit, and the penalty from section 6 applies.

## 8. How to fit it on the site (design notes, not sourced)

Parties are at most 3 humans, so the game needs adapting. Possible ways:

**Solo practice (the core loop)**
- You are the survivor.
- On screen: 6 pedestals (yours visible), 5 Ghosts shown as shell icons, and a roster card of the 6 "looks".
- The 5 simulated dead teammates post callouts.
- You drag Ghosts onto pedestals before a 60-second timer runs out. A wrong drop costs a life or fails the run.
- Score: time left, minus errors.

**Harder tiers**
1. Callouts describe the *look* ("the one with the crown helm is on 4") instead of the name, so you must cross-check the roster.
2. Callouts unlock one at a time. Each one only appears once the player who saw it has been revived, as in the snowball in section 7. The first callout always comes from a dead player watching a statue whose Ghost you can deliver.
3. Similar-looking pairs (the same colour with different shells).
4. Optional left-to-right deposit order (the PCGamesN rule).

**Party co-op (2 or 3 players)**
- One player is the survivor.
- The others are "dead". Each sees only their own slice (their one statue) and must type or click a callout.
- This teaches the real communication pattern.

**Party race**
- Everyone gets the same seeded puzzle, and the fastest correct finish wins.

**Event A variant**
- 3 dead and 3 living, with 3 Ghosts, and each dead player sees 1 of the other 2.

**Original art and names**
- Use our own abstract figures: coloured silhouettes, plus shell glyphs (star, ring, diamond and so on).
- Use our own naming for the timers, such as "Echo Match".

## 9. Disagreements and things not confirmed

- **Penalty for a wrong deposit:** the depositor dies, or the Ghost's owner dies, or "an outside player" dies, or it is a wipe. See section 6.
- **Left-to-right deposit order:** only PCGamesN requires it.
- **How the "one visible statue" is chosen:** a cycle or derangement is my inference. GameRant also mentions seeing "two more statues" in a different context, which muddies the count.
- **The Event A trigger:** about 6 deposits or a phase boundary (Paracausality, Total Apex) versus "randomly" (Shacknews). PCGamesN also says the Witness sometimes kills an outside player first, and that the "third kill event" takes all three inside players. That suggests there may be smaller kill events before the big one, and no other source mentions them.
- **Timers:** 3:30 main and about 1:00 for the final revive come only from Total Apex. Other guides give no numbers.
- **Master changes to this mechanic:** none found. The Sportskeeda Master page could not be fetched.
- **Reddit's r/raidsecrets guide thread** and Destructoid could not be fetched directly. Their content is known only from search snippets.

## Sources

- https://www.paracausality.com/se_guide
- https://baartd.github.io/salvations-edge-guide
- https://totalapexentertainment.com/destiny-2-se-part-2-guide/
- https://gamerant.com/destiny-2-salvations-edge-verity-guide/
- https://www.pcgamesn.com/destiny-2/salvations-edge-guide
- https://shacknews.com/article/140025/salvations-edge-raid-guide-destiny-2
- https://gameplay.tips/guides/destiny-2-the-final-shape-salvations-edge-full-raid-guide.html
- https://grindout.com/destiny-2/guides/salvations-edge
- https://charlieintel.com/destiny/destiny-2-salvations-edge-raid-walkthrough-how-to-finish-all-encounters-328473
- https://lfcarry.com/guides/destiny-2-salvations-edge-raid-encounters-guide
- https://www.destructoid.com/destiny-2-salvations-edge-fourth-encounter-raid-guide-verity/ (snippets only)
- https://www.reddit.com/r/raidsecrets/comments/1dbieuq/salvations_edge_4th_encounter_verity_guide (snippets only)

## Fact-check

Done by a second, independent pass on 2026-12-21. The sources I could read directly were Destinypedia's Salvation's Edge page, Paracausality, Baartd, GameRant, PCGamesN, Total Apex, Shacknews and Charlie Intel, plus search snippets of the r/raidsecrets Verity guide thread and its comments, Destructoid, and a Bungie.net forum post. Destinypedia is new here, since the first draft did not use it. Some sources could not be fetched: the Fandom wiki (HTTP 402), Destructoid and Mobalytics (403), the Reddit mirrors (503 or DNS), and direct Reddit JSON (blocked in this session). LFCarry was readable, but its Verity text is garbled: it claims "Midway and after cycles 1 and 2, the Witness freezes 5" and "matches 3 Ghosts", which contradicts every other source. It is discounted.

### Verdicts by rule

| # | Rule in the write-up | Verdict | Notes / correct rule |
|---|---|---|---|
| 1 | Two "fake death" events per cycle: A kills the 3 inside players, B kills 5 of 6 | **Confirmed** | Destinypedia, Baartd, Paracausality, Total Apex, Charlie Intel and Shacknews. Destinypedia calls the freeze "Catatonic Decimation" and says "this is not a true death". |
| 2 | 6 statues near spawn or the rally flag, which mirror each player's current gear | **Confirmed** | Destinypedia: the statues accurately show each player and change "whenever a player either swaps gear or fashion". Destructoid's snippet says "six podiums by the Rally flag". Charlie Intel's "back of the room" is a description from the other direction, not a contradiction. |
| 3 | Statues numbered 1 to 6 from left to right is a callout convention, not an in-game label | **Confirmed** | Paracausality and Baartd ("Call out number 1 through 6"). Destinypedia also has players "read the empty pedestals from left to right". |
| 4 | Ghosts spawn in the outside room, at the back | **Confirmed** | PCGamesN ("go to the back of the room and pick up their Ghost") and Total Apex ("ghosts will spawn in the outside room"). |
| 5 | No revive tokens used and no Light Fading timer | **Confirmed (one source)** | GameRant says this outright. Destinypedia's "not a true death" fits it. |
| 6 | Living players cannot see dead players' statues, so those pedestals look empty | **Confirmed** | Baartd, Shacknews ("Outside cannot see the statues, only the pedestals"), GameRant ("statues are invisible") and Destinypedia ("empty pedestals"). |
| 7 | Living players see living players' statues, including their own | **Confirmed by implication** | No source says it directly. It follows from rule 6 and from Destinypedia's "empty pedestals". |
| 8 | A dead player cannot see their own statue | **Confirmed** | Baartd and Paracausality ("never their own"). |
| 9 | Each dead player sees exactly **one** other dead player's statue | **Confirmed** | Baartd, Paracausality, GameRant, Total Apex ("can only see one statue again", for Event B too), Charlie Intel ("the highlight of one Guardian") and the r/raidsecrets guide ("the statue of one of the other solo players glowing"). |
| 10 | GameRant's "two more statues" muddies the count | **Wrong. Resolved: it is a different mechanic** | In GameRant's passage, "two more statues" is what a solo player sees inside their own room: the statues of the other two teleported players, which belong to the inside shape puzzle. It is not the dead view. Drop this from section 9. |
| 11 | Which statue each dead player sees follows a single cycle (d1 sees d2, and so on) | **Unconfirmed (inference)** | No source states how it is picked. The only community claim is "completely random", in an r/raidsecrets comment. See the design note below: a single cycle is a safe *game* rule, but it is not a sourced one. |
| 12 | Talking carries the information: "Name, number" | **Confirmed** | Paracausality ("Vedallion 5"), Baartd, Total Apex ("call the player, that is, and where they are") and Shacknews. |
| 13 | A correct deposit revives the player at once: inside their solo room in Event A, in the main room in Event B | **Confirmed** | Destinypedia, Paracausality ("revived back into their room"), Total Apex and GameRant ("resume whatever they were doing"). |
| 14 | Revived players can carry more Ghosts, so the work snowballs | **Confirmed** | Paracausality: "Once you resurrect a guardian, they can help to collect another ghost shell and dunk as well." The idea that a revived player "keeps their knowledge" is just human memory, which is fine. |
| 15 | Event A trigger: about 6 deposits or exchanges, or between phase 2 and phase 3, with the message "The Witness notices your efforts" | **Confirmed, roughly** | Paracausality ("after roughly six team dunks"), Total Apex ("around six deposits"), Charlie Intel ("after you've made six switches in the solo room") and an r/raidsecrets comment ("6 exchanges will trigger it once per phase"). Destinypedia words it as "once at least one of the inside teams has removed its designated shapes". Shacknews and another Reddit commenter say "random". **Game rule:** trigger after the 6th deposit, once per cycle. |
| 16 | Event A happens once per cycle | **Confirmed (weak)** | The Reddit comment says "once per phase", and Total Apex calls it the "First Ghost Phase". No source mentions a second inside-only event. |
| 17 | PCGamesN: the Witness periodically kills an *outside* player first | **Unconfirmed, probably wrong** | No other source (Destinypedia, Baartd, Paracausality, Total Apex, Charlie Intel, GameRant) describes any outside-only kill. It is most likely a misreading of an early run, for example a wrong-deposit death. Leave it out. |
| 18 | Event B trigger: all 3 escape, the main timer pauses, adds plus Unstoppable Ogres spawn, and after they die 5 of 6 are frozen | **Confirmed** | Destinypedia (Grim, Thrall and Unstoppable Ogres, then "all but one" frozen; the Imminent End timer "temporarily vanish[es]" on reunion), GameRant ("two Unstoppable Champions"), Baartd, Shacknews and PCGamesN. |
| 19 | The lone survivor is the one with no screen cracks | **Confirmed (one source), plausible** | Paracausality. GameRant says the dead "look like statues with glowing cracks". |
| 20 | Event B timer of about 1:00, after which everyone really dies | **Confirmed** | Destinypedia ("freed within the span of one minute or face the Imminent End wipe"), Total Apex ("one-minute Imminent Wipe timer") and GameRant. This now has two sources, so section 9's "Total Apex only" note is out of date. |
| 21 | Main timer "Imminent End" of 3:30 | **Confirmed** | Destinypedia ("three and a half minutes, called Imminent End") and Total Apex ("3:30"). |
| 22 | Once all 6 are alive the timer resets and 3 go inside again; 3 cycles clear the encounter | **Confirmed** | Baartd ("timer will reset… repeat… three times"), Destinypedia ("repeat this process twice more"), PCGamesN ("three full cycles") and Total Apex. Nuance: the 3rd cycle's Event B must also be cleared. Baartd counts the intermission inside each of the three repeats. |
| 23 | Wrong deposit kills someone | **Confirmed. Correct rule: the DEPOSITING player dies at once** | Destinypedia ("that depositing player will be killed instantly") and GameRant ("the player who deposited the Ghost dies"). Shacknews says "that player", which is ambiguous. Grindout's "instant death" agrees. PCGamesN's "revived inside to try again" is the odd one out. **Game rule:** a wrong deposit kills the depositor. In Event B, if the depositor is the lone survivor, nobody is left alive, so it is effectively a wipe. |
| 24 | A required left-to-right deposit order | **Unconfirmed, probably wrong** | Only PCGamesN has it. Destinypedia's "left to right" is about *reading* the pedestals for callouts, not the order of deposits. No other guide mentions an order penalty, and the snowball method in Paracausality (several people depositing at once) would break any order rule. Keep it only as an optional, clearly labelled hard mode, and say in the UI that it is not a real raid rule. |
| 25 | Master changes to this mechanic: none found | **Unconfirmed** | Nothing new was found either way. |
| 26 | Bungie forum report: entering the ghost phase while holding a shape spawns an extra knight and shape, and can lock you out | **New, unconfirmed** | A single user report from a search snippet. Not needed for the game. |

### Corrections to apply to sections 3 to 9

- **Section 6, wrong deposit:** replace the list of penalties with one rule: *the depositing player dies*. Sources: Destinypedia and GameRant, with Grindout and Shacknews consistent. Mention PCGamesN's variant only as an outlier.
- **Section 6 / section 8, order:** mark the left-to-right order rule as "not a real raid rule". It is optional hard mode only.
- **Section 9:** remove the GameRant "two more statues" muddle (rule 10). Update the timers line: 3:30 and 1:00 are both confirmed by Destinypedia as well as Total Apex. Drop the PCGamesN "outside player killed first" idea, since nothing corroborates it.
- **Section 4:** use "after the 6th inside deposit or exchange, once per cycle" as the trigger. It is not random.

### Worked example check (section 7)

- The example works under the confirmed rules: every dead player sees one other dead statue, never their own, and the survivor sees only his own.
- One fix: the revive of Fen in step 2 depends on Cyd's callout, which Cyd only "has" because Ash's callout let Dov revive Cyd first. That is consistent, so no change is needed.
- The "mistake" line should now read: Dov puts Eli's ring shell on 3, **so Dov dies**, and because Dov was the last living player, the round wipes.

### Design note on the "who sees whom" rule (not sourced)

- The real raid's choice is unconfirmed, and possibly random.
- A random rule ("each dead player sees a uniformly random other dead statue") can leave a dead statue that no one sees.
- In practice players then solve it **by elimination**: with *k* empty pedestals and *k* − 1 known, the last Ghost goes on the last empty pedestal. More than one unseen statue would force a guess.
- For a fair practice game, use a **single cycle**, which guarantees every statue is seen. Optionally add a "real-raid" mode with a random choice that keeps at most one statue unseen, so elimination is needed but there is never a forced guess.

### New sources used in this fact-check

- https://www.destinypedia.com/Salvation%27s_Edge
- https://www.paracausality.com/se_guide (re-read)
- https://baartd.github.io/salvations-edge-guide (re-read)
- https://gamerant.com/destiny-2-salvations-edge-verity-guide/ (re-read)
- https://www.pcgamesn.com/destiny-2/salvations-edge-guide (re-read)
- https://totalapexentertainment.com/destiny-2-se-part-2-guide/ (re-read)
- https://shacknews.com/article/140025/salvations-edge-raid-guide-destiny-2 (re-read)
- https://charlieintel.com/destiny/destiny-2-salvations-edge-raid-walkthrough-how-to-finish-all-encounters-328473 (re-read)
- https://lfcarry.com/guides/destiny-2-salvations-edge-raid-encounters-guide (discounted)
- r/raidsecrets 1dbieuq guide plus comments (search snippets only)
- Bungie.net forum post 264048474 (search snippet only)
