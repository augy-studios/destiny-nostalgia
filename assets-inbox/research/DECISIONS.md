# Verity and Oracles: the owner's decisions (21 Dec 2026)

These override anything in the research notes that disagrees.

## Both games
- Use ORIGINAL Destiny assets wherever they exist (owner's call; non-commercial fan
  project). Sounds and pictures come from assets-inbox/sourced/. Where no original exists
  yet, use a clearly named stand-in file at the final path so the owner's clips can drop
  straight in later (see assets-inbox/sourced/MAPPING.md for what is missing).
- Build the 3D scenes with Three.js (the site already ships it for Destinillion:
  see js/play/destinillion-journey.js `settings.threeUrl` and how it is lazy-loaded and
  saved for offline). Oracles: the Vault of Glass oracle ring. Verity: the inside rooms
  and the outside statue hall.
- Every 3D scene needs a plain keyboard/screen-reader path too (buttons for every
  oracle / statue / shape), and reduced motion = no camera swoops.
- Friendly, casual player text. docs/code-style.md applies to every line.
- New database objects, if any, go in migration 013 or later. 001-012 are frozen.

## Oracles (Vault of Glass)
- 7 oracles at L1 L2 L3 M R1 R2 R3, each with its real tone
  (assets-inbox/sourced/audio/oracles/oracle-<spot>.mp3).
- 5 waves: 3, 4, 5, 6, 7 oracles. Each wave plays its order twice (flash + chime),
  then all of them appear and must be shot in that order within about 12 s.
- Two choices with their own boards: "Ranked" (one mistake or timeout ends the run;
  score = waves cleared + speed) and "Practice" (a mistake = Marked for Negation, the
  same wave replays; unranked, no board).
- Party: race on the same seed (existing party system).

## Verity (Salvation's Edge, 4th encounter)
One gallery card, start panel choices, each with its own board:
1. Dissect (outside): statues hold 3D shapes, kill knights for 2D shapes, dissect to
   swap so each statue ends on the right 3D shape for its callout.
2. Inside: one player per room; read your room's left/middle/right shapes, send shapes
   through the walls.
   EXIT RULE (owner): a player may leave only when they have RECEIVED both of their
   non-own shapes AND have COLLECTED both of those shapes in their inventory (holding
   the 3D shape made from them).
3. Ghosts (the "Catatonic Decimation" fake death, 5 of 6 dead, match Ghosts to
   Guardians). Solo role is RANDOM each round: sometimes you are the survivor carrying
   Ghosts to pedestals from the dead players' callouts, sometimes you are one of the
   dead and must call out the one statue you can see before time runs out.
4. Full encounter: like the raid. Each of 3 cycles = Inside, the 3-dead Ghost event
   partway through, Dissect, then the 5-of-6 Ghost event. 3:30 per cycle. A wipe ends
   the run.

Party:
- Race: everyone plays the same seed, fastest correct wins. Any party size.
- Co-op: one player per room for Inside/Dissect/Full, up to 3 players; bots fill
  empty roles. Ghosts co-op takes up to 6 real players, each seeing only what their
  role sees; bots fill the rest. Co-op is NEW to the party system (see ENGINE.md 6.2).
