# Flooded Inspection: what the video shows, and what to change

**RULE FROM THE OWNER (26 Dec):** "if the location sky has some sort of red glow or portal-like thing, just ignore because that is part of a public event." So no red glow, rift, portal or pyramid in any sky, and no light or colour that comes from one: sample sky colours from stills without it. The owner's example of it: S/videos/study/IGNORE-red-sky.webp (black and red branching veins spreading over the sky round a dark red round hole). Wherever a sky shows it, pretend it is plain sky.

Video: videos/in/raw/doctrine-entrance.mp4 (4:22). Still names such as 03m47 are in videos/frames/flooded-inspection/. Times with a decimal (3:28.8) are between stills: take them with `ffmpeg -ss 208.8`.
Side by side: study/flooded-inspection-1.jpg to -6.jpg (real left, ours right).
Our code: rel2/main-site/js/explore/rooms/solve-the-riddle-flooded.js (**F**), -flooded-plan.js (**P**), solve-the-riddle.js (**R**), -beyond.js (**B**), -water.js (**W**).

SEEN = clear in the video. READ = worked out from several views, could be some metres or degrees off. CHOICE = my proposal to fit it into our map; the video doesn't prove it.
All sizes are estimates (Guardian 1.9 m, eye 1.7 m). The video never shows a compass, so "north" is simply our -z.

## The answer in short
- The order is what we have: **court, pillar hall, grove, great hall** (SEEN, one unbroken walk). Keep it.
- The JOINTS are wrong:
  1. Court to hall: not one shared wall. You leave by the hole left of the court's gate, go through a purple tunnel, fall down a deep shaft, cross a dark cave and squeeze through a tall crack in the middle of the hall's south wall.
  2. Grove to great hall: not through a purple gate. You go through a hole BEHIND A SMALL WATERFALL, at the end of a channel between the middle and the right pair of gates, a low flooded tunnel, a drop, a dark mossy chamber, then a straight corridor into the great hall.
- The great hall's door is in the MIDDLE of its south wall, on the line of the front lens (ours is at x 4.2).
- The court is only the last part of a much bigger place, the "yard", which we don't have.
- The name "Flooded Inspection" comes up twice: at the landing outside (00m31, with "Restricted Zone") and again in the dark chamber right before the great hall (04m05, 04m07, with "Savathûn's Throne World"). So it does cover the wheel hall; LAYOUT.md called that only probable.

## Route
| Time | Place | What is seen |
|---|---|---|
| 0:00-0:29 | menus | nothing of use |
| 0:31-0:47 | outside, big misty cavern | dark ledge, leaning black walls, waterfalls far off |
| 0:49-0:59 | long flat bridge | runs through a narrow gate, then to a great closed door with two foot lamps |
| 1:00-1:07 | ledge left of that door | along the wall, past two waterfalls |
| 1:07-1:12 | brown tunnel | wet floor, mud, sand, warm white lamp |
| 1:12-1:16 | purple bend | round wall lamps, red-brown mud, wall with zigzag frames |
| 1:17-1:30 | yard, first part | reedy pool, stone platform, lit back wall, slanting ribbed slab |
| 1:31-1:54 | yard, second part | square black pillar on a pale platform with steps, open sky, diamond wall, red crooked tree |
| 1:55-2:21 | yard, third part | long pale platform; far gate A left, rust maze panels right |
| 2:22-2:28 | yard, last part | round the diamond block, wall lit from below |
| 2:29-2:33 | **our court** | gate B with red tiles, gold panels left of it, coffered lamp, rust beams |
| 2:34-2:36 | hole left of gate B | purple tunnel, two square lamps on its end wall |
| 2:36-2:43 | shaft | long fall past ribbed ledges, one red lamp |
| 2:43-2:49 | cave | purple panels, mud, stone teeth, red crack, stalactites |
| 2:49-2:52 | dim room and crack | lamp post, moss, two black slabs with a gap |
| 2:52-3:20 | **pillar hall** | entered on its middle line, from the south |
| 3:21-3:30 | steps up to the grove | about ten low steps |
| 3:31-3:53 | **grove** | blocks, tree, moss, pillars, dark terrace, purple gates |
| 3:54-3:56 | channel and waterfall | between the middle and the right gates |
| 3:56-3:59 | low flooded tunnel | tiled wall, one white lamp far off |
| 3:59-4:02 | drop | down onto green moss water |
| 4:02-4:05 | dark chamber | moss, reeds, three round lamps, doorway ahead |
| 4:05-4:10 | corridor | glowing floor strip, wall lines lit amber |
| 4:11-4:21 | **great hall** | front lens on the middle line, two behind |

## Layout in our metres (x right, -z north)
```
             GREAT HALL (stays)      z -24..33
        ---------- door x 0 ---------  z 33     <- move from x 4.2 to x 0
                 | corridor |          z 33..38.5
                 [ chamber  ]==tunnel  z 38.5..45.5, chamber x -6..3
                               ||      tunnel x 3..9, z 38.5..46
        ----------------------~~-----  z 46, waterfall x 6.5
         | gates        gates |  | gates + lamps |
         | x -14        x 0   |ch| x 14          |   TERRACES, 2 m high
         |____________________|an|_______________|   z 46..57
                 pillars       nel x 4.5..8.5
             [block A]   (tree)[block B]   GROVE z 46..82
             x -5         x 4    x 5..8
        ====== ten steps =========     z 82..86
        o            o   water+reeds
        o            o   water+reeds   HALL z 84..134, pillars 9 m apart
        o            o  |platform, only z 116..134, x > 3
        -------- crack x 0 --------    z 134
          dim room / cave / shaft      z 135..150   NEW
        --- hole left of gate B ---    z 152
          [gold] gate B                COURT, moved +16: z 152..186
        ------- opening ----------     z 186
          YARD                         z 186..220   NEW
```
**Court move (CHOICE):** +16 m in z. In the game it also lies far higher than the hall: the fall takes about 6 s (2:36.3 to 2:42) and includes gliding, so its depth can't be read, only "a lot, 20 m or more". The pyramid's slanting south side stands at about z 227 at 16 m height, so there is no room for the true depth and the yard together. `standAt` can't shift heights either. So leave the court at its height and let the tunnel bend.
**North joint (CHOICE):** squeezed into the 13 m free between z 33 and 46. The real tunnel is about 25 m, the real corridor about 15 m. The side halls reach z 34.5 (x below -3) and z 34.8 (x above 3), so outside x -3..3 keep everything at z 36 or more.

## Per area
### Yard (SEEN in parts; how the parts join is READ)
- First part, about 25 x 20 m: shallow pool, reeds, stone platform about 0.5 m high with a light patch, plain back wall lit warm with a door-shaped panel (01m17). On the RIGHT as you come in (01m19 to 01m23; in 01m29 the player has turned, so it shows on the left): a slab about 8 m high, leaning about 30 degrees, covered in slanting ribs 0.25 m apart (01m29).
- You arrive from a tunnel whose right wall has big zigzag frames round small white windows (01m15, 01m17).
- Second part: pale platform about 0.6 m high with a broken edge, four low steps on its right, a black fluted pillar about 2 m square on a three-step foot (01m45, 01m47). Sky opening above with a leafy tree at its rim. Right: a huge wall with a DIAMOND of thin lines, about 4 m, and a field of round studs at each side. A leafless-looking red-brown crooked tree before it.
- Third part: platform about 4 m wide and 25 m long, laid in planks along its length (01m55). Far left gate A: two dark leaning jambs with a PALE, lit woven field between them (02m01). Not the same as gate B, which has a pale frame and a DARK door. Right: rust panel with a square maze relief, about 5 m high, a stack of ledges beside it with small white candles on top, one upright foot lamp, wet floor (02m03).
- Last part: diamond block about 12 m wide with black fins on its corner (02m27, 02m29); opposite, a wall with a deep beam, thin hanging moss and a row of foot lamps; a second pale platform between them; square holes in the roof (2:25.5).
- Colour: haze #6b8578 to #8a9789, lit platform #bdd2c6 / #98b2a9, in shade #84a996, uplit wall #657d70, diamond wall #2c413c, back wall of the first part #cccab5, pool there #938e75, maze panel #6b6b62 lit through haze (rust in clear air), wet floor #445f66.

### Court (our court = 2:29 to 2:33)
- SEEN and already right: gate B with red tiles, gold panels left of it with upright foot lamps, hole in the left corner with a fallen slab before it, coffered lamp, rust beams, four steps, reeds.
- Gold is warm only near the lamps and falls off fast: #9e8869 at the foot, #6a695b in the middle, #26332d at the top. Ours glows orange over the whole panel.
- Floor #32403b to #495643, wall right of the gate #485c4e, gate's lit top #a7ab98. Blue-green, not olive.

### Tunnel, shaft, cave, dim room
- Tunnel: straight on from the hole, about 4 m wide and 5 m high, fine-lined walls #504f66, end wall with two square white lamps one above the other (2:34.9). Then left/down past a ledge with scale tiles (2:36.3).
- Shaft: narrow, ribbed ledges at both sides, floor pieces with a ladder pattern, red lamp half way (02m39).
- Cave: panels in thick metal frames #818097, brown mud #291f28, pale stone teeth 1 to 1.5 m, stalactites, red glow #7e3c48 from a crack (02m45, 2:45.5). Then sand with yellowish light (02m49).
- Dim room: blue-black, one white lamp on a thin post, moss lumps (2:50.5). Then the crack.

### Pillar hall
- Entered through a crack about 1.5 m wide between two black slabs 10 m or higher, exactly on the middle line: the light slit stands over the crack (2:51.6, 2:52.2). A low mud ramp leads down to it.
- Pillars: from 2:52.9, inner faces at about 3.2 m from the middle, the next ones about 15, 24 and 32 m ahead of the eye. So they stand **8 to 10 m apart**, four or five pairs. Ours: 7 pairs, 5.8 m apart, one gap of 11.6 m.
- Right side, SOUTH END ONLY: a dark, flat stone platform lies along the aisle from the south wall past the second pillar, its edge about in line with the pillars' inner faces, and the second right pillar stands on it (2:53.0). At its north end it goes down in two or three low steps and STOPS before the third pillar (2:54.8, 2:56.0, 02m57). From there on the right pillars stand in water and yellow reeds like the left ones, and the side aisle is water too (02m59, 2:59.6, 03m01). Ours has water in the south and a stone path along the whole wall.
- Right side aisle: only about 5 to 6 m from the pillars to the wall (2:59.0 to 03m01), so the wall is about 12 m from the middle (READ; ours 19). It is upright, black, covered from the floor up with large sunk panels of right-angled lines that catch the light, on a plinth of two or three ledges.
- Left wall: black, only seen from afar (2:53.0). Only the lower third of a pillar is dark ribs, with a sharp straight edge; little moss hangs from that edge. Ours hides it behind a thick green fringe on every pillar.
- Colour: near pillar #748475, second #596959, side wall #202e27, right wall #18261d, dark foot #162015, water green #081710 in shade to #405b39, leaf skin #4d592c, slit #d5d6d2.
- Steps to the grove: about ten risers (3:27.6), about 0.2 m each, so the grove lies about 2 m up. Ours: four of 0.325 m. Before the lowest step lies a broad, flat, pale slab a hand above the water, wider than the steps (2:55.4, 2:58.4, 3:10); ours has none.

### Grove
- Block A, LEFT of the middle line, about 10 m past the steps: about 3 m wide, 2.5 m high, arched panels on its sides, overhanging slab with tall grass on top and moss hanging from it. **No tree on it** (3:28.8, 3:31.5, 3:32).
- Tree RIGHT of the middle line, at the corner of block B; block B is behind it to the north-east (3:28.8, 03m47, 3:47.9). Block B has the same arches, slab and dark grass on top.
- North part is a dark TERRACE with a plain black front about 2 m high; its top hides the gates' feet when you stand in the water (03m39, 03m51, 3:53.4). Pillars stand in the water before it.
- Gates: pairs of leaning woven slabs with a bright strip at the foot. READ: three pairs, left, middle and right (3:32.5). The middle pair stands on the hall's middle line with a second light shaft falling before it (03m37, 3:50.2). To the right of the right pair a lit recess with two small lamps one above the other (3:52.1).
- The terrace is cut by a water channel, about 4 m wide, between the middle and the right pair of gates. At its end a waterfall, about 3 m wide and 4 m high, falls out of the dark, with spray at its foot; rust-orange roots in the water (03m55, 3:54). How this was settled: at 3:51.0 the player looks along the middle line (light shaft, middle gates), then turns right (3:51.6: middle gates now left, right gates in view), and the waterfall shows between the two (3:52.6, 3:53.0, 3:53.8), behind a big pillar. The guide's red arrow in picture 03 points right too.
- Rust-coloured beams on the pillar heads, one across the view (03m47).
- The low pale stone landing right of the tree is real (3:47.9, 3:48.4): keep ours.
- Colour: skin #425644 (thin swirls with dark water between them), moss #4d5d43, lit pillar #c3d6c7, block #4b6059, terrace front #1e2f2e, haze to the hall #536d60, gate slabs #99a5b2, their foot #e0e6ee, haze at the gates #b0b8cf, waterfall #76827a.

### Tunnel to the great hall
- Behind the water: ragged stone mouth (3:56.5), then a low wide flooded tunnel, about 7 m wide, 3 m high, black, right wall of large raised tiles, one cold white lamp at the end (3:57.1, 3:57.7).
- Drop of several metres through a square shaft onto bright green moss water (3:59.6 to 4:01.5).
- Chamber: blue-black walls, moss and water #687b49 / #3b3e30, reeds, three round white lamps close together (4:02.1). Ahead a doorway; through it a tall thin slit of light and a bright barred strip on the floor (4:04.6).
- Corridor: about 4 m wide, 7 m high; walls of fine lines that catch amber light; floor strip #be9d5b; opening to the hall six-sided, wider in the middle than at top and bottom, #d7c7a7 (04m07 to 4:10). The amber and red there come from the lens beam and from the player burning: keep the walls violet #35273e.

### Great hall (only what is new)
- From the door: front lens on the middle line about 10 m ahead, two more behind it left and right, broad diagonal steps at both sides, yellow-green marsh at the left (4:11). The arrangement of the lenses is like ours.
- Real is much lighter: walls #494460, steps #676d85, marsh #97a281, smoke #aa856b. Ours is nearly black-violet.

## Fix list, most visible first
1. **Pillars further apart.** P `PILLAR_ROWS` = [129.5, 120.5, 111.5, 102.5, 93.5] (9 m apart, 5 pairs). Everything in F `buildHall` loops over it, so tufts, ribs and moss follow. The MIRROR in W does not follow by itself: set `PILLAR_GAP` to 9 and take out `OPEN_BAY` (it leaves out the reflection of the row at LAST_ROW + 3 gaps, now a real pillar pair); also move the sunk doors [91.5, 103, 114.7, 126.3] between the pairs. Starts and the "pillars" spot (z 108.9 to 112.6, x up to 1.6) stay free: the pillars' inner faces are at x 3.2. Saves two pairs of pillars. Proof: 02m53, 2:52.9; picture 1.
2. **Grove: add block A and the terrace, move the gates onto it; lift the grove's exit off the gate.** F `buildGrove`:
   - block A: middle x -5, z 72.5, 3.2 x 2.6 m, top 2.5 m above water, slab 4 x 3.4 x 0.5 m, two arch panels on the south and east side (`archPanel`), reeds 0.8 m on top, `hangMoss` 1.4 m on three edges.
   - open the middle: from the steps you see past block A and the tree right to the middle gates (3:28.8). Remove the pillar at [-4.3, 65.3]; move the tree with its mound 2.3 m to the right (x 1.6 to 3.9) and block B with its slab, arches and moss 3.2 m (x 2.3 to 5.5), and the pillar [7.5, 66.3] to x 10.5. The `hangMoss` lines, reeds, stumps, deadwood and beams have their own fixed places: move those that belong to a moved thing. Give block B the same grass on top.
   - terraces: x -19..4.5 and x 8.5..19, z 46..57, top 2 m above water (y 3), plain dark front #1e2f2e. Take out what now stands inside them: mounds [-9, 54] and [11.2, 58.8], the reeds at z 54 to 58, the stump [-8.2, 55.2], the kerb at GATE.x, z 50. P `PATH` ends at the terrace front, z 57. Move the pillars [-16.4, 53.4], [16.4, 54] and [1.4, 56] out of its front edge or stand them on it. Remove the 4 m wall at z 63.6.
   - gate pairs on them at x -14, 0 and 14 (`raiseGate`, z 47.4, foot y 3). Ours already has three on the north wall (x -13, 4.2, 12.4) and one on the left wall: move the three, don't add more; the one on the left wall is not proved by the video. `MASS` hangs down to y 8.9 there, so slabs of 6 m go up into the dark, which is fine, the right one with a lit recess and two small lamps beside it (3:52.1). The x of the outer pairs is READ; in the game they stand further out, our room is only 38 m wide. All three are closed or show only mist. Bright foot strips on each.
   - second light shaft at [0, 12, 56], half [1.3, 10, 1.3], colour near GROVE_BEAM. Two things stand in its way: the grove already uses all 4 shafts (`MOST_SHAFTS` in -look.js), so give up the violet one at [14.4, 4, 56]; and `MASS` (y 8.9 up, z 47..68) hangs over the place, so cut a gap x -1.6..1.6 in it or the light comes out of solid stone.
   - P `isOnLanding`, `PATH` and R `readFlooded` must know the terrace height.
   Proof: 3:28.8, 3:31.5, 3:32.5, 03m37, 03m47, 3:53.4; pictures 2 and 3.
3. **Waterfall and channel between the middle and right gates.** Channel x 4.5..8.5, z 47..57, water at HIGH_WATER, a few orange roots, a big pillar at its mouth on the right (x 10, z 58). Waterfall at x 6.5, z 47.5: 3 m wide, 4 m high, two moving sheets in W, white spray 1 m round its foot. Behind it an opening 3 m wide, 2.2 m high. `buildGrove` leaves a hole of 6.4 m round `GATE.x` in the north wall and closes it only above y 8: with GATE.x 6.5 fill the rest of it. Proof: 3:52.6, 3:53.0, 3:53.8, 03m55.
4. **New way to the great hall, and its door on the middle line.** Replace P `PASSAGE`, `passageAt`, `isInPassage` and F `buildPassage` by boxes: tunnel x 3..9, z 38.5..46, 3 m high, tiles 0.8 m on one wall, lamp at its west end; chamber x -6..3, z 38.5..45.5, 5 m high, moss water, reeds, three round lamps 0.4 m; corridor x -2..2, z 33..38.5, 7 m high, six-sided mouth, floor strip 0.5 m wide, amber #be9d5b with dark cross bars every 1.2 m. One low step or ramp instead of the drop. The hall's south wall and its slabs belong to the raid game's scene (js/play, not to be touched), and the door was put at x 4.2 to sit between two slabs. Checked on our picture from [0, 1.7, 24] looking south: at x 0 stands one of the leaning slabs, about 3 m wide, about 1.5 m out from the wall. So the new door has to be a deep frame that stands before that slab, with its dark mouth (as in `buildPassage`) at about z 31, wide enough to hide the slab. If that looks bad, keep the door at x 4.2 and bend the corridor: the middle line matters less than the way there. Also change `GATE`, the veil (`veilGate`), the two `lights.add` in the grove's gate, `PASSAGE_LIGHT`, B's `isPassing`, and in R `readFlooded` both the passage branch and the landing before the old gate (`Math.abs(x - PASSAGE.x) < 6 && z < 51.7`). An eye in the tunnel must count as inside, or walls open. Proof: 3:56.5 to 4:11; picture 6 (view from the door).
5. **South end of the hall: the crack.** F `buildHall`: the wall at HALL.to + 0.9 gets a gap x -0.75..0.75, floor to 10 m, between two black slabs 1.5 m thick that stand out 1 m; the opening at x -19..-13.9 is closed. Behind it the dim room, z 135..142, x -7..7: blue-black, one lamp post, moss. Proof: 2:51.6, 2:52.2, 02m53.
6. **Move the court +16 m and join it by tunnel and cave.** The court's builders mix fixed z values with COURT.from/to, so do NOT both shift COURT and use `standAt`: the parts made from COURT would move 32 m. Give the builders the old numbers (a constant BUILT_COURT, 136..170) and call `standAt(0, 16, 0)` (x, z, turn; no height) on shapes, cards, lights and plants before them and `standFree()` after; `shapes.sheet` obeys it. Everything else uses the new COURT (152..186, platform 153..173): W `pieces`, R `readFlooded`, P `isInFlooded`. Fixed numbers to raise by 16 by hand: the lamps and shafts of LIGHTS.court, `mirrorCourt` in W (143.8, 155, 153, 143, 145), the third of OPEN_SIDES in -look.js (167.4) and the spot "gold-panels" (z 163.9 becomes 179.9). `readFlooded` needs its own ground for z 134..152: what lies between hall and court is water or platform today. Between z 142 and 152 a cave: mud floor, 4 stone teeth, 5 stalactites, framed purple panels, one red lamp; the tunnel comes from the hole at x -16.5 with two square lamps on its end wall. No true shaft (see above). Proof: 2:33.4 to 2:50.5.
7. **Lighter, bluer court.** F `LIGHTS.court`: fog towards #6b8578 and twice as strong, sky up by about half, less yellow in the lamp at [-5.4, 12, 146]; gold panels get their light only from the foot (fade to nothing at 60 percent of the height); less yellow moss on the floor. The wall right of the gate is dark with leaning struts, not pale with crosses; the door is about as wide as one of its side pieces (ours is narrower), and the inside edges are plain stone (2:32.3). Its east and south sides are nearly black in ours. Proof: 02m27, 2:32; pictures 4 and 5.
8. **Court's east side.** Instead of three copies of the gold panels: the uplit wall with a deep beam at 7 m, hanging moss, five foot lamps, and one long pale platform before it (4 x 14 m, 0.6 m high). On the south wall an opening 8 m wide into the yard, with the diamond block beside it. READ. Proof: 2:26.4, 02m27, 2:28.3.
9. **Right side of the hall.** Dark platform ONLY at the south end: x 3 to the wall, z 134 down to about 116 (past the second pillar, stopping before the third), top 0.5 m above water, flat, with a thin raised edge along the aisle; at its north end three steps of about 0.17 m down into the water. North of it water and yellow reeds right up to the wall: take the kerb at x 13.6 out there. R: `x > 10.5` gives 0.32 today; make it 0.5 for x > 3, z > 116 and drop the rest. The starts and the "pillars" spot (z up to 112.6) stay in the water. The left stays water. Proof: 2:53.0, 2:54.8, 2:56.0, 02m57, 02m59, 2:59.6.
   Then the wall: a black panelled one at about x 12, over a plinth of two ledges, instead of the leaning one at 19, with large sunk panels of right-angled lines that shine a little (03m01, 2:59.6). The distance is READ; the left wall may stand the same way but isn't proved. It also hides triangles.
10. **Hall: less fringe, straighter foot.** `hangMoss` at y 2.1: share 0.52 to 0.12, only on every second pillar. Pillar feet green-black #162015 with upright ribs, stopping in a straight line. Near pillars a little lighter (#748475). Proof: 2:52.9; picture 1.
11. **Ten low steps to the grove.** STEP_HEIGHT and STEP_DEPTH are shared with the court (four steps there are right), so the hall needs its own: 10 x 0.2 m high, 0.4 m deep. The grove then rises from 1.3 to 2.0 and HIGH_WATER from 1 to 1.7, and many heights in `buildGrove` are fixed numbers: cheaper is 8 steps of 0.1625 m up to 1.3 m. Whichever is chosen, add the flat pale slab before the lowest step: about 16 x 3 m, 0.15 m above water. Proof: 3:21, 3:27.6, 2:55.4.
12. **Grove water.** Fewer single leaves, more thin green swirls with dark water between; round lily pads only near the banks. Colours above. Proof: 03m47, 3:49, 3:48.4.
13. **Great hall lighter in Explore.** R `AMBIENT[CENTRE]` 1.6 to about 2.4, then compare with picture 6. The lenses in the video are lit by the game's beam: don't copy the beam or its amber fog as a fixed state.
14. **The yard (largest job, last).** Behind item 8, z 186..220, x -19..19: diamond block, black pillar on the pale platform with four steps, gate A at the far left, one maze panel at the right, red crooked tree, two square roof holes, ribbed slab. On low the court already costs about 118,000 triangles, the limit is 120,000: the yard must be shown only from the court or the yard itself, and the court cut down when seen from the yard. READ and compressed: the real yard is roughly 70 m long.

## Already right, keep
- The order of the rooms. The hall's slit on the middle line, pillar shape with grooves, short cross cuts and arched heads, inner faces about 3.2 m off the middle, yellow reeds, green water.
- The grove's crooked tree with the block behind it (only its place moves), mounds, dead stumps, purple haze, woven gate slabs with bright feet, red dots under the hanging mass.
- The court's gate, red tiles, hole in the left corner with the fallen slab, foot lamps, coffered lamp, rust beams, four steps, reeds.
- The great hall's three lenses. The swamp outside (not in this video).

## What the video does NOT show
- The pyramid or swamp from outside. The place outside at 0:31 to 1:07 is a misty cavern, not our swamp. The bridge and closed door are real but far from these rooms: not proposed here.
- Where north is, any map, or true sizes.
- The hall's south wall seen from inside (nobody turns round): only the crack seen from behind. What is left and right of it stays a guess.
- The left side wall of the hall close up (the right one IS seen close, 2:59.0 to 03m01), and the grove's west and east walls.
- What is behind the purple gates. Nobody goes through one. Keep them closed or misty.
- The real depth of the shaft and of the last drop.
- The great hall looking back at its south wall. That the door is on the middle line is SEEN; the wall round it is not.
- The side halls, the gold and red halls, the wheel up close.
- How the yard's parts join exactly; whether the diamond wall at 1:45 and the diamond block at 2:27 are one thing.
- Orange arcs, pink crystals and domes, blue or purple balls, green glow, sparks: fight effects, never part of the place.

## Least certain
- Where the outer gate pairs stand, and how wide the grove really is.
- The yard's plan. If time is short, leave item 14 out rather than guess more.
- Item 7's light numbers: they come from eight-bit colours of a filmed screen, so tune them by eye against pictures 4 and 5.

## Checked
By a second reader, against the sheets, about 60 single frames and new pictures of ours (pillars, grove, great hall's south wall).

Confirmed: the whole route and its order; the crack on the middle line under the slit; pillars 8 to 10 m apart; block A left and tree with block B right; three gate pairs; the waterfall between the middle and the right pair (followed frame by frame, 3:51.0 to 3:53.8); tunnel, drop, chamber and corridor; the great hall's door on the line of its front lens.

Changed:
- Item 9 was wrong: the right platform is not along the whole hall and does not begin at x 6.2. It lies only at the south end, starts at the pillars' inner line and stops before the third pillar. Map, area text and item rewritten.
- New: the right wall is close (about 12 m from the middle) and seen well; the flat slab before the steps; the grove's pale landing is real.
- Yard: the ribbed slab is on the right as you come in, not on the left.
- Item 1: the water's mirror needs its own change. Item 2: the gates are moved, not added; the shaft limit and the hanging mass; leftovers inside the terraces; block B's move is 3.2 m. Item 3: the hole in the north wall. Item 4: what stands at x 0 in our great hall. Item 6: shifting COURT and using `standAt` together would move parts twice; four more places with fixed numbers.

Still uncertain:
- Every size in metres: they all rest on pillars 3.2 m off the middle line. The proportions are safer than the numbers.
- The hall wall at 12 m, how far apart the outer gates stand, and whether something like our `MASS` hangs over the real grove: in 3:28.8 the space above is just dark, in 03m37 a dark lower edge crosses the view.
- How the middle light shaft gets past that mass, and whether a door frame at x 0 can hide our slab well: try both and look.
- The yard's plan (item 14), the depth of the shaft and of the last drop.
- Triangles: the hall's view from the south end already costs 116,607 on low, of 120,000. Do item 1 (two pairs fewer) before anything is added to the hall, and measure after each item.

Order for a builder: 1, 9, 10, 11 (hall), then 2, 3, 12 (grove), then 4, 5; items 6 to 8 as a second round, 13 any time, 14 last or not at all.
