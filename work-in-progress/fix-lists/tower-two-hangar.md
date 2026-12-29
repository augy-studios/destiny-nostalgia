# Tower [Destiny 2]: the Hangar and the way to it

Goal (site owner's standing wish, 22 Dec: scenes as close to the real place as possible): make our Hangar read as THIS hall.
Time of day is settled: **bright day**, like the video. Video: towernew.mp4; times are also the names of the stills in
frames/tower-new/. Extra strips in study/tower-two-hangar-check/ (a to f: big stills, `west.jpg` 1:30-1:54, `climb.jpg` 1:53-2:17).

## How far to trust the numbers
Sides, order and shapes are sure. Lengths and heights are GUESSES from stairs, the 2 m Guardian and running time: expect 30
percent error. Colours are medians on screen, haze and shade included: match them on our screen, do not paste them as tints.

## Compass (checked)
North (-z) = mountains, south (+z) = City and Traveler, west (-x) = towards the Courtyard. Proof: with the mountains behind,
1:41 faces north and the crew's place and the way out are on the LEFT; the walk leaves west, and at 2:29 the Traveler is on the
left. Interface text is not mirrored. This is the same compass as ours.

## Route
| Time | Place | Facing |
|---|---|---|
| 0:01-0:21 | north half of the hall, dark ship overhead | west, then turning right |
| 0:23-0:47 | out on the north apron: low walls, a gap, nets, mountains | north, then north-west |
| 0:49-1:05 | through the whole hall | left turn past the west wall, then south |
| 1:07-1:35 | south apron: Traveler, City, white ship on the right | south, then left to south-east |
| 1:37-1:43 | back in | north-east, north |
| 1:45-1:49 | crew's red frame and benches | north-west, west |
| 1:51-1:55 | lower west corner, wall with "001", banners | west |
| 1:55-2:01 | stairs up the shaft | west |
| 2:01-2:09 | upper hall, after a RIGHT turn | north |
| 2:10-2:13 | grated balcony at its open north end | north |
| 2:14-2:23 | LEFT turn, few steps, tall teal stairs | west |
| 2:25-2:31 | covered way in the open | west, Traveler on the left |
| 2:33-2:41 | broad steps, under the bridge, Courtyard | west |

## Plan, seen from above
```
             N  mountains
        nets ~~~~~~~~~~~~~~~~~
        low walls ==  gap  ==
   ( curved yellow   NORTH    | flat white
   ( rim (WEST)      DOOR     | door leaf (EAST), stair tower inside it
   |  teal bay, cloth         |
   |  white cabin             |   red towers with platforms,
   |  RED PILLAR     pad 03   |   small openings to daylight,
   |                 rug      |   tyre and bomb shelves
   |  RED PILLAR     pad      |
   |  crew's red frame        |
 <=|  stairs W, blue-grey ship|
   ( curved yellow   SOUTH    | flat white
   ( rim (WEST)      DOOR     | door leaf (EAST)
  white ship   low walls == gap ==
             nets ~~~~~~~   S  City, Traveler
```

## Fix list, most visible first
1. **Bright day.** SUN_WAY, DUSK_WAY, sky, LAMPS, light grid; whole map, one builder. Sky north #a3b3de, at the horizon #c9cfe5
   (0:27); sky south #859cd9, City haze #a6aec9 (1:33). Both doors blow out to near white seen from inside (1:03), with pale
   haze just inside and a long hard patch of sun and shadow on the south pad (1:07). The middle of the hall stays dark.
2. **Whole Traveler**, no shards, no crack (tower-two-far.js 167-213, tower-two-shades.js from 857). Pale, lit from above: top
   #cecce3, bottom #a0b0d2, its lowest edge lost in haze (1:17). About a third of the picture wide there. Same builder as 1.
3. **The south end is a second great door, not a sunken dock.** Remove HANGAR_PIT (fill the floor, drop its walls, tanks,
   railings, stairs, lamps and the three yellow "hangar" lamps in LAMPS; also used in tower-two-ships.js and -wall.js) and the framed window in buildHangarWalls. Put the same
   kind of door there as in the north, flat floor out to an apron. Also change partAt, floorAt, isSeen and LEVELS.hangarPit users
   (grep HANGAR_PIT in all tower-two files).
4. **Our north door is the wrong way round.** `doorTop` is square in the west and curved in the east. Real: long curve in the
   WEST, straight edge in the EAST, at BOTH doors (0:17, 0:23, 0:45; 1:07, 1:17). Our 44 x 15.4 fits the real shape (about 3
   to 1). Curved side: thick yellow rim, dark ribs, small pale lamps on it. Straight side: a huge flat door leaf, pale blue grey
   (#495572 in shade, #6b789b lit), big dark X-bracing, red and white checks up its free edge.
5. **Aprons.** North (0:25-0:47): diamond plate, two low walls (red and white slanted stripes on top, pale mesh below) with a gap
   in the middle, a ramp plate, a row of glowing green stripes across the gap, red floor lamps in clusters, cylinders and a small
   machine with a pale blue screen at the gap. Beyond the edge black square-meshed safety nets sag between pale arms. To the
   north-west a hanging work platform on chains and a lower deck with a rail (0:45). Red banner on the east side (0:29).
   South (1:09-1:35): the same walls, lamps and nets; a dark steel block at the west end; rust on the plate.
   A white ship with red stripes and upright engine hangs OUTSIDE, right (west) of the south door (1:17).
6. **Floor.** Replace the white glaring frames (`COLD`, `shine` in buildHangarFloor). Real pads (0:55, 1:39, 1:41): sunk, smooth
   blue grey plates #31394e with round tie-down eyes; round them a broad pale double rim with rounded corners and open ribs
   between; short warm white lamps lying along the outside with long gaps. Beside them a road of white and dark squares with
   dark red and pale dashes (1:41), dark diamond plate, square gratings (0:11), white "03" sign (0:17), low yellow rails (0:01).
   Middle of the hall: yellow and black painted cloth with big round eyes, sandy dirt, football, cones (0:59). Our yellow
   chevrons are not seen anywhere: remove.
7. **Red pillars instead of A-legs.** Along the west side thick grey square pillars with a flat red panel (#75252d, glowing at
   the foot) and a dark round hole near the top (0:55). Slanting red legs with white stripes DO exist, but as parts of a crane
   in the north-east half (0:01-0:09). East side: narrow red towers with railed platforms on top (1:39). So: two upright pillars
   at the west pair of our `pillars`, keep one striped crane and make towers of the east pair.
8. **Ceiling** reads low and full: rows of thick yellow curved ribs, in the north-west yellow pipes that bend down in an S, two
   long red cloths (0:51), yellow lattice crane with hook, bumpy pale wrapped ducts along the west pillars (0:59), few small
   white and blue lamps. Fewer blue lamps on our walls: they carry our whole look now, and are minor in the video.
9. **West wall, north to south** (0:51, then 1:41-1:53): padded pale plates and red banners high up; low bay in teal light with
   a blue cloth; stacks of white and blue boxes; white cabin on the pillar with a dark slanted window; red pillar; crew's red
   frame with a tilted ribbed panel, benches, green drawers, drums, white bird-shaped parts on the floor (1:47); a long blue grey
   ship close by (1:43). West of the crew's frame a few steps go DOWN to a lower floor (1:51) with a blue ground sheet #616bad,
   people at work, pale walls #8d89a2, teal strip "001", three long red banners under a small balcony, side stairs, and a
   purple-and-white cabin with a dark window and plants on its roof, on the right.
10. **The way out climbs.** Door opening tall (about 12 wide, 14 high), on the west wall in the south half, where our door is.
    Order: 4 or 5 steps to a deck - about 10 steps - level grating - about 12 steps - level, turn right - 5 or 6 steps
    lit red - long level upper hall north to the balcony - left, about 9 steps - about 14 steps in teal light - gentle covered
    way - broad steps to the Courtyard. All treads are open gratings; red rails in the shaft, orange then yellow at the teal stairs.
    Total about 13 to 16 m, so LEVELS.hangar about -14. The Hangar files use bare y values around 0: put the whole build
    in one `w.within` shift, and shift LAMPS, floors, partAt, HANGAR_DOOR, the outer wall, HANGAR.bay and the spot with it.
    The upper hall needs room to the north (now LINK ends at z -36, the hall's north wall is z -58). Biggest job: LAST and alone.
11. **Look of the way.** Shaft (1:57-1:59): blue grey walls #4f6f8c, padded plates, strip lamps across the ceiling, two big
    steel cylinders and red pipes on the right with an orange glow. Upper hall (2:03-2:09): dark, daylight at the end; right a
    red wall with a white oval sign, "M", then lit side bays; LEFT shelves of big black and orange rings; yellow crane, plants
    hanging from the ceiling. Balcony (2:11): roofed, OPEN at the end only, grating floor, rails, pale concrete sides, red
    banners, a part hanging from a crane; white "04" on the west wall, tall plants in white pots, round fans in the wall (2:14).
    Teal stairs (2:17-2:23): stained walls #265341, bent pipes, yellow rails, small orange lamps.
    Covered way (2:25-2:35): sunlit yellow and white road, rails, blue wall right, white and orange slanted piers.
    First aid if 10 has to wait: light our present passage (it is black at [70, 2, -17], yaw 1.57) in these colours.

## Order of work
A: 1 and 2 together (whole map, shared with the Courtyard part). B: 3 to 6. C: 7 to 9. D: 10 and 11.
B and C can start now; judge their colours only after A. The broken old tower (`buildOldTower`) is already taken out of
tower-two-corner.js in the worktree `towerfix`, which also changes tower-two-shades.js, tower-two.js and places.js:
start from that branch or after its release, and do not touch the old tower here.

## Keep
Great door to the mountains; yellow crane beams and pipes; crew corner in the south-west; red accents; crates, cones, racks.

## Not shown, so do not claim it is real
Shooting range, H.E.L.M. and Eververse are not entered. Nothing of the Hangar from outside. Side bays at 2:03 only passed.
Our Drifter and works halls etc. are other areas and not judged here.

## Pictures (video left, ours right; nearest view, not the same spot)
1: 1:07 south door against OUR NORTH door. 2: 0:03 hall. 3: 1:51 west wall. 4: 0:59 hall southwards. 5: 1:57 way in.

## Checked
Second reader, all stills 0:01-2:43 on the sheets, about 24 opened large, later times only as an 8-second overview.
Changed:
- The first version was no buildable list ("own design, no copying of parts"). That limit was its writer's own; it goes against
  the wish quoted at the top. Replaced by what the stills show, with colours and guessed sizes.
- New: compass with proof, plan, mirrored north door (4), aprons, pillars, floor, ceiling and west wall details.
- "Decide day or dusk" removed: the lead's notes hold the answer "Daytime, like the video".
- Wrong: "a hall open to the sky" and "one place open to the sky". The upper hall has a roof; only its north end is open.
- Wrong: "two flights" and "climbs three times". There are at least six flights or groups of steps.
- Wrong: side bays only on the right. Shelves with rings are on the left too.
- Wrong: the leaning tower as an open question. Another branch already replaces it.
Still uncertain:
- All sizes. The run from the north to the south apron takes about 24 s, so the real hall may be half as long again as our 78 m;
  keep ours unless the lead wants it longer. Step counts are read from moving pictures, plus or minus 2.
- Exact place along the wall of each thing in 9, and how deep the lower floor is (about 1 m).
- Gold lanterns and dark hanging strips under the ceiling (0:53-0:59) may be holiday decoration: leave out.
  Dark ship overhead (0:03) and small ships on pads are probably players' ships that change: any ship of ours will do.
- The teal bay and the south-east corner are never seen close.
- No new pictures of ours (no free browser slot): the first writer's six (dusk, low quality) and the code were used, so the
  passage looking west and our way into the Courtyard are still not compared.
