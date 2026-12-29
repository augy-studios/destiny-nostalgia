# Tower [Destiny 2]: the Courtyard, its west deck, and everything far off

Goal (site owner's standing wish, 22 Dec: scenes as close to the real place as possible): make ours read as THIS Courtyard.
Time of day is settled: **bright day**, like the video. Video: towernew.mp4; times are also the names of the stills in
frames/tower-new/. Contact sheets: study/ttc-check/ (a 2:29-3:01, b 3:03-3:43, c 3:45-4:11, d 4:13-4:59, e and f large, g 4:29-5:11,
h large). `tower-two-court-ours.jpg` = six views of ours, but of the DUSK version (see "Where to start").

## Where to start (read first)
- The worktree `spire` holds an UNCOMMITTED DUSK version: tower-two-dusk.js, tower-two-fleet.js, DUSK_WAY, dusk airLight, extra "roof"
  lamps, brighter foyer lamps, new picture. The released version (rel2, HEAD 4b0c53b) and `towerfix` are ALREADY in daylight.
- So do not undo dusk by hand: do not take spire's tower-two changes. Start from `towerfix` (daylight, plus the new ruin of the old
  Tower), or from the main branch after its release. Only non-light changes in spire (-paint, -houses, -passage, -tree, -west) may be worth
  a look with `git diff`.
- The daylight there still needs tuning, and the Traveler there is still broken (polish/shots/towerfix-sheetb2.jpg).

## How far to trust the numbers
Sides, order and shapes are sure. Lengths and heights are GUESSES from the 2 m Guardian and stairs: expect 30 percent error.
Colours are small samples from the screen, haze included: match them on our screen, do not paste them as tints.

## Compass (checked, same as ours)
+z = City and Traveler, -z = mountains, +x = Hangar, -x = Bazaar. Facing the City, LEFT is +x (tree, blue bay), RIGHT is -x (gallery,
sails, west deck). Sun about 40 degrees right of the Traveler and 40 high (4:35): SUN_WAY can stay.

## Route
| Time | Place | Facing |
|---|---|---|
| 2:29-2:38 | from the Hangar, ochre road, broad steps up | west; Traveler and tree on the left |
| 2:39-2:47 | under the bridge | south-west, then round to the open north edge |
| 2:49-2:57 | out on the plaza, past the monument on its LEFT (+x) side | south |
| 2:59-3:09 | left path along the hedge; sunken garden on the RIGHT | south |
| 3:11-3:53 | balcony | west (3:17-3:25), south (3:31), east (3:41-3:47), west |
| 3:55-3:57 | off the balcony | north |
| 3:59-4:07 | between two flower tubs, down the garden's EAST terrace | west, then north, looking back south at 4:05 |
| 4:09-4:13 | north landing, right under the monument | south, then west |
| 4:15-4:20 | up the garden's WEST terrace, out between two tubs | south |
| 4:21-4:31 | west deck (Shaxx) | west, south-west |
| 4:33-4:41 | its west rail, looking up at sun and sail | west |
| 4:43-4:57 | service way along the gallery's outer (west) wall | NORTH |
| 4:59-5:03 | it meets the covered way; LEFT through a horseshoe arch into the Bazaar's yard | west |

## Plan, seen from above (north up, so west is LEFT)
```
              N  open edge, mountains
   ===================== BRIDGE =====================
                blue and white slanted stripes
  service |gallery|            plaza            | blue bay
  way     |       |    ( MONUMENT on a round )  |
  (runs   |vaults | walk (  plinth, z ~2..6  )  | blue path
   N-S)   |gilt   |hedge|  north landing |hedge |
  <-Bazaar|relief |  W   |  broad steps  |  E   | orange ring on floor
   arch   |       |terra-|   ROUND COURT |terra-|
          |       |ce    |   long bed    |ce    |   RED TREE
   -------+       | steps|               |steps | broad steps
   WEST DECK      | tubs |  open to City | tubs |
   (Shaxx)          =planted footbridge=        | BALCONY
              S  City, Traveler
```
In our metres: garden about x -9..6, z 7..33 (PIT is x -6.4..8.2, z 4..31). Leave a walk of about 3 m in front of the gallery (x -12.4): people
stand there behind the hedge (4:15). The left path (x > 6) stays. Service way: x -46..-37, from z 43 north to WAY at z 19.8.

## Colours on screen
| | Video |
|---|---|
| Sky high / over the Traveler's flank / low | #52679f to #657fc0 / #7b97d1 / #8199c8 to #8a9cca |
| Plaza floor in sun | #c4a9a9 to #d4c4cc; in haze or shade #b1a4ae |
| Blue floor band in sun | #767aa1 to #8183af (in shade about #535976) |
| Garden stone in sun | #d6c4c4 to #e8dcde |
| Monument stone | #c0b6bb |
| Damaged wall (3:25) | #85858e |

## Fix list, most visible first
1. **Whole Traveler** (3:31, 2:55). tower-two-far.js: drop the wound (`deepAt`) and all shards; tower-two-shades.js, far kind 3: drop cracks and
   blue glow. Smooth and pale, lit from the upper right, blue and hazy lower left, few small dark specks. TRAVELER is also too big and too
   high: it is 0.29 of the picture wide at 3:31, ours 0.46. Its lower edge sits just above the horizon and melts into a band of cloud.
   Try at [60, 930, 2500], radius 800, then compare at 3:31 and 2:55.
2. **Clear blue day** (2:55, 3:31, 3:15). Bluer than our daylight now: deep blue sky, thin wisps, long thin ship trails, brighter torn
   cloud round the sun, pale haze low down. Warm white sun with firm shadows. Under the bridge almost black.
3. **The monument** (2:51-2:57, 3:57, 4:11), clearly the landmark; it replaces the empty plaza middle. Two tall pale stone blades side by side
   with a narrow slot between them, open to the sky; tips cut slanting, outer edges leaning in. At about 45 percent of the height each blade kinks and
   becomes a leg that splays OUTWARDS, so the whole is an upside down Y with an open passage under it. Inner faces and the undersides
   of the legs are gold, ribbed. Fine circles and spokes are engraved across both blades at the kink.
   Legs stand on heavy pale blocks; the west block is bigger, with carved panels and a round gold lattice in a ring of beads (4:11),
   ivy at the foot. Round low plinth with a white kerb; curved black and white striped steps on its west side (2:55).
   Guess: 11 to 15 m high (take 13), 8 to 9 m wide at the feet, about 2 m deep. You can walk or look through under it, into the garden.
4. **The pit goes, a sunken garden comes** (3:03, 3:59-4:19). `buildFloor`, PIT, `pitEdge`, `floorAt`, dusk/clutter/paint users of PIT.
   - NORTH LANDING right behind the monument, a little below the plaza. From it one very broad flight goes down south to the court (4:07, 4:09).
   - EAST and WEST TERRACES: from the landing each runs south along its hedge, level, then one flight UP (about 9 risers in the east, 4:05;
     4 or 5 in the west, 4:17) to an exit between two tubs: east to the path by the balcony, west to the deck.
   - COURT, about 3 m below the plaza: pale round floor with dark rings, a long rectangular BED on the axis towards the City, blue and gold patterned
     tiles, a gold rim, flowers in it (4:01). Possibly under very shallow water. Dials or lamps on four short square stone posts round it.
   - WEST RETAINING WALL, curved, below the west terrace: three round arches, then long low niches with candles and gold trinkets, a round
     gold medallion at its north end (4:01, 4:07).
   - SOUTH END is OPEN to the City, no wall: only a dark steel footbridge on thin posts, thick with plants, crosses high over the gap (3:03, 4:05).
     Nobody walks on it. Flat round stones or pads lie at the edge (3:59).
   - Red leaves on the pale flagstones; thin white parapets; string of tiny lights in the hedges (keep these).
5. **Hedges, tubs, floor** (3:03-3:09, 3:57). Waist high ivy hedge with small white flowers along the left path, another before the gallery. Big
   eight-sided pale stone tubs with a gilt lattice panel, violet flowers. Floor pale and clean, one broad blue band down the left path,
   ending in an angled corner at the balcony; thin orange ring on the floor. Blue and white slanted stripes before the bridge stay.
6. **Zavala stands on the balcony** (3:41, 3:49): bald, blue skin, white and red armour, white cloth with a red mark, at the rail left of the round mark.
   Add him if the builder makes figures (we have none); otherwise leave the spot free. Rest of the balcony stays.
7. **City by day** (3:31, 3:49, 3:41). Dense low blocks, many red roofs, right below; taller glassy blocks to the left; green land, a grey lake or river to the
   right, one or two pale needle towers, drifting low mist. No regular grid of equal blocks as in ours.
8. **City wall** (3:41, 3:25). Straight ahead no wall, only hills in haze: our clean ring there is wrong. To the LEFT it does run on, pale and
   ribbed, thinning into haze below snowy mountains. To the RIGHT, close by, a dark, ragged, scaffolded stretch with pipes and antennas.
9. **West deck** (4:21-4:31). One step up from the garden exit over gratings; diamond plate, then a big ROUND RED CLOTH or painted floor with a white mark; red
   and white posts with a red roof cloth; torn red flags with a white bird mark; a Fallen-like machine hangs on wires and a horned skull in a net; screens and
   green cases on the right; potted trees and orange rails at the west edge. Compare with `buildShaxx` first: much is there already.
10. **Service way** (4:43-4:57), NEW: from the deck's west side north along the gallery's outer wall. Right: wall blue below, pale above, bundle of
    pale pipes along its foot. Left: orange rail, a deep gap with an orange stair or lift frame, machines below, and beyond the gap a grey wall
    with a round sign and "BAZAAR". Floor: plate, then open grating, then plate. Red sails on a white steel frame high above, ivy.
    It ends at a dark red carpet that crosses it: right to the Courtyard (our WAY), left to the pale horseshoe arch into the yard (our FOYER).
    Today `buildWay` closes this with walls: open its south wall between x -46 and -37, add the floor box, and check partAt and the light grid.
11. **Gallery front** (4:15, 4:17): thick pale posts that flare at the top, lower wall blue, a gilt figure in a tall niche between two lit vault
    terminals. Ours has these; check only that the arches are not too prominent. Hanging ivy from the upper edge, red-orange sails above.
12. **Mast** at x -7.4 with a flag (`buildEdge`): remove, the garden's open end is there. Benches and rail there go too.
    A small grey box with an aerial stands on the south edge near the west deck instead (4:05, 4:19).

## Order of work
A: 1, 2, 7, 8 (whole map, one builder, shared with the Hangar part). B: 3, 4, 5, 12 (one builder: same floor). C: 9, 10, 11. D: 6.
B and C can start now, on `towerfix`; judge their colours after A.

## Keep
Bridge with painted feet and dark belly; red tree on the left with its broad steps; gallery with sails on the right; blue bay in the east;
angled balcony with leaning rail and round floor mark; open north edge with mountains.

## The broken old Tower
From the balcony to the left (3:41-3:45): pale, red bands, broken top, near, leaning. `towerfix` already builds it as the old Tower of Destiny 1 with a way
in (tower-two-old*.js). Do not touch it here. Its first test pictures are still rounder and fatter than the video, which shows flat slanted
faces and torn open floors on the side: tell its builder.

## Not shown, do not claim it is real
- Shop insides, the sunken bay close up, the outer wall from below, roofs from above, any other time of day.
- Giant with a blue crest near the tree (3:01-3:09), other Guardians, the glowing gold figure on the balcony: players or passing guests, leave out.

## Checked
Second reader: 48 stills from 2:29 to 4:59 as sheets, 12 more to 5:11, about 20 large; code of spire, rel2 and towerfix compared. No new browser runs.
Changed:
- The first version told builders to make "own designs, no copied shapes". That was its writer's own limit, not the owner's; it goes
  against the wish quoted at the top. Replaced by what the stills show.
- Biggest mistake: "daylight instead of dusk" as rework. Dusk exists only uncommitted in `spire`; released code is day already.
- Wrong: "No Zavala on the balcony". He is there, face visible at 3:41.
- Wrong: the service way goes towards -x. It runs NORTH along the gallery's west wall and then meets the covered way.
- Wrong: garden with steps "at both ends". It has a north landing, two side terraces and an open south end. Our PIT box is also not its outline.
- Wrong: the wall is gone everywhere but right. It is seen far off on the left too.
- Wrong: the old Tower as an open question. `towerfix` settles it.
- Floor and blue band colours were from shade; sunlit values added. Traveler: lower as well as smaller.
- New: shape of the monument, footbridge, bed, posts, niches, compass, plan, order of work.
Still uncertain:
- All sizes, above all the monument's height and the garden's depth and length. Step counts plus or minus 2.
- Whether the bed holds water; what the four posts carry; whether the footbridge can be walked.
- How far the service way is from the deck in the real place; fitted to our existing rooms.
- Traveler numbers in 1 come from picture width only; the two cameras may have different angles of view.
