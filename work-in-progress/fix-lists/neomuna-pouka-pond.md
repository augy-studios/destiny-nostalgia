# Pouka Pond (Hall of Heroes), checked against heroes.mp4 (120 s)

**RULE FROM THE OWNER (26 Dec):** "if the location sky has some sort of red glow or portal-like thing, just ignore because that is part of a public event." So no red glow, rift, portal or pyramid in any sky, and no light or colour that comes from one: sample sky colours from stills without it. The owner's example of it: S/videos/study/IGNORE-red-sky.webp (black and red branching veins spreading over the sky round a dark red round hole). Wherever a sky shows it, pretend it is plain sky.

The video settles more than expected. The player climbs out over the hall, so for a few seconds one looks down INTO it: floor plan, skylight and lounge column are all visible, and they differ from ours. It also walks the real room before the hall's door. It does NOT settle the hall's own roof or outer walls: the game never built them.

Our screens were taken at graphics "low".

## Stills
- `videos/frames/neomuna-pouka-pond/` holds the usual stills. The names below are the closer ones in `videos/study/pouka-work/` (1920 wide):
  - `aNN` = 16 s + NN/3, `bNN` = 32 s + NN/3, `cNN` = 63.6 s + NN/3
  - `dNNN` = about second NNN (1280 wide)
- **`plan-b31.jpg`, `plan-c03.jpg` (best for the south floor, the seat tongue and the doorway), `plan-c04.jpg`: the real floor flattened to a plan with a grid in OUR coordinates** (ring centre 0, 8, radius 11). `planz.jpg` = the south part enlarged, brightened.
- How good the plan is: I fitted camera places to the ring's round edge, the path and the pond's edge. The two views agree within about 1 to 2 m near the ring. Beyond z 30 or x 20, and for anything not lying on the floor, expect 3 to 5 m of error. Heights smear outwards; ignore them there.
- **What is missing in some stills:** b04, b05, b12, c03, c04, c05 were taken while the game had dropped the small things. No tree, pots, desk, screens, tables or cables there does NOT mean the hall is empty, and holes full of flat teal (doorway, T slots, wall ends) are closed or lead on. For what is inside, trust c02 (blurred but complete), b20 and b31.

## Route
| Time | Place | Seen |
|---|---|---|
| 0:00-0:10 | menus | nothing |
| 0:11-0:15 | Striders' Gate deck | paving, sky, towers (HUD open) |
| 0:16-0:17 | green lobby | dark green panels, grated floor, square door |
| 0:18-0:19 | orange, then red public hall | beds, red wall, shoulder-shaped door |
| 0:20 | yellow foyer with a fire bowl | stairs up into the white-teal room |
| 0:21-0:32 | **the white-teal room before the hall** | walls, ribs, ceiling picture, square door to the pond hall |
| 0:32-0:36 | through its wall, by the hall's west wall | looking east into the hall (b02-b04); back into the white-teal room (b05-b08) |
| 0:36-0:41 | up between the two rooms | entrance kiosk, lounge wall and column (b10-b20) |
| 0:42-0:43 | above the hall's back | floor plan, skylight shaft (b28-b34) |
| 0:44-0:48 | over the memorial room | its floor, side wall, shelf wall |
| 0:48-1:04 | under and behind everything | UNFINISHED: do not copy |
| 1:05-1:06 | on the white-teal room's top edge | **best view of the hall: c02-c05** |
| 1:07 | inside a black block | nothing |
| 1:08-1:13 | over the white-teal room and the foyer | ring lamps on columns; the rest unfinished |
| 1:14-1:28 | over the roofs of Striders' Gate | sky, towers, gate canopy |
| 1:29-1:49 | deck and its underside | paving, fins, light column |
| 1:50-2:00 | end card | nothing |

The 0:11 sky (d011) has a red lightning streak low at the left and purple-red low clouds, d079 and d089 have some of that red too: ignore it, no such part was sampled.

## Layout in our coordinates
"Real" = read off the plan at ring radius 11. Our hall is squeezed: ring and pond match each other, but the walls stand much closer.

| Thing | Real (x, z) | Ours | Do |
|---|---|---|---|
| Ring | 0, 8, r 11 | same | keep |
| Pond water | x -16..15, z -22..-3.5 | x +-15, z -27..-4.6 | keep |
| Seat tongue | on the ring's axis, x -4.5..3.5, reaches z -9 to -12 | its seat is at x -7.4, z -8.1 (`SEAT` in `-ground`), so about 7 m further west | keep: it is Fishing's pond |
| Doorway wall | x about 26 to 28 | 15.93 | keep (see "Decision") |
| **Doorway opening** | z -5..21: **as wide as the whole ring or more**, about twice as wide as high | 8.3 wide, 5.9 high | **widen, fix 2** |
| West wall | x about -23 to -26 | -15.93 | keep |
| Path west to the door | z 4..12, three lanes | z 6..10, five stripes | **change** |
| Path east to the doorway | same width, tan | z 5.8..10.2 | widen |
| Navy round seat in the south-west | -20, 17, r 4.5 | none | **add at -12.4, 17.5** |
| Two tan lobes south of the ring | x -6..0 and x 2..8, both z 19..30, round at the south; white channel x 0..2 between | none | **add, fix 3** |
| Yellow round floor (lounge) | -10, 33, r 6 to 8 | square mat -9, 28 | **round, -8.5, 27** |
| Great round column | about 0..4, 46, r 4 to 6 (rough) | three thin square columns | **add at -2, 32** |
| Nook's round floor | 13, 37, r 7 | 8.9, 27.2, r 6.9 | keep place |
| Back wall | beyond z 48, not seen | 34 | see "Decision" |

To turn a real place south of the ring into ours: z = 19 + (real z - 19) x 0.5; x x 0.65 (x x 0.8 for the yellow round). The ring keeps its size, so the strip z 19..48 has to go into z 19..34.

```
        z -27          panel, fall            (keep all of this)
              amber   +----- POND -----+  amber
   z -4   stones o o o+----\seat/------+
          o  o  o  o      ( RING )
 z 4..12  ==tan=white=tan=( r 11  )==tan=== doorway
          navy round  \  tan lobe | white channel | tan lobe ; oval grille 9,18
  z 19    seat (-12,17) \  lobes: x -4..0 and x 1.3..5.3
          olive mat      `--- white floor ---.   NOOK round floor
  z 27    YELLOW ROUND (-8.5,27)  `          (8.9,27)
  z 33    yellow wall     GREAT ROUND COLUMN (-2,32)
```

**Decision for the owner, not a default fix.** Real proportions would need the walls about 9 m further out and the back about 15 m further back. The side walls are tied to the pond's painted room and to the memorial room at x 19.4. The back is free: moving `HALL.backZ` from 34 to about 42 would give column, lounge and nook the air they have in the game. Roof, back wall, nook, lounge and ground heights hang on it.

## Per area: shapes, colours, light
Hex values are medians of 13 x 13 pixels as filmed, so light is included. "Sun" = inside the light pool.

**Skylight** (c02, c03, c04, b04, b12, b34)
- Not a rectangle with bars. One big soft-cornered opening with a wavy outline, over the ring and reaching toward the pond.
- Round it a dark stepped lip, 3 to 4 thin steps (`#908e99` lit, near black below).
- Above it a tall shaft of smooth curved panels, glowing white-lilac: `#d2cbd2` from inside, `#f2f0f1` to `#fcfcfe` close up. Two thin upright ribs show on it and a ledge at its foot. No bars, no blades, no sky.
- Size: at least the ring's width (rough; the ceiling's height is not known). The shaft is at least as tall as a third of the opening's width.
- From it broad pale light beams and mist fall on the ring: `#929e9e`, `#c0bcbe` near the lip.

**Ceiling:** nearly black, smooth, no grid of beams: `#080a07`, dusty pink-teal picture over the pond `#575254`. One slim dark band runs along all walls at the wall's top (c03, y 300).

**Floor**
- Navy mat `#474e78`, `#424d75`, lit `#757e9f`, with fine combed wavy lines that curl into rings like a raked Zen garden (c04 lower left, b31). South-west it takes the yellow light: olive `#4c4e27`, `#2f2c1d`.
- West path: tan 2 m / white 4 m / tan 2 m. Sun: tan `#f5e3e2`, white `#fcfcfc`; tan in shade is close to the ring's wood `#7e635d`.
- Ring wood sun `#ecd2ca`, shade `#7e635d`; outer edge grey `#a19fb6`.
- Between pond and ring, on both sides of the tongue, the floor is navy mat right up to both edges (c04, plan-c03). The tongue is navy too, with one pale stripe down its middle. Ours has large grey-white slabs there. White there in the video is only sunlight.
- Curbs: pale rounded double lines, 0.5 to 0.8 m broad, `#c5c2cf`; in the lounge brown `#70493d`.
- Stepping stones: 8 or 9 flat pale irregular slabs, each 1.5 to 2.5 m at our scale, in a curved line from about (-20, -5) to (-12, 2), a second row beside it: `#aea4b9`.
- Nook floor `#e4d2bc`, white floor between nook and lounge `#f0e3dd`, yellow round `#cec48c`.

**Lounge** (b12, b20, c02-c05)
- Great smooth white ROUND column, `#969497` to `#b0afae`, its right side yellow-lit `#7a6a43`. Broad brown skirt `#9d7e61` that flares out into the floor's curb. On its face strings of dark beads and drops with a hoop at the bottom (they hang, b20; the blue marks behind are their shadow). Above, a short drum and a flat dark brim against the ceiling.
- South and west: plain tall yellow wall panels `#595018` to bright yellow, rounded top corners, a warm light line along the top.
- On the yellow round: brown table `#8b6029`/`#956939`, red-brown bowls, jars, small lamps, all low.
- The banner of picture 07 is seen as a narrow dark cloth with gold side hems, a round gold sign of rings and a solid gold foot. It hangs flat on the yellow wall (b07, b08), not free in the room.
- Under it, a long low grey-lilac padded seat with a brown shelf behind it, a jar on top (b07).

**Nook** (b20, c02): terrace with rounded corners, tan `#e4d2bc`, grey desk `#8f8679`, one big tilted screen, back `#48382a` with the diamond panel. The canopy is a deep plain dark drum `#071112` that hangs from the ceiling, with loose cables under its rim. It is not a grey dome.

**Entrance** (c02, c03, c04, b12, b04): a glazed porch stands inside the hall's door, **centred on the path**, which runs through its open middle (c02, c03). Black frame; each side a small pane above a tall one, all with round corners; black flat roof (the big black plate in c02-c04 is most likely this roof seen from above, not a wall); broad dusty pink rounded casing round the outside, `#7d4a5c`.

**White-teal room before the hall** (a12-a18, b01-b09, c04, c10-c12, picture 08)
- Six-sided in cross-section: walls lean OUT from the floor to about a third of the height, then lean IN to the ceiling. Everything is one smooth pressed shell with thin curved seams.
- Chevron ribs in pairs either side of each opening, with a dark triangular foot box and one white light stick in it.
- Ceiling: a long flat picture, olive `#3b6a64` and teal `#2f5954`, hexagon maze like the pond's, sunk in a dark slotted frame with round corners.
- Three-ring white lamps `#d7f1fb` round square white columns; hanging ones too. The columns (a12, a14) flare out at the foot, have a notched sleeve up to about 3 m and a wavy, glowing white collar above it.
- The hall's door sits at the back of a recess: the ribs stand at its front and a dark, lower ceiling hangs over it (a14, a16).
- Walls `#a9d2d5` lit, `#83b8b9` mid, `#4a8990` low; floor dark `#13262a`.
- Furniture: big low round dark couch with dark cushions, rope posts, small round table with a warm yellow lamp.
- Size, by the player and the 3 m door: about 20 m wide at the middle and 9 to 10 m high near the hall's door; longer than wide (at least 40 m). Rough.
- Far end: two flights of slatted steps going DOWN to a yellow foyer. No landing deck.

**Memorial room** (b30, b34-b42): dark side wall, tall pale flutes, slim warm light lines, shelf wall with thin falls, green light strips, jars on the floor, plaza and beds. Agrees with ours in kind; too fast and dark for measurements.

**Outside** (d079, d086, d089)
- Sky: deep blue `#384c87`, folds `#969ec9`, broad white silky streaks `#efeff6`, low bright patch `#d0d9e2`; pale horizon `#abb8d2`.
- Deck: smooth lilac-grey `#625a85`, `#695e89`, thin pale double lines in big rounded shapes, a few perforated strips. No quilt.

## Fix list, most visible first
Files are in `js/explore/ponds/`, short names without the common beginning.

1. **Skylight: soft white shaft instead of a barred window.**
   - Proof: c03, c04, c02, b34. Files: `-plan` `SKYLIGHT`; `-hall` `addCeiling` (hole, shaft, bars, blades, two beams at its ends); `-outside` `addSkylightRoof` and the hole in `addPlatedRoof`; `paintDapple` in `-look` (it paints the shade of the old bars: drop the loop over `[-6.9, 2.6]`, keep the tree's shade); **`groundAt` in `-ground` uses `SKYLIGHT` for the roof's height (`isAtSkylight` and the ridge)** and must give the new drum's top.
   - Outline: centre (0, 6), 18 m in x, 20 m in z, corners rounded 5 m, each long side pinched about 1 m at its middle. Stay inside `ceilingX` 10.2; keep behind z -5.9, where the pond's ceiling ends. My fit to our room, not a measured size.
   - Lip: three steps, each 0.35 m in and 0.15 m up, dark `#1a1c22` with lit edges `#908e99`. The roof leaves out whole plates by their middle (`addPlatedRoof`), so with plates of 4 to 10 m check that no gap or plate shows round a rounded hole.
   - Shaft from y 10.4 to at least 17, glowing `#d2cbd2` below to `#f2f0f1` above, two ribs 0.3 m wide; closed on top by a glowing sheet. Remove all bars and blades, and the pane frames seen from inside.
   - Outside it needs a plain drum round it (that look is a guess).
   - Four to six broad faint beams from the lip to the ring.
2. **Doorway: at least half as wide again.**
   - Proof: b04 (its eight sides are clear; nearly as wide on the picture as the ring, although it is twice as far away), c03, c04, plan-c03.jpg. In c03 the opening takes about 60 percent of the space between the two T slots, in ours 45.
   - New `DOOR_OUTLINE` that fits between our slots: +-5.1 at y 0.22, +-6.2 at 1.3 and 4.3, +-4.3 at 6.4. That is 12.4 x 6.2 m, still smaller than the real share.
   - Files: `-hall` `DOOR_OUTLINE`, `addDoorway` (floor, benches at +-4.1, roof lamps at 6.02), `addRightWall` (light tray to y 7.3, grooves and studs that start at +-4.9, plinths that end at 3.05 and 12.95), `addMats`; `-beyond` `addShell` takes the outline by itself, check what stands near it; `-ground` the two ranges `< 3.3` and `< 4`. The neck between hall and memorial room is already roofed over its whole length in `-outside`.
   - The rock heap at (12.9, 2.1) then stands at the opening's edge: move it to about (13.2, 0.4).
3. **Rebuild the south floor as flowing shapes.**
   - Proof: plan-c03.jpg, planz.jpg, b31, c03, c04, b20. File: `-hall` `addFloor` (drop the straight seams at z 19.9, 24.6, 29.3 and x +-12.4), `-corners` (the lounge's square maze mat goes; the bowls of `addNook` at (11.6, 18.6) and (10.2, 19.9) would stand on the grille, move them).
   - Two tan lobes `#e4d2bc` right behind the ring: west one x -4..0, east one x 1.3..5.3, both from the ring's edge to z 24, south ends round, each with a pale curb. White channel 1.3 m broad between them, opening into the white floor. The nook's step (r 6.9) lies over the east lobe's south-east side: the lobe just runs under it.
   - Yellow round `#cec48c`, centre (-8.5, 27), r 5, with a double brown and pale curb 0.7 m broad that swings on eastwards in an S round the west lobe's end. The column's skirt overlaps the round's edge by about 1 m, as in the game: let the skirt lie on top.
   - White floor `#f0e3dd` between lobes, column and nook, z 24..31; it runs under the nook's step.
   - Pale oval grille 1.6 x 1.1 m at (9, 18.5). West of the west lobe is mat, no tan floor.
   - Do not cut the mat with the white slabs between pond and ring any more (`cuts` in `addFloor`): navy mat there, one pale stripe 0.6 m broad leading to the seat.
4. **Three-lane path.** Proof: b31, b32, c04, picture 06. File: `-hall` `addMats`, `-plan` `ENTRANCE` as centre.
   - West: z 4..12 full width; lanes z 4..6 tan-orange wood, 6..10 white, 10..12 tan. Thin pale edge lines. From the wall to the ring.
   - East: tan, z 4..12, to the doorway. The five cream and brown stripes go.
5. **Great round column with skirt, instead of the thin square ones.** Proof: b12, b20, c03, c04. File: `-corners` `addPaleColumn`, `addLounge`.
   - Centre (-2, 32), r 2.2 (its back sinks into the back wall at z 34), floor to ceiling, white `#b0afae`. Build only the front part: skirt and brim would otherwise come out of the hall's outer wall at z 34.95; nothing may reach past z 34.6. Skirt from r 3.4 at the floor to 2.2 at y 0.9, brown `#9d7e61`. Brim r 3, 0.25 m thick, at y 8.8, drum r 1.8 above it.
   - On its north-west face: two strings of beads from y 7 to 2.6, one hoop 0.9 m across at the foot.
   - It covers the fluted pier of `addBackWall` (x -2.6..1.4): take the pier out.
   - Remove the square columns at (-4.7, 27.4) and (-4.4, 32.4). The one at (-13.4, 23.4) may stay as a slim square post, 0.35 m, dark, lit yellow on one side, close to the west wall: such posts are there (b20, c02). The low canopy at y 7.5 in the lounge is not in the video either; it blocks the view down and can go up to the ceiling edge with its light line.
6. **Yellow lounge walls.** Proof: b12, b18, c03, b07. File: `-corners` `addLounge`. Plain tall panels, paint about `#b89c2c` (my pick; it films as `#595018` to bright yellow), rounded tops, warm line along the top. Fewer shelves. One banner, 0.9 m wide, dark cloth with gold hems, round gold sign, gold foot, flat on the back wall at about (-10.5, 33.8); take away the one that hangs free at z 26.6. Under it a long low grey-lilac padded seat in place of a shelf.
7. **The room before the door.** Proof: a13-a18, b07, b08, c11. File: `-beyond` `addPassage`, `-plan` `PASSAGE`.
   - Ours is a 10.4 m wide, 6.4 m high tunnel with walls that only lean in. Make it six-sided: floor half width 5.2, widest 8 at y 2.8, ceiling half width 4.6 at y 9. The hall's own west wall is 10.9 high, so it fits; it stays 16 m long.
   - Smooth shell with 0.02 m curved seams instead of square plates; pairs of chevron ribs 0.5 m thick at x -19.5 and x -29; foot boxes with a white stick.
   - Ceiling picture 7 x 11 m in a dark slotted frame, in place of the two light strips; one lamp of three white rings (r 1.1, 0.95, 0.8, 0.35 m apart) hanging at (-25, 6.8, 8).
   - Low round dark couch r 2.4 on the south side, centre about (-24.5, 11), rope posts and a small table with a warm lamp on its north edge (a16, b07). The south bench of ours goes. Keep the way at z 4..8 clear.
   - Recess before the door: ceiling down to about 5.5 from x -19 to the door, dark underneath.
   - One white square column with flared foot, notched sleeve and glowing collar near the outer end, at about (-30.5, 11.5), clear of the door there (my place; in the game it stands between the two stairs).
   - Its outside (`addShellOutside`) and the ground must follow. The maze panels, screen stand and square door match: keep.
8. **Round seat in the south-west.** Proof: b31, c03. File: `-hall` or `-corners`. Navy disc `#0f181f`..`#424d75` r 3 at (-12.4, 17.5), C-shaped tan rim 0.9 m broad, open to the south-east; from the side it is a low padded seat in two steps, grey-lilac, about 0.6 m high (b04, b05). One small blue-white light on it.
9. **Stepping stones.** Proof: b31, c03, c04. File: `-hall` `addFloor`. Nine flat slabs 0.9 to 1.6 m, `#aea4b9`, in a loose curve; the real one runs outside our west wall, so draw it in: from (-14.6, -2.5) to (-11.5, 3.2). Two or three in a second row. Our rock heap at (-13.9, 1.8) and the loose slab at (-13.4, -3) stand in this line: lead the stones round the heap, drop the slab.
10. **Navy mat with raked lines.** Proof: c04, b31. File: `-look`, picture for `KIND.mat`. Fine wavy lines about 0.12 m apart curling round ring centres 3 to 4 m apart, instead of the small check. Only for the hall's floor: banner, seats and roof use the same picture.
11. **Nook canopy as a deep plain drum.** Proof: b20, c02, picture 06. File: `-corners` `addNook`. Leave desk, screens, ring lamp and couch as they are. Dark `#0d1a1c`, r 7.4, straight up from the lip at y 5.2 to the ceiling, 6 to 8 loose cables under the rim. The big curved wall panel that closes the nook's west side in ours is not there: open it wider toward ring and lounge.
12. **Quieter, darker ceiling.** Proof: c03, b04. File: `-hall` `addCeiling`. Remove cross beams at z 22.4 and 27.2 and the long ones at x 3.3..3.9 and 8.0..8.3 (the new opening cuts them); keep the slope at the sides; paint down to about `#14191a`.
13. **Entrance porch.** Proof: c02, c03, b12, b04. File: `-hall` `addLeftWall`. In front of the hall's door, centre z 8: about 6 m wide, 4.4 m high, 2.5 m deep (depth and width are my fit). Open middle 3.7 m wide, so the way in stays free; each side a small pane above a tall one, round corners, black frame 0.15 m; flat black roof; dusty pink casing `#7d4a5c` 0.4 m broad round the sides and top.
14. **Sky: blue and white, not pink.** Proof: d086, d079; ours in picture 6. File: `-outside` `SKY_FRAGMENT`.
   - Ours glows pink to red over the horizon. Take out the `vec3(0.42, 0.09, 0.15)` part and most of the lilac mix.
   - Aim: `#384c87` to `#417087` base, folds `#969ec9`, broad smooth silk streaks `#efeff6`, one large pale bright patch `#d0d9e2`. Streaks longer and softer edged on one side, sharp on the other.
15. **Deck paving.** Proof: d089, d011. File: `-outside` `addLandingDeck`. Smooth `#695e89` plates with thin pale lines in place of the quilt. Small fix; the deck itself does not lie here in the game.
16. **Tree in the pot: fuller crown.** Proof: c02, b20. File: `-plants` `addPotTree`. The real crown is a dense, broad mass of green leaves with red blossoms on top and strands below; ours is mostly bare boughs. More leaves in the upper third, same trunk. Keep the phone version light.

## Matches: must stay
- Ring, black pot, tree, maze disc and their order; pond, rim, seat, panel, trees, amber alcoves.
- Eight-sided doorway on the ring's axis (place and shape, not size) with light above it, and one T slot each side, mirrored (c03, c02).
- Nook back-right, lounge back-left, entrance opposite the doorway.
- Square door with maze panels both sides and a screen stand (a14, picture 08).
- White light patches and leaf shadows on ring and path; yellow light in the lounge.
- The three round dark discs and drums under the pond's ceiling (c02, b31).
- Yellow jars near the pond's far corner; stacked stones by the west side (b03, b04).
- The swirling kind of sky (but see fix 14); towers with pink and cyan signs.
- Memorial room: shelves, falls, flutes, green glass.

## The video does NOT show
- Any finished roof or outer wall of the pond hall. Black slabs, flat teal and lilac areas, hanging blocks and paper-thin walls are leftovers or empty space. Ours are inventions and may stay.
- What is on top of the light shaft, and its true size and height.
- The hall's back wall as a whole, or behind nook and column.
- The nook's far side, or its ceiling from below.
- The west wall between alcove and door.
- A landing deck next to the hall. The real way is: stairs, foyer, red hall, orange hall, green lobby, Striders' Gate. Ours is a deliberate shortcut; do not rebuild the way unless the owner asks.
- Streets or towers right around the hall: the few dark towers under it (b03) are backdrop pieces.

## Side by side
Real left, ours right, `neomuna-pouka-pond-<n>.jpg`:
1 = hall from the west wall (c03); 2 = nook, column and lounge (b20); 3 = lounge side from above (c04); 4 = low by the west wall toward the doorway (b04); 5 = the room before the door (a14); 6 = sky (d086). Views are near matches: the player stands outside the walls, where ours has solid wall. The path, stones and round seat of fixes 4, 8 and 9 have no matching screen of ours; see plan-b31.jpg.

## Checked
Second reader, 26 Dec, against the sheets, the close stills, the flattened plans, our code and five new screens of ours (`polish/shots/poukachk-all.jpg`). Left and right, the order of the rooms, the skylight, the round column, the path and the seat are right.

Changed:
- **Added fix 2, the doorway's size.** It was listed as matching; it is about three times too narrow against the ring.
- **South floor (fix 3) redone from plan-c03.jpg:** two lobes with a white channel between them, not one lobe and a band. The rule for turning real places into ours put things inside the ring; replaced.
- Added: navy mat instead of white slabs between pond and ring; the padded seat under the banner; fuller tree (fix 16); recess and white column in the room before the door; discs over the pond as a match.
- Entrance porch: its place IS clear, on the path's axis.
- Banner hangs on the wall. Round seat opens to the south-east and is padded.
- Seat tongue is not "about the same": ours lies about 7 m further west. Stays, because Fishing's pond is not to be changed for this.
- Named code that would break: `-ground` for skylight and doorway, the painted bar shade in `paintDapple`, column parts sticking out of the back wall, rock heap in the line of stones.
- Red lightning in d011 noted as to be ignored. Old fixes 2 to 14 are now 3 to 15.

Uncertain:
- All sizes away from the ring (3 to 5 m), and every height: the pond, and so our floor plan, is about twice real size while our heights are not. Numbers in the fix list are fits to our room, not measurements.
- How high the skylight's shaft is and what closes it on top; how deep the porch is.
- Which yellow wall the banner hangs on (back wall is my reading of b07).
- The big dark hanging slab with a round end in b04 and b05, and the dull red blur beside the column in b04, b12 and c04: probably leftovers or far stand-ins. Do not build them.
- Whether to push the back wall out to z 42 is still the owner's choice; the list works without it.
