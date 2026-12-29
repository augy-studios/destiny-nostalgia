# Restricted (Crypt Security): the owner's video against ours

**RULE FROM THE OWNER (26 Dec):** "if the location sky has some sort of red glow or portal-like thing, just ignore because that is part of a public event." So no red glow, rift, portal or pyramid in any sky, and no light or colour that comes from one: sample sky colours from stills without it. The owner's example of it: S/videos/study/IGNORE-red-sky.webp (black and red branching veins spreading over the sky round a dark red round hole). Wherever a sky shows it, pretend it is plain sky.

Video: videos/in/raw/crypt-raid.mp4 (2560 x 1072, 35:22, a fast raid run). Our place on screen: about 7:12 to 12:09. The way on (12:09 to 12:20) is also covered here.
Stills: the 3-second set is videos/frames/restricted. The finer ones named below (`07m59.75`, `11m24.00` and so on) are in **videos/study/restricted-stills/**. `08m59_` and `09m00_` are small frames.
Our screens: videos/study/restricted-ours/ (`studyA/B/C-n`). Pairs: videos/study/restricted-1.jpg to -6.jpg.

## The short answers

| Question | Answer |
|---|---|
| The stairs down to the basement | **The video does NOT show them.** The player is never the Operator and never goes down. Neither the red passage, the third door, the flight nor the tunnel is on screen. Our flight stays a guess. The video does show two OTHER flights in the same building, so its style can be copied (fix 9). |
| The way in from the snow | **Shown whole, with no cut.** Gate ajar, dark storage room, white entry hall, long teal specimen hall, second teal hall, one flight DOWN, small violet airlock, then the hall's NORTH EAST corner. Ours has none of it. |
| The far walls | **Dark side: shown well, and ours is wrong** (no alcoves; big leaning ribs, lit panels, a west door, a higher deck in the north west). **Light side: north wall and north east door shown. East wall only far off in haze. South wall not shown.** |
| Basement light | Only seen from above, through three dark windows: a bright pale lavender mist. Ours is a black hole there. One light window (the pit, column 4) is seen at a slant: dull grey-teal glass with a pale upright cylinder below, no bright mist. Inside the basement: not shown. |

Which way is north is our plan's choice, as before.

How sure the positions are: worked out by hand from bearings to things whose place we know (fuses, columns, doors) and from Akraen's map (explore/refs/restricted-stairs/41, south at the top). Good to about 1.5 m in the hall. Heights about 0.3 m. Sizes of the rooms before the hall about 20 to 25 %.

## 1. Route

| Time | Place | What is seen |
|---|---|---|
| 7:12-7:30 | snow canyon | dark blue rock, thick yellow pipes half in the snow, red flares |
| 7:31 | last rise | building ahead with ONE orange lamp, two sharp dark rocks left, a hut with a snowy roof close on the right, Jupiter left |
| 7:34 | court | three dark upright crates in the snow, mesh cage right, low roofed shed left |
| 7:36 | porch | ramp about 2.5 m wide between the left barrier (red-rimmed fan) and the podium |
| 7:38-7:40 | gate | two huge leaves with a round relief, standing ajar 1.5 to 2 m; snow has blown in on the right |
| 7:40-7:41 | storage room | nearly black, white ring-and-star mark on the floor, bundles, wall lamps; a second gate ajar straight ahead |
| 7:41.5-7:47 | white entry hall | star mural ahead; turn RIGHT about 90 degrees; slatted ramp up to a ledge; lung mural over a door |
| 7:48-7:52 | specimen hall | long, teal and white, dead Servitors in nets, long dark tables |
| 7:52.5 | door | go STRAIGHT ON: the second hall's end door is already visible through it (sheet-07m51-07m53.jpg) |
| 7:53-7:54 | second teal hall | sloping teal sides, star with a stem over the door, white arrows on both sides of it |
| 7:54.75-7:56 | cabinet room and stairs | one straight flight DOWN, green parapets, door at the foot |
| 7:56-7:59 | white door, violet airlock | one lit panel on the right |
| 7:59.25 | the hall, NE corner | on a raised platform, looking SOUTH WEST over the pit |
| 8:00-8:07 | pit, light side | crates, columns, wide stairs |
| 8:08-8:11 | ledge by the light terminal | looks south, then turns north: north wall, platform, NE door |
| 8:12-12:02 | dark side | all four windows' decks, west deck, west door |
| 12:02-12:08 | west door open | reward chest beside it; bright teal room behind |
| 12:09-12:16 | way on | orange cupboards, red room with a second flight DOWN, next hall |

## 2. Layout in OUR metres (x east = light, z south, y up, hall floor y 0)

```
 z -22.35 ---- N wall: 5 bays between leaning ribs ----|---- pale ribs and panels --------\ NE DOOR (new)
          N deck, dark                                 | N PLATFORM y +1.5 (now y 0)       \ (24, -21), faces SW
 z -17.1  edge, 2 skirted servers just south of it     | edge z -17.1; steps x 0.6..3.5     |
 UPPER    |  flight A: bridge up WEST to upper deck    | door z -12.1                       |
 y +2.9   |== bridge y 1.4 == column 4 (-10.8,-12.3)   |        pit y -1.6                  |
 z -10.6 ---- flight B: lower deck up NORTH            |                                    |
 LOWER W  |  <- ramp C: floor up WEST to lower deck    |                                    |
 y 1.4    |  door B in the west wall                   |                                    |
 z -3.5   end of lower W deck                          |                                    |
 W DOOR (new) (-25.3, -0.6), y 0, faces E              | terminal, fuses: as they are       |
          column 2 deck: as it is                      |                                    |
          SW wall: smooth, lit, teal stripe, star      | door z 12: as it is                |
          \______ bowl ______                          | basement block: as it is __________/
```

| Do | What | Where |
|---|---|---|
| ADD | north east door | centre (24.1, -21.2), on the corner's slant, facing SW (yaw into the hall about 2.2) |
| RAISE | light side's north platform | all of x -1.2..25, z -22.35..-17.1, from y 0 to about y +1.5 |
| ADD | steps from the ledge up to it | x 0.6..3.5, z -14.5..-17.1, going up to the north |
| RAISE | dark side's NORTH deck and the north west block only | all of the third deck north of about z -10.6 (the bridge's south edge), from 1.4 to about 2.9 |
| KEEP | the west deck south of that | stays at y 1.4, x -25.2..-20.2, z -3.6..-10.6 |
| ADD | flight A, from the bridge up west to the upper deck | 9 steps, about 3.4 m wide, foot near x -17, top near x -20.2, z about -10.6..-13.9 (our bridge) |
| ADD | flight B, from the lower west deck up north to the upper deck | about 3 to 3.5 m wide, along the deck's east edge, foot near z -7.6, top near z -10.6 (+/- 1.5 m); its top meets the corner beside flight A |
| WIDEN | ramp C: our stairs at (-20.15, -5.4) | same place and way (foot on the floor to the east, top at x -20.2), about 3.5 m wide, slatted, run 4 to 4.5 m |
| ADD | door B, dark, shut, two lamps above, pale-edged mat | west wall at lower deck height, about z -6 (map: -7.7) |
| ADD | door C, the same | west wall on the upper deck, right of the trolley bay, about z -16.5 (+/- 2) |
| ADD | one black dash server on the FLOOR | by the south east corner of the lower deck, about (-20, -2.5) (+/- 2 m) |
| ADD | west door | (-25.3, y 0, -0.6), in place of our alcove at z -0.4 |
| REMOVE | all six rounded alcoves | `ALCOVES` |
| MOVE | the two skirted servers | from (-9.6, -20.8) and (-16.4, -20.8) to about (-15.7, -16.6) and (-17.9, -16.6), standing on the FLOOR in front of the deck |

The two sightings behind the north east door agree: from the door (7:59.75) fuses, column (15.8, -11.5) and door (-1.6, -12.1) line up from about (24, -23); from the ledge (8:10) the lit door lies about 55 degrees east of north from (5, -6). The west door: 11:24 and 8:30, plus Akraen's black bar at z -0.7.

## 3. What each area looks like

Hex values are as filmed (dark game, light included), taken away from the interface and before shots. Use them for the finished picture, not as paint.

### Snow, court and porch
- One lamp makes all the light: `#935b42` on lit snow, `#341f1e` in shade, `#440c0f` on the porch deck, `#160404` on the gate leaf. Much redder and darker than ours.
- Gate: about 6 to 7 m high, two leaves with quarter rings and three bars each; the gap sits roughly in line with the ramp.

### Storage room (07m40.33, 07m40.67)
- About 14 m wide, 11 to 12 m deep, 4 m high. Wall `#1f2e35`, `#2a464a` under small lamps. White mark on the floor: a ring open on one side with two four-pointed stars. Tied bundles left and right, a hanging bundle, a slanted lit window at the right.

### White entry hall (07m42.00 to 07m47.75)
- About 22 m wide, 8 m or more high. White hull walls `#4d666a` in shade, `#7aaab4` lit. A swollen white bench runs along the right side; the way goes over it.
- Red stripe on the floor `#6b3632` with a ring mark; it climbs the far wall and ends in a four-pointed star.
- Ramp: dark slats, about 3.2 m wide, rises about 2.5 m. Ledge on top about 10 m deep.
- Orange-red lamp behind a rib on the left `#c85131`. Lung mural in dark red on the bulkhead over the door. Olive curved cases, blue sheets, fallen crane arms, black scraps.
- Door: white frame, dark vent line above, green strip on the right.

### Specimen hall (07m48.50 to 07m52.50)
- About 45 to 55 m long, 12 m wide, 5 m high, in bays. Walls white `#a0cbd2` over a teal foot `#3ba7a7` to about 1.5 m. Floor `#4dac94` to `#6bc6c7`, shiny, with hard white reflections. Right side: teal slope `#55b1b0` under big dark glass panes in white frames. Left: niches with grey cupboards.
- Dark red-black ceiling with round marks. Two dark tables with a white light line along the edge. Four or more nets with dead Servitors, small red eyes. Round vault doors in dark niches left and right, half way.
- End: dark recess `#241e1e`, 9 m wide, lamp bar with two bulbs, grated mat with a white edge.

### Second teal hall (07m53.00 to 07m54.25)
- About 18 to 20 m long. Floor `#5ec2c2`, sloping sides to a dark band `#11110f`, square ceiling lamps `#f0fffc`. End wall `#2e3734`: white star on a stem over the door, three white arrows each side pointing at it.

### Cabinet room and stairs (07m54.75 to 07m56.00)
- About 9 m wide, 5 m high. Rounded white cabinets, two tall ones at the back lit bright `#e1f3f5`.
- Stairwell: one straight flight, about 2.8 to 3 m wide, drop about 3 to 4 m, run about 6 to 7 m. Dark ribbed treads with short pale bars at both ends. Solid parapets `#32463d` with a wide green cap, thin black rail on short posts. The door stands at the foot, straight ahead.

### Airlock (07m56.25 to 07m59.00)
- Outside: white slab `#49575a` leaning back, black vent line with a three-part white lamp, black slots at the foot, grated mat.
- Inside: about 4 x 5 m, violet `#53354f`, near black shade, bowed smooth wall on the left, one lit panel with a thin upright lamp of dots on the right. It is the violet of the dark side: a nice colour change before the teal hall.

### Light side
- North wall (08m10.00 to 08m11.67): tall pale panels `#528c8e` between leaning ribs `#8eacb6`, small dark square windows, platform front `#43727a` is an open band of girders with a fat pipe, NOT louvres (08m11.30-platform-front.jpg); the louvred slopes in these stills are STAIRS. Ledge floor `#c8e9ee`.
- Platform floor by the door: pink lamp light `#8a7d84`. Its south edge is one smooth curve, not our corners.
- On the platform: a black drum on a frame, a rack, a small white capsule in a case. In the pit below: two pairs of square cabinets.
- Far east wall (08m07.33, 07m59.75): bowed wall with thin lines and pink pools, glass dome above. Ours looks right as far as this goes.

### Dark side
- Ribs: pale, 1.2 to 1.5 m wide, bent like a hockey stick: foot flares out along the floor, shaft leans in over you to about 5 m. North wall about 5 bays, west wall 3 or 4.
- Between them, top half: smooth panel lit from above, lavender `#8973a4` at its best, `#391f2a` in shade. Bottom half: black recess with a teal beam slanting along the rib. (09m54.00, 09m15.00, 08m19)
- South west and south wall, column 2 deck to the bowl: smooth, no openings, one thin teal stripe at about 2.2 m, soft lavender pools, ONE big dark teal four-pointed star `#334c62` with a short stem, about 3 m wide, in line with column 2 when seen from (-9, -3); place about (-24, 8). (08m30.50, 11m24.00, 09m20.00)
- West door: round corners, a leaf of four pale frosted panes `#63626a` round a dark cross with a hub, two lamps above, RED strip right of it, ribs both sides, white-edged mat, white arrow mark on the floor (12m08.00).
- Upper deck: straight ahead at the top of flight A a rust-stained pale panel, black trolley, two big RED CABLE DRUMS on frames and a round fan (not gas bottles). Left of it, one level lower, door B; right of it door C, each with two lamps above (sheet-08m55-09m02.jpg, 09m14.00-bright.jpg).
- Flight A and flight B are both slatted, open steps with round-ended treads. Seen from the south (12m02.00-bright.jpg) they climb to the same corner from two sides.
- Ramp C: slatted, about 3.5 m wide, from the open floor up WEST to the LOWER WEST DECK, just south of the bridge and not joined to it (12m02.00-bright.jpg, 09m54.00).
- Deck sides: a pale grille of long upright slots in a brick pattern, NOT white dashes. A light line under the rim in places. (10m33.00, 08m36.50, 09m18)
- Rims are dull pale plastic `#6e5156` in the dark, not glowing.
- Floor `#3a2230` at best, mostly near black, with three straight cable grooves from column 1 north. Red cable reels by the south deck.

### Basement from above (dark windows only)
- Everything under the glass is bright mist: `#a3b1ce` to `#b7c7de` straight down, `#7c829a` at a slant, `#505166` at the side. Shaft walls carry curved rows of white dashes. A white box or bench under column 2. No red points seen.
- Window plates are broad pale steel with round corners and bolts, not a thin ring.
- Column 1's window: strips of dark red ribbed hose in a white tray along one side (08m35.50, 10m32.00).
- Light window 4, in the pit (sheet-08m07-light-window.jpg): glass tinted grey-teal, a pale cylinder and dark shapes below, no glow. The other three: not shown.

## 4. Fix list, most visible first

Paths: P = main-site/js/play/crypt-security-scene, E = main-site/js/explore/rooms/crypt-security. P files are also the GAME's: put changes behind a switch as `wayDown` is, or check the game's cameras and test-crypt-security.mjs.

**1. Dark side: new west and north walls.** Proof: 09m54.00, 09m15.00, 11m24.00, 08m19; pair 2.
P-upstairs.js `ALCOVES` / `addAlcoves` (about line 397) out; `addOuterWall` (about 190) split: west x<0 north of z 2 gets ribs and two-part bays (north about 5 bays of 4.5 m; west about 4.6 m). Rib about 1.3 m wide, 0.5 m thick, foot 1 m out from the wall, top 2 m out at y 5. Our fat round ledge must not cut across the bays there; it stays over the south west wall.

**2. Dark side: lit south west wall with the star.** Proof: 08m30.50, 11m24.00, 09m20.00, 11m16.00; pair 3.
Same function. Smooth wall from z 2 round to the block, stripe kept, star decal, three to four soft lavender pools (`upstairsLight`, lamps about line 40; ours are too weak: raise until the wall reads about `#625d73`).

**3. Dark side: the west door.** Proof: 11m24.00, 11m17.00, 08m30.50, 10m38.00; open in 12m02.50 to 12m08.50.
At (-25.3, 0, -0.6). Opening 2.6 x 2.7 m. Keep it shut, strip red, unless fix 10 is built.

**4. Mist under the dark windows.** Proof: 08m32.50, 08m24.50, 10m28.00, 10m29.00; pair 4.
Cause in ours: E-outside.js (about line 264) shows the basement from the hall only when quality is not "low", and the game's bright mist for looking down (P.js `setMood`, about line 936) never runs in Explore because `view.room` is null there (E.js line 37). So low shows a black hole and a few red points.
Fix: a pale unlit sheet at the mouth of each shaft, on every quality, `#a3b1ce` for the dark four, only drawn from above; on medium and high let it fade to about half so shapes show through. Light window 4 shows dull grey-teal and no glow (sheet-08m07-light-window.jpg); the other three are not in the video: keep the game's own teal mist colour there, dim. Only low was looked at here; check medium.

**5. Dark side: upper deck at about 2.9 in the north west, two flights, wider ramp.** Proof: sheet-08m55-09m02.jpg, 12m02.00-bright.jpg, 09m14.00-bright.jpg, 09m16.80-bright.jpg.
P-plan.js: split the third `DARK_DECKS` entry in two at about z -10.6. South part stays at `DARK_DECK` 1.4; north part (north west block and the whole north deck) gets its own height 2.9. `DARK_DECK` is one number for all, so `groundAt`, `addDecks`, `addGround` (the `plate` call), `addStairs`, P-map.js and E.js need a height per deck. North deck edge from z -19.2 to -17.1.
Flight A (bridge, up west), flight B (lower deck, up north), about nine steps of 0.17 m each. Ramp C is our stairs at (-20.15, -5.4), made wider: they still reach, because that deck stays at 1.4. `TROLLEYS` has one at (-22.6, 1.4, -14.6): lift it too. Our stairs at (-7.95, -12.2) were not seen in the video, but that side is never shown clearly, so leave them.

**6. Light side: raised north platform.** Proof: 08m10.00 to 08m11.67, 07m59.75, 08m00.00; pairs 1 and 5.
P-plan.js: a platform height for z < -17.1, x > -1.6; `SUNKEN_EDGE` north side moves from z -19.3 to -17.1 with a smooth curve at the corner. P-upstairs.js `addGround`, `CRATES` (three stand there), `addClutter`. Front: girders and a pipe under a thin pale edge; louvred steps x 0.6..3.5 against the middle wall. Height: the eye on the ledge sees the platform's top edge-on, so 1.5 +/- 0.3.

**7. Light side: north wall and north east door.** Proof: 08m10.00, 08m10.67, 07m59.00, 07m59.25; pairs 1 and 5.
Ribs and panels as in fix 1, in pale teal. Door like the middle wall's (`addDoor`): white frame, two lamps, green strip on its LEFT from inside. Behind it at least the violet airlock, 4 x 5 m, with its outer door shut. That fits our building as it stands (free to about z -28 at x 26).

**8. The porch gate ajar, and redder light.** Proof: 07m36.33 to 07m40.00; pair 6.
E-building.js porch (about line 329) and E-court.js. Two leaves, gap 1.5 to 2 m near x -0.5 (+/- 1.5), dark teal glow `#1f2e35` in it. Ramp in the free strip x 0.5..2.9 between podium and east barrier, from the snow up to y 0 at z -33. Lamp light from orange towards `#935b42` / `#440c0f`. Take the gate's painted relief off the flat back wall.

**9. The basement stairs: style only.** Not in the video. Evidence: two flights of the same building, 07m55.00 to 07m56.00 and 12m14.00 to 12m15.50. Both are ONE STRAIGHT flight between two doors with the foot door straight ahead. Written sources say "a flight of stairs". So our straight flight north is now the best guess; do not turn it.
Change in E-stairs-passage.js `addSteps`: wide dark ribbed treads with short pale bars at both ends; no thin pale rail needed between walls (the real rails stand on parapets in open rooms). Less steep if room can be found: real ones look like about 0.17 by 0.33 m, ours is 0.2 by 0.22. Leave the light to the builder in the flicker worktree.

**10. The whole way in, as real rooms.** Biggest job, do it last, ask the owner first. Proof: section 1, 7:38 to 7:59.
It cannot be built true to life round our hall: our gate faces the hall's north wall 2 m away, while the real way turns right ONCE (in the entry hall) and then runs straight for about 100 m to the north east door. True to life the gate would lie far out to the north east, roughly (93, -105), entered heading south east. COMPROMISE that keeps the building near where it is, NOT the video's layout (it adds a turn between the two teal halls and mirrors the first): move everything outside by (-35, +2.8, -63), make the building deeper to the north. Let the owner choose between the two.

| Room | x | z | floor y |
|---|---|---|---|
| gate | -38 | -87.3 | 2.7 |
| storage | -45..-31 | -87..-75 | 2.7 |
| entry hall, ledge along its east side | -49..-27 | -75..-49 | 2.7, ledge 5.2 |
| specimen hall, walked east | -27..19 | -61..-49 | 5.2 |
| second hall, walked south | 19..33 | -61..-42 | 5.2 |
| cabinet room, stairs down to the south | 22..31 | -42..-29.5 | 5.2 to 1.5 |
| airlock, turns 45 degrees (the real one goes nearly straight) | 24..29 | -28..-22 | 1.5 |

Fix 7 is its first stage and fits this plan. Without fix 10 the gate only shows a dark room behind a gap.

**11. Dark side, small things.** Deck sides as a pale brick-pattern grille instead of dashes, dull rims (`addDecks`, glow 0.32 to about 0.05); the skirted servers on the floor (`darkThings`); red cable drums, fan and trolley on the upper deck; the extra dash server by the lower deck; three cable grooves; column 1's red hose tray. Proof: 10m33.00, 08m36.50, 08m16, 08m35.50.

**12. Light side, small things.** In the pit: a low bench against the foot of the west slope, a big teal container and an open instrument trolley by the east stairs (sheet-08m07-light-window.jpg). Pit wall slopes outward at its foot and looks deeper than ours, about 1.9 to 2.2 m (08m07.33, 08m08). Leave the depth: it moves four cameras of the game. A thin white ring on the pit floor in 08m00 to 08m07 may be a game marker: do not build it.

## 5. Already right, keep

- Fuses in two threes, wall with slanted windows, triangle by the terminal, doors at z -12.1 and 12, teal beam.
- All eight columns where they are; black dash columns west, glowing white columns east.
- White slab with the green round mark by the south door (09m20.00, 11m24.00).
- Dome: glass panes with dirt over the south, closed hull north.
- Teal light side with a pink wash in the east, violet dark side, light spilling over the wall.
- Column 2's round deck with white rim; the bridge to column 4.
- Outside: long black building, one lamp, Jupiter left, three crates, covered heap on the podium, fans in the barriers, mesh cages.
- Red passage, tunnel, basement middle room, dash walls, glass pipes: the video says nothing about them; they follow the still pictures (refs/restricted-stairs) and those look alike. No change.

## 6. NOT in the video: do not invent from it

- The basement: any room of it from inside, its walls, the light windows 1 to 3 from above.
- The way down: red passage, third door, stairs, tunnel, fourth door. Drop, steps, rails, lamps: unknown.
- The door block's own doors opening.
- Light side: the south wall and bowl, and the east wall close up. Akraen's map marks two doors in the north wall (about x 2.7 and 12), two in the east wall (about z -3 and -11); none can be told in the video.
- Dark side: what is behind doors B and C; how the north west corner closes.
- How the hall lies inside the building, true to the compass. Back, top and sides of the building.
- Colours in the dark side while blue or violet effects cover the picture (Tangle, the pulse grenade): 8:21 to 8:27, 9:18 to 9:26 and more are tinted. Shapes are safe there, colours are not. The lavender value above is from 10m30.00, which has none.
- Green light in the terminals and red lamps at the fuses belong to the fight's state. Ours is the calm room, so keep orange unless the owner says otherwise.
- The snow blown into rooms after 12:09, orange cupboards and red stairs are beyond the west door, on the way to the next place. Only wanted if the west door should open.

## Checked (second look, 26 Dec)

Opened: the sheets for 7:35 to 8:14, 8:55 to 9:02, 9:11 to 9:18 and 12:01 to 12:20, single frames in between, pairs 1, 2, 3, 5, 6, and Akraen's map. Route, gate, west door, star wall, north east door, column places and "the basement stairs are not in the video" hold up. Hex values, medium quality and the snow canyon before 7:35 were not measured or checked again.

Changed:
- Dark side levels. The west deck is NOT all raised: its south part, with door B, stays at 1.4; only the north west block and north deck are at about 2.9. There are two flights up to it, not one. The ramp goes to the lower west deck, not to the bridge. Our existing stairs there therefore stay useful.
- No right turn between the specimen hall and the second teal hall: straight on. Fix 10 now says its room table is a compromise.
- Red things on the upper deck are cable drums, not gas bottles.
- Platform front on the light side is girders and a pipe; the louvres are stairs.
- One light window IS seen from above, without bright mist.
- Added: doors B and C, a dash server on the floor, bench, container and trolley in the pit.

Uncertain:
- Exact z of the split, flight B and doors B and C (+/- 1.5 to 2 m). Akraen's map puts flight B further north (z about -15 to -17) and has no door C on the west wall; the video's order of things was followed.
- The heights 2.9 and +1.5 (+/- 0.3), and all room sizes before the hall (20 to 25 %).
- Whether doors in the light side's north wall exist besides the north east one.
