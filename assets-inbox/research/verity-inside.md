# Verity (Salvation's Edge, encounter 4): the INSIDE players' job

Research notes for an original practice mini-game that teaches how the puzzle works. Everything below is a paraphrase of community guides, written up as rules a program can follow. Do not reuse Bungie names, art, audio or room layouts. Give the game its own name (for example "Mirror Rooms"), its own abstract shapes and colours, and its own sounds.

Confidence tags:
- **[agreed]**: two or more independent sources agree.
- **[one source]**: only one source says it.
- **[disputed]**: sources disagree (see the last section).
- **[inferred]**: derived logically from agreed rules, not stated anywhere.

---

## 1. Vocabulary

| Term | Meaning |
|---|---|
| 2D shapes | Circle `C`, Triangle `T`, Square `S` |
| 3D shapes (two 2D shapes combined) | CC sphere, TT pyramid, SS cube, CT cone, CS cylinder, TS (triangular) prism [agreed] |
| Inside players | 3 players, each alone in their own mirror room [agreed] |
| Outside players | The other 3 players, who stay in the main hall and work on 3 big statues holding 3D shapes [agreed] |
| Key / callout | The 2D shape held by each of the three small statues in the inside rooms, read left-middle-right, e.g. "T C S" [agreed] |
| Wall | The large back wall of each inside room. It shows the 2 shapes that room currently "has" [agreed] |
| Send / deposit / register | Carry a 2D shape to one of the other statues in your room, which sends it to the room of the player that statue stands for [agreed] |

---

## 2. Getting inside

- When the encounter starts (or a new round begins), 3 of the 6 players are picked at random and teleported. Each lands in a separate copy of the same room [agreed: Shacknews, Travelers Chosen, r/raidsecrets guide summary]. One guide says the outside team starts it by interacting with the statues at the front [one source: Charlie Intel / harry4gaming]. For our game: "start round, assign 3 random players to rooms" is enough.
- It is strictly one player per room. The rooms are replicas of the front of the main hall [agreed].
- The whole cycle repeats for 3 rounds in total, with a new random key each round [one source: gameplay.tips says "repeat two more times"; consistent with the Ghost phase coming after]. Ogre champion waves come in the final phase [one source].

---

## 3. What an inside player sees

1. **Three small statues: Left, Middle, Right.** Each one stands for one of the three inside players. Each holds one 2D shape [agreed].
   - The order, and the shape each statue holds, is **identical in all three rooms** [agreed: Shacknews and a r/raidsecrets comment].
   - **Each statue holds a different shape**, so the key is always a permutation of C, T, S [one source, an explicit r/raidsecrets comment; consistent with the outside answer always being cone + cylinder + prism, see section 5]. No source shows a doubled key in the normal encounter.
   - "Your" statue is the one that stands for you. The shape it holds is the one shape you must **not** end up with [agreed].
   - How a player knows which statue is theirs is not well documented [disputed/unclear]. For our game, highlight it ("YOU").
2. **The back wall** shows the 2 shapes your room currently has [agreed]:
   - If they differ, the wall alternates between them.
   - If they are the same (e.g. C + C), it shows one shape with a brief flicker or transform [one source: PCGamesN].
   - It is drawn as a shadow, so in the real game shadow graphics had to be on to see it [one source].
   - Read the wall before attacking anything. Some rooms start with a useful mix already [one source: Destructoid].
3. **Two Knights** in the room. Each Knight drops one of the 2 shapes currently shown on the wall [agreed]. After a send, or after a shape is received, the Knights come back and drop the room's current shapes [agreed in effect; the exact respawn trigger varies by source].
4. **Other players' progress.** Once a player has sent away their starting shapes, that player's statue **stops holding its shape in the other rooms**. Only their own room's copy keeps it [one source: PCGamesN "cleared shadows"; partly backed by a r/raidsecrets comment that "the statues holding the shadows stop holding them when they send away their first two symbols"]. This is the visual cue for "that player is done sending".

The outside players cannot see the inside rooms. The inside team must call out the key [agreed].

---

## 4. The callout

- One inside player (all three see the same thing) reads the statue shapes left to right and calls them out, for example "Triangle Circle Square", shortened to "TCS" [agreed: Travelers Chosen, Charlie Intel, gameplay.tips, Verity Sim].
- The outside team uses the key to build, on each big statue, **the 3D shape made of the two shapes that position's key does NOT include**:
  - key C means outside builds T + S, a prism
  - key T means outside builds C + S, a cylinder
  - key S means outside builds C + T, a cone

  [agreed: Verity Sim, a r/raidsecrets guide, gameplay.tips]
- The inside player in that position builds the **same** 3D shape by carrying their two missing shapes when they leave (section 7) [agreed: Shacknews].

---

## 5. State model for a program (inside only)

```
Shape   = C | T | S
Room    = L | M | R                      // player i lives in room i
key[r]  : Shape                          // statue shape for room r, same in every room
wall[r] : multiset<Shape>                // what room r currently has (normally size 2)
start[r]: multiset<Shape>                // copy of wall[r] at round start
sentStarting[r] : 0..2                   // how many starting shapes room r has sent away
hand[r] : Shape | 3DShape | none         // what the player carries
knights[r] : list<Shape>                 // alive Knights, each tied to one wall shape
need[r] = {C,T,S} - {key[r]}             // two shapes, one of each
```

**Start constraints [inferred].** Sends only move shapes from room to room. The finished state needs each room to hold its two missing shapes, so for a permutation key the total is always exactly **2 C, 2 T and 2 S** spread over the three walls. Generate it by shuffling `[C,C,T,T,S,S]` and dealing 2 per room. Whether a room may start with both of its own shape, or already solved, is open: Destructoid says some start with both needed shapes, while a r/raidsecrets commenter claims "you always start with 1 of your own and 1 you need". Allowing any deal is safe, because the method in section 6 works for every deal.

**Legal moves for an inside player:**

1. `killKnight(k)`: the Knight's shape becomes a pickup.
2. `pickUp(shape)`: only allowed if your hand is empty. Picking up a second 2D shape while holding one **fuses them into a 3D shape**. That is only useful for leaving, so a hand holding a fused shape cannot send anything [agreed: PCGamesN, Destructoid].
3. `deposit(targetStatue)`: hand holds a 2D shape `x`, and `targetStatue` is one of the **other two** statues (never your own) [one source says never your own; gameplay.tips loosely says "deposit into your statue", which is most likely sloppy wording].
   - Effect: `wall[self] -= x`, `wall[target] += x`. The receiver's wall and Knights now include `x` [agreed: Shacknews].
   - If `x` came from `start[self]` and that starting copy has not been sent yet, increment `sentStarting[self]` (see section 9 for how to count duplicates).
   - In the real game, the receiver also gets an Ogre (killing it brings Knights back) [disputed: Shacknews says every send spawns an Ogre; Destructoid says an Ogre appears after both Knights die]. A practice game can skip Ogres or treat them as a "wait N seconds" penalty.
4. `exit()`: see section 7.

**Goal state for room r:** `wall[r] == need[r]` **and** `sentStarting[r] == 2` [agreed that both are required: a r/raidsecrets reply says the only inside condition is sending out your 2 starting shapes; PCGamesN says to finish with matching shapes and cleared shadows]. Having the right shapes without having sent your starting two is a known trap: you look correct but cannot leave.

---

## 6. Standard solving method ("doubles") with worked examples

The community method [agreed: Destructoid, PCGamesN, harry4gaming, gameplay.tips, Travelers Chosen]:

- **Phase A (collect your own shape):** every shape on your wall that is **not** your key shape gets sent to the statue that **holds that shape**, i.e. to the player who owns it. Repeat until your wall shows your own shape twice.
- **Phase B (hand out):** send one of your own shape to each of the other two statues. Some groups fix the order ("left-most other statue first, then to the right") so nobody waits.
- Result: you receive one of each of the other two shapes, which is exactly `need[r]`. You have also sent away 2 or more shapes, so your starting shapes are cleared.

Phase A takes between 0 and 6 sends in total, and Phase B always takes 6, so the method uses 6 to 12 sends. The Ghost interruption (section 8) fires partway through.

### Example 1: key T-C-S (L = Triangle, M = Circle, R = Square)

Needs: L `{C,S}` (cylinder), M `{T,S}` (prism), R `{T,C}` (cone). Outside builds cylinder / prism / cone.

Start: L `[T,C]`, M `[S,C]`, R `[T,S]` (2 of each shape in total).

Phase A (3 sends):
- L sends C to M (the circle statue). L is now `[T]`, M is `[S,C,C]`.
- M sends S to R. M is `[C,C]`, R is `[T,S,S]`.
- R sends T to L. R is `[S,S]`, L is `[T,T]`.

Phase B (6 sends):
- L sends T to M and T to R.
- M sends C to L and C to R.
- R sends S to L and S to M.

End: L `[C,S]`, M `[T,S]`, R `[T,C]`. All correct, and every room sent at least 2 shapes. In total 9 sends, so the 6-send Ghost trigger fires during Phase B.

### Example 1b: the one-shot 6-send solution for the same deal [inferred]

L `[T,C]`, M `[S,C]`, R `[T,S]`. L needs C and S, but only M has a C, so M must send both of its shapes `{S,C}` to L. Then R needs `{T,C}` and can only get it from L's `{T,C}`, so L sends both to R. Finally R sends `{T,S}` to M, which needs `{T,S}`. That is a pure rotation (M to L, L to R, R to M): 6 sends, everyone sends exactly their starting two, and everyone is done. This optimal solution exists only for some deals. Doubles always works, which is why groups use it.

### Example 1c: the trap
Same deal, "greedy" play: L keeps C and sends T to M. M keeps S and sends C to R. R keeps T and sends S to L. After 3 sends the walls are L `[C,S]`, M `[S,T]`, R `[T,C]`, so they look solved. But each room has sent only 1 starting shape, so nobody can leave. Each player must cycle another shape out and back in. A great teaching moment for the game: show "wall correct, starting shapes not cleared".

### Example 2: key C-S-T, with a room starting "already solved"

Needs: L `{T,S}`, M `{C,T}`, R `{C,S}`. Start: L `[T,S]` (looks solved), M `[C,C]`, R `[T,S]`.

Phase A: L sends T to R (the triangle statue) and S to M (the square statue). M has no non-own shapes. R sends S to M. Walls: L `[]`, M `[C,C,S,S]`, R `[T,T]`.

Phase A continues: M must send its C's to L, the circle statue. M sends C to L twice, so L is `[C,C]` and M is `[S,S]`. Phase A total: 5 sends. Every room now shows its own shape twice.

Phase B (6 sends): L sends C to M and C to R, M sends S to L and S to R, R sends T to L and T to M. End: L `[S,T]`, M `[C,T]`, R `[C,S]`. Solved after 11 sends.

Note: L started out looking solved, but under the starting-shapes rule still had to send both away and get them back.

### Example 3: doubled key C-C-S (variant only; it does not occur in the real encounter)

Per the sources the three statues always hold different shapes, so C-C-S cannot happen in the real raid. If we offer it as a "hard mode" variant:
- Needs: L `{T,S}`, M `{T,S}`, R `{C,T}`, so the totals are 1 C, 3 T, 2 S. Deal from `[C,T,T,T,S,S]`.
- Outside answers become prism, prism, cone.
- The doubles method breaks: "send it to the statue that holds that shape" is ambiguous for C (two owners), and T has no owner, so it has to go straight to a room that needs it. The game would need a general rule: "a room may receive any shape it still needs." That is a good puzzle, but it is not faithful to the raid, so label it as a variant.

---

## 7. Leaving the room ("escaping")

All of these must be true [agreed except where tagged]:

1. `wall[self] == need[self]` and starting shapes cleared (section 5).
2. **The outside big statue for your position holds the correct 3D shape**, and your pocket shape must match it [agreed: Travelers Chosen, Shacknews, PCGamesN].
3. Kill **both** Knights, then pick up **both** shapes so they fuse into your 3D shape [agreed]. The mirror or glass wall cannot be passed while any Knight is alive [one source: gameplay.tips, plus a commenter note that killing an Ogre respawns Knights and blocks the exit until they are killed again].
4. Walk through the back wall. You then rejoin the outside team [agreed].

The round timer stops once all three inside players are out [one source: Travelers Chosen].

---

## 8. Interruption: the inside players are "killed" and become Ghosts

- After a fixed number of shape exchanges in a round (**6**, counted across all rooms; possibly outside dissections count too), the boss "notices" and all three inside players drop dead [agreed on 6: Charlie Intel and two r/raidsecrets comments; disputed on whether outside actions count]. It is scripted, not a wipe, and happens once per round.
- Dead inside players can spectate. Their Ghosts appear in the outside hall. The death screen shows but no revive countdown starts [one source: gameplay.tips].
- An outside player picks up each Ghost and dunks it on one of the **6 pedestals near the spawn / rally point**, numbered 1-6 left to right [agreed]. Only the dead players can see which pedestal shows which Guardian; each dead player sees one other player's statue lit up and calls out "<name> <pedestal number>" [agreed: Travelers Chosen, gameplay.tips, r/raidsecrets]. That is why groups use distinctive Ghost shells.
- Correct dunk: that player is revived back in their room and carries on (e.g. finishes Phase B) [agreed].
- Wrong dunk: [disputed] PCGamesN says the player is simply sent back to retry, while Shacknews and gameplay.tips treat it as a death or fail state.
- After everyone has left the rooms, there is a second "5 of 6 become Ghosts" phase where the one living player ferries Ghosts. That belongs to the separate Ghost mini-game and is out of scope here.

For the inside practice game, model the interruption as: after the 6th send, freeze all rooms and show a short "matching" mini-task, or a pause for solo mode, then resume.

---

## 9. Open details that change implementation

- **How duplicates count as "starting shapes".** One commenter says the counter goes up when you send away the shapes you started with, "regardless of to whom". Another says doubling up and sending only the doubles clears just one shadow. Since shapes of one type look identical, the simplest faithful rule is: **count the first two sends of each room as clearing its starting slots.** The stricter alternative: a send of type `x` clears a starting slot only if `start[r]` still has an uncleared `x`, so when a room holds a received C and a starting C, the starting one leaves first. Pick one and say so in the tutorial; doubles satisfies both rules.
- **Timer length.** Sources mention a round timer ("running out of time" is a fail state) but give no number. Suggestion: 3:00 per round in the practice game, plus a no-timer practice mode.
- **Whether outside dissections count toward the 6.** For the inside-only game, count inside sends only.

---

## 10. Fail states (real encounter)

- Round timer expires [one source each: gameplay.tips, Travelers Chosen].
- Wrong Ghost dunk [disputed between retry and death].
- Inside player dies to adds; the rooms have Knights and, in some phases, Ogres [general].
- Soft-lock, not a fail: correct-looking wall but starting shapes not cleared, or outside statue wrong, or a Knight still alive, so the wall won't open.

## 11. Solo vs. party in our mini-game (design suggestion)

- **Party (2-3 players, max 3):** one player per room, as in the raid. Each player sees only their own wall, the shared key statues, and the "statue emptied" cue for teammates. Chat or quick-callout buttons ("TCS", "sending C to M") carry the communication. With 2 players, a bot runs the third room (doubles script). Race mode: separate fireteams solve identical deals, and the fewest sends or fastest time wins.
- **Solo:** either (a) control all three rooms with tabs (a pure logic puzzle; score = sends used, par = the optimal 6 when a rotation exists), or (b) control one room while two bots follow the doubles method on a fixed beat, so the player practises reading the wall, sending in the agreed order, and spotting when they may leave.
- Scoring idea: penalties for sending to your own shape's owner during Phase B, for trying to leave early, or for picking up two shapes too soon (the accidental fuse).

---

## Sources

- Shacknews Salvation's Edge raid guide: https://shacknews.com/article/140025/salvations-edge-raid-guide-destiny-2
- PCGamesN Salvation's Edge guide: https://www.pcgamesn.com/destiny-2/salvations-edge-guide
- Charlie Intel walkthrough: https://charlieintel.com/destiny/destiny-2-salvations-edge-raid-walkthrough-how-to-finish-all-encounters-328473
- Travelers Chosen (Google Sites) Verity guide: https://sites.google.com/view/travelerschosen/guides/salvations-edge/verity
- gameplay.tips full raid guide (and its comments): https://gameplay.tips/guides/destiny-2-the-final-shape-salvations-edge-full-raid-guide.html
- harry4gaming Verity write-up: https://harry4gaming.blogspot.com/2024/06/salvations-edge-raid-veritys-fourth.html
- Destructoid Verity guide (search snippets only; direct fetch blocked): https://www.destructoid.com/destiny-2-salvations-edge-fourth-encounter-raid-guide-verity/
- r/raidsecrets "Salvation's Edge 4th encounter Verity guide" and comments (search snippets only; mirrors were down): https://www.reddit.com/r/raidsecrets/comments/1dbieuq/
- r/raidsecrets "Verity: how to tell if you can escape" (snippets only): https://www.reddit.com/r/raidsecrets/comments/1e5nz8t/
- r/raidsecrets Verity challenge threads (snippets only): https://www.reddit.com/r/raidsecrets/comments/1e4wyek/
- Verity Sim (outside role, confirms the callout-to-3D rule): https://creechywolf.itch.io/verity-sim
- Destinypedia Salvation's Edge page (no encounter-level detail found): https://www.destinypedia.com/Salvation's_Edge

---

## Fact-check

I checked this write-up against sources it had not fully read: the Destinypedia **Salvation's Edge** page (its raw wikitext has a long Verity section, so "no encounter-level detail found" is wrong); the full comment trees of the four r/raidsecrets threads, pulled from the Arctic Shift Reddit archive (1dbieuq guide, 1e5nz8t "how to tell if you can escape", 1e4wyek "Varied Geometry challenge discussion", 1e46wot dissect thread); the r/raidsecrets "raid race summary" thread (1dccfhe); and a fresh read of the Shacknews and PCGamesN guides. I also brute-forced every legal start with a small script (scratchpad `scripts/verity_bfs.py`).

Verdicts: **CONFIRMED**, **WRONG** (with the correct rule), **PARTLY WRONG**, **UNCONFIRMED / DISPUTED**.

### A. Biggest corrections (these change the program)

1. **The starting deal (section 5, "start constraints"): WRONG.** Not every deal of `[C,C,T,T,S,S]` happens. **Every room always starts with at least one copy of its own key shape.** Destinypedia: the wall shows "either a shape their statue is holding and another shape they don't, or two of the shapes their statue has". r/raidsecrets agrees: "the statues are guaranteed to always be holding at least 1 of the same shape as the call out, just like the inside walls" (D3fN0tAB0t), and "that's why you can never have a pre-finished wall" (Hiegutepztwa). Every worked example in the threads fits this ("Ttc Ccs Sst", "TCS: TS CT SC").
   - Correct generator: `wall[r] = {key[r], p[r]}`, where `p` is a random **permutation** of {C,T,S}. That gives 6 deals per key and 36 states in total. The totals are still 2 of each shape.
   - The deal comes in three kinds: all rooms doubled (p = key, the "jackpot"), one room doubled and two rooms holding each other's shape, or no doubles at all (a 3-cycle).
   - So **Example 2 (L starts `[T,S]`, "looks solved") is an impossible start.** Delete it or label it a variant. Destructoid's "some start with both needed shapes" is wrong or misread.
2. **Phase-A send counts (section 6): WRONG.** With legal deals, Phase A takes 0, 2 or 3 sends (one per room whose second shape is not its own). So "doubles" uses **6, 8 or 9** sends, not 6 to 12.
3. **"The one-shot 6-send solution exists only for some deals" (Example 1b): WRONG.** A BFS over all 36 legal starts finds a **6-send solution for every one of them**, under either exit rule in item 4. Six sends is always the minimum, since each room has to send twice or receive twice. Use 6 as par for every deal. The commenter MarkAntonyRs agrees: "2 trades per person is the minimum required, but you can do it with any starting combination."
4. **The exit condition (sections 5, 7, 9): DISPUTED. The write-up's "send away your 2 starting shapes" is only one of two community models.**
   - Model A, "send out both starting shapes": Weeb-Prime, Yuratul1, PuffCandySmash28, IncomeSome496, and the write-up.
   - Model B, "**receive each of the two non-own shapes at least once**, from anyone": the OP of 1e5nz8t (sboy97), MarkAntonyRs, natpvs, ProJagerMain, TJW07. These came later (July 2024) and were tested during the Varied Geometry challenge.
   - The test that tells them apart is "double up, then send both of your own shapes to the statue on your right". That satisfies A but fails B, because each player then only ever receives one non-own shape type. Several groups report that this **could not leave** (coupl4nd; TJW07: "you usually don't fulfill the requirement of cleansing the shapes"). That is evidence for **B**.
   - Both models agree on the doubles method, the 3-cycle "send both to the one who needs both" method, and the greedy trap in Example 1c. So the worked examples 1, 1b and 1c are still valid.
   - Recommended rule for the game: require **B** (it fits the later and better-tested reports). Optionally also require A. Doubles satisfies both, so the tutorial will not contradict either.
   - The in-game "Shadows Removed" stat on the wipe screen goes up only when you send someone a shape that is **not** their own (sboy97). That fits B.
5. **The escape key must be the "complement" mixed shape (sections 4 and 7): WRONG, or at least incomplete.** The rule confirmed during the Varied Geometry challenge, with players posting completion screenshots, is: **any 3D shape that does not contain your statue's 2D shape**, provided the outside big statue in your position holds the **same** 3D shape. So the Circle player can leave with a prism (T+S), a pyramid (TT) or a cube (SS).
   - Sources: cheese_topping, CptRageMoar, RelationshipSuch6900, and the 1e5nz8t OP's table ("S: CC / TT / CT").
   - The complement (cone / cylinder / prism) is the standard, no-comms choice, and it is what every guide teaches. "Pure" keys only work once the shadows (model B) are cleared.
   - The exit check should be `wall == key3D && key3D excludes key[r] && outside[r] == key3D`, with key3D defaulting to the complement.
   - Note: the complement of C is **T+S, which is the prism**. Section 4's mapping (key C gives prism, T gives cylinder, S gives cone) is **CONFIRMED** correct.
6. **What triggers the Ghost interruption (section 8, "after 6 sends"): DISPUTED, not agreed.**
   - "Exactly 6 exchanges, solo room **or group realm**" (Jgugjuhi, two comments).
   - "At least 6 dunks in solo rooms, and it must happen before you can leave" (badmanbad117).
   - "3-4 inside sends" (HollowNightOwl).
   - "Probably time based" (Zhentharym, the guide's author).
   - Destinypedia: "once at least one of the inside team have removed their designated shapes".
   - What is solid: it happens **once per round**, it is a staged death (Destinypedia: "the only time in Destiny history where the death mechanic is mandatory"), and in practice it comes before anyone escapes.
   - Game rule: fire the interruption once per round at a configurable trigger (default: the 6th send, counting inside sends only), and do not let anyone exit before it has fired.
7. **A wrong Ghost dunk: mostly resolved, not a 50/50 dispute.** Destinypedia: "If a ghost is deposited to the wrong guardian, that **depositing player** will be killed instantly." Shacknews ("will cause that player to die") and PCGamesN ("you will die") agree that it is a death. PCGamesN's "retry" wording seems to describe the trapped player, who stays trapped and can be dunked again.
8. **The round timer (section 9, "no number given"): WRONG.** Destinypedia gives a **3 min 30 s** wipe timer called "Imminent End". It starts when the glowing statues are touched, is hidden once the team is reunited, and comes back for the final freeing, which must be done **within 1 minute**. PCGamesN confirms the "Imminent End" countdown but gives no length. One source gives the number, so treat 3:30 as **UNCONFIRMED but best available**. Use 3:30, not 3:00.

### B. Rule-by-rule verdicts

| Section / claim | Verdict | Notes |
|---|---|---|
| 1. Shape names, 6 combos | CONFIRMED | The Destinypedia buff list matches: Trigon, Quadrate, Orbicular, Pyramidic (TT), Trilateral (TS prism), Cuboid (SS), Cylindric (SC), Spheric (CC), Conoid (CT). Don't reuse those buff names in our game. |
| 2. 3 random players teleported, one per room, replica rooms | CONFIRMED, with a caveat | It is **not fully random**. Destinypedia and LovelyLlama (r/raidsecrets): two players standing in the "inside" half of the hall are always taken, plus one random player from the statue half. Exodus09 says the 3rd round's pick is fully random. Irrelevant to the mini-game. |
| 2. Started by the outside team touching the statues | CONFIRMED | Destinypedia: interacting with the "three glowing statues" starts it. |
| 2. 3 rounds | CONFIRMED | Shacknews, PCGamesN and Destinypedia ("repeat this process twice more"). |
| 3.1 Three statues L/M/R, same order and same shape in every room | CONFIRMED | r/raidsecrets guide 1dbieuq plus Destinypedia. |
| 3.1 All three statue shapes differ | CONFIRMED | 1dbieuq: "Each statue has a different symbol". |
| 3.1 How a player knows which statue is theirs | WRONG (it *is* documented) | The statues **look like the players** (gear and transmog), and update live when gear changes (Destinypedia; Zhentharym). For our game, a "YOU" label or the player's avatar colour is the faithful stand-in. |
| 3.2 Wall shows the 2 shapes; it alternates, or shows a transform for a double | CONFIRMED | PCGamesN, Destinypedia ("fluxing between two shapes"), 1dbieuq. Extra: a room with **no** shapes shows a star/sun-like shape (WH173F4C3, one source). |
| 3.2 Shadows graphics setting needed | CONFIRMED | PCGamesN and several 1dbieuq comments. Not relevant to us. |
| 3.3 Two Knights per room, dropping the wall's shapes | CONFIRMED | PCGamesN ("Kill both Knights", "both of the Splintered Curators") and Shacknews ("two Knights"). Destinypedia: "the knight will drop a shape that is being projected on their wall". |
| 3.3 / 5.3 Ogre trigger | DISPUTED, leaning towards "on receive" | Destinypedia: a Revenant Ogre spawns "if a guardian **receives a shape or loses one on the ground**", and killing it respawns the Knights. Shacknews agrees (each send sends an Ogre). PCGamesN and Destructoid say the Ogre comes after both Knights die. Since all of these are about pacing, it is fine for the game to simplify. |
| 3.4 The cue for other players' progress | DISPUTED | Model A (Yuratul1): a player's statue stops holding its shape once that player has sent their first two. Model B (sboy97): in **your** room, a statue's shape disappears once **you have received** that shape. Your own statue's shape never disappears. Immediate-Promise668 has a third version ("disappear when anyone dunks on them"). Pick the cue that matches the exit rule you choose (item A4). With model B, "all other statues empty in my room" means "I'm clear". Read the callout **before** shapes start vanishing. |
| 3. Outside team can't see inside | CONFIRMED | |
| 4. Callout left to right; outside builds the complement on each statue | CONFIRMED as the standard method | See A5: pure keys are also legal. |
| 5. `deposit` only onto the **other two** statues | CONFIRMED | Destinypedia: "any of the statues except their own". Gameplay.tips' "your statue" is sloppy wording. |
| 5. Extra restriction: not onto "a guardian they've already interacted with in a rotation" | UNCONFIRMED (Destinypedia only) | Several Reddit players report sending **both** shapes to one statue (Yuratul1: "Both to one, one to each, or both to other"; MarkAntonyRs' 3-cycle method). Do not enforce it. |
| 5. Deposit effect: `wall[self] -= x`, `wall[target] += x` | CONFIRMED in effect | Shacknews: "one less of that shape on your wall"; "it will start to appear on your wall". |
| 5. A wall can hold 3-4 shapes | DISPUTED | Zhentharym (1dbieuq): "each player cannot have more than two symbols, so the additional symbol will only take effect if that player sends one of their symbols away" (a queue model). iccs (1dccfhe): "they have three shapes in their stack ... you can never leave with an extra shape in your stack". Legal deals (A1) keep every room between 0 and 3 under doubles, so `[C,C,S,S]` (Example 2) never happens. Safe model: multiset, show the first 2 on the wall, and exit needs **exactly** 2. |
| 5. Picking up a 2nd 2D shape fuses into a 3D shape | CONFIRMED | PCGamesN, Destinypedia ("acquire both shapes at once without depositing"). Wording bug: "pickUp only allowed if your hand is empty" contradicts "picking up a second ... fuses". The real rule is that picking up a 2nd shape while holding one fuses them, and a fused hand can't deposit. Picking up a 3D shape that contains your own shape makes escape impossible (Destinypedia). |
| 5. Goal = `wall == need` and `sentStarting == 2` | PARTLY WRONG | See A4 (exit rule disputed, use "received both non-own") and A5 (key can be a pure shape). |
| 6. Doubles method description | CONFIRMED | Destinypedia describes exactly this. Send counts are wrong; see A2. |
| 6. Example 1 (TCS; `[T,C] [S,C] [T,S]`) | CONFIRMED valid | A legal 3-cycle deal. The sends and end state are right. |
| 6. Example 1b (rotation in 6 sends) | CONFIRMED, but the closing claim is WRONG | A 6-send solution exists for **every** legal deal (A3). |
| 6. Example 1c greedy trap | CONFIRMED | It fails under both models A and B. |
| 6. Example 2 | WRONG | Illegal start (A1). |
| 6. Example 3 doubled key | CONFIRMED as non-canonical | Keep it labelled as a variant only. |
| 7.2 Outside statue must match the carried 3D shape | CONFIRMED | Travelers Chosen, Shacknews, PCGamesN, and D3fN0tAB0t ("The 2 key shapes have to match the outside statue 2 shapes"). |
| 7.3 Both Knights killed, both shapes picked up | CONFIRMED | |
| 7.3 Can't pass while a Knight is alive | UNCONFIRMED | Single source. |
| 7.4 Walk through the back glass wall | CONFIRMED | Visual: the glass **shatters** once everyone is allowed out (Immediate-Promise668). |
| 7. Outside must also hold some 2D shape for the inside to leave | UNCONFIRMED (new claim) | Egreogre49 (1dbieuq): "People in the spawn room need to kill a knight and pick up a shape, literally any shape". Single source; ignore it. |
| 7. Timer stops when all three are out | CONFIRMED | Destinypedia: the timer "temporarily vanish[es]" on reunion. |
| 8. Inside players drop dead; staged; once per round | CONFIRMED | Trigger disputed (A6). |
| 8. Ghosts appear outside; outside player dunks each at the spawn statues/pedestals | CONFIRMED | Destinypedia, 1dbieuq. Destinypedia: each trapped player sees "three glowing pedestals, one of which contain[s] one of their trapped peers". 1dbieuq: each sees "the statue of one of the other solo players glowing". Distinct Ghost shells and fashion matter. |
| 8. Pedestals numbered 1-6 left to right | UNCONFIRMED as an in-game numbering | It is a community callout convention. Destinypedia only says to read the empty pedestals left to right in the final phase. PCGamesN mentions "in left-to-right order" for the final phase. |
| 8. Wrong dunk | Mostly resolved | The depositor dies (A7). |
| 8. Final "5 of 6" phase after each round, one survivor ferries | CONFIRMED | It follows the Unstoppable Ogres wave. Must be done in **1 min** (Destinypedia). |
| 9. Duplicate counting | Superseded | With model B there are no duplicate-counting problems: track `received[r] ⊆ need[r]` as a set. |
| 10. Fail states | PARTLY WRONG | The timer is 3:30 (A8). A wrong Ghost dunk kills the depositor, which is not an instant wipe. Dying inside to adds is plausible but no source is specific. |

### C. Corrected state model (drop-in)

```
deal:    key = random permutation of [C,T,S]; p = random permutation of [C,T,S]
         wall[r] = [key[r], p[r]]                 // always contains own shape
need[r]  = {C,T,S} - {key[r]}                     // default (complement) key
received[r] : set<Shape>                          // non-own shapes ever received
deposit(r -> g, x): g != r; x in wall[r]; wall[r]-=x; wall[g]+=x;
                    if x != key[g]: received[g] |= {x}   // "shadow removed" for g
interrupt: once per round, at send #6 (configurable); no exit before it
canExit(r): interruptDone && received[r] == need[r]
            && wall[r] is exactly 2 shapes forming K, K excludes key[r]
            && outside[r] == K               // K = complement unless the "pure" variant is on
par = 6 sends for every deal; doubles = 6 / 8 / 9 sends (0 / 1 / 3 doubled rooms)
```

### D. Sources used for this fact-check
- Destinypedia, Salvation's Edge (raw wikitext, Verity section): https://www.destinypedia.com/index.php?title=Salvation%27s_Edge&action=raw
- r/raidsecrets 1dbieuq "Salvation's Edge 4th Encounter (Verity) Guide", full comments via the Arctic Shift archive: https://www.reddit.com/r/raidsecrets/comments/1dbieuq/
- r/raidsecrets 1e5nz8t "Verity - How to tell if you can Escape", plus comments: https://www.reddit.com/r/raidsecrets/comments/1e5nz8t/
- r/raidsecrets 1e4wyek "Verity Challenge Discussion" (Varied Geometry), plus comments: https://www.reddit.com/r/raidsecrets/comments/1e4wyek/
- r/raidsecrets 1e46wot "Dissecting in Verity trivialized", plus comments: https://www.reddit.com/r/raidsecrets/comments/1e46wot/
- r/raidsecrets 1dccfhe "Salvation's Edge raid race summary", comments: https://www.reddit.com/r/raidsecrets/comments/1dccfhe/
- Shacknews guide (re-read): https://shacknews.com/article/140025/salvations-edge-raid-guide-destiny-2
- PCGamesN guide (re-read): https://www.pcgamesn.com/destiny-2/salvations-edge-guide
- Archive API used to read the Reddit threads: https://arctic-shift.photon-reddit.com/api/comments/search?link_id=<id>
- Not reachable: Mobalytics and Sportskeeda (403); the Bungie.net forum bug thread 264048474 (needs JavaScript; a search snippet suggests "collect your own symbols first to dispel a shadow", a third shadow theory); YouTube guide qQ8m9CGAXGY (no description retrieved).
