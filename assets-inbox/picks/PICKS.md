# Owner's sound picks (21 Dec 2026, batch 1 page)
Files are in /tmp/claude-0/s/883262768916/scratchpad/clips-out/page/audio/
- oracles-complete-a.mp3  -> Oracles: encounter/wave cleared
- oracle-shatter-a.mp3    -> Oracles: oracle shatter
- finish.mp3 (the CURRENT Destinillion finish sound) -> keep as it is
- ui-objective-complete-d.mp3 -> objective / triumph complete ping
- correct-b.mp3  -> accept / correct
- wrong-c.mp3    -> deny / wrong
- tap-b.mp3      -> menu tap
- tick-d.mp3     -> hover tick / last-seconds tick
- Flights: NOT the launch-button whooshes. Use the jumpship orbit ambience (MajCorpsie source) as a quiet
  drone that fades in for each flight and out on arrival; owner wants the white noise turned down
  Owner picked variant C: /tmp/claude-0/s/883262768916/scratchpad/drone/ship-c.mp3 (nearly no hiss, 30 s seamless loop, -24 LUFS).

## Batch 3 picks (owner, 21 Dec) — these override earlier picks
- Orbit music loop (Destinillion background, under the whole run, fades on results; own volume switch): batch 3 orbit-music-c
  (10-years compilation track 7 from 22:15, 1346.2-1432.2 s, 86 s seamless loop) -> final-picks/orbit-music.mp3
- Oracle shatter: batch 3 oracle-shatter-a (SpaceTruckin VoG 913.95 s) REPLACES batch 1's pick -> final-picks/oracle-shatter.mp3
- Oracles complete: batch 3 oracles-complete-b (SpaceTruckin 944.2 s, 2.2 s) REPLACES batch 1's oracles-complete-a -> final-picks/oracles-complete.mp3
- R2 oracle chime ONLY: batch 3 oracle-chime-check-b (SpaceTruckin 957.1 s raid clip, music underneath) replaces the trainer R2 tone;
  the other six oracles keep their trainer tones -> final-picks/oracle-R2.mp3 (trim to the single chime if it holds more than one; keep its level matched to the other six)

## Batch 2 picks (owner, 21 Dec)
- Verity complete: batch 2 verity-complete-c -> audio/verity-complete.mp3
- Oracles complete: none of batch 2 are good (keep batch 3 oracles-complete-b -> audio/oracles-complete.mp3)
- Orbit music: batch 2 orbit-music-d (View from Orbit, 52 s loop; very quiet, needs gain, small dip at the join)
  -> audio/orbit-music-view-from-orbit.mp3. The owner wants it to play AT THE SAME TIME as batch 3's pad
  (audio/orbit-music-pad.mp3, 86 s): two independent loops layered under the run, balanced so neither drowns the other.
- Marked for Negation (wrong oracle): none are good. Owner asked for more videos to be found (timestamped links for the owner to download).
  Until then the wrong-oracle moment has no sound of its own.
- Oracle shatter: batch 3's SpaceTruckin a (audio/oracle-shatter.mp3), NOT batch 2's Uru a.
- "The rest are good" (batch 2's recommended candidate for each):
  - Out of time (team wipe): team-wipe-a -> audio/team-wipe.mp3
  - Respawn restricted: respawn-restricted-a -> audio/respawn-restricted.mp3
  - Activity complete (strike finish): activity-complete-a -> audio/activity-complete.mp3
  - Verity shape pickup / deposit / statue change / fuse / ghost revive / wipe: the A candidate of each -> audio/verity-<name>.mp3

## Negation (owner's picks from the Marked for Negation page)

- `audio/marked-for-negation.mp3` = mark-applied-a (MJCaboose000, 25.03-26.60 s): plays when a player shoots the wrong oracle and is marked.
- `audio/ritual-of-negation.mp3` = ritual-detonation-d (Omnishambles, 3.51-5.20 s): the Ritual of Negation boom that wipes the team, about 12 s after the mark.
- `audio/wrong-oracle-moment.mp3` = wrong-oracle-moment-mj-a (MJCaboose000, 15 s from the mark to the boom): the whole moment in one file, for a replay or a demo; the game itself plays the two short sounds above at the right times.

## Where they are now (22 Dec 2026)

Every Destinillion pick is in the game: correct-b, wrong-c, tap-b, tick-d, ui-objective-complete-d (reaching a stop),
flight-hum (under each flight) and both orbit music loops, layered. finish.mp3 is kept. timeout.mp3 has no pick yet,
so it is still the CC0 one.

Later (22 December 2026): the owner replaced both orbit music loops with whole orbit tracks from the uploaded
soundtracks, one at a time in a random order (main-site/api/_lib/orbit-music.js has the list).
