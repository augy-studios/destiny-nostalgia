# Macrocosm: study of the owner's video (macrocosm.mp4, 11:19)

**CORRECTED BY THE OWNER (26 Dec):** "Note that the background behind the boss in the macrocosm encounter is not actually water flowing, it's actually some sort of darkness curtain that opens up at the end of the encounter to let the players into the traversal part of the raid before the final encounter."
So wherever this file says "water", "water sheet" or "foil-like water", read: a CURTAIN OF DARKNESS, a hanging veil of the Witness's darkness. It must not read as a waterfall: no falling streaks, no splash, no wet runs, no water sound. Study how it really moves in macrocosm.mp4 (dense stills at several times) and copy that motion. It OPENS at the end (10m46 to 10m52: the stepped opening in the middle is the way on).
- The game Macrocosm: the curtain is shut during play and opens when the players win, before the result shows; still shut after a wipe.
- Explore: no boss and no fight, so the curtain opens softly as somebody floats up to it and shows the first stretch of the way on behind it (from the video if it shows it, else dark and simple), and closes again behind them.
- Also rename it in our code, comments and player texts (WATER_WALL_Z, makeWaterWall, waterSheet and so on in js/play/macrocosm-scene-*.js, rooms/macrocosm*.js), and check that no text for players calls it water.

**RULE FROM THE OWNER (26 Dec):** "if the location sky has some sort of red glow or portal-like thing, just ignore because that is part of a public event." So no red glow, rift, portal or pyramid in any sky, and no light or colour that comes from one: sample sky colours from stills without it. The owner's example: S/videos/study/IGNORE-red-sky.webp (black and red branching veins over the sky round a dark red hole). Pretend it is plain sky.

Stills cited here are in `S/videos/study/macrocosm-work/`: `f/<mm>m<ss>.jpg` (one per second, 1280 wide), `k/` (key frames), `h/<seconds>.jpg` (1920 wide). The time in the name is the time in the video. Pairs, real left and ours right: `macrocosm-1..6.jpg` beside this file.

**What the video is:** one boss fight (Zo'aurc), from 0:00 to 10:42, then the chest and the opened door until 10:54, then menus. The player stays on the floor and on the right side platforms. He never walks the walkway, never goes through the gate, never visits the left platforms, never looks from below or behind the terrace.

**No boss:** ours has none (`VIEW` in rooms/macrocosm.js: lieutenant 0, centurions 0). Keep it so. Leave out everything that belongs to the fight: Cabal, Psions, shields, orange arcs, purple dome, burning or glowing white planets, white wisps under planets, gold outlines on the floor, the chest, ammo and purple flames.

## How the sizes were found, and how sure they are
The small lamps on both kerbs of the walkway were fitted with a camera model in three separate stills (h/77, h/78.5, h/519.5). All three agree at a 105 degree field of view: lamps stand opposite each other, and the distance between the two rows is 0.69 to 0.71 of the distance from lamp to lamp. The metre comes from Guardians on or near the walkway (1.9 m) and the size of the dome: lamp to lamp is 14 to 16 m; **15 m is used below**.
- Sure to about 10 %: walkway width, plates, plate spacing, blocks, gate bays (relative to each other they are better than that).
- About 15 %: terrace, dark posts, cobbled lane.
- Rough, +/- 5 m: far triangles, the outer rectangular platforms, side walls.

## THE MAIN FINDING: the walkway is right, the floor is far too small
| | real (m) | ours (m) | ours / real |
|---|---|---|---|
| Walkway between lamp rows | 10.4 (range 10 to 11.5) | 10.8 | 1.0 |
| Side plate from the middle line | 13.5 | 4.7 | 0.35 |
| Side plates behind the front plate | 11 | 4.2 | 0.38 |
| White disc of a plate, across | 6.1 | 3.5 | 0.57 |
| Front plate to the metal wall | 42 | 16.2 | 0.39 |
| Side of a near triangle | about 24 | about 11 | 0.45 |
| Middle of a near triangle from the middle line | about 31 | 14.2 | 0.46 |
| Block on a triangle, wide x tall | 4.6 to 6.5 x 4.8 | about 2.1 x 2.5 | 0.45 |
| First gate pier from the front plate | 65 to 68 | 37 | 0.55 |
| Gate bay to bay | 8 to 10 | 6 | 0.67 |
| Terrace height | 4.8 (4 to 5) | 3.9 | 0.8 |
| Far triangle above the floor | about 5 | 5.2 | 1.0 |

So the old note "the walkway is narrower than the real one" is wrong in metres. Do NOT widen it. Heights are nearly right too; only the floor plan is squeezed to 0.35 to 0.46. The real floor spreads out far beyond the walkway; ours looks like a wider bit of it.

**Decision for the lead**
- **A, recommended:** Explore gets its own floor at real size. The game keeps its small one. `createRoom(..., explorer)` already knows it is Explore; pass a flag on to `createSurroundings` (macrocosm-scene-room.js, about line 850) that skips `addFloors` (floor part, not the walkway), `addTriangles`, `addOuterDecks`, `addBrokenCorner`, `addTerrace`, `addStatues`, side walls of `addShell`, `makeWetFloor`'s two floor pieces, the plates, and the water wall; build them in new files under explore/rooms. Planet homes, plate places, haze/water shaders with fixed z numbers (hazeTint 29, WATER_WALL_Z, floor mirror), shadows, `HALL`, `FLOORS`, `floorAt`, spots and `reach` must move with it.
- **B, cheap:** keep the small floor and narrow only Explore's walkway to 4.6 m between the lamps (kerbs 5.2 m overall), gate opening to match. Proportions then fit, but a visitor feels 2.5 times too big. All measures below are real metres: multiply floor-plan ones by 0.4 for B.

**Unless the lead says otherwise, build A.**

Everything below that is about looks (fixes 2 to 17) holds for both.

## Route table
| Time | Where he stands | Seen |
|---|---|---|
| 0:00-1:10 | big rectangular platform, right side | towards the water and left: terrace with its steps, two dark posts, tongue and grass, right plate, planets, petals. 0:10 towards the wall: slabs, relief wall |
| 1:13-1:19 | jumps over the near right triangle | best plan view: walkway with lamps, gate bays, all three plates, cobbled lane (h/78.5, f/01m18, f/01m19) |
| 1:20-1:45 | on the near right triangle | slab blocks close up (h/106), block with red cloth, brown floor |
| 1:46 | low deck between the triangle and the walkway | walkway side, steps up to the front plate, carved rings on the left wall, petals |
| 1:47-2:16 | floor near the right plate | mossy blocks, jars, posts, water |
| 2:17-2:46 | right edge, near right triangle | gap with teal depth, underside, triangle floor |
| 3:01-3:41 | front plate and right of it (damage phase) | mostly flashes; do not sample |
| 3:42-3:53 | left plate | tongue, blades, grass (03m48); view to the right wall (03m52) |
| 3:54-4:55 | right triangle, then rectangular platform | 03m56-57 drop between triangle and platform; 04m02 right wall; 04m07 sheen; 04m24-26 whole floor |
| 5:04-5:22 | platform, triangle | as above |
| 5:23-5:44 | triangle, low deck, right plate | 05m27 front steps and left wall |
| 5:45-5:52 | foot of the metal wall in the cobbled lane, then back | 05m46-47 wall and lane; 05m48-49 the view back to the walkway |
| 6:50-6:58 | right plate, foot of the right steps, outer edge | 06m53 terrace corner, 06m55, h/417.5 far right triangle, lit recesses |
| 6:59-8:30 | platform and triangle again | 08m12 wall with small windows, 08m15 slabs, 07m47 hanging pillars |
| 8:32-8:52 | low deck, front, right plate | 08m32, 08m38-39 walkway, h/518 left side with the lit doors |
| 9:00-10:42 | front/left plate, damage phases | flashes |
| 10:43-10:54 | lane, up to the terrace | 10m45 cobbles, 10m47 wall, k/10m48 and 10m52 open door behind the terrace |

## Layout in OUR axes (x right, y up, z towards the way in), real metres, option A
The front plate stays at (0, 0.8) and the walkway stays where it is.

```
 z=-75..-80        water sheet; stepped door tower in it at x about +2 (distance is a guess)
 z=-56 ........... back edge of the terrace
          [ TERRACE top y 4.8, x -10..10 at the front, wider behind ]
 z=-41 ... x -10 |== dark metal wall ==| 10   steps fan out on both sides to x +-14, z to -60
              \   cobbled lane, sunk      /
   (post) x -6.8       z -28      x 6.8 (post)      far triangles: middle about (+-36,-45), y +5
          tongue+blades  x -5..-15, z -13..-28
   plate L (-13.5,-10)    lane     plate R (13.5,-10)     rectangular platforms:
              4-5 steps up from the lane on each side     middle about (+-48,-19), y about 6
                 front plate (0,0.8)
              steps down 3-4 to low decks at the sides    near triangles: middle about (+-31,7), y 0
 z=+6  walkway starts, top level with the front plate
   low pale decks on both sides of its end, 0.8 to 1 lower, x 6..17, tip at z about +23
 z=+68 first pier of the gate, bays every 9 m, at least five of them (to z +113 or more)
```
- **Move out:** plates, triangles, statues, terrace, water, side walls, planets, side platforms, gate.
- **Add:** sunk cobbled lane; low decks; slab blocks in place of thin ones; two dark posts; tongue of growth on the left; door towers in the wall recesses; black and gold seams; open door in the water.
- **Goes:** bright white wall panel, chain, parapet and broken posts on the terrace, low steps on the terrace to the water, pink feather tufts on the platforms (last loop of `buildGrowths`, unproven), standing blossoms, stairs of floating planks beside the far triangles.

**Outer edge of the side floor** (f/06m53 to 06m59, h/417.5, h/418.3; was missing). The right side floor does not stop at the plate. It runs on from the right plate along the foot of the terrace steps, and a wedge of it reaches out to a blunt point below the far right triangle and the rectangular platform. Rough: outer edge x 22 to 27 from z -20 to -45. The edge is a flat pale kerb about 1 m wide with a narrow strip of dark moss inside it, and then nothing: no railing, the teal depth begins there. One slab block stands on this floor near the wedge. Left side: mirror it.

**Visitor spots in option A** (explore/places.js, `starts`, `spots`, `centre` [-6, 2, 30], `reach` 100): today's places are for the small floor and the gate at z 38 to 57. After the move the arrival rows belong at about z 62 to 66 (just past the first pier), "gate" beyond the last pier, "triangle" on the right triangle at about (31, 2, 7), "terrace" at about z -43 on top, "back" and "growths" to be placed anew, `reach` large enough for the longer hall. Test each one with a picture.

## Areas: shape, material, colour, light
Colours are as on screen, after haze and tone mapping, 9x9 pixel means. Match the screen, not the material value. Compare in the same light: this video is darker and has more contrast than ours.

**Walkway** (f/01m18, h/77, h/519.5, f/08m38-39). Flat, straight, 10.4 m between lamps, kerbs outside them, about 11.5 to 12 m overall. Top pale grey `#738486` from the side, dark near side `#40666c` in haze. Seen from the side the top is a clean thin slab with a dark, plain beam about 2 m deep below; no struts stick out. One thin dark joint across it now and then (h/519.5). Lamps: tiny white points in pairs, one on each kerb, 15 m apart.

**Low decks** (f/01m46, 05m27, 08m39). Beside the walkway's end, 0.8 to 1 m lower, large pale panels with long fine scratches: lit `#567381`, seams black `#0f181a`. Outer edge ragged: notches of 0.3 to 1 m. Three or four broad steps lead up to the front plate. The walkway shows here as a dark double-lined face `#2a3e49` with a thin black groove.

**Floor** (f/04m24, 04m26, 05m49, 06m50). Two surfaces. Round the plates: smooth blue-grey slabs with thin curved and straight joints and a soft wide sheen, no cobbles. Further out, from the right plate to the terrace steps and the outer edge (f/00m54, 06m53, h/417.5): stone with fine, short, wavy lines close together, like ripples in sand, all in one direction, `#254251` in shade, with smooth worn patches in it. The steps from this floor down to the lane have a broad flat pale border on top and bend round the plates at blunt angles (f/00m54, 06m51). Plates: white disc 6.1 m, `#96a6a5` with black round studs joined by black lines, in a black sunk ring about 10 m across, almost flush.

**Cobbled lane** (k/05m49, f/05m46-47, 10m45). From behind the front plate to the metal wall, about 10 m wide at the front plate end, wider in the middle, 4 to 5 steps (about 0.8 to 1 m) below the side floors. Square panels of about 2 m, each filled with rounded, wavy stones 0.4 to 0.6 m long in raised relief. `#1b2d3b` dark, `#30495e` middle, `#5e9d97` lit (f/05m46). Do not sample f/10m45 or k/05m49: the player is inside or beside a purple-blue shield there and everything is too blue. A black seam 0.3 m wide with gold flakes runs down its middle and crosses it here and there.

**Metal wall and steps** (f/10m47, 05m47). The wall is dark polished metal: `#17292b`, `#293c42`, with soft bright spots of light `#7a9ca5`. Two thin horizontal joints, a strong bright line at the foot, a lighter lip on top. It leans back a little. About 4.8 m tall, about 20 m wide on top, but only 6 to 7 m at the foot, because the steps cut in from both sides (f/10m47). NOT white. What looked like a chain is a **black strip 0.25 m wide with gold flakes**, from the lip down the wall and on into the lane; it sits a little right of the middle of the view, taken here as the middle line. Steps: 12 to 14, long, straight, turned in towards the lane, treads up to `#607c88` in light, shaded parts `#364247`, dark risers.

**Terrace** (k/10m48, f/10m52). A bare flat top, `#5d8799` to `#7197a9` (f/10m48, 10m50; f/10m52 is tinted blue by a player's effect, do not sample it), with black and gold seams in long rounded corners. No parapet, no posts, no moss, no steps to the water. A long, clean dark edge.

**Open door** (k/10m48, f/10m46-52). Only after the fight, so it fits a room without a boss. A tapered stepped tower in front of the water, base behind a gap at the back of the terrace on a low dark sill. Width to height about 1 to 1.9; opening about a third of the width, 0.7 of the height. If it is 20 m from the terrace edge it is about 5.5 x 10 m. Frame `#2a5166`, relief of small bricks on top, louvres over the opening, two rows of small square holes at the foot, white glints; behind the opening a pale twisting ribbon with a pink tip.

**Dark posts** (f/08m07, 04m24, 10m46). Two, one each side of the lane at x +-6.8, z -28, with 9 to 10 m clear between them (they frame the whole metal wall in f/10m46), standing at lane level where the side steps end: smooth, nearly black `#121d20`, foot 4 m wide, top about 3 m, 8.5 to 9 m tall, top cut off with a small step. No moss, no figure.

**Mossy blocks** (f/02m27, 01m46, 08m44, h/518). About eight. Around the front plate and beside the side plates: a black two-step base 1 to 1.5 m high, on it a plain upright block, 1.5 to 2 m wide, 3 to 4 m tall, broken off slantwise, with moss `#292f21` and a green top. Two near the front plate end in a torn figure. Black jars 0.7 m tall stand in twos and threes at their feet (f/02m27, 08m39). The large flat plinth right of the front steps carries the widest blocks and fish-scale patterns (01m46).

**Triangles** (h/78.5, f/02m28, 05m23, 01m19, 04m53). Deep dark tray: broad steel rim `#404549` with rounded inner corners, the floor sunk 0.2 to 0.3 m, near black to brown `#7a6b55` where light falls. Not a gold pattern: the gold is only a dull, brown, uneven shine. Sides plain black, 2.5 to 3 m deep, sloping in, with one long groove; big shallow arches below. A block at each corner and one in the middle with a red cloth down its face: the cloth is dark, `#301317` to `#351515`.

**Slab blocks** (h/106, f/04m37, 08m13, 08m15). 4.6 to 6.5 m wide, 4.8 m tall, 1.7 to 2 m thick, two leaves whose tops differ by a hand. On the wide faces two tall trapezoid panels (narrow at the top), each a grid of squares 0.4 m with rows of fish scales; some squares are filled smooth. Dark face `#15282f`. The narrow ends are pale stone with fine horizontal lines, `#7497a7`: this light/dark contrast is what one notices first. Foot: two or three offset thin slabs.

**Rectangular platforms** (f/04m03, 04m07, 04m24, 07m47, 03m57). One huge plain deck on each outer side, right up to the wall, about 26 m along and 18 m or more across. Long planks with long fine cuts and small groups of bars, one black joint across. `#405f74`, `#14374b` in shade, `#6d8a98` where it mirrors the water. Four or five slab blocks stand on it. Its underside slopes in, plain and black. The left one is only seen from afar (f/04m26, h/518), with the lit window block below it.

**Right wall** (h/417.5, 418.3, f/04m02, 08m12). Tall recesses between heavy round-shouldered piers. In two of them stands a stepped tapered door tower, 1 to 1.9, lit from above: a thin broken line of light on its top, light `#61838f` round it falling off to `#294b56`, louvres over a blind opening. Elsewhere plain walls `#0e2129`, low relief walls of bricks `#1a313d` at the deck, and bands of small arrow-shaped windows in rows of about ten by four with a faint teal light. No bright white lamp blocks on the wall itself; the pale block with a square lit opening that hangs under the platform is a different thing and is there on the right too (f/06m57, 06m59, h/417.5).

**Left wall** (f/01m46, 05m27, 08m32, h/518). SETTLED: a smooth pale teal wall in haze, `#305c65` to `#3f656e`. On it, towards the gate: thin carved rings round a small dark spiral, about eight rings, spaced wider to the outside, and four to six long thin lines that swing away from them in shallow curves up to the left. Only lines, a few centimetres wide, slightly lighter than the wall. To the right of the rings, about opposite the near left triangle, two lit recesses with the same door towers as on the right wall (h/518).

**Petals** (f/00m54, 01m24, 04m35, 05m27, 01m46, 08m32). SETTLED: pale, not dark. Broad smooth sheets that sweep nearly LEVEL from the upper left to the right and thin out to points: `#81acba`, `#79acba`, light side `#92b9c7`, close to `#abc9d3` for the white fin on the floor. Fine long lines along them. Shade between them is only `#496b77`. Pink, violet and a little yellow only near the roots and on a few tips, about a tenth of the surface. They cross in three to four layers with gaps of plain haze. On the edges some combs of thin white curved spines (f/04m35, 08m44). Near the lit recesses hang small white star-shaped blossoms, 2 to 4 m, two or three (f/05m27, h/518). No large grey round flowers.

**Growth on the floor** (f/03m48, 08m07, 10m45-46). A tongue as broad as a car, 1.5 to 2 m high, from the left plate to the left dark post, x -3 to -15, z -13 to -28. Red-pink `#fa516f` over orange to yellow `#deb481`, `#d7a777`; orange grass 0.8 m tall at both sides, green moss at the foot, a violet and blue shine on the post. At its end near the post a tuft of seven or eight white blades, curved, 5 to 6 m tall, tips fine, pink only at the root. Small pink bubbles run up the left steps. Beside the left plate a white smooth fin about 13 m long and 2 m high.

**Ceiling.** The video never shows a roof. Seen: 6 to 10 hanging square pillars with stepped feet and a lit side, in the haze over the walkway side and the middle (f/07m47, 08m15, 04m53, k/05m49). Their upper ends fade out. So let ours fade: nothing of the dark beams should be readable from the floor. Do not design a ceiling.

**Water** (f/04m35, 06m53, k/10m48). A sheet like crumpled foil, dark `#13282d` with small silver glints `#829ca3`, broken into patches; here and there yellow glints. Left of it haze lit teal, right of it almost black `#16292f` with a sharp vertical border. No bright column in front of it. When facing the entrance a pale shaft stands over the front plate (k/05m49, f/05m51).

**Light.** Cold and from the water side, low exposure. Surfaces facing it are `#567381` to `#7497a7`, those facing away `#0f181a` to `#15282f`. The haze is thick only on the left and towards the entrance; the right side stays clear and dark. The teal depth below is `#41646a`.

**Planets.** Real diameter about 6 to 8 m near the triangles (measured on one, h/78.5; depth estimated); ours are 3.6 m there and 3.1 m at the far ones; some are much closer to the player and fill a third of the picture. Shaded balls with a thin bright rim. Several change during the fight, so do not take their order from this video.

## Fix list, most visible first
Fixes 1 to 9 and 14 are measured or plainly seen; 13 is plainly seen, its measures are rough. 10 is measured from afar. 7's position and height are estimates.
1. **Floor plan at real size** (option A or B above). Proof: h/78.5, h/77, h/519.5, f/04m24. Ours: `PLATE_CENTRES`, `TRIANGLE_CENTRES`, `CORNERS`, `TERRACE_FRONT`, `WATER_WALL_Z` in js/play/macrocosm-scene-room.js; `HALL`, `LEDGE`, `TERRACE`, `FLOORS`, `STEPS` in rooms/macrocosm-plan.js. Walkway width stays at 10.8 m between the lamps in A.
2. **White wall panel to dark metal, chain to gold-black strip** (f/10m47, 05m47; pair 3). `addTerrace` in macrocosm-scene-room.js: the `pale` box, three `level` bars and the link loop; also `isWall` in `makeWetFloor`, which mirrors a white wall. In Explore: `#17292b`, roughness about 0.25, three soft highlights, bright line at the foot; strip 0.25 m. Remove parapet, posts and moss lumps. Steps 12 to 14.
3. **Petals pale and level** (f/04m35, 05m27, 00m54; pair 4). Base colour in rooms/macrocosm-look.js (`colour = vec3(0.036, 0.082, 0.102)`, about line 117) must come out at `#79acba` to `#92b9c7` on screen; fewer folds, long fine lines; pink only within the first and last tenth. Turn `ROOTS` in rooms/macrocosm-growths.js so that the sheets run mostly along the picture (slope under 20 degrees) at y 14 to 35. Remove the big round flower (`FLOWER`) and hide the game's one behind the left platforms.
4. **Cobbled lane** (k/05m49, f/05m46, 10m45; pair 2). New: sunk 0.8 to 1 m, steps both sides, relief stones, gold-black seams. The floor round the plates becomes smooth slabs, the outer floor fine rippled stone (see Floor). Now the shader in macrocosm-look.js (WORD_CHANGES "cobble") puts brick rows everywhere.
5. **Slab blocks** (h/106, f/08m15, 04m02). Replace the "wall under the planet" pieces in `addTriangles` and the four corner wedges in `addLedges`: 4.6 to 6.5 x 4.8 x 1.8 m, trapezoid panels with scales, pale narrow ends.
6. **Triangles as dark trays** (h/78.5, f/02m28, 05m23). Broad steel rim, sunk brown-black floor, no crisp gold pattern (`inlay` texture), plain sides; red cloth `#351515`.
7. **Big rectangular platforms** (f/04m03, 04m07, 04m24). `LEDGE` 8.4 x 7 at y 2.9 becomes about 26 x 18 at y about 6, x 35 to 61, z -32 to -6; plank deck, four or five slab blocks; remove the gold lines on it. The window block below stays.
8. **Two dark posts, plain mossy blocks, jars** (f/08m07, 02m27, h/518). `addStatues`: the two huge torn figures go or shrink to blocks; posts 4 x 8.7 m at (+-6.8, -28).
9. **Tongue, blades, grass, white fin on the left** (f/03m48, 08m07, 10m45). New group in rooms/macrocosm-growths.js; drop the pink tufts.
10. **Gate** (h/77, h/78.5, h/519.5). First pier z 68, at least five bays of 8 to 10 m each side, recesses lit from above `#57848a` to `#628d92` seen through haze (h/78.5; h/77 is bluer because of a flash), top of the lit part 5.5 m above the walkway, dark leaning piers between. Ours in rooms/macrocosm-gate.js (`GATE` [38, 57], three `PANELS`): GATE [68, 113], five panels, strip height 5.5 instead of 6.86. `WALKWAY_END` (now 96, must go beyond the last pier), `DOORWAY.z` (97), `HALL.front` and the start spots move with it. Inside, the video shows nothing.
11. **Walls** (h/417.5, h/518, f/08m12, 01m46; pair 5). Right: door towers in the recesses, thin line of light, small window bands, no block lamps (`addStrip`, `addWaterSide`). Left: keep the carvings, make them thinner, add the long swinging lines and two door towers.
12. **Light and haze** (f/04m03, 04m35). Darker and clearer on the right, haze on the left; stronger difference between lit and shaded faces. `FILL_LIGHT.power` 4.8 in rooms/macrocosm.js is the first thing to lower (try 2.5 to 3).
13. **Outer right floor, its mirror on the left, and their kerbs** (h/417.5, 418.3, f/06m53 to 06m59): new, with floor areas in `FLOORS`.
14. **Low decks beside the walkway's end** (f/01m46, 08m39): `addWings`, larger and 0.8 to 1 m lower, ragged edge, three or four steps to the front plate.
15. **Open door behind the terrace** (k/10m48, f/10m52), if the lead wants it: look only, no way through; where it leads is not shown.
16. **Lamps** (h/78.5): pairs every 15 m on the kerbs only, tiny. Take them off the triangles and steps.
17. **Water** (f/04m35): darker, in patches, sharp dark border on the right.

## Already matches, must stay
- Walkway width, straight run, kerbs with paired lamps, moss at the kerbs.
- The place of rings and spiral on the left wall; it is proven now (f/01m46).
- Two near triangles at floor height, two far ones about 5 m higher; three plates in a triangle; white discs with black studs.
- Gate idea: leaning piers with lit recesses. Hanging square pillars with stepped feet. Lit window blocks under platforms (h/518, f/03m52).
- Steps on both sides of the wall, foil-like water, teal depth, planets as shaded balls with a thin rim, no boss.

## NOT in this video: do not invent, do not "correct"
- The gate from near or inside, its beam, statues in the recesses, its far end and what is behind; how the walkway begins. Our gate interior rests on older pictures; leave its style alone.
- The ceiling. The whole underside, the wedge and the depth. The back of the terrace.
- The left triangles and the left platform from near: take them as mirror images.
- Exact places of the far triangles, outer platforms, walls and water: rough numbers above.
- Where the open door leads. The outside of the hall. Which planet belongs where when nobody fights.
- The walkway's surface from near.

## Checked
A second reader followed the route on the sheets and opened about 45 of the cited stills, plus new ones (`macrocosm-check/`). Left and right, the order of the three plates, the way the parts join, the dark metal wall, petals, growths, carvings, triangles and slab blocks are confirmed. `macrocosm-check/g.jpg` shows 06m50 to 06m59 on one sheet.

Changed:
- Dark posts from x +-4.5 to +-6.8. In f/10m46 the gap between them is about 1.1 times their height; +-4.5 would leave only 5 m between posts of 8.7 m.
- Floor: two surfaces, not one; the outer part is finely rippled stone.
- Added the outer right floor with its pale kerb, moss strip, blunt point and slab block (fix 13; later fixes moved down by one).
- Metal wall: 6 to 7 m at the foot against about 20 m on top.
- Colours of the lane, terrace and gate recesses taken again from stills without a shield or flash.
- The lit window block hangs on the right side as well.

Still uncertain:
- Posts: another view (h/264) gives 9 m between their middles instead of 13.6. Try +-6.8, compare with f/10m46 and f/00m54, and go no lower than +-5.5.
- The outer edge of the side floor (+/- 5 m), far triangles, rectangular platforms, water and side walls: rough, as said above.
- The length of the walkway and the number of gate bays beyond the fifth.
- The metre itself hangs on Guardian height; proportions are safer than absolute sizes.
- Everything on the left platforms is a mirror image by assumption.
- The code names in the fixes were looked up and exist; no new pictures of ours were taken.
