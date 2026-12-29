# Mothyards: video study and improvement list

**RULE FROM THE OWNER (26 Dec):** "if the location sky has some sort of red glow or portal-like thing, just ignore because that is part of a public event." So no red glow, rift, portal or pyramid in any sky, and no light or colour that comes from one: sample sky colours from stills without it. The owner's example of it: S/videos/study/IGNORE-red-sky.webp (black and red branching veins spreading over the sky round a dark red round hole). Wherever a sky shows it, pretend it is plain sky.

**What this is.** A comparison of our scene with the owner's video. Everything is to be built by our own code; no game files. Positions and sizes are read by eye, not measured.
The first version left the comparison out on purpose (its writer did not want to describe another studio's scene closely). The checker added it. If somebody objects to that, it is a question for the owner.

Stills: `S/videos/study/moth-work/s/<min>m<sec>.jpg` (every 2 s); sheets `Sa-01` to `Sa-08`, `Sb-01` to `Sb-04` one folder up. Theirs in one picture: `S/videos/study/mothcheck-b.jpg`. Ours: `S/videos/study/mothcheck-ours.jpg` (mstudyB 0 to 11, clear) and `mothcheck-a.jpg` beside it (rain, shapes only).

## Directions
The in-game map (moth-work/m1.jpg, from 17:30) has north up. Lake and long wall are WEST, the ship's platform EAST and SOUTH-EAST, the station hill NORTH, the way in from the Steppes SOUTH.
Our axes agree: -z is west (lake, wall), +z east, +x north, -x south. So ship at -x/+z and station at +x/+z are right and not mirrored. Do not swap them.

## Where it is in the video (cosmodrome.mp4)
| Time | What is seen |
|---|---|
| 16:16-16:34 | Arrival from the south by a broken road between rock |
| 16:36-17:28 | Field of plane wrecks, platform edge (16:54-17:06), rust shed beside it, walk through an open hull (17:16-17:20). 17:30-17:33 is the map |
| 17:34-18:02 | Whole plane with fin, trucks under its wing, north cliff, lake |
| 18:04-18:54 | Road with lamps up the station hill, sign gantry over it (18:26-18:34), crest, concrete wall and hut on stilts (18:44-18:50). 18:38 to about 18:45 is darkened by an event, not normal light |
| 18:56-19:46 | Rock hollow, then from 19:02 a cave through the hill, out again at 19:46 |
| 19:48-20:24 | Yard before the station, widest view over the field (20:06-20:12), a dark doorway into the building (20:22-20:24) |
| 36:46-38:24 | Back in from the north-east, along the platform, out by the rising road in the south (Steppes from 38:26) |

Forgotten Shore: 27:48-30:20 and 33:47-36:44.

**Not shown:** our start rock and fishing spot, the sunken tail there, the house on the rock over the lake (not identified), the top of the ship's pad from close by (the platform's outer edge IS shown), the far side of the long wall, any cockpit inside. Leave those as they are.

## Fix list, most visible first
Code is in `S/rel2/main-site/js/explore/ponds/`. "Theirs" names the still, "ours" the screen.

### A. Clearly different from the video
A1. **Ship and towers** (theirs 20m08, 18m50, moth-work/f/d_1209.6.jpg; ours mstudyB-5, -0). `mothyards-around-ship.js`.
   - Not symmetrical in theirs: seen from the station yard, one big bunch of dark rusty engine bells hangs out to the RIGHT, and the left side is a tangle of pipes and thin struts reaching for the tower. Ours has two equal arms (`addArm` for both sides).
   - Balls: white cap on the upper part, rust-orange and blue-grey flaking below, a thin dark crescent on the front, short level spikes. Ours reads as a plain orange ball with a pale band.
   - Shuttles: one white with orange-rust streaks, bunches of white tanks beside it, a column of blue, teal and white containers between them. Ours are two clean, equal white shuttles.
   - Left tower: top quarter closed with big dull metal plates, open dark lattice below, a broad plated foot sloping outwards. The other tower is lower, open lattice, with a broken arm at its top pointing to the ship. Ours are two alike posts with straight spikes all the way up (`addTower`).
A2. **Platform edge** (theirs 37m18, 37m24, 37m34, 16m54; ours mstudyB-3, mothchk-3). `addPlatform`. Four layers from the top: a rust-pink overhanging rim with green growing over it and a thin rail; a deep dark recess; two long fat horizontal pipes with straps inside the recess; a pale, stained concrete base with open gaps. Tall rust-clad piers at the corners, higher than the rim, and a fat cream pipe with rust bands that bends down into the ground (37m28, 37m30). Ours is one low dark band.
A3. **Rust shed by the platform** (theirs 37m40, 37m42, 37m44, 17m00-17m10). Missing in ours. Low box of vertical ribbed sheets in salmon rust, flat roof of dark rust ribs with a broad rounded rim, open dark doorway on one side, boxes on the roof. It stands close to the platform with a fallen wing lying beside it. Leave out the small dark pod with green lights on its roof: that is a player's or event thing.
A4. **Road** (theirs 16m18-16m32, 18m16-18m32, 38m02; ours mstudyB-0). One worn strip, about two cars wide, of grey-brown asphalt split into many small many-sided plates, following the land, with crumbled lips where soil has washed out. Ours looks like loose wooden boards. `ROAD`, `addRoad`. It should also go on up the station hill, with tall thin bent-arm lamp posts and low concrete blocks along the outer edge (18m22, 18m36).
A5. **Station** (theirs 36m52, 17m24, 16m34, 20m00; ours mstudyB-6, -11). `addStation`, `HILL_STEPS`.
   - The great dish stands at the building's LEFT end seen from the field and is tilted far over, so it shows its side; ours lies almost flat over the middle. The dome is to the RIGHT of it (16m34, 17m24, 36m52); in ours the dome and the small dish are on the LEFT (mstudyB-6, mothchk-1), so the roof is the wrong way round. In `addStation` the front looks to -z, so local +x is on the left for somebody in the field: great dish to about x +25, dome to about x -20.
   - The building is large on its hill and goes down in several blocks with dark blue sheets, rust rails and pipes. The hill is tall dark rock faces with ledges and trees; ours is a pile of thin even layers.
A6. **Yard before the station** (theirs 19m58, 20m00, 20m04, 20m18). Big pale grey concrete slabs with sunken joints and weeds, rubble heaps at the wall, two or three wrecked trucks with ribbed white containers, a low wall of long concrete blocks on the outer side, an overhang with rust containers under it at the far end. Ours is empty grass and stone.
A7. **Hut on stilts belongs on the station hill** (theirs 18m44-18m50, 19m54, 20m14). It stands beside the road behind a high wall of plain concrete panels: rust steel deck on crossed legs with a stair, hut of blue-grey ribbed sheets, overhanging flat roof, mast with a round rust dish. Ours (`HUT`) is by the lake at 92, 84. The video shows none there, but it did not walk that corner: put one on the hill, keep ours until the owner says otherwise.
A8. **Sign gantry over the road** (theirs 18m26-18m34). Missing in ours. Two lattice posts, a truss across the road, two long rust plates with a gap between them. No readable words on it. The red haze round it is not proven to be its own colour: build it in plain rust.
A9. **Long wall** (theirs 37m46, 37m52, 38m06; ours mstudyB-7, -8). `mothyards-around-wall.js`. A steady rhythm of white piers that curve over at the top like ribs, rust-red upright pipes and lattice between them, a band of pipes along the top. It stands behind a green and ochre far shore, pale in the haze but still showing pink-red. Ours is an even grey with hardly any piers and has square notches: close them (`GAPS`).
A10. **Wrecks** (theirs d_2223.jpg in moth-work/f, 37m12, 17m22, 17m28, 17m48). `WRECKS`. Straight wings with a flat, slim outline, one still on a plane with its wheels under it; a straight, tall fin with torn holes showing ribs; tailplanes set at the root of the fin; torn round hull ends. Paint is salmon rust with cream patches and thin panel lines, evenly over the hull. Our fins are too ragged and lean over too much, and our colour is too dark a red. Truck cabs, crates and containers stand right under the wings.
A11. **Cave through the hill** (theirs 19m02-19m46). Not in ours. A walk-through with rough brown rock and a round mouth; the inside is lit deep orange, with daylight at the exit. Do this last: it needs open ground under a solid hill (`landAt`, `makeGroundAt`).

### B. Ground, plants, rock
1. **Ground is bare at eye height** (mstudyB-1, -9, -11). Large smooth brown areas with one or two grass tufts. Theirs (16m40, 17m24, 37m24) mixes red-brown gravelly soil, yellow-green moss patches, knee-high yellow grass in broad drifts, needle bushes and two-rut car tracks. Add grass in clumps, low bushes, small stones and worn tracks between the spots; keep the densest planting within about 25 m of the paths. `mothyards-around-plants.js`, `mothyards-around-land.js`.
2. **Pale blotches on the land** (mstudyB-4, -10). From above and at middle distance they read as errors. Soften their edges and lower the contrast. `mothyards-around-land.js`.
3. **Trees are few** (mstudyB-7, -10). Theirs (17m04, 17m20, 37m34) are tall slim birches with pale, dark-flecked trunks and airy, upright crowns, in groups of two to four. More of them and taller, not rounder. `mothyards-around-plants.js`.
4. **Rock** (theirs 18m00, 37m18, 38m06): dark or orange cliffs of many thin, broken beds, and smooth rounded sunlit boulders in the field. Ours stands as single flat-topped blocks (mstudyB-9, -10); join them into banks with soil and bushes on top.
5. **Inside the open hull** (theirs 17m18, 37m16): dark, with heavy ring ribs, soil on the floor, a leaning rust container and plants at the mouth. `mothyards-around-planes.js`.

## Colours, sunlit, read from stills
Medians of small patches, each looked at. The video has a warm grade and dark corners, so use them to compare screens, not as material colours.
| Thing | Colour | Still |
|---|---|---|
| Hull, rust and faded paint mixed | #bb8e85 | 37m12 |
| Shed sheets | #cd7d62 | 37m42 |
| Platform rim | #b78b78 | 37m18 |
| Platform concrete base | #dcbfaa | 37m18 |
| Cream pipe | #d9b69d | 37m30 |
| Rust pier | #9f7259 | 37m24 |
| Road | #755e57 | 16m30 |
| Yard slabs, in shade | #737377 | 20m00 |
| Lake, middle distance | #6a8b9a | 37m46 |

Do not use `moth-work/picks.txt`: several of its marks sit on the wrong thing ("fin rust sun" on sky, "hull rust" on cream paint, "moss" on soil).

## Works well, keep
Warm light, the start view, the clear order of landmarks on the skyline, the open hull one can fly through. The lake may stay deep blue near by (it is so in 13m33 too), but should turn pale grey-teal with distance (37m46, 38m06); ours stays navy to the far shore. Clouds: theirs have bolder white heaps with deep blue between (20m08).

## Forgotten Shore, short
From our screens fstudy-0 to -6 (the eighth view was not taken: the browser closed first).
- fstudy-1 to -6 are grey and flat; fstudy-0, without rain, reads much better. Let some sun through and thin the haze at middle distance.
- Sand is bare in fstudy-2 and -4: add grass clumps, stones and tracks.
- The wrecks and the coast road (fstudy-1) read clearly: keep.

## Checks
Two browser runs. Mothyards drew without a page error in both; frames were about 109,000 to 179,000 triangles and 14 to 31 draw calls at medium. No site code was changed.

## Checked
By a second agent, against the 2-second stills of 16:16-20:24 and 36:46-38:34, the map stills, and one more browser run (mothchk-0 to -7; it came out in rain although clear was asked for, so it was used for shapes only). The official 8-second sheets for this place were not made yet.

Changed:
- Added what was missing: directions, part A, the colours. The first version compared ours with nothing.
- Taken out: "two or three larger breaks" in the long wall (theirs is regular), "fuller crowns", yard things "of our own design", landmarks and signs that "should be our own", and plain "deep blue lake" as something to keep.
- Folded into part A: road, hill, platform, wrecks, wall and yard.
- Times: cave starts 19:02, darkness lasts to about 18:45, the way out south lasts to 38:24, the map covers 17:30-17:33.

Uncertain:
- All distances and sizes. Which of our wrecks answers to which of theirs: the map draws the big ones at the north-west shore, ours lie mostly on the south side of the start rock. Do not move them on this evidence.
- Red haze at the gantry, in the yard's overhang and on the field, and the orange in the cave: fixed light or enemy camp light, not settled.
- The two pale ruined towers far off in the mist (16m34, 17m28) stand north to north-west; not compared with our `addRuin`.
- A white streak on the cliff at the lake in 37m46 may be a small waterfall.
- Forgotten Shore was only looked at quickly (28m01-29m01, 33m47-35m17: sunny and warm, which agrees). It has its own map files and is not part of this job.
