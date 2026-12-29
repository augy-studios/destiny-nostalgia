# Sinking Docks: our place against the ambience video

**THE OWNER (26 Dec): "Titan doesn't have the red glow."** The sky stays green-blue. Red here is only PAINT on the rigs (walls, legs, the under-deck floor), lit by cold white and teal light. No red lamps, no red light in the air, no red haze.

**RULE FROM THE OWNER (26 Dec):** "if the location sky has some sort of red glow or portal-like thing, just ignore because that is part of a public event." So no red glow, rift, portal or pyramid in any sky, and no light or colour that comes from one: sample sky colours from stills without it. The owner's example of it: S/videos/study/IGNORE-red-sky.webp (black and red branching veins spreading over the sky round a dark red round hole). Wherever a sky shows it, pretend it is plain sky.

Real = `videos/in/raw/titan.mp4` (35:54). It shows the same rigs we built, by name (STORMVOGEL 02, DEVERLOPER 03, KEMPHAAN, POELRUITER, orange town). Ours = `rel2`, `js/explore/ponds/sinking-docks-around-*.js` (short names below: plan, look, sea, stormvogel, north, west, south, far, arcology).

How to read this
- Stills are `<min>m<sec>`, 1280 wide, in `study/sinking-docks-work/f/` (242 stills, about one every 5 s, outside parts only). The shared folder `frames/sinking-docks/` has other seconds.
- Coordinates are the LOCAL ones the builders use (0,0 = middle of the Stormvogel, +x right/east, -z north). World z = local z - 340. Bearings are clockwise from our north.
- The video has no compass. North comes from laying the Stormvogel (tower's hatch wall = our south wall, hall's "02" wall = our west wall) over ours. Everything else was solved from about 50 bearings and 15 size-based distances. Marks: **(m)** seen in two or more views; **(e)** estimate from one view or from known sizes.
- Precision: rigs near the Stormvogel about +-15 m, the other rigs +-25 m, far things only their BEARING, +-8 degrees. The video lens is about 71 degrees wide (measured in one pan only).
- Colours are screen colours (after grading, vignette and glare), so they are targets for a screenshot, not shader values.
- Our comparison shots: medium quality, really clear weather (weather is by the clock; "clear" as debug word does nothing). They are cropped to the video's lens.

Side by sides: 1 deck and DEVERLOPER, 2 Arcology, 3 north side with the hall's red end, 4 under the rigs, 5 sea and Poelruiter hull, 6 Saturn, and arrival (its second row is NOT the same viewpoint).

## 1. Route

| Time | Place | What is seen |
|---|---|---|
| 0:00-1:41 | flight in, landing | ignore; 1:35 dark teal night look, not the place's daylight |
| 1:46-3:24 | **Start deck**, open deck of loose plates | title at 1:46. Tipped white house POELRUITER with red A to the NE, dome and orange town to the NW, "03" tower to the N, triangle container and orange-striped container on the deck, Saturn's crescent (3:17, 3:22) |
| 3:28-6:19 | **Covered parking deck under the tipped house** | dark, low, open on both sides. Columns on the sea side (4:00-4:32), wide window slot (4:46), nets and mesh decks on the dome side (5:04-5:30), ramp out to the light (6:19) |
| 6:24-6:51 | **Mesh bridge down to the Stormvogel** | the classic view: tower, red panel, hall "02", DEVERLOPER behind, Kemphaan on the left |
| 6:56-8:16 | **Stormvogel deck** | hall wall with door and platform, hose, teal S24 container, tower's red hatch (S wall) |
| 8:21-10:13 | **Passage under the red houses, to the Stormvogel's back** | SAFETY FIRST, round door 3E, then the open back deck (NE corner: east of the tower, north of the hall), steps up to a round platform (8:53), the DEVERLOPER 03 hull hanging close by, the red NORTH end of the hall |
| 10:17-13:57 | **Catwalks and cross pipes under the DEVERLOPER** | looking back at the Stormvogel's red north end, wrecks, pumps, Kemphaan hull; the biggest waves |
| 14:03-14:24 | **Kemphaan's door** | white lit airlock in the dark hull, black growth round it |
| 14:30-19:29 | inside | amber Hive cave, then dark cargo halls (big "1", green tanks; "red light" was the first reading, treat it as red paint) |
| 19:39-20:33 | **Outside again, beside the Poelruiter hull** | orange town close, dome's broken end, Kemphaan's red block with Saturn over it |
| 20:38-24:49 | inside | Bay 3: flooded hall, green floor, blue light |
| 25:00-29:53 | **Red under-deck with the great fan shaft** (under the northern Poelruiter) | first the fan seen from ABOVE in a round teal drum room (24:58-25:16), then from below: red floor, SAFETY FIRST boxes, sea through arches; pumps 29:31-29:53 |
| 29:58-30:14 | **Poelruiter hull and door** | then back inside |
| 30:25-33:43 | inside | amber cave, airlock control room, Bay 3, burning hall |
| 33:43-35:19 | other areas | ribbed tube bridge and grey pier (33:48, 34:58), yellow tunnel, the orange/teal courtyard (35:14) |
| 35:30-end | end card | ignore |

## 2. Layout in our coordinates

```
                         N (-z)
   DOME, right end                 hose tower      PUMPS (N to NE)
   at bearing ~350         (~39,-240)   (~77,-238) (~118,-220)
        \                                      
  DOME front, behind      POELRUITER, W part     
  the orange town         ~(-30..15,-165), turned (e)
        \                  red under-deck below its hull
  orange town (dish      KEMPHAAN: south face z ~-112, name x ~0..15, E tip ~(65,-120)
  ~(-125,-178)) KEEP      
                       "03" tower ~(5,-88)
  dome's broken end,        \  DEVERLOPER 03, ONE long rig,
  horn (bearing 285-305)     \ block ~(54,-60)
                     STORMVOGEL (KEEP) ....catwalks ~(50..80,-50..-85)
   (open water here)   tower | BACK DECK, drum at its N rim ~(52,-32)
  white ship + wrecks        | hall (red "02" end = NORTH end)
  ~(-290,90)                ramp / mesh bridge ~(-5,20)
                       TIPPED POELRUITER HOUSE ~(5,50)
                       parking deck under it          PYRAMID ~110-115
  BROKEN PALE DOME  START DECK ~(-20,78)              SATURN  ~150
  bearing 180-230, far
                         S (+z)
```

| Thing | Ours now | Video | Do |
|---|---|---|---|
| Stormvogel tower and hall | tower 2..20/-28..-13, hall 24..58/-4..24 | tower south wall ~20 m long, hall's 02 wall at the same place **(m)**; heights 12 and 15 m fit | keep places |
| DEVERLOPER block | stands ON the Stormvogel, 33..55/-29..-9 | stands on its own dark hull with "DEVERLOPER" and "03" on it, silos and the 03 tower on the same hull (8m41, 9m04) **(m)** | own rig, fix 1 |
| "Kemphaan top" (03 tower, silos, upper hull) | carried by the Kemphaan, deck y 40 | is the west half of that DEVERLOPER rig | move over, fix 1 |
| Kemphaan low deck | -34..58/-112..-74 | same side, name face about 25-30 m further north **(e)** | move about -38 in z (south face to about z -112), so that it clears the DEVERLOPER, fix 1 |
| Tipped POELRUITER house and loose plates | north, on the Poelruiter, z -206..-188 | directly SOUTH of the Stormvogel, about (5,50) **(m)** | build there, fix 2 |
| Northern Poelruiter | same rig, axis-parallel | long dark hull, another white A block far off (6m51), red block with triangles (19m45); further west, turned 20-30 degrees clockwise **(e)** | fix 9 |
| White dock on two pillars, hose bridge, pump tower, pumps | south, z 44..196 | none south. Hose, tower and pumps stand N to NE, in haze (11m12, 12m54, 29m37, 29m48) | move, fix 5 |
| Orange town | dish (-120,-185) | dish at about (-125,-178) | keep |
| Arcology | middle (-60,-770), seen from bearing 313 to 28 | seen from about 285 (horn) / 305 (glass) to 350 | turn 25-35 degrees left round the docks, fix 4 |
| Teal "03" rig, orange long-A rig, piers, cabin rig (west) | teal -104..-50/-92..-38, the others x -222..-166, z -144..-34 | that sector is OPEN WATER and mist (5m14, 5m20, 5m30); a teal rig stands far in the north by the hose bridge (29m48) | clear the sector, fix 4b |
| Broken pale dome (`addSunkenDome`) | (-790,60), due west | bearing 180 to about 230 from the start deck, large, white torn shell with a small ship at its foot (1m57, 2m02, 3m17, 3m22) | move, fix 4 |
| White ship and wrecks | (-362,-249) and x -262..-176 | rays from 11m55, 20m22 and 1m57 meet at about (-290,90) **(e, +-50)**; that is bearing 235-245 from the north rigs, about 265 from the start deck; wrecks and the horn's foot just right of it | fix 4 |
| Saturn | bearing 255, 33 degrees up | about 150 (between SE and S), high, a thin crescent | fix 7 |
| Light | from bearing 229 (SW), 46 degrees up | from the SE, about bearing 140, 45 degrees up **(e)**: tower's south wall and the hall's east side are lit, west and north walls in shade (7m44, 10m29) | fix 7 |

Distances between rigs, water gap from hull to hull **(e)**: parking rig to Stormvogel 5-10 m (one mesh bridge); Stormvogel to DEVERLOPER 8-15 m; DEVERLOPER to Kemphaan 15-25 m; Kemphaan to Poelruiter 25-40 m; orange town to Poelruiter 60-90 m. They stand CLOSE and overlap in every view.

## 3. Areas

**Start deck and tipped house (1m52, 2m40, 2m50, 3m01, 3m12).** House: a truncated pyramid, about 20 m wide at the foot and 14-15 m high, whole house tipped 4-6 degrees **(e)**. White ribbed plates #b2d2cb with green-black runs, red stripe #68443d along the foot, black grille strip under the roof, two white balls and rails with red lamps on the roof. Tall dark door slot (2.5 x 9 m) left of the middle, a broken platform hanging aslant from it, red A with drop, POELRUITER in grey-green under it. Under the house's edge a row of white strip lamps. It stands on a red-and-black base with X bracing, over a dark gap. Start deck (3m22 looks SOUTH across it from the house: nearly empty, containers left and right, a low rim that bends round the far side, open sea and the broken dome behind; striped container on the EAST side, triangle container on the WEST side): flat grey plates #758985 with few gaps, a red line, a low lattice girder as kerb, a long tarpaulin roll, pale VA-40 crates, a grey container with red triangles, a grey one with orange-black-teal waves.

**Parking deck (3m44, 4m16, 5m36, 6m13, 6m19).** One dark hall about 35 x 20 m, ceiling 4-5 m **(e)**. Concrete floor with pale parking lines and hatched edges, round manhole grates 5 m wide, floor hatches lit by two cold strips. Sea side open, fat round columns (0.8-1 m, thicker sleeve on top) every 8-10 m, cables hanging. Red wainscot with X bracing under a cream wall, SAFETY FIRST on the end block, fat lagged pipe along the ceiling. A steep ramp of steel plates leads out. Light only from the openings; the middle is nearly black.

**Stormvogel deck (6m29, 6m45, 7m21, 7m33, 7m44, 8m05).** Paint #65ab99 in shade, #b0b5a9 in sun, a grey-green skirt #254331 about 1.5 m high, then a thin red line. Hall west wall: from left (north) red panel, curved grey band, white wall with hose, tall recess with an oval red door 2.2 m high on a small platform (ladder, orange rail, net, lamp), then "02" 4.4 m high with STORMVOGEL under it at the RIGHT. Tower south wall: red round hatch on a balcony, two shiny upright pipes, a covered duct along the top; "02" is on its west, north and (dark, 8m59) east walls, NOT on the south wall; there a faded red NO SMOKING is under the hatch and an open red container stands at the foot (7m55). Two short black bands wrap the corners. On the deck: round grate with white painted ring, two big containers (grey #4e8c81 and teal #1d5445), teal S24 container with white-red chevrons, a tarpaulin pile. A yellow-green faceted ball #3e611e on the red block's roof.

**Under the red houses (8m21, 8m32, 9m15, 10m13).** The red walls (#420003 in shade) end 3-4 m above the deck on a steel floor. Below: concrete wall, round red door "3E" about 4 m wide, hanging cables, nets, one white lamp, a grating gutter, an open back deck beyond, and from it wide steps up to a platform with crates, a red lamp and mesh decks at the north rim (8m53).

**North side of the Stormvogel, seen from the DEVERLOPER (10m13, 10m24, 10m29, 12m00).** The hall's NORTH end is a red truncated pyramid with yellow edge lines and a sand-coloured "02 STORMVOGEL", in shade; its long EAST side is white and sunlit. Right of it, at a right angle and facing EAST, one long wall runs north to the tower's corner: red with a small SAFETY FIRST, curved grey band, white, then the tower's east wall. In front, on the hull's north side, a thin mesh deck on slanting struts over a white drum with a rounded bottom (sunlit #e0e495), about 12-14 m wide **(e)**. Next to it the tower's white north wall with "02 STORMVOGEL" at its west end. Hull red; legs in pairs, flared at the top.

**DEVERLOPER hull (8m41, 9m04, 9m25).** Dark grey-green riveted plates, 9-10 m deep **(e)**, "03" about 4 m high and DEVERLOPER left of it, sloping up to an overhang whose underside is an open black lattice with a few tiny blue-white lamps. On top: white wall with red stripe, red diamond, four or five silos.

**Under the rigs (11m07-13m52).** Legs 5-6 m thick, crimson, streaked grey-green, wet and shiny; the top widens into round arches. Below the high-water line they are dark green-brown (12m06). Cross pipes 2-2.5 m thick with weld rings, ball joints at the legs and loose grating laid on top as a path; they lie well above the waves. Undersides nearly black with red light girders and two or three warm lamps.

**Kemphaan door (13m26, 14m08, 14m24).** KEMPHAAN in letters 3.5-4 m high, pale and well readable even in shade, diamond sign to its right, then a yellow grated flap and a bright white room with a round airlock 3.5-4 m wide, half open, black growth on both sides, small flames inside (amber #8d570f).

**Red under-deck (25m00-29m53).** About 50 x 35 m **(e)**, ceiling 6-7 m, floor low over the sea. Red studded floor #48000d (up to #5b0415 lit), walls crimson #850019 to #a8305b where lit with peeled lilac #bb97d1, black ceiling with rows of small hanging hooks. Fan shaft about 20 m wide **(e)** in the ceiling, white dirty ring, six or seven broad pale blades, motor with cage on a cross beam, ring of small lamps, ladder on the ring's inner wall (25m21). Above it a round room with teal stained walls, strip lamps and a round tunnel mouth (25m05). Red box pillars about 3 x 3 m, SAFETY FIRST in sand yellow, stairs, nets, VA-40 crates, gas bottles, rails. Sea in full light through wide arches on several sides.

**Sea (11m12, 11m50-12m06, 26m46, 26m57).** Steep, peaked swells: crest to trough about 8 m (6 to 10) **(e)**, flanks up to 25-30 degrees, crest to crest about 80-110 m **(e)**. Near a camera at deck height the crests reach almost to the horizon. Water #134a50 to #0c6179, bright flanks #147888, backs #4d6a51 in the mist. Foam is thin, stretched along the slope and cyan, never white patches round the legs. The water at the Stormvogel's legs moves at least 4 m up and down within 12 s **(m)**.

**Sky and air (2m50, 5m20, 5m30, 20m01, 20m17).** Teal #45948f to #5fc4ba, yellow-green patches near the dome #78d2b8, dark ragged hole with stars overhead. Then a clear layering: teal above, olive band just over the sea (#4b7345, dark #2f3614 against the light, ochre #95a489 beside the orange town). Thin rain and lightning come now and then even while the sun shines.

Brightness 0-255 of the matching pictures (5, 25, 50, 75, 95 %):

| View | Real | Ours (medium, clear) |
|---|---|---|
| 6m40 deck | 5 31 79 122 158 | 33 112 181 198 226 |
| 5m20 dome | 8 58 84 121 179 | 88 128 177 206 222 |
| 10m29 north side | 1 8 35 134 226 | 22 46 108 207 227 |
| 12m48 under rigs | 7 15 34 83 181 | 4 11 24 52 155 |
| 19m45 Poelruiter | 0 10 51 150 208 | 8 26 93 182 223 |

So ours is far too bright and milky in the open, and slightly too dark under the rigs. (The video's heavy vignette and glare count for a part of this.)

## 4. Fix list, most visible first

1. **DEVERLOPER as its own rig.** Proof 8m41, 9m04, 6m40, 6m51, 20m17. Take `buildBlock` out of stormvogel and `buildKemphaanTop` out of the Kemphaan (north), and put both on one new hull: top about y 30-32, 9-10 m deep, dark, about 92 x 28 m, long axis from the 03 tower at about (5,-88) to the block at about (54,-60) (30 degrees off east-west; tips about (-7,-95) and (73,-49)), a pointed overhang at the west end and a lattice overhang at the other. (The first list's (3,-95) to (47,-45) at 95 x 30 m would cut into the Stormvogel's outline corner (58,-30) and into the moved Kemphaan. These numbers leave about 10 m to the Stormvogel and 12 m or more to the Kemphaan, stay inside the error of the video, and keep 03 tower and block at the right angles from the bridge.) Signs on the side facing the Stormvogel: DEVERLOPER left, "03" right. Six flared legs, cross pipes, warm lamps. The block keeps size and look, but must look mostly square-on from the arrival bridge (diamond LEFT of the scaffold, name above it), not corner-on. Black slots at both upper corners. Silos between 03 tower and block. Add the plan entry and `partOf` for it. The bridge from (46,-31) to (42,-73) has to go or end at the new hull.
2. **Tipped Poelruiter house, parking deck and start deck in the south.** Proof 1m52-6m24. Move the house from `buildPoelruiter` and the plates from `buildBrokenDeck` (north) to about (5,50), front facing SW to S, on a parking deck about 3-5 m above the Stormvogel's **(e)**. Start deck behind it round (-20,78), about 40 x 30 m **(e)**. Mesh bridge from its north edge to the Stormvogel's rim near (-5,22). Then set `starts` and spot "rim" in places.js here, looking at bearing about 10-30 (yaw = minus the bearing, so about -0.17 to -0.52). This is where the video, and a player, arrives.
3. **Bigger, steeper sea.** Proof 11m12, 11m50-12m06, 26m46. `SWELLS` in plan is now 1.3 + 0.6 + 0.22 m high at 66/37/19 m (flanks about 7 degrees for the main one). Start with about [95 m, 3.2], [52 m, 1.2], [24 m, 0.4] and sharpen the crests in sea. `uWaterWaveScale` goes to 2.7 and more in storms (scene-water.js:1313): cap it for this place near 1.3, or storms will drown everything. The numbers in `SWELLS` are heights above the MIDDLE level (crest to trough is double). scene-water.js is shared with Fishing: cap only from Explore's side, for the drawn waves and the height question alike. Then lift our lowest things: cross pipes from y 5.6-7 to 8.5-9.5, landing and hung galleries above y 9, and check the "under" spot (y 8.5). Foam: thin cyan streaks along the slope; remove the pale rings round the legs (`paintFoamMap`).
4. **Turn the Arcology.** Proof 5m20, 5m30, 6m51, 20m22, 29m48. Turn the dome with its growth, lamps and windows anticlockwise (seen from above) round the docks: 25 degrees puts the middle at about (-355,-680) but its right end still near bearing 3, so go on to 30-35 degrees, or make it a little shorter, until the right end is at bearing about 350 seen from the start deck, clearly LEFT of the 03 tower (2m50). Glass: smooth, wet emerald (#4bae94, crest #63d4b8, dark #2f6c54), fine small mesh only near the lower rim, one long flat back; ours shows big pale triangles. The part under the rim should vanish in olive mist. White ship and moored quays go to about (-290,90), wrecks and horn foot right beside it (north of it). The broken pale dome goes south-south-west, middle about (-400,650) **(e)**, so that it fills bearing 180-230 from the start deck. For ship and wrecks check that they do not stand inside the turned dome (the present white rig would), and set `partOf` for the new places.
4b. **Clear the west.** Proof 5m14, 5m20, 5m30. From the arrival decks there is only mist and water between the horn and the orange town. Ours has four rigs there, and the teal "03" rig stands exactly in front of the orange town. Move the teal rig (`buildTealRig`, and its bridge to the Stormvogel goes) far north beside the hose bridge, about (0,-290) **(e)**, without its "03"; put long-A rig, piers and cabin rig small behind the orange town at bearing 335-350 from the start deck, or drop them (they come from older pictures, not from this video). `partOf` "teal"/"west" follow.
5. **Pumps, hose bridge and pump tower to the north.** Proof 11m12, 12m54, 29m37, 29m48. Seen as pale silhouettes beyond the Kemphaan and the Poelruiter: hose tower about (39,-240), pumps about (77,-238) and (118,-220) and further ones behind. Order from left to right seen from the Poelruiter: teal rig with the dome's end behind it, hose tower, dock, pumps. The white pylons stand nearly upright (ours lean about 10 degrees), about 5 m wide. Take the white dock and its two pillars away from the south, where the tipped house comes. Note: ref-02, 10, 11 and 13 to 17 show the same pumps from the Tidal Anchor, so the models themselves stay. BOX in plan (fromZ -240) must grow, and so must `reach` in places.js, or they stay backdrop only.
6. **Darker, clearer light.** See the table in part 3. In look (`airAt`, `skyAt`, `hazeBefore`) and finish-looks: sky middle toward #45948f-#5fc4ba instead of #98d6ce, mist #4b7345 low over the sea instead of #a4cdad, white walls in shade #65ab99 instead of #a6b896. Aim for a middle brightness of 80-90 in the deck view (ours 181). Under the rigs a little MORE light on the wet red steel.
7. **Sun and Saturn.** Light from the SE: `SUN_WAY` about [0.45, 0.72, 0.53] **(e)**, also in finish-looks `sun`. Test: hall's long east side, tower's south wall and the drum sunlit; the red "02" north end and the hall's west wall in shade (10m29, 7m44). Saturn (look, `saturnWay`) to bearing about 150, about as high as now, apparent disc about 25 degrees wide **(e)**: only a thin white crescent, brightest at the top and fading down both sides as in 20m10 and 20m17 (the video is not constant: right limb in 3m17, left limb in 5m52), the disc itself the colour of the sky, broad flat white rings (20m17, 3m17, 5m52).
8. **Stormvogel details.** 6m29, 6m45, 7m21, 7m44, 10m29.
   - Hall west wall: swap door and "02" (door north, "02" south; ours has them the other way round). Replace the 9 m open gate by the recess with oval door and platform. Remove the teal band, the wall bars and the white lamp bar. More rounded, more sloping shell.
   - Tower south wall: remove "02" and the wide window band; add red hatch with balcony, pipes, duct, and two short black bands at the corners. Add "02 STORMVOGEL" to the north wall.
   - Red block: a big flush red wall that runs into the hall by a curved grey band, not a separate red shed with S24; S24 belongs on a teal container.
   - Hall's NORTH end red with "02 STORMVOGEL" in sand and yellow lines (it faces the back deck); long east side plain white; the separate crimson end house goes. The real red end looks only about 14 m wide **(e)**, ours would be 34 m: keep the hall's place, but slope and round it, or narrow it from the east.
   - Open back deck where the DEVERLOPER block stands now (about x 24..60, z -28..-5), with steps up to the drum platform. Fix 1 has to come first.
   - Passage 3-4 m high from the main deck EAST to the back deck, under the red SAFETY FIRST wall that joins hall and tower; round door 3E on its north side, under the tower's red part.
   - White drum and mesh deck at the NORTH rim near (52,-32) **(e)**; ours is in the west at (-19,-6).
   - Deck emptier: 2 big containers and one pile, not a heap of small crates; no yellow crane at the west rim; painted ring and round grate.
9. **Kemphaan and Poelruiter hulls.** 13m26, 14m08, 19m45, 20m17. Names must be readable in shade (ours nearly vanish). Kemphaan: long prow to the EAST that rises to a point, plus the shorter west tip; the lit airlock with yellow flap right of the name; red block with white rounded stripe and WHITE diamond, two silos at its west end. Poelruiter: move west by about 25-35 m and turn 20-30 degrees clockwise **(e)**; red block with triangles on its west end; hanging mesh platforms, REG 89-0812 and the big round horn beside the name; one yellow pipe column under it.
10. **Red under-deck with fan shaft** below the Poelruiter (hull bottom about y 15): floor about y 9 **(e)**, needs fix 3's sea height to be settled first. The best inside of the video, and the one worth building.
11. **Later, if wanted:** Kemphaan's amber cave just behind the airlock (14m30-15m44) as one small room. The other halls belong to other areas.

## 5. What already matches: keep

Rig names, their style and most props; Stormvogel tower and hall places and heights; deck height 22 (water to hull bottom about 12 m, hull about 9 m); orange town's place and dish; tower roof truss with dish; DEVERLOPER block's size, crown and signs; flared red legs with cross pipes; tipped house's shape with A and door slot; net rim; dome size and the horn of growth; star hole in the sky; olive mist over the sea as an idea; the pump models.

## 6. What the video does NOT show: do not invent

- Any roof from above, and any rig from the air. Roof things are only known from below.
- The start deck's south rim from close by, and the parking rig from outside or below (its legs, hull colour).
- The hall's inside, the tower's inside, the DEVERLOPER's inside, and rooms in the orange town. Ours there are free inventions; nothing confirms or refutes them.
- The hall's south wall in full, the DEVERLOPER's far (north-east) side, the Poelruiter's north side.
- Our eastern rig and the capsized rig in far.js: nothing like them is seen in the east, only open sea, small ships and the pyramid. Candidates to remove.
- Exact distances of dome, ship and pumps; anything under water.
- How the rooms at 14:30-19:29 and 20:38-24:49 join the outside: there are cuts.

**For the owner to decide:** the huge dark pyramid in the sky (2m17, 5m52, 12m32; bearing about 110) belongs to one season of the game, not to the place. Suggestion: leave it out.
**Not settled:** the light's exact direction, storm waves, how far the hulls are turned.

## Checked

Second look, all 12 overview sheets and about 45 of the stills, 26 Dec. Changed above:
- **Red "02" end of the hall is the NORTH end, not the east end.** Proof: from the back deck it stands frontal with the pyramid (bearing 110-115) to its LEFT (9m47, 9m57), so the camera looks south. In 10m29 and 13m20 it faces the same way as the tower's north wall. So the white long side is the east side, the drum hangs at the north rim, and the back deck is where our DEVERLOPER block stands. This also explains the light: east and south walls lit, north and west in shade. File sinking-docks-3.jpg shows this north side, whatever its old name says.
- **Sun** moved from bearing about 153 to about 140 and the "red end must be sunlit" test turned round.
- **DEVERLOPER and Kemphaan** got places that do not cut into each other or into the Stormvogel.
- **White ship** got a place from three crossing rays; "bearing 235" was only true from the north rigs.
- **Added, was missing:** the broken pale dome in the SSW, our four western rigs that are not in the video (4b), the back deck with steps, the fan room seen from above, the view south over the start deck, NO SMOKING and the faint "02" on the tower's east wall.
- Dome turn 25 to 30-35 degrees; Saturn's crescent; what `SWELLS` counts; warning about the shared water file.

Found right: route and times; start deck and tipped house SOUTH of the Stormvogel; order dome, orange town, 03 tower, house, hall from the start deck; door north and "02" south on the hall's west wall; DEVERLOPER left and "03" right on its hull; Kemphaan's name, diamond, door from left to right; pumps in the north; other areas from 33:43.

Still uncertain:
- All distances between rigs (+-15 to 25 m, DEVERLOPER block's own error is about +-22 m). If two rigs touch when built, trust the angles from the mesh bridge (6m45, 6m51), not the coordinates.
- Real width of the hall from west to east; exact place of the drum; place of the northern teal rig and the broken dome's distance.
- Sun's bearing (+-15 degrees): the shadows on the tipped house do not settle it. Saturn's lit side.
- Poelruiter's turn and shift: check that it clears the Kemphaan, whose north side comes to about z -150.
- Swell heights, fan width, floor heights under the rigs: estimates.
- Colours come from graded pictures with a strong vignette; I did not measure them again. No new pictures of ours were taken; ours was judged from the code and side by sides 1, 2 and 3.

Order to build: 1 (with the back deck), 2, 7 and 6, 4 and 4b, 8, 3, 5, 9, 10.
