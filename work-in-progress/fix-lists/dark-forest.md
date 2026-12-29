# The Dark Forest: what the video shows, and what to change

**RULE FROM THE OWNER (26 Dec):** "if the location sky has some sort of red glow or portal-like thing, just ignore because that is part of a public event." So no red glow, rift, portal or pyramid in any sky, and no light or colour that comes from one: sample sky colours from stills without it. The owner's example of it: S/videos/study/IGNORE-red-sky.webp (black and red branching veins spreading over the sky round a dark red round hole). Wherever a sky shows it, pretend it is plain sky.

Video: videos/in/raw/shard.mp4, 39.6 s, 1276x720, first person, no commentary. One loop: marsh by the white shard -> into the wood -> over a sunken railway tank wagon -> back to the marsh -> up to the shard.
Stills: videos/frames/dark-forest/00mNN.jpg. A still NN was taken at about NN.3 to NN.5 s (checked). Sheets dark-forest-01/02.jpg.
Side by side: study/dark-forest-1..6.jpg (real left, ours right). The right pictures marked "(rain)" were taken with rain falling, so judge only shapes and places there, not colours.

HOW THE NUMBERS WERE FOUND. The camera path and points were reconstructed from 230 frames (structure from motion, 0.9 px error). The camera sees about 100 degrees across (68 up and down), ours 62 up and down, so sizes on screen nearly compare. One model covers 0:00-0:09 and 0:22-0:38 together, so shard, fallen trees and tank stand in ONE frame. Scale: the tank's visible height comes out as 3.1 m, right for a tank wagon, and the eye as 1.3 m over the water in shallow water. Trust: shard, the two fallen trees, stump +-2 m; tank end +-4 m; tall trees, giant, backwater +-6 to 8 m (marked ~). All heights +-10 %.
Still work files, if wanted: study/dark-forest-work/ (tri.py, geo2.py).

OUR COORDINATES. x right, -z ahead, metres; the shard stays at our FRAGMENT place (3.4, -30). Video axis "start -> shard" is laid 8.8 degrees right of -z, so Shard, mountain and valley keep their present bearings.

## 1. Route

| Time | Player, ours (x, z) | Looks | Seen |
|---|---|---|---|
| 0:00-0:01 | (-2, 7), in knee-deep water | at the shard | blue water with single reeds, bent dead tree close on the right, fallen branchy tree and black horned stump left of the shard, valley and mountain left, dark spruce wall right |
| 0:02-0:03 | strafes left, (-8, 5) | left, 25-60 deg | near black wood on the left, twisted giant, white blossom bushes at the far shore |
| 0:04-0:06 | (-8, 2) | shard | same, open water with nothing in it |
| 0:07-0:09 | (-7, 2) | up 21 deg | the broken Shard: pillar, round pale hole, streaked arch; hooked tree tops; lightning round the hole |
| 0:09-0:10 | same | turns right 115-150 deg | water ends at a low bank; huge black roots and swollen trunks, pink-white sky behind |
| 0:10-0:14 | runs to ~(11, 30) | away from the marsh | winding backwater, roots, white bulbs, boulders, fallen trunk |
| 0:14-0:17 | wood ~(11, 30) to (28, 58) | ahead | swollen pitted trunks, leaning pale log, small leafy birches, green ferny glade far LEFT (east, +x), then the tank |
| 0:17-0:21 | onto the tank ~(32, 65) | along it, then beyond | walkway, rails, hatch; bare leaning poles on a ridge, hanging stones |
| 0:22 | (31.5, 73.4), beyond the tank | back to the marsh | tank side, black and yellow plate, shard far off between the trees |
| 0:23-0:26 | (28, 51) to (27, 38) | shard | jumps the leaning log, down a bank with roots and a stump |
| 0:27-0:29 | (28, 34) to (24, 17) | shard, then left | wide blue water, low black brush in it |
| 0:30-0:31 | (21, 5) | left, then shard | another swollen tree with a pale trunk behind; dead tree seen from the other side |
| 0:32-0:38 | dry muddy bar (17, 0) to (14, -7) | shard | bar runs dry to the shard; wet mud, yellow grass, blue crystals, sparks |
| 0:38.5 | | | menu, nothing more |

## 2. Layout in our coordinates

```
 z -50   hooked bare trunks row (-6..10)     spruces 30-35 m tall (8..35)   ( ok, raise )
 z -35  ~GIANT (-40,-32)
 z -30                 SHARD (3.4,-30) 13 m tall
 z -20      stump (-5,-19.5)      \ muddy bar, dry, 12-14 m wide
 z -15  fallen tree (-7.6..-14,-15)\ from shard foot to (18,-2)
 z  -2    bent dead tree (4.4,-2)   bar end (18,-2)       dark wall of wood x > 34
 z  +7  START (-2,7) in the water        open water x 20..32
 z +10..30  backwater, 7-10 m wide, to (11,30)      open water to ~(27,33)
 z +33           stump (18,32), brush           bank up 2-3 m
 z +48           tall forked tree (22,48) ---- log ---- wind-bent tree (38,47)
 z +66..73           TANK from (32,65.6) to (19,72.6)
 z +96                 hanging stones ~(19,96), bare leaning poles on a ridge
```
MOVES: start; GIANT; the start bank (goes under water); old path's first part.
NEW: bar, tank, backwater, bent dead tree, wind-bent tree, log, crystals, bulbs in clumps, second group of hanging stones.
GOES: the black sedge band before the start; islet as a small round island; logs near the new water: [6.4,-4.6], [15,-25.6], [18.6,-14.8], [24.6,63].

## 3. Areas: shapes, materials, colours (from the finished picture, away from the weapon)

### Light and air
Two colours rule: near-white sky with a breath of lilac, and deep SATURATED BLUE everything else; teal-green only in shade and low mist. Ours is grey-cyan all over and its mist too pale and too near.
| | Real | Ours now |
|---|---|---|
| sky, bright | #e7ebea, #dfe4e7, #e6f5f0 | #ddeaea, matches |
| sky, low | lilac #afbad0, #9cabc3 | present but thin |
| sky away from the Shard | pink-white #d0ccda | grey-violet streaks |
| valley mist | #668998 | #336b7b |
| far spruces | #6c8ea3 | fine |
| wood wall right, high / low | #11354f / #144355 | row behind the shard: trunks #234e5e, gaps #5f98a4, far too pale |
| dark wood left | #13354e, #0c293b | #387c95 |
| water | #2e709d mid, #1d5e8c near, #195e8a left | #1e3240, #17445e |
| water with pale sky in it | #7091af, streaks #a9bccf | grey |
Light comes only from the sky ahead. No sun discs and no visible beams except a teal-white glare #c7dbde between the tree tops right of the shard (0:08), which ours has. Strong dark corners.

### The white shard (0:00, 0:33-0:38; closest 0:36)
Blunt and BROAD, a tilted tooth, 13 m tall, about 10.7 m wide at the foot seen from the bar and 9.6 m from the start. Outline seen from the bar at (14, -7), metres from the middle: [share of height, left, right]
[0,-5.3,5.3] [.24,-5.3,4.5] [.39,-5.1,4.2] [.48,-5.3,3.7] [.62,-4.8,3.3] [.72,-4.2,2.8] [.86,-3.3,2.3] [.95,-2.3,1.8] [1,-2.0,0.7]
The top is a flat worn edge about 2.7 m wide, not a tip. That broad smooth face looks at the bar, so its normal points to about (0.40, 0.92) in x,z.
- Smooth face #94a4b4, lilac to #a4b3c2 in light; right foot greenish #54828a.
- Left third: a big smooth HOLLOW, 1.9 m wide and 4.4 m tall, share .32 to .68, dark teal #1a4b5e, with a rough crumbled rim; two crumbled notches over it at shares .82 and .72.
- Right of the middle: one patch where pits RUN INTO EACH OTHER, 2 m wide, 5.5 m tall, share .33 to .79, thickest at .45; small separate chips at its edges; inside #2d576a down to #0f3344. Not round dots.
- Left foot: a heap of dark blue crystals about 3 m wide and 2.5 m high, #1f477b with edges almost white-violet; short white-violet sparks run over them and along the foot of the face (#b3beda on the ground). They flicker all the time.
- From the start one sees it from the side: narrower top, the hollow edge left, the pits near the right edge.

### The bar (0:32-0:38)
Walkable, 0.2 to 0.5 m over the water. Wet black-blue mud #24495d with ripples and flat leaves, lit pale lilac near the shard #8c98ad, dry straw-pale patches. Tufts of short yellow-green grass 0.3-0.5 m (#537575, tips #8f9a55 by eye), white frosted dry weeds, a few pale stones 0.2-0.4 m.

### The marsh
Open milky blue water, nearly smooth, broad soft ripples; few plants. Reeds stand alone or in patches of 1-3 m with bare water between: black fern-like weeds 0.5-0.9 m, yellow-green grass 0.5 m, thin black sedge. Far shore: a band of pale blossoming bushes, #a4b0ba, glowing like smoke, 1.5-2 m tall, on both sides of the shard (0:00 left, 0:33 both).

### Fallen and dead trees at the marsh
- BENT DEAD TREE, foot (4.4, -2.1): trunk 0.7 m thick, leaves the water leaning right about 45 deg, elbow 1.9 m up, then upright; It leans toward +x and -z (seen leaning right both from the start and from the far side at 0:31 and 0:34); 5-6 long bare snaking limbs, crown about 8 m wide, 7 m tall. No leaves, no fine sprays.
- FALLEN TREE, root (-7.6, -15.4), lies to (-14.2, -14.4): a fan of 6-8 long bare branches rising left, tips up to 5 m.
- HORNED STUMP, (-5, -19.5): black, hollow, 2.7-3.2 m tall, curved hook to the left; from the bar it is a row of 3-4 curved claws like ribs on a lying trunk, about 5 m long.
- Behind the shard, z about -50: bare trunks 20-30 m that snake and end in long HOOKS, very thin at the end (0:08).
- GIANT left, ~(-40, -32): about 30 m tall, several stems melted together with open holes through them, tops curled over like crooks. Not a barrel with a crown.
- Low black brush lying in the water at ~(5, 22) (0:28-0:30).
- THIN BARE SHRUB, 2.5-3 m, few upright twigs, at (0, -22), between the claws and the crystals (0:36, 0:37, and before the shard's foot at 0:05).
- UPROOTED STUMP HEAP right of the bar, black, spiky, about 2.5 m tall and 3 m wide, ~(21, -24) (0:33, 0:35, 0:37). Bearing sure, distance guessed.
- GREEN MOSSY TREE FOOT on the right shore: a swollen pale-green old trunk (about 8 m seen) with a mossy round boulder or bank beside it, the only green on the dark right side, ~(36, -26), +-10 m (0:00, 0:05, 0:36 right edge). Our box wagon at (38, -30) stands about there and is not in the video at that place.
- SMALL WHITE ARCS: thin white-blue threads, 1-4 m, flicker in the air before the left wood and the giant, some slanting down to the shore (0:02, 0:03, 0:08, 0:28). Few and short lived; a dozen at most.

### The backwater, "the stream" (0:10-0:14)
The video has NO rocky stream. It has shallow water that goes from the start to ~(11, 30). The runner keeps to its right (west and south) shore: roots, giant trunks and bulbs stand on his RIGHT, the water lies on his LEFT (east) and runs out of the picture at 0:11 and 0:12. So 7-10 m is only the part seen; it most likely opens into the big water of item 13, with low grassy shoals between. Do not close it with a high bank on the east. Pale sky lies in it (#7091af), blue in shade (#1d5e86). A thin pale trunk 0.3 m lies along the far left bank (0:11-0:14), not across the water; a low dark bank or log edges the water at 0:10; a black forked branch stands in the water (0:12, 0:13); round dark boulders 1.5-2.5 m long, 0.8 m high in the water; low mossy banks with green ferns; clumps of white bulbs.
Trees here: swollen black trunks 2-4 m thick with knots, root arches one can see through, dead branch stubs. Bark near is pitted and rough (#2a627b lit, #041119 dark).

### The wood to the tank (0:14-0:17)
A pale barkless log, 0.35 m thick, about 9 m, leans at 35 deg from a two-legged tree (#668d98). Bent slabs of rock. Green lit glade far left (east) with ferns (#1a5f63, brightest #3f9a80 by eye) and a pale straight trunk. Thin birches 3-5 m with few small leaves, pale bark. White blossom low on the ground.

### The "pipe" is a railway TANK WAGON (0:15-0:23)
Lies almost level, sunk to its lower third, no wheels to be seen.
- Near end (toward the marsh) at (32.1, 65.6), far end ~(18.8, 72.6): 15 m long (far end is lost behind a tree; 15 m is a guess from the parts seen). Diameter 3.1 m. Shallow domed end with a seam 0.4 m from it; seams round it about every 3.3 m.
- Paint pale grey-green #406f6b, sunlit #58777c, shade #25352f; orange rust in blotches and streaks #595b4d, strong #8a5a35 by eye; belly dark red-brown; blue-white frost or lichen along the lower side #14323e to #3a5a8c.
- On top from about 4.5 m behind the end: a steel frame about 2.2 m wide and 5-6 m long; two grated walkways 0.45 m wide (#313a34, rust edges) left and right of a bare strip; pipe rail 1 m high with a middle rail, round it on both sides and the end; in its middle a hatch drum 1.2 m wide, 0.6 m high with a rusty open lid; brackets hold the frame on the side.
- On the side away from the marsh route, 1 m from the end: a square plate 0.6 m, upper half black, lower half yellow.
- White bulbs grow along the side away from the marsh (+z), and by the near end (0:19, 0:20). At 0:22 a flat brown plate lies on the ground under the near end.
Beyond it (0:19-0:21): a low black ridge with bare thin poles 10-15 m leaning all ways, white-pink sky; stones hang there: one 2.8 m wide, 4 m tall, two flat ones about 2.3 x 1 m under and beside it, 3-4 pebbles. Distance ~30 m from the tank (guess).

### The bank back to the marsh (0:23-0:26)
Tall forked black tree (21.8, 48.3), 1.2 m thick, fork at 13 m. Wind-bent tree (38.5, 47.3), 2.5 m thick at the foot, all limbs swept to the right. A dark log 0.5 m thick, 12-14 m, leans from the foot of the first to 6 m up in the second. Bank falls 2-3 m to the water: roots, a pointed stump 1.6 m at (18.4, 32), fallen poles on the right.

### The great Shard and the mountain (0:08)
- Pale and hazy: pillar #929eab, arch #acb6b6 with near white streaks; only a little darker than the sky. Ours is a dark blue-violet (#59738d seen in rain, #407584 behind the mist at the start).
- Left edge of the pillar 8.9 deg left of -z from the start (ours 5.8, fine). A clear round HOLE, pale sky in it #cdd2d6, left edge 7 deg, middle about 17 deg right of -z and 35 deg up, about 20 deg across (its right half is behind trees, so +-3). At its left rim a white-green burst of light. Ours shows only a small crescent at 8 deg right, 41 deg up.
- Tatters hang from the pillar's foot. Pink-white lightning plays round the hole at 0:08 and 0:09; soft white-green cloud glows left of it.
- Mountain left of it: broad, flat rounded top, pale #8199b1 with snow patches; from 29 to 5.5 deg left of -z, 23 deg up. Ours: 16 to 5 deg, about 17 deg up.

## 4. Fix list, most visible first

1. WATER BLUE. Marsh to #2e709d (middle), #1d5e8c (near), pale streaks #7091af. Proof 00m00, 00m04, 00m05, 00m28. dark-forest-around-water.js, the "body = vec3(0.011, 0.040, 0.049)" line and "body *= skyLight / 0.7" (about line 143): raise blue about 3x, green about 1.8x, less grey airColour in it, and flatter ripples. Tune on finished pictures, not on the numbers.
2. SHARD SHAPE. FRAGMENT.tall 8.8 -> 13, FRAGMENT_SIDES to the outline in section 3, turned 23 deg toward +x, hollow, joined pit patch, flat top. Proof 00m36, 00m37, 00m34, 00m00. dark-forest-around-plan.js (FRAGMENT), dark-forest-around-stone.js (FRAGMENT_SIDES, addFragment, fragmentTop: its half sizes 2.7 and 2 must grow to about 5.3 and 4), dark-forest-around-look.js kind 2 (pitsAt: join the pits, lilac-white face, no overall blue-grey). Foreshortening: depth about 0.6 of the width is a guess.
3. START AND DISTANCE. Real start is 37 m from the shard, ours 19. Start at (-2.3, 6.6), eye 1.5 m over the water, yaw -0.15, pitch 0 to 0.05, water all round. places.js starts and spot "start" (new name, for example "In the shallows"); plan.js startBank(): water must reach z about +10; land begins where pointZ + 15.2 > 0, so change + 15.2 to about - 10; the first POOLS ellipse ends at z -4, so it must grow as well, for example [-2, -14, 30, 27, 0]; groundHeight "start" flattening at (0,-4) goes; woodShare's and small.js's start exceptions follow. Proof 00m00, 00m01, 00m04. Keep the present 8 start rows' spread. The Fishing scene is separate and not part of this.
4. BAR. Dry tongue from the shard's foot (6, -24) to (18, -2), 12-14 m wide, 0.2-0.5 m over the water, ragged edge; mud, yellow tufts. plan.js ISLETS: replace the first islet and [12.5,-26] with 3-4 overlapping ones along that line; land.js markAt and the look file for wet mud. Open water stays left of the line from (-2, 7) to the shard. Proof 00m33 to 00m38.
5. MIST AND DARK. Near wood almost black-blue, mist only far off and low in the valley. In look.js airAt(): less "lying" air under 45 m; airSide #6ea7b6 and airAway #6fa4b6 toward #2c6480 and #1f4f6c; airFront may stay for the valley. The wall of wood right (x > 25) must read #11354f, the row behind the shard dark against white sky. Proof 00m00, 00m36, 00m37, 00m30.
6. TANK WAGON as in section 3. New in things.js (addTank), solids along it so one can stand on it: tops at ground + about 2.1 (skin), walkway + 0.1. groundAt solids are round, so 7-8 circles of 1.4 m. Keep trees 4 m away. The pole (22.8, 72) of things.js stands INSIDE the tank: take it out. The shed (28.4, 56.6) stands in the view from the marsh side: move it. PATH node [14,74] -> [12,74]. A new spot "On the old tank wagon", (31.5, y, 66), yaw 2.05. Proof 00m19, 00m20, 00m22 and seconds 20.75, 22.75.
7. BENT DEAD TREE at (4.4, -2.1), FALLEN TREE and HORNED STUMP as in section 3. dark-forest-around.js: hand-made limbs like the giant; replace LOGS [-8.4,-25.4] and [-1.6,-31.4] and stumps [-13.4,-30.2], [-1.8,-28.6]. No sprays on them. Proof 00m00, 00m05, 00m06, 00m31, 00m37.
8. CRYSTALS AND SPARKS at the shard's left foot, seen from the bar: from the shard's middle about 4.5 m to the viewer's left (about (-0.5, -27.5)). stone.js new skin, small.js spark feet moved there; now FRAGMENT.x - 2.5. A soft blue-white light on the mud within 6 m. Proof 00m36, 00m34, 00m02.
9. GREAT SHARD paler, hole open and round (20 deg), pillar's tatters. shard.js: innerDark #5a6c90 -> about #8d9aa8, innerPale -> #aab4b8, stripColour -> #e2e6e6; HOLE across so that its middle stands 17 deg right and 35 deg up from the new start, 20 deg across; plate2 must not close the lower part. Proof 00m07, 00m08.
10. TREES: thinner, taller, more broken. Real trunks behind the shard are 0.4-0.9 m thick against ours that look like fat columns. FRAME_TREES behind the islet: use kinds 3, 6 and new hooked snakes; spruces there 30-35 m (kind 8 is 17.4 m tall, so scale about 1.8-2). Leafy balls of sprays off the front trees: real ones are bare. Proof 00m07, 00m08, 00m36, 00m37.
11. GIANT to ~(-40, -32), about 30 m, open twisted stems. Its old place becomes open water. Spot "great-tree" has to follow. Spot "fragment" (-0.4, -20.5) would stand in the bare shrub: move it onto the bar, (9, y, -17), yaw 0.41. Proof 00m03, 00m04, 00m08.
12. BACKWATER from the start along (4, 14), (9, 22), (11, 30), 7-10 m wide, bed 0.4 m deep; roots, boulders, a thin pale trunk on the left bank. East side open to item 13's water. These of ours stand in the new water and must move or go: crates (6.6, 13.1), (7.7, 14), poles (5.2, 19), (9.4, 21.4), (16.6, 31.4), cars (9.6, 17.6), (5.4, 23.4) (all things.js), CHOSEN_TREES [15.4, 8.6]. Spot "clearing" (13, 34) then stands at the water's edge: check it. plan.js POOLS (3 ellipses) and PATH, which now starts at [1, 6]: begin it at about (13, 34). Proof 00m10 to 00m13.
13. BIG OPEN WATER right: x 14-32, z 0-33 joins the marsh right of the bar; bank rises 2-3 m from z 33 to 45. Proof 00m25 to 00m28. ~
14. REMOVE THE SEDGE BAND before the start (small.js isForeground / plantAt, second bed in sowPlants); single patches instead, add yellow-green grass. Proof 00m00, 00m05.
15. WHITE BULBS in clumps of 15-40, up to 0.5 m, heads 4-6 cm, near white, on banks and beside the tank; ours are few, big and blue. small.js kind 3. Proof 00m11, 00m21, 00m33.
16. PALE BLOSSOM BUSHES on the far shore both sides of the shard, z about -40, x -30 to 20. small.js kind 4, plus cards that show from 40 m on. Proof 00m00, 00m28, 00m33.
17. LOG between the forked and the wind-bent tree, section 3. The forked tree (21.8, 48.3) comes to stand in the middle of our CLEARING (20, 47) and the hut (22.9, 39.6) beside the runner's way down: shrink or shift the clearing to the west (x about 10) with its hut, crates and the spot, so both fit. Proof 00m22 to 00m25.
18. MOUNTAIN broader and higher: shard.js hillHeight, mountX divisor 330 -> about 430, middle x -300 -> -320, heights x 1.4. Proof 00m00, 00m03.
19. SECOND HANGING STONES ~(19, 96), with leaning poles on a low ridge. stone.js HANGING. Close to the rim (field fades from z 112), so check it from above. Proof 00m19, 00m20, 00m21.
20. GREEN GLADE to the EAST, about (45..60, 45..55), a light green ferny patch with a straight pale trunk; thin leafy birches along the way (22..30, 48..62); pale leaning log ~(30, 47). Ground there climbs in ours (slope from x 24), so a flat shelf is needed. Proof 00m14, 00m15, and 00m22, 00m23 right edge. ~ (rays from both ways agree on the glade; log and birches are guesses)
21. SMALL THINGS MISSED BEFORE, section 3: bare shrub (0, -22), uprooted stump heap ~(21, -24), green mossy tree foot ~(36, -26), small white arcs at the left wood, a big smooth wet mud hump, #24638b, on the bar's near end about (15, -4) (0:33). Low cost, do them with items 4, 7, 8. Proof 00m36, 00m37, 00m33, 00m02, 00m28.
22. FOLLOW-UPS of moving things: water-places.js needs no change (only the stream), finish-looks.js dark-forest row (glow, saturation) may; isClearOfThings and woodShare exceptions, the place's picture, tests that name old coordinates, and VERSION in main-site/sw.js.

Cost: items 6, 7, 8 are about 6-9 k triangles at high; take them from FRAME_TREES and sprays (item 10). Low must keep the tank, bar and bent tree.

## 5. Already right, keep
Sky brightness and streaks toward the Shard; lilac in it. Shard's and valley's bearings. Shard's place on the map and our scale of the great arc (hole height 36 deg by its drawing, 35 real; its bearing is about 9 deg too far left, see item 9). Tree tongue right behind the shard and dark slope on the right. Hanging stones as an idea. Glare between tree tops. Rotten stumps, dead weeds, black silhouettes. The dark corners.

## 6. NOT in the video: do not take these from it, and do not claim it proves them
- No stream between rock walls, no water steps. Ours at (-28, 30) comes from older notes (real looks, place guessed). The video neither proves nor denies it: leave it.
- No clearing with hut, shed, crates, poles, cars, no box wagon and no pylon. Same: leave, except where the tank and new water need the room (shed (28.4, 56.6) and log [24.6, 63] stand on the tank's or runner's way).
- The shard's back and left side, the ground right behind it, and the far shore from close by.
- The tank's far end, its underside, wheels, and any writing on it.
- What is right of the bar beyond the dark wood, and left of the giant.
- The hole's right half (behind trees).
- The Shard's top (always cut off by the picture's edge).
- Enemies, chests, people: none are seen.
- How deep the water is: the runner never swims; about 0.4 m is a guess.
- The link 0:10-0:17 is joined by its two ends only; at 0:18-0:21 the view leaps, so the tank's far half and the stones have rough places.

## Checked (second pair of eyes)
All stills 0:00 to 0:38 looked at, the route followed on the sheets, and the camera model read again with a reader of my own: camera places, headings and the shard's distance come out as in section 1 (within about 1 m, except 0:36-0:37, which is at (13, -5 to -7.5), not (14, -7)). Water, face, mud and tank colours sampled again and agree. Left and right of tank, plate, crystals, pits, hollow, fallen tree and claws are right.
Changed:
- Green glade: it was put west of the way (0..12, 40..55); it is on the runner's left, which is EAST, about (45..60, 45..55).
- Great Shard's hole: middle 17 deg right of -z, not 12, and about 20 deg across, not 17.
- Backwater: the shore side is right, the water open to the left; not a closed channel. The thin trunk lies on the left bank, not across.
- Tank: bulbs are on the side away from the marsh; plate on the ground added.
- Added what was missed: item 21, and which way the bent dead tree leans.
- Added clashes with things of ours: crates, poles, cars, hut, clearing, pole inside the tank, two spots; item 22.
Still uncertain:
- Whether backwater and big water are one (likely, never seen in one picture). The stretch 0:10-0:17 has its own model, fixed at two ends only, and its heights are no use.
- Distance of glade, mossy tree foot, stump heap, giant and hanging stones (bearings are good).
- Tank length, shard depth, and the absolute scale, which rests on the tank being 3.1 m thick.
- The smooth hump at 0:33 may be rock instead of mud.
- The side by side pictures of ours partly had rain: tune colours on fresh clear-weather shots.
