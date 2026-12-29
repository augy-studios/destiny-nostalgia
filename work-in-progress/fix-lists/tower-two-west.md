# Tower [Destiny 2]: Bazaar and Annex

**Lead's comparison after the join (26 Dec; the far view was matched by the lead and laid over v-tower as unstaged edits: keep it):**
Layout, gatehouse, garden, pergola, second yard and portal read as the real Bazaar. Biggest thing left: LIGHT. In the video (05m47, 06m03, 06m47, 06m53)
the street, garden and gatehouse lie in deep warm shade with a few sunlit strips, and only the leaning wall, the sails and the far end are bright; ours is
evenly bright and white-grey. Also: our house walls are too pale and clean (real: grey-brown, dark), the street carpet is orange-red (real: cream pattern on
red), the lookout's rug glows (real: dusky), the leaning wall by day should be the bright one (cream, 06m53), and snowy peaks north are too white.

Goal (site owner's standing wish, 22 Dec: scenes as close to the real place as possible): make ours read as THIS Bazaar and THIS Annex.
Time of day is settled: **bright day**, like the video. Video: towernew.mp4; times are also the names of the stills in frames/tower-new/.
Strips in study/tower-two-west-check/: a-g (whole route), L1-L5 (large), t1 (7:03-7:42), t2 (8:07-8:46), t3 (5:19-5:38), t4 (5:57-6:12),
all three t-strips one still a second. `tower-two-west-ours.jpg` = ours (DUSK version), `tower-two-west-1..6.jpg` = ours too.

## Where to start
Same as in tower-two-court.md: dusk exists only uncommitted in `spire`. Start from `towerfix` (daylight) or main after its release.
The files bazaar, street, annex, forge, works, light are the same in spire, towerfix and rel2. Line numbers below fit all three.

## How far to trust this
Sides, turns, order and shapes are sure (seen second by second). Lengths, heights and step counts are GUESSES from the 2 m Guardian and
running time: expect 30 percent error. All coordinates under "Layout" are a proposal that keeps the real order, not measurements.
Colours are single screen samples, haze and shade included: match them on our screen, do not paste them as tints.

## Compass (same as ours: +z = City, south; -x = west)
Checked by turns: street runs WEST; Traveler is on the LEFT there (5:59). Side yard door is NORTH. Down there: north, left (west), left (south),
left (east), right (south). So the last hall must open SOUTH, and it does: City and Traveler (8:45).

## Route
| Time | Place | Facing |
|---|---|---|
| 5:01-5:05 | horseshoe arch into the yard, upper level, red walls | west |
| 5:07-5:19 | broad stairs down, green tree on the right at the end | turning |
| 5:21-5:33 | tunnel, one side bay on the right with a counter | north |
| 5:34-5:39 | LEFT turn before a barred gate, few steps down past the dark blue sign | west |
| 5:41-5:55 | ivy portal, then the street | west |
| 5:57-6:07 | stands before the gatehouse, looks over the garden to the lookout | south |
| 6:09-6:15 | through the gatehouse (a room between two arches) | west |
| 6:17-6:41 | broad steps down, second yard, red cloth canopy on its LEFT | west, south, then back east |
| 6:43-6:53 | up the steps, through the gatehouse | east |
| 6:55-7:01 | first opening on the LEFT behind the gatehouse: side yard | north |
| 7:03-7:07 | steel door, steps, teal tiled landing, steps, folding gates ahead | north |
| 7:08-7:19 | LEFT; two flights, sunlit crossing, closed shops, steps with orange rails | west |
| 7:20-7:24 | yellow room with a bright sign, LEFT | west, south |
| 7:25-7:30 | long steep grating stairs | south |
| 7:31-7:34 | LEFT; white tiled passage, glass doors | east |
| 7:35-7:38 | stairs down into the Annex, shops on a platform ahead, then RIGHT | east, south |
| 7:39-7:43 | RIGHT into the tiled hall | west |
| 7:45-7:50 | narrow dark way, down some steps | west |
| 7:51-8:05 | Ada-1's room and back | west, east |
| 8:07-8:11 | out of the tiled hall, RIGHT past "03" to the carved arch | east, south |
| 8:12-8:16 | blue passage of open shops | south |
| 8:17-8:24 | steps down, teal passage with old masonry | south, looking east |
| 8:25-8:30 | steps down past columns, terrace with plants | south |
| 8:31-9:51 | big hall, lift deck, open to the City | south; 9:25 looks back north |

## Plan
```
          STREET LEVEL (north up, west LEFT)
                              side yard = way down (door in the N)
                                 |      seats   ramen   shop
  grey block, Vault-like door    |     (pergola)(blue awning)
  second yard  <=steps= GATEHOUSE =====  STREET  ===== IVY PORTAL <= steps <= tunnel <= yard
  red cloth canopy      raised     GARDEN    TABLES under   leaning
  (its far side is      balcony    hedges    the orange     white wall
  open to the City)     with rail     |      sail
                                   lawn, LOOKOUT (Ikora)
          BELOW
   door -> N -> W -> W -> yellow room -> S (long stairs) -> E -> stairs
                                                                  v
      ADA-1 <- dark way <- TILED HALL <- (W) - ANNEX ROAD - platform shops (E)
                                                  | carved arch
                                              BLUE PASSAGE
                                                  | steps
                                              TEAL PASSAGE (barred brick arch in its E wall)
                                                  | steps, columns
                                              BIG HALL, lift deck, open to the City
```

## Fix list, most visible first
### A. The Bazaar (outside)
1. **Bright day, whole Traveler**: one builder for the whole map, see tower-two-court.md items 1, 2, 7. By day hardly any lamp shows on the street; keep
   window glow off, keep the string lights small. Sky #afbee7 to #bbc6e6 (6:03). The low sun stands over the gatehouse: street in long shadows,
   gatehouse front dark against it (5:47-5:55), the back of the street sunlit.
2. **Garden and tables have changed places** (6:01, t4; 6:53 looking back). Ours has the tables in the west (TERRACE x -113..-97) and Ikora in the
   east (x -91). Real: TABLES in the EAST by the portal and the leaning wall, GARDEN and LOOKOUT in the WEST, next to the gatehouse. Move IKORA to about
   x -106 and the terrace to about x -98..-82. BAZAAR_STEPS, STORE, their FLOORS, things and the spots "ikora" and "bazaar" in places.js go along.
3. **The garden** (6:01-6:07). A pale paved strip leads off the street between two waist-high clipped hedge beds with flowers and a white-red
   kerb; round-headed green tree left, tall silver-grey olive-like tree right; behind them a sunny LAWN with flat round stepping stones, slim
   cypress-like shrubs; metal rails of a ramp on the right. No blue tiles there.
4. **The lookout** (6:03): round pale floor with a round dark red patterned rug, low curved PERGOLA of dark brown fretwork on slim posts with
   brackets, red cloths tied at both ends. Ours is close; ours is too yellow and heavy. Ikora stands there, a small dark figure.
5. **Gatehouse** (6:09-6:15, 6:45-6:49). Faces straight down the street; our wall is slanted (ARCH.from/to). Set it square to the street, e.g.
   ARCH from [-120,-14] to [-120,-26], way [1,0]; check partAt and front() in buildLanding, which use the slant.
   Front: worn plaster, heavy slanting buttresses, ivy with white flowers all along the top, long thin dark pennants on it. Wide horseshoe ring: blue star
   tiles between two bands of terracotta relief, plain terracotta reveal; blue tile dado at the foot. A tall spiral-clipped bush in a pot on
   each side. Same ring on its west side.
   Inside: a dark ROOM about 8 m deep with a second round arch, red-black-cream stepped diamond tiles to chest height, copper pans on
   ropes, floor of blue-green and cream diamonds, a side arch on the north with a teal-lit dark room behind it.
6. **Second yard** (6:17-6:41), missing in ours. About 9 broad worn steps down (guess 1.6 m), planter walls with ivy and violet lupins on both
   sides, dark flagstones. NORTH: tall grey-brown block with open storeys, crane rails, a wide steel door with a round engraved sign and teal light. SOUTH: a leaning pillar
   with a blue tiled foot under a balcony, then the CANOPY: a big timber frame hung with many overlapping orange-red printed cloths, lit through
   by the sun; below it sacks, stalls, a round table area, rugs, and at the far end a row of round arches with lattice doors, open to the City.
   WEST: a huge dark red cloth hangs down as a wall. Pink-red crane girders above the houses.
   The canopy is most probably the place our MONARCHY stands for: keep that room, open its north side to the yard, raise its cloth.
7. **Side yard** (6:53-7:01), missing. First opening north after the gatehouse: ivy walls, dark red sail, dim floor, at its end a plain stained wall with
   a steel-framed sliding door, white light strips, teal glow; crates, stove, shelves to the right of it. Between it and the ramen shop: outdoor tables
   under an ivy pergola with a wooden lattice (6:55).
8. **Street** (5:41-5:55, 6:53). Brown road with white double kerbs, blue-grey pavement on both sides (ours: one blue-grey floor).
   Right: ramen shop, light blue ragged awning on a steel frame, neon bowl sign in a ring, red-cream rug before it. Left: a big ORANGE sail with
   darker zigzags over the tables, washing lines from a central mast, stoves and pots. Ours has a dark blue striped awning, no sail there,
   and too many lamp posts. No pink neon room is seen by the portal: turn its glow down.
9. **Ivy portal** (5:41-5:45). The street begins under a low dark ceiling with ducts; two pale walls with thick hanging ivy, bare climbing
   stems, white bench-planters with rounded ends, a dark metal vase. From the west (6:53) it is a black gap under an ivy-grown beam in a high sunlit
   pale wall with a faint round emblem. In ours (LANE, x -80..-55) stalls and awnings stand there instead: remove them.
10. **Tunnel** (5:25-5:33): SMOOTH stained plaster with raised ribs, not brick; dado ledge, pale curb with small white floor lamps; rounded-corner side bay
    on the right with a lit counter; bundle of cables along the crown; red-orange glow at both ends. Lanterns are small and hang in clusters at the SIDES,
    white, green, yellow and red, some as long red tubes; sacks and dark crates left. In buildLane (tower-two-street.js 171) drop the brick; the eight
    lanterns 0.46 x 0.8 burn out to white blocks near by: about 0.3 x 0.45, weaker, along the walls.
11. **Inner yard** (5:05-5:21): deep red walls over a pale base, wooden lattice galleries, tree in a low carved round tub, washing across the opening, pots
    and rugs on the right of it. Ours is grey: paint walls red, floor pale and warm, more sun. Terrace with patterned rug, sofa and flower tubs above.

### B. The Annex (below)
12. **Order of the rooms is wrong.** Ours: arch, tiled hall and Ada at street level, stairs, big hall, with the blue arcade as a dead end in the west. Real: as in the
    plan. Nothing of the Annex lies behind the gatehouse. Remove LANDING and DESCENT there; use the layout below.
13. **Big hall** (8:27-9:51, L4, L5). ONE huge rectangular opening takes nearly the whole south side, from floor to ceiling, no columns or panes; two small
    triple lamps on its upper edge. High brown walls with rows of red-black pennants (four each side) under red bunting, "04" on the EAST wall, stairs and
    catwalks on it. Ceiling: heavy brown steel grid, silver square ducts that bend, round lamps.
    Middle: a big raised LIFT DECK reaching to the opening: olive-grey plate, large dark studded panel in its middle, worn yellow hazard dashes, yellow rails folded flat
    on the floor, white rim. Black square nets sag beside it over the drop. Get on by a few open steps at its north-west corner.
    NORTH side: a colonnade of round grey-green columns with red-white patterned arches, plants in tubs, yellow rails, cases, steps down.
    Ours has one window 11 m wide in a closed wall, a roof 6.7 m up and a small platform over a pit. No brick kitchen arches are seen there.
14. **Annex road** (7:35-7:39, 8:09-8:11). Rust-brown wet floor with grating strips and hatches. East: concrete platform with a loading row of shops, steel posts, half-open
    shutters, red cases. Yellow rails, "03" near the arch (ours has it in the tiled hall), white-red long banner, grey ducts. South: round
    carved stone arch with a red lantern beside it.
15. **Tiled hall** (7:41-7:45, 8:07). Ours is right in kind. Change: wide folding-gate opening in the EAST; floor square cream tiles; low two-step dais in the middle with orange
    border, green star tiles in the corners and a dark patterned centre (ours is white-blue); washing in red; way to Ada in the WEST between two TALL lit panels with flower tubs.
    A hard patch of warm sun from above on the east wall (8:07).
16. **Way to Ada** (7:47, 8:05): 2 to 2.5 m wide, about 10 m, high dark padded panels with round studs, some steps down, barred brick niches near the end.
17. **Ada-1's room** (7:51-8:01). KEEP loom, ring and hanging jointed figure: they are there. Change: a long white floor with red edge lines leads to the round stage; on both sides
    rows of white machines from which broad straps of white threads rise steeply to the ceiling; the ring is thin, dark, with only short white
    light pieces, on slim posts; red lockers along the walls; much darker ceiling with a teal light shaft; six-sided grey case, teal boxes by the door. Ada stands left of the stage (7:57).
18. **Blue passage** (8:13-8:15): white-blue tiles, blue mats, half-open shutters, ribbed columns, white neon RING on the right, daylight at the end.
    buildArcade has most of this; it must run north-south between road and hall, with both ends open.
19. **Teal passage** (8:17-8:25), missing: grey-green plaster fallen off old brick, small dark lattice windows, carved corbels, plant tubs; red-white banner over the
    way; on the EAST, first thing after the steps, a wide opening with a barred round arch and a lit brick tunnel behind it (not entered).
20. **Way down** (7:03-7:33), missing. Teal light on white tiles, white shutters; worn stone steps; folding gates; a crossing with a shaft of sun, painted blue-gold beams, mosaic pillars; then
    dark, one red lantern; yellow room with bent ducts; long grating stairs with orange rails and pipes; white tiled passage. Mostly dark with one strong lamp per room.

### C. Faults in ours, whatever the model
21. DESCENT: the grating is so coarse that steps cannot be read from above: finer pattern and a pale edge on each step (also for the new stairs).
22. buildAnnexHall, `bays = 4`: a column stands exactly in the middle of the kitchen view. Goes with 13; if the kitchen stays, use 3 bays.
23. IKORA rug: a pale line cuts the sign in two (tower-two-west-ours.jpg, second row right); the floor edge at BAZAAR.end 2.4 shows through it. Lift the sign or cut the floor.

## Layout to start from (proposal, checked for overlaps with the script tower-two-west-check/boxes.py: none)
Streets stay at y -3.4. Lower LEVELS.annex from -15.5 to -19.5 and annexPit to -29, so that the big hall can be about 13 m high while its roof stays
below the lookout's view (top about -6.6, flat). Drifter's hall and kitchen use LEVELS.annex, so they go down with it.
| Room | x | z | floor y |
|---|---|---|---|
| gatehouse | -128..-120 | -26..-14 | -3.4 |
| second yard | -150..-128 | -40..-8 | -5 |
| canopy (today MONARCHY) | -147..-127.6 | -8..6 | -5 |
| side yard | -117..-107 | -42..-26 | -3.4 |
| way down 1, north | -114..-109 | -61..-42 | -3.4 to -5.9 |
| way down 2, west | -138..-109 | -66..-61 | -5.9 to -10.3 |
| yellow room | -144..-138 | -66..-61 | -10.3 |
| long stairs, south | -144..-140 | -61..-50 | -10.3 to -15.1 |
| white passage, east | -144..-128 | -50..-46.5 | -15.1 |
| Annex road, stairs in its NW corner | -128..-114 | -50..-28 | -17.5 |
| tiled hall | -142..-128 | -45..-31 | -17.5 |
| way to Ada | -150..-142 | -40..-36 | -17.5 to -18.8 |
| Ada-1 (FORGE, shorter, stage at about -166, -38) | -183..-150 | -54..-21 | -18.8 |
| blue passage | -128..-120 | -28..-12 | -17.5 |
| teal passage | -128..-120 | -12..1 | -18.4 |
| big hall (ANNEX) | -135..-95 | 1..29 | -19.5 |
The street now meets the gatehouse at x -120; houses in tower-two-houses.js between the arch and the block make room for the side yard.
Also change: FLOORS, partAt, ROOM_SEES, isSeen, LAMPS, MIST, GRID (its box covers z -70..50, y -28..28: enough for rooms, not for a pit at -29),
buildWestShells in tower-two-wall.js (window, corridor, forge block, brick upper walls), buildAnnexClutter, spots "annex", "works" and "forge" in places.js. Look from the
spot "outside" that no new underground room sticks out of the Tower's outer wall in the north.

## Order of work
1: item 1 (whole map, shared). 2: items 2 to 11 (one builder; 5 to 7 together). 3: items 12 to 20 with the layout (one builder, biggest part).
2 and 3 touch each other only at the side yard door. If 3 has to wait, do 13, 15 and 17 in the old rooms, keep today's way down reachable, and do not remove LANDING yet.

## Colours on screen
| | Sample |
|---|---|
| Orange sail (5:47) | #ab5234 |
| Yard wall, red, in sun (5:21) | #b43628 |
| Road in sun (5:41, 5:47) | #85472e to #90745c |
| Portal wall in sun from the west (6:53) | #d3c1c1 |
| Gatehouse steps in sun (6:45) | #a8795b |
| Gate floor in sun (6:47) | #706047 |
| Tiled hall wall in sun (8:07) | #eadab9 |
| Teal passage tiles (8:19) | #4f7b7e |
| Big hall walls (9:21) | #543312 to #563516 |
| Lift deck (9:25) | #898663 |
| Ada's white floor (7:53) | #959593 |

## Keep
Ramen shop front with stools; washing lines; round rug of the lookout; diamond step of the tiled hall as a form; shutters, folding gates and carved arch (works.js);
yellow rails; Ada's loom; the Drifter's machine hall and its mist. WAY (x -46..-37, z 13.4..19.8, y 0) is the join to the Courtyard: leave its floor and opening.

## Not shown, do not claim it is real
The Drifter's place, the kitchen, the store under the tables (STORE), the inside of the ramen shop, the lookout close up, what is behind the steel door in the
second yard, anything beyond the canopy's arches. Other Guardians, "BAZAAR TOWER" / "ANNEX TOWER" texts and the V-shaped white light above the gatehouse
(5:49; may be passing glare or an effect, seen only there) are not to be built.

## Checked
Second reader: whole route on the sheets, about 60 stills larger, 91 frames one second apart for the turns, code of spire, towerfix and rel2, one browser run (7 views of ours, dusk).
Changed:
- The first version left out the match with the video "on purpose" and gave own designs instead. That limit was its writer's, not the owner's; it goes against
  the wish quoted at the top. Its own-design items are gone: own emblems, a mobile of glass rods for Ada's loom, a fan of plain timber frames for the lookout, a tiled stove.
- Wrong: Ada's hanging figure as something to remove. It is in the video (7:57-7:59).
- Wrong: three openings with piers for the big hall. It is ONE opening.
- Missed: garden and tables are the wrong way round in ours. Its item 4 would have planted the garden on the wrong side.
- Wrong: garden instead of the "bare tiled deck" at x -101..-82 only; see items 2 and 3.
- Wrong: "the arch goes straight into the tiled hall, so move LANDING 20 m west". The Annex does not begin behind the gatehouse at all.
- Wrong: brick or lime plaster to choose from for the tunnel. It is ribbed plaster.
- Wrong place: 8:27-9:49 is not one window hall but has colonnade, terrace, nets and lift deck. 5:01-5:23 is open above, not indoor.
- New: compass, turn by turn route, plan, layout, colours, second yard and side yard in detail, order of work, start from `towerfix`.
- Kept from it: lantern size, coarse grating, column in the kitchen view, joins, what is not shown.
Still uncertain:
- All sizes; the layout table was only tested for overlap, not built. Its passages are shorter than the real ones (8:12-8:25 takes 13 s at a run).
- How far the lawn and lookout lie below the street; -5 is kept from ours.
- That the canopy is our MONARCHY; whether the side arch in the gatehouse can be entered.
- My view of our big hall came out black (camera most likely inside something at -114, 27); for that room the older picture tower-two-west-4.jpg counts.
- Our pictures are of the dusk version; nobody has looked at this part in `towerfix`.
