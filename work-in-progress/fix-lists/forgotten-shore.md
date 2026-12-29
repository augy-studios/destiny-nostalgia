# Forgotten Shore: what the videos show, and what to change in ours

**RULE FROM THE OWNER (26 Dec):** "if the location sky has some sort of red glow or portal-like thing, just ignore because that is part of a public event." So no red glow, rift, portal or pyramid in any sky, and no light or colour that comes from one: sample sky colours from stills without it. The owner's example of it: S/videos/study/IGNORE-red-sky.webp (black and red branching veins spreading over the sky round a dark red round hole). Wherever a sky shows it, pretend it is plain sky.

Sources
- `sNN` = `videos/frames/fs-study/sNN.jpg`: shore.mp4, **second NN-1** (s05 = 00:04). Same moments as `videos/frames/forgotten-shore/00mSS.jpg`.
- `sNN.N`, `gN.N` = shore.mp4 at that exact second (`study/fs-work/`, `frames/fs-study/`).
- `cMMmSS` = `videos/frames/fs-study/cMMmSS.jpg`: cosmodrome.mp4. `hNNNN` = cosmodrome.mp4 at that second (`study/fs-work/`).
- Side by sides, real left, ours right (ours: rel2, low quality, clear weather, from the camera places worked out below):
  1 ruin from the landing; 2 big hull, sea and land side; 3 back of the ruin and pier stub; 4 arch, tug and ruin from the right, and the landward court; 5 white-bow ship, and the right apron with the tug; 6 ledge behind the start, and the funnel ship. "Pair 2" below means picture 2.

Coordinates are ours: x right, z towards the viewer's back, start (0, 6.4, 0) looking to -z. "Turn" is the third number of HULLS / SHIP; at turn t the bow (+x of the ship) points to world (cos t, -sin t).
Files are in `js/explore/ponds/`; names are shortened: `-hull.js` = `forgotten-shore-around-hull.js`.

How places were measured: (a) the in-game map (00:25, 00:47) laid over our plan as one scale, turn and shift; (b) compass bearings of known things in 19 stills, solved together, mostly within 1 degree. Marks used below: **[sure]** = seen plainly and measured, about +-3 m; **[approx]** = seen, but place or size +-5 to 10 m; **[guess]** = my reading, check the still first.

## 1. Short answers to the open questions

1. **Land side of the big hull** [sure, h2087-h2090.5, c34m45-c34m49]: not rotted through, no sand in it. High bow, then a well deck, a low boxy hatch house, then the rail sweeps down almost to the sand so the middle lies open with a flaking blue-white deck, then a dark red stern house with a red tank on it. Dark rust red, no blue-grey.
2. **Back of the ruin** [sure, c29m43-c29m59, s50-s60]: a real building you walk through. Landward court, a covered passage about 6 m high, then a concrete terrace over the sea standing on thick octagonal piles, with two stairs down to a slab walkway, a truss, tall riveted poles and a white-panelled house above. We have a closed block with painted doors and a round tank instead.
3. **Broken pier with the yellow chest** [sure for shape, approx for place, 00:53, s60-s66, c29m45, c29m47]: at about (77, -228), in the sea in front of the ruin's sea side. **It stands on TWO octagonal piles with a square column each** and carries one tilted, broken slab. It is the same thing as our `addPier`, which stands in the wrong place at (-88, -76): move it, do not build a second one.
4. **Smaller wrecks**: the red tug lies right beside the ruin, not in the bay by the big hull; the bow-up ship and its cabin lie 10 m from where we have them; the "barge" is really a ship with a tall flared white bow.
5. **Caves**: three. The chest cave is in the rock under the ruin (s39-s46). A tunnel goes through the right hand cliff (c33m59-c34m07). A big red-lit cave links the land side of the hull with the ledge behind our start (c35m05-c35m25). **No video shows a house on pillars over a cave.**

Two more things that came out of comparing pictures from the same spots, both easy to miss:

6. **Our ruin's towers are about twice too big** [sure]. Measured from four stills: the pair is 12 to 13 m wide in all and its top is 13 to 14 m above the court. Ours is 24 m wide and 30 m high.
7. **Our big hull stands far too high** [sure]. The real one is sunk: over the sand the rust rail is about 6 m at share 0.72, 5 m amidships and only 1 to 1.5 m at the stern; the forecastle wall adds about 2 m on top, so the top edge is about 8 m at share 0.75 and 7 m at the stem. Ours shows 9.6 m, 9 m and 6 m.

## 2. Route

### shore.mp4 (sunny, the best light reference)
| Time | Where (x, z) | What is seen |
|---|---|---|
| 00:04-00:08 | grass bank about (-20..-12, -70), to -z | funnel ship from its creek side: funnel, yellow square, red tank trailer at its foot, big flat rock, cable drum and crane jib in the sand on the left, sea on the left (s05, s09) |
| 00:09-00:12 | along the sunken side deck | round-topped opening in the lower hull, about 2 m high, hanging cables (s10-s13) |
| 00:13-00:24 | inside the funnel ship | hatch with raised edge, hold below: steel stair, fat red-brown trunk (2 m), pipes, orange tank on a chain, crates, yellow-green chest (s14-s25) |
| 00:25-00:26 | map | s26, map26.5 |
| 00:27-00:31 | (27, -139), looking to the ruin | tyre tracks in wet sand, still pools, the rock arch, ruin on an overhanging ledge (s28, s28.3, s29) |
| 00:32-00:37 | up the sea side path, x 32..50 | overhanging rounded rock, upright planks under the ruin's left apron, a fallen octagonal pile (s33-s38, s36.6) |
| 00:38-00:46 | chest cave (60..68, -190) | mouth 3 m wide, 2 m high beside a big concrete pillar; 10 to 12 m deep; yellow light (s39-s46, s45.8) |
| 00:47-00:48 | map | s48 |
| 00:49-00:58 | round the seaward foot of the ruin | octagonal piles, curved deck, hanging chain, bridge house above, loose piles in the sea (s49.4, s50-s59) |
| 00:59-01:05 | on the pier (77, -228) | slab, bent rods, yellow chest, bundled posts, green water, red cliffs on the right (s59.8, s61.2, s61.9, s62.4) |

### cosmodrome.mp4 (afternoon, hazier)
| Time | Where (x, z) | What is seen |
|---|---|---|
| 27:47-28:29 | tunnel mouth, then the coast road, from x about -200 to -50 | lamps, rail, slab wall on the right, view over the bay; fenced tank hut; rusty sign frame; **the shuttle and its gantry tower behind the cliffs** (c28m07-c28m27) |
| 28:31-28:41 | (-39, -41) to (-12, -30) | creek, posts, sea side of the big hull (c28m31, c28m39, c28m41) |
| 28:43-28:59 | between hull and funnel ship | second house of the funnel ship with torn end, cables, dark container (c28m43, h1722-h1737) |
| 29:01-29:21 | (30, -75) to (57, -107) | white-bowed wreck, red boat, tilted cabin, bow-up ship (c29m03, c29m11, c29m13) |
| 29:23-29:43 | ruin's court and the main (left hand) passage | c29m27, c29m35, c29m37, c29m39 |
| 29:43-29:59 | sea terrace and slab walkway | c29m43, c29m45, c29m51, c29m55, c29m59 |
| 30:01-30:15 | back through the SECOND, right hand lane (x about 80..87), out on the right hand apron | green corrugated sheet at its mouth, dark shed, red dado, bollard, bundle of timber piles, tug (c30m03, c30m05, c30m13, c30m15) |
| 33:47-33:55 | (120, -202), (112, -187) | right side of the ruin on sheet piles, tug, arch (c33m47-c33m55) |
| 33:59-34:07 | tunnel through the cliff | about 3 m high |
| 34:09-34:29 | (125, -159) to (97, -118) | looking back over bow ship, dish, arch, tug, ruin (c34m09-c34m29) |
| 34:31-34:59 | (52, -115) to (56, -56) and on | cliff foot, land side of the big hull (c34m35, c34m47, h2088) |
| 35:01-35:23 | cave under layered ledges | red tank trailers, mouth, red-lit cave (c35m05, c35m13) |
| 35:25-35:31 | (19.5, 14), behind our start | the view closest to our start view (c35m25) |
| 35:31 on | creek valley | way to the Mothyards (see mothyards.md) |

## 3. Layout in our coordinates

```
                                     -z (sea)
        z -228                          [MOVE pier here + chest] (77,-228)
        z -207                 [NEW sea terrace on piles] x 58..92, then two slab walkways to z -217 / -222
        z -195                     RUIN (70,-195) KEEP place
        z -190               [NEW chest cave] (60..68,-190) under it
        z -178                    landward court        apron (90..96,-185)
        z -162                                   [MOVE tug] (98.5,-162)
        z -155               [NEW rock arch] (66..82,-155)
        z -140  landing (27,-139)   [MOVE red boat] (62,-140)     (106,-132) cliff tunnel
        z -120                      [MOVE bow ship] (76,-120)  cabin (69.6,-123.5)
        z -103            [REBUILD white-bow ship] (40,-104)
        z  -97  FUNNEL SHIP (5.5,-97.5) KEEP
        z  -61                                       [REMOVE tug (86,-61)]
        z  -48      BIG HULL (23.6,-48.4) KEEP       [REMOVE cave house (104.5,-45)]
        z  -30 .. 20  creek, posts KEEP    [NEW cave mouth] (50, 0..8)  -> exit (22,17)
        z    0            START (0,6.4,0)
   x:  -20         0         20        40        60        80        100
```

| Thing | Ours now | Should be | How sure |
|---|---|---|---|
| Big hull | (23.6, -48.4), turn -1.08 | keep place and turn, sink it (see fix 2) | sure |
| Funnel ship | (5.5, -97.5), turn 0.09 | keep | sure |
| Ruin | (70, -195), towers 24 m wide, 30 m high | keep the centre, halve the towers (12 to 13 m wide, 13 to 14 m high over the court); terrace edge at z about -207, two walkways beyond it | towers sure, terrace approx |
| Dish, creek posts, road | as now | keep | sure |
| Tug | (86, -61), turn 2.5, 17 m long | centre (98.5, -162), turn 1.96, 22 to 24 m long, cabin at (100, -157) | sure |
| Bow-up ship | (79, -127.5), turn 0.1 | centre (76, -120), turn -0.46, bow tip (86, -116), mast (76.5, -120) | sure |
| Loose cabin | (60, -120), turn 0.35 | (69.6, -123.5), right behind the bow-up ship | sure |
| White-bow ship ("barge") | (38, -101), turn -0.55 | centre about (40, -104), bow at (45, -106), stern (34, -109); keep the turn if in doubt | approx |
| Red open boat | (50, -134) | (62, -140) | approx |
| Rock arch | missing | (66..82, -155) | approx |
| Pier + chest | our `PIER` at (-88, -76), turn 0.5 | MOVE to (77, -228), turn about 0 (long side along x) | approx |
| House on pillars | (104.5, -45) | not in any video; see 6 | - |
| Cliff foot right of the hull | x 107..114 at z -34..-80 | about 30 m nearer: x 75..82 | approx (map only) |
| Shuttle + gantry | missing | far, on the bearing of (452, 147) seen from the creek | direction sure, distance unknown |

**The land under the ruin's sea side must drop.** Ours is solid ground of about 9 m out to z -222. The real deck stands on piles over a low beach (sand 6 to 8 m under the deck, c29m51, s50-s59). Lower the land for z below about -199 between x 50 and 100 to 0.5 to 1.5 m, with the water line near z -218, and take the big rocks there out of KNOWN_ROCKS (`-land.js` 269): [50, -204], [64, -215], [84, -217], [102, -207]. The rocks [38, -138], [34, -152], [44, -160] hide the ruin and the arch from the landing; make them low or take them out.

Ground heights in ours at the matching places (landAt): (19.5, 14) 4.3; (56, -56) 2.6; (31, -70) 2.7; (27, -141) 4.1; (113, -147) 6.2; (66, -160) 6.4; (98.5, -162) 2.1; (76, -120) 3.7; (70, -195) 8.9; (80, -232) -3.0; water -0.2.

## 4. Area by area: shape, material, colour, light

Hex values are 17 px means from the stills, so they include light and haze. "Sun" = lit side, "shade" = away from the sun. They are targets for the finished picture, not paint values to type in.

### Air, light, sea
- Clouds `#dcdbdb` to `#e6e6e3`, low sky `#c6c7cb`, gaps `#bcc2ce`, haze at the horizon `#d0d2cf`. Heaped white clouds with small blue gaps; brighter and whiter than our grey-blue sky.
- Sea far out `#92989c` / `#9cb2b6`, middle `#416867` to `#4a7071` (teal), at the ruin's piles `#3b4e3e` to `#3c5442` and `#1d3f29` (bottle green, bed faintly visible) (c29m45, c29m47, s61.2, s63).
- Shadows are deep but warm; haze starts early: cliffs at 200 m are already half pale (`#caaea8`, `#978e8f`).
- None of the used stills has the red event sky.

### Ground
- Dry sand in sun `#bb9063`, `#aa866b`; path `#9d6949`; damp sand `#6a5549`; under cloud `#422f21`.
- Not bare: thin moss and grass over half of it, lit `#d3a87e` / `#be9b69`, shade `#3f472d` / `#34462e`; pebbles and dead leaves; tyre tracks in pairs, each 0.4 m wide, 1.6 m apart (s28.3, c29m59, c33m47).
- The slab wall by the creek: real one is dark in shade `#32353a`, and its near half is layered rock, not slabs; ours is too pale and all slabs (pair 6).
- Rock: flat layered ledges with rounded edges, sun `#c6966e` / `#d5a177` / `#c39675`, shade `#55392f` / `#864c30`.

### Big hull, sea side (c28m39, c28m41; pair 2)
From stern to bow, share 0 to 1 of the length:
- **Rail line**: starts almost in the sand at the stern (1 to 1.5 m), rises steadily to about 5 m amidships and 6 m at share 0.72; there a raised, solid forecastle wall about 2 m high starts on top of it and runs to the bow, its top about 8 m over the sand at its aft end, sloping to about 7 m at the stem. The bulwark is unbroken: no gaps like teeth, only one small torn slit near the bow, share 0.92. One rust-brown rail, about 0.4 m high, runs all along under the forecastle.
- **Plates**: a patchwork of pale pink-grey, blue-grey and rust red in upright streaks; `#683d3e` where red, `#573d41` where grey, in shade. Our mix of grey and rust is close, but too white and too even.
- One broad upright rust plate, 0.7 m wide, at share 0.47, from rail to sand.
- **Round black hole**, 0.9 m, at share 0.7 and half way up. A rust stain, no hole, at 0.75 lower down and at 0.88.
- **Stern house**, share 0.17 to 0.48: a dark low deckhouse about 2 m high with a torn, sagging roof that sticks out aft, and on it a leaning box about 5 x 3 m high, half pale grey, half bright rust red.
- **Gallows** at the stern: a leaning post 4 m high on each side with a beam across to the house; a cable runs from it to the funnel ship.
- Mast at share 0.72, right behind the forecastle, 4 m above the deck, two sagging cables to the stern house, one to the bow.
- **No anchor and no chain** can be seen on this side. Ours came from an older picture; ask the owner before taking it away, as the spot "anchor" is named after it.
- Sand drifts up against it: high at the stern, lowest at share 0.5, small tufts of grass at the foot.

### Big hull, land side (h2087-h2090.5, c34m47)
From bow to stern (length 28.5 m in ours):
1. Bow, share 1.0 to 0.75: full height, rust-brown bulwark, stub of a stem post, one narrow torn slit about 0.4 x 1.5 m near the stem.
2. Share 0.75 to 0.6: well deck, peeling blue-white floor `#9498a9`, about 1.5 m under the rail.
3. Share about 0.6 to 0.5: hatch house, about 4 x 2.5 x 1.6 m, flat brown lid `#5b4e4e` with a small overhang, open dark front.
4. Share 0.6 to 0.3: the rail sweeps down in one smooth curve to about 0 to 0.5 m over the sand; you look straight onto the deck. The mast is NOT here but at share 0.65 to 0.72, beside the hatch house towards the sea side (h2089.5, c28m39).
5. Share 0.3 to 0: rises again to a dark red house block, red tank or drum on it, torn tin roof, thin rails; cables from the mast. At its front edge, share about 0.3, a broken bit of wall of thin pale horizontal slats, about 2 m wide (h2089.5).
Plates in shade `#292126`, one paler raised welt line along the hull. A flat stone slab lies on the sand before it.

### Funnel ship (s05-s25)
- Outside (pair 6): the place is right, the shape is not. Ours narrows in many tiers like a pagoda. Real, from below: dark hull; a wide deck edge band; **one** big round-ended house, 3 m high, with an open door and round ports with thick rims; on it **one** box with sloping sides about 4 m high, and the **yellow square is on this box**, about 1.6 m, not on the funnel; then the ragged funnel, about 5 m high and 2 m thick, with two thick pipes that stand out at the top.
- Aft of the house: an open deck with a jib crane (post and slanted arm with a hanging line), then the second house with a torn roof and a tall double post.
- Lower hull nearly black brown `#160f11`, deck edge band `#665355`, house walls `#4e2721` with pale peeling patches, tank trailer `#b7554a`.
- A **sunken side deck** on the creek side with bent bulwark plates 1 m high, a stair, and a **round-topped opening** 1.2 m wide and 2 m high in the lower hull, from which one gets into a hold.
- At the left edge of s05: cable drum about 2 m across and a jib of open lattice, half in the sand.

### White-bow ship (c29m01, c29m03, c29m07, c34m29)
Tall flared bow, 4 to 5 m from sand to rail; plates worn cream-white, in sun `#deb49d` (c29m01) to `#b5886b` (c29m03), with rust runs; a rusty band about 1 m high above them `#8a5c5d`; round black hawse hole 0.6 m close to the stem; rim bolts. Behind the bow the side is torn open; the stern lies low with a pale grated deck.

### Bow-up ship and cabin (c29m11, c29m13, c34m21, c34m35)
Torn hole close to the stem, several white plates among the rust, mast amidships. The loose cabin leans right behind it, 7 m from the mast.

### Tug (c30m13, c30m15, c33m55)
Dark red house `#632b24` in light, `#321618` in shade with pale peeling, about 4 x 3 x 2.2 m, three square windows in the long side with rounded corners, open; a red skirt under it, then a pale yellowish band of hull `#b38c70`; mast behind with a cross arm and two long cables. It lies against the apron, its window sills about level with the apron's floor.

### Rock arch (s28.3, c33m55, c34m19, c34m21)
A flat ledge of layered rock, 2 to 3 m thick, that runs from the ruin's rock to a boulder on the right and leaves an opening 4 to 5 m wide and about 2.5 m high over a still pool. Total about 16 m. Pool mirrors the sky.

### Ruin, landward court (c29m27, c29m35)
- Centre: two dark towers joined at the top like a gate, sky through the gap (c29m27, c34m21, s28.3). Round-shouldered, like tall boilers, not square slabs: each about 4 to 4.5 m wide, gap 3.5 m, open gap about 7 m high, bridge on top 1.2 m thick, small frame balconies on the outer sides. Top 13 to 14 m over the court. The building under them is two low storeys, about 5 m high, with a wide flat front.
- Left of the way: row of broken concrete blocks 3 to 4 m high with bent rods; a thin mast about 10 m, cable to the building.
- Right: a long plain wall about 5 m high between towers and a frame of scaffolding, then torn upright sheets; a pale boat hull or tank end sticks out over the rock on the right [guess].
- Wide opening of the passage, about 7 m wide and 6 m high, two red tank trailers (each about 3 x 1.5 m on wheels) beside it, red `#75272f` in shade.

### Ruin, two ways through
**Main passage** (c29m35-c29m41): straight through to the sea, about 20 m long and 7 m wide. Red tank trailers: two at the left of the landward opening, two more at the right of the seaward end. On its right side (+x) a red wall with a wide window and a raised floor grating before it; landward of that wall a cross opening leads to the second lane (c29m39).
**Second lane** (c30m03-c30m07), right of it (+x), parallel, about 4 to 5 m wide: seaward mouth beside the cream tank under a corrugated front, with a green-grey corrugated sheet `#2f4243` (not a door of the main passage); dark shed with old box-shaped machines on the +x side, plain concrete with a red dado and gas bottles on the other; partly open to the sky, with broken beams across; a ragged hole in the red wall looks into the main passage. It ends in the court near the right hand apron.
Both: Concrete walls `#3a2a30`, painted red up to 2 m: `#c3211f` only under the red lamp, `#410c0c` to `#451a1a` in plain daylight shade (c30m05); paint it dull dark red and let the lamp do the rest. Pipes and cables under the roof, rubble and puddles on the floor `#4e4345`. Red-orange light from a lamp half way in, white sea light at the end.

### Ruin, sea side (c29m43-c29m59, s49.4-s59.8)
- **Terrace**: concrete apron `#988b8d`, about 34 m along the building and 10 m deep [guess from stair and door sizes, +-20 %], with a rounded thick edge beam (about 0.8 m), in one place curved. Riveted round poles 0.5 m thick and about 9 m high, rust `#251f22`, that carry an open truss roof, half gone.
- **House above**: 4 m high band on the building over a dark open ground floor (3.5 m), panels about 1.2 x 2 m in worn green-grey `#696f64`, rust `#462529` and cream `#8f7066`; corrugated grey `#535560` at the left end; small lamps under its edge.
- **Two steel stairs**, each about 3 m wide with 9 to 10 steps, 1.8 m down, **each to its own walkway** of thick slabs, sun `#d7c6bf`, that runs out to sea (c29m59; the in-game map shows both as two parallel fingers): one at x about 78, 15 m long, one at x about 68 to 69, 10 m long, each 3 to 5 m wide. A pole stands on the second one (c29m43). The end of the first is broken, with bent rods (c29m49, c29m57).
- Two or three dark iron mooring bollards, about 0.8 m high, stand on the terrace's sea edge at the left and in the middle (c29m41, 29:42).
- **Piles**: octagonal concrete, 2.4 to 3 m across, 6 to 8 m high, pale in sun `#ba998e`, `#444454` in shade; on top a crown of bent flat rods and a thinner square neck of 1 m up to the beam. Eight or more under the deck, in rows about 6 m apart, and several alone in the sea without a deck.
- Behind them a wall of upright sheets (`#231f23`), a rusty chain with links of 0.4 m hanging from the deck.
- A small upright cream tank (1.8 m across, 3 m high, `#e7d4c7`) in an iron frame at the right hand corner. This is the only tank seen here.
- Left corner: a torn stub of wall with corrugated sheet and a leaning pole, over the water.

### Ruin, left and right flanks
- Left, over the path: the deck sticks out over the rock and is held up by a fence of upright planks, each about 0.3 m wide (s28.3, s33-s36).
- Right (c33m47, c33m55): patchwork of corrugated sheets, rust, grey and some turquoise, on a wall of sheet piles 5 m high, with earth and grass before it.
- Right hand apron (c30m13, c30m15): grey floor, green bollard, bundle of 5 or 6 timber piles tied with rope, 5 m high, `#6b3d27`.

### Chest cave (s39-s46, s45.8)
Mouth 3 m wide, 2 m high; 10 to 12 m deep, 4 to 5 m wide inside; layered brown rock, sandy floor; dark brown before the chest is opened (s40, s42), yellow-brown over the whole picture after it (s45, s46), so keep the yellow light weak and near the chest; looks out to the sea and a low slab on the sand. Yellow chest at the back.

### Pier with the chest (00:53, c29m45, c29m47, s59.8, s61.2, s61.9, s62.4)
- **Two** octagonal piles, 2.4 to 2.8 m across, about 5.5 to 6 m apart (centres) in a line along x, tops about 5 m over the water, broken concrete footing at the water; rods splayed at the neck. A square column of 1 x 1 m on each, the left one (seen from the ruin) about 3.5 m high, the right one about 1 m shorter and badly chipped. (s59.8 and s61.2 look along the line, so the second pile hides behind the first; both are plain in 00:53, c29m45, c29m47.)
- Slab: about 8 to 9 m long (along x), 4 to 4.5 m wide, 0.7 to 1 m thick, cracked across into two or three lumps, rolled about 15 degrees **about its long axis**, low side towards the open sea; bent rods 1 to 2 m long at both ends and a grid of them standing up in the middle of the long side. Top about 8 to 9 m over the water, nearly level with the terrace. Top in sun `#c09d89` to `#bf9f94`, broken edge `#a98172`.
- Chest: 2 x 0.9 x 0.9 m with bevelled lid; lid pale yellow `#e0c786`, ends orange `#754e31` in shade; dark loops at both ends; small green screen and a dark round mark on the lid. It sits on the low, seaward long edge near the left (-x) end, its long side along the slab. Draw the shape only; no lettering is readable.
- In the water within 15 m: two bundles of thin rods on a stub, about 5 m high, leaning; another bare pile.

### Caves in the cliffs
- Red-lit cave (c35m05-c35m23): mouth 3 m wide under overhanging layered ledges, sandy ramp with leaves up to it, two red tank trailers near by. Inside one low hall about 20 m across, very dark, orange-red light (core `#db662d`, round it `#962014`, far walls `#080204`) behind boulders, big flat-topped boulder in the middle, shallow water on the floor. Exit on a rock ledge at (19.5, 14).
- Tunnel (c33m59-c34m07): about 3 m high, plain layered rock, near (106, -132).

### Coast road and backdrop (c28m07-c28m27)
- Shuttle: white and grey body with boosters, shuttle-like winged bodies nose up round the foot of a tall white core with side arms and clusters of engine bells, and TWO rusty ball-shaped tanks one above the other on top (28:55); `#a898a0` in haze. Seen from the road at about (-65, -33) the lower part alone is 9 degrees wide and the whole more than 30 degrees high. Rusty lattice gantry tower right of it, about 6 degrees wide.
- Sign frame over the road's edge near the creek: two lattice legs, a rusty box beam about 14 m long and 7 m up, with a rail on top (c28m17, c28m23).
- Cracked road plates `#b19284`, soil `#a67654`, dry grass on both edges, lamps 8 m high.

## 5. Fix list, most visible first

1. **Halve the ruin's towers.** `-ruin.js` SIZE (20) 1.26 to about 0.63 for the two `addTower` calls, their girders and scaffolds, or new measures: each tower 4.2 m wide, top at about 23 m (court 8.9 + 14), rounded shoulders, bridge 1.2 m thick at the very top, no girder half way. The floors of the roofs and the spot "ruin" ([78, 45, -202] in `places.js`) must come down with them. Proof: pair 1, 4, 5, 6 and s28.3, c34m21, c29m27, c35m25. [sure, +-10 %]
2. **Sink the big hull and give its sea side the right outline.** `-hull.js` HULLS.beached (15) and `addBeached` (190): lower it and lift the bow a little, or raise the sand, until the rust rail stands 1 to 1.5 m, 5 m and 6 m over the sand at stern, middle and share 0.72, with a 2 m forecastle wall on it (top 8 m, 7 m at the stem; so the bow sinks only about 2 m, the stern about 5 m); an unbroken rail (empty `gone` list for side > 0), raised forecastle from share 0.72, port moved from share 0.27 to 0.7, mast to 0.72, rust plate at 0.47, stern house with the leaning red and grey box, gallows. Check that the start view still shows it well. Proof: c28m39, c28m41, pair 2. [sure]
3. **Move the tug to the ruin.** `-hull.js` HULLS.tug (line 15 on): `[98.5, y, -162, 1.96, ...]`, y so that the window sills are level with the apron at about 9.5 m if the ground allows, else sunk into the bank; `addTug` (435): long 22 to 24, house 4 x 3 x 2.2 m dark red with 3 rounded windows per long side, pale band below. Remove it from (86, -61). Proof: c30m13, c30m15, c33m55, c34m19. [sure]
4. **Rebuild the land side of the big hull.** `-hull.js` `addBeached` (190-312): delete the two `holes` with side < 0 and the half-full-of-sand loft; follow the five steps of section 4; lower the skin and bulwark on side < 0 between share 0.3 and 0.6 to about 0.5 m over the sand with a smooth curve; add the hatch house and the blue-white deck; replace the open orange cabin by a closed dark red stern house with a red drum. Delete `addSlats` (313): no white fence stands in the sand there. The only slats are a small broken patch, about 2 m wide, thin and horizontal, on the ship itself before the stern house (h2089.5). Note that the spot "hold" in `places.js` stands inside this hull and needs a new place on the open deck. Proof: h2087, h2088, h2089.5, h2090.5, c34m47, c34m49. [sure]
5. **Paint.** Same function: sea side as in section 4 (less white, more blue-grey, pink-grey and red in streaks); land side red-brown with no grey at all. Proof: c28m39, h2089.5. [sure]
6. **Give the ruin its passage and sea terrace.** `-ruin.js` `addRuin` (146 on): replace the closed 19 x 6.6 x 9 block and its three painted doors by two side walls and a roof with a way through 7 m wide and 6 m high, x 66..73, from z about -178 to -197; add the terrace, poles, truss, house band, two stairs, **two** slab walkways and 8 to 10 piles as in section 4, terrace x 58..92, z -197 to -207, walkways out to z -217 (x 68.5) and -222 (x 78), deck level with the court (about 9 m). Lower the land and take out the rocks behind it first (section 3, "The land under the ruin's sea side must drop"). The second lane at x 80..87 can be a second step; at least give it its dark mouth. Floors for walking in the same function. Proof: c29m35-c29m59, s50-s59. [shape sure, size +-20 %]
7. **Take the big round tank away.** `-ruin.js` `addTank` (90), call at local (-22, 1), its pipes and its floor. In its place the plank fence under the overhanging left deck; a small framed cream tank at the terrace's right corner. Proof: s28.3, s36.6, c29m59, c33m47; in s28.3 the left side is a low green-grey house on a flat deck, no drum. [sure that no 7 m drum is visible from these sides]
8. **Move the pier and put the yellow chest on it.** `-wall.js` `PIER` (28) from (-88, -76) to (77, -228); `addPier` (133) already has the right idea (two piles, two columns, slab, grid of rods, spare pile). Change: turn 0 instead of 0.5 (also in the floor, line 327), piles at +-2.9 instead of +-4.4 and 1.3 m radius, pile tops at about 5 instead of 2.8 (columns to about 8.5 and 7.5), slab 9 m instead of 14.4 m long, rolled about 15 degrees to the sea, chest on the low side; floor halfWide 4.4, top about 9 (it is flat: tilt it if the floors allow, else sink the feet a little). Seabed there is -3.0. Proof: 00:53, c29m45, c29m47, s59.8, s61.2, s61.9, s62.4. [shape sure, place +-6 m]
9. **Reshape the funnel ship's upper works.** `-ship.js` `addTier` calls in `addShip` (204) and `addFunnel` (163): fewer tiers, sloping box with the yellow square, funnel with two pipes, jib crane, as in section 4. Proof: s05, s06, c28m23, pair 6. [sure, sizes +-15 %]
10. **Turn the barge into the white-bow ship.** `-hull.js` HULLS.barge and `addBarge` (331): form high from 2.5 to about 4.5 at the bow, more rise and flare, cream-white plates, rust band, hawse hole, torn side, low stern with pale grating. Proof: c29m01, c29m03, c29m07, c34m29. [sure; place +-8 m]
11. **Move the bow-up ship and its cabin**: HULLS.bow to (76, -120), turn -0.46; HULLS.cabin to (69.6, -123.5). Proof: c29m11, c29m13, c34m09, c34m35. [sure]
12. **Build the rock arch and its pool** at (66..82, -155). `-land.js` near `addLedge` (337) for the rock, `-plan.js` POOLS (86) for a pool of about 14 x 7 m under it; the land there is 6.1 to 6.4 m now and must dip to about 3.5 m. Proof: s28.3, s29, c33m55, c34m19, c34m21. [sure; place +-8 m]
13. **Greener, rougher ground.** `-look.js` ground colour and `-plants.js`: moss and grass over about half the flats, more at the ruin and right of the hull; pebbles; tyre tracks from (27, -139) towards (60, -165) and past (110, -190). Proof: s05, s28.3, c33m47, c33m55, c29m59. [sure]
14. **Teal and green sea.** `-water.js` lines 35 to 51: `deep` from navy to teal so that the middle distance reads `#416867`, `green` stronger within 40 m of the shore, near `#3c5442` at the ruin. Proof: c29m45, c29m47, s61.9, s62.4. [sure]
15. **Shuttle and gantry behind the inland cliffs.** `-hill.js` `addFar` (349): flat far shapes are enough. From (-10, -35) towards (452, 147); give it the angles of section 4 from the road, i.e. at 500 m about 80 m wide and 300 m high. Proof: c28m07, c28m17, c28m23, c28m27. [direction sure; distance and true height unknown]
16. **Chest cave under the ruin**, mouth on the sea side near (58, -192), inner end near (68, -188). `-wall.js`: the mouth and the rings of `addCaveHouse` (264) can be reused. Weak warm light at the chest only, chest at the back. Proof: s39-s46, s45.8. [place +-5 m]
17. **Red-lit cave** from about (50, 4) to the ledge (22, 17). Needs a rock spur between them: HIGH in `-plan.js` (31) runs too far back there. If a walk-through is too much, build both mouths, dark. Proof: c35m05, c35m13, c35m25. [exit sure, entry +-10 m]
18. **Bring the cliff nearer on the right of the hull**: HIGH points (108, -82), (107, -62), (114, -44) to about x 78..82, easing back to (125, -116). Do this only together with fix 3 and the removal of the cave house, which stand there now. Proof: map26.5, c34m45, c34m47. [approx, from the map]
19. **Funnel ship, creek side**: sunken side deck with bent plates and the round-topped opening; at least a dark room behind it. `-ship.js` `addLowHull` (120). The full hold (hatch, stair, trunk, orange tank) is a second step. Proof: s05, s10-s25. [sure]
20. **Red boat** to (62, -140), HULLS.boats[0]. Proof: c29m07, c29m11. [approx]
21. **Small things**: sign frame by the road's end (c28m17, c28m23, c28m27); a wide faded green stripe over a dark red one along the top of the wall panels right of the road there (c28m27); mooring bollards on the terrace; cable drum and jib left of the funnel ship (s05); dark container between the ships (h1722-h1737); red tank trailers at the ruin and near the cave (c29m35, c35m01); octagonal fallen pile on the sea path at about (42, -205) (s36.6, s49.4); timber pile bundle and green bollard on the right apron at about (92, -183) (c30m13, c30m15).

## 6. What the videos do NOT show (do not invent, do not "correct")

- A house on pillars over a cave, as ours at (104.5, -45). It came from an older picture ("new 05"). Its pillars, chain and mouth look much like the ruin's sea side with the chest cave, so that picture was probably taken there [guess]. If fixes 6 and 16 are built, it should go, with the spot "cave" moved to the chest cave.
- A pier at our old place (-88, -76). The real pier is the one before the ruin (fix 8); nothing stands at the old place in the views over the bay.
- The inside of the big hull under its deck.
- The roof of the ruin's towers and the rooms above the passage.
- The far bank in detail: ships, silos and cranes are only pale shapes (c29m43). Ours is good enough.
- The third small boat of ours at (104, -100), and the one at (46, -80): not found, not excluded.
- True distance and height of the shuttle; the sea bed; night or rain.
- The land behind the ruin's right hand cliffs beyond x 140.

## 7. Already right in ours: leave it

- Place and turn of the big hull, the funnel ship, the ruin, the dish hill, the creek with its posts, the slab wall and the road with lamps and rail.
- The funnel ship's place, turn, colours, tank trailer and its mark on the yellow square. Its upper works change (see fix list).
- The idea of the ruin: two dark towers as a gate, a thin mast, broken posts round the court. Only size and shape change.
- The start view and its order from left to right (compare c35m25), warm light from the left behind, heaped clouds, haze over the bay.
- The far port and the Fallen ships in the sky are ours; the videos do not speak against them.

## Checked

By a second reader, against the sheets, the stills named above and extra frames of both videos (`study/fs-check/`).

Changed
- **Pier with the chest**: it has two piles and two columns, not one; the slab was measured across instead of along; the pile tops stand about 5 m over the water, not 2. It is our existing `addPier` in the wrong place, so fix 8 is now "move and reshape", not "add", and the old one is not left behind.
- **Big hull**: bow height corrected (forecastle top 8 to 7 m, wall 2 m high; was 6.5 m and 1.2 m), mast place made the same on both sides, and a small patch of pale slats on the ship itself added (deleting our fence in the sand stays right).
- **Ruin**: two parallel ways through, not one; the green sheet and the shed belong to the second. Two walkways, not one. Terrace edge moved from z -215 to about -207, because the in-game map puts it about 25 m landward of the chest and the walkways need the room between.
- White-bow ship colours taken again from c29m01 and c29m03 (a little darker than before).
- Red dado colour: the bright value came from under the red lamp. Chest cave: the yellow comes mostly after opening the chest.
- Two ball tanks on the shuttle tower; mooring bollards; coloured stripe on the road's wall.

Confirmed
- Left and right of both hull sides, tug, arch, white-bow ship, bow-up ship and cabin; the solved places were run again and fit within about 1 degree (arch and one cabin view up to 4). Tower size from s28.3 (12 to 13 m wide, about 14 m high). Hull rail amidships 5 m. No red event sky in the stills used for sky colours. c29m07 and c35m35 have a red-orange damage tint: use c29m01, c29m03 for the white bow's colours, not c29m07.

Still uncertain
- Depth of the ruin's building and terrace, exact x of the walkways and of the second lane (+-5 m). Build land, terrace, walkways and pier together and check that a gap of about 3 to 5 m stays between the longer walkway and the pier.
- Entry of the red-lit cave, nearer cliff right of the hull (map only), distance and height of the shuttle, place of the white-bow ship (+-8 m).
- Whether the owner wants to keep the house on pillars, the anchor and the spots "cave", "anchor" and "hold": the videos cannot say. Start with fixes 1 to 3, 5 and 7 to 14, which do not depend on it.
