# The Miasma (throne-world): fix list from the owner's video

**RULE FROM THE OWNER (26 Dec):** "if the location sky has some sort of red glow or portal-like thing, just ignore because that is part of a public event." So no red glow, rift, portal or pyramid in any sky, and no light or colour that comes from one: sample sky colours from stills without it. The owner's example of it: S/videos/study/IGNORE-red-sky.webp (black and red branching veins spreading over the sky round a dark red round hole). Wherever a sky shows it, pretend it is plain sky.

Rewritten by the checker: the first version had not looked at the video. Stills: videos/frames/throne-world/, named below by time (1m06 = 01m06.jpg).
Pictures: **study/throne-world-1.jpg** (left the video at 1m06, 1m04, 1m02; right ours from about the same places; bottom ours looking back from the raft, and from above). **study/throne-world-2.jpg** (video 0m53 arch, 0m54, 0m56 root ridge, 0m58 bank and stump). study/throne-world-ours.jpg = our eight spots.

## Which part of the video counts
- 0m00-0m12 and 0m59-1m01: menus and map. 0m13 to about 0m41: **the Quagmire**, another area, and the road out of it. The leaning gate tower (0m18-0m23) is there.
- The name MIASMA comes up at 0m42. 0m42-0m58 ride through the swamp, 1m02-1m16 the pond.
- Not scenery: sparrow and its yellow trails, weapon, blue and orange shots, the fire on the sparrow, names, red radar, white diamonds, the player with a glowing body, fishing lines.

## The real layout, in our axes
Raft at the origin, poles and cliff ledges in front (z minus), z plus behind the raft. Read from pictures: order and sides are sure, metres are estimates (+-30%).

| z | What | Still |
|---|---|---|
| 0 to 22 | **open shallow water behind the raft too**, yellow-brown, lily beds, two or three sunken black branches close behind the raft | 1m05-1m07 |
| 22 to 28 | low brown mud bar across; on it a huge **hollow log broken in two**: mossy half left, dark bare half right, a gap of about 4 m between them that you walk through toward the raft; pointed root knees, reeds | 1m03, 1m04 |
| 28 to 40 | shallow lily pool, yellow-green, reeds at its edges | 1m02, 1m03 |
| from 40 | red-brown mud bank with pale stones. At its right a black **spiky stump**, 4 to 5 m high, with two or three knees before it | 0m58, 1m02 |
| 45 to 70 | ridge of dark woven roots. Left of it the lily pool goes on, right of it a deep, misty green pool under a dark roof with trunks and hanging moss | 0m55-0m57 |
| about 75 to 85 | dark **rock arch**, a wide low opening with a shallow stream through it, big trunks at its near left (seen coming in) | 0m52-0m54 |

- Left (x minus): the pale leaning cliff runs on **behind** the raft, past the log, to about z 35 (1m03-1m05). At its foot by the log: a thick trunk and a small crooked tree with sparse leaves (0m58, 1m02).
- Right (x plus): wide open water and mist, a low dark far shore. No pillars and no mesa in 1m03-1m08.
- Gangway: from the raft's back left it runs almost straight **back** (z plus), 6 to 8 m, and ends in the shallows. It does not go left to the cliff (1m05-1m07).

## Colours (averages of small patches, video compression and grading included)
Water near #57512e, far and in mist #778a79. Lily shallows #6f663f. Mud #44342e. Root ridge #2a2723. Cliff #5f6757. Raft planks #838e7e. Dark lilies #3d372b. Sky by the pond #94aa8e. Nothing is as strongly yellow-green as our ground. Orange light on the ground is torches only.

## Fix list, most visible first
1. **Water behind the raft instead of land.** Biggest difference. throne-world-around.js: drop RAFT_WAY and the `behindRaft` and near-shore lifts in reshape(); in landHeight()/poolShare() make z 1 to 22 a pool about x -14 to 40, bar at 22 to 28, second pool 28 to 40, then bank. poolHeight() sinks the pool 0.6 behind the raft on purpose: take that out. Check the seam between the lake's water and POOL_LEVEL (-0.1). Do not touch Fishing's own scene. The raft and SHORE_STARTS stay.
2. **Things standing in that water.** GIANT (-11.8, 10.4) goes to about (-22, 36), at the cliff's foot. Clear MANGROVES, TALL_TREES, STUMPS and placedRocks (throne-world-around-rock.js) with x -14 to 40 and z 1 to 22. LAGOON becomes the pools of point 1.
3. **Curved wall (DRUM) out of the axis.** It stands with its front at z 38, just where bank, ridge and arch belong, and its pictures (refs 08, 09) are of ANOTHER raft. Not seen in this video. Suggested: move it well away, behind right, half lost in mist; its spot goes along.
4. **New: log in two halves, spiky stump, knees, sunken branches.** Log 2 to 2.5 m thick, halves 8 to 12 m long, hollow ends facing the gap. Stump: flutes up its sides, a crown of thin points.
5. **Gangway** (SPANS, throne-world-around-ruin.js): start at about (-4, 2), end at about (-6, 9), sloping into the water.
6. **Cliff on the left goes on to z 35**: tall pale slabs leaning back, dark wet foot (CLIFF, throne-world-around-rock.js).
7. **Colour.** Ground from yellow-green to brown mud; moss only in patches on the log and rocks. Water more brown, mist greyer. landTint() lays the yellow moss AFTER the road at up to 0.85, so it covers the road: multiply `yellow` by (1 - road). That is the likely cause of the missing road at the gate spot.
8. **Root ridge and arch** at z 45 to 85, the path running over the ridge and through the arch. Lead ROAD from the bank through the arch, then on to the tower.
9. **Pillars and mesa at the right** (MESAS[0], PILLARS, x 32 to 44): in the video this side is open water. Their picture (ref 06) is only "probably" our pond. Suggested: take them back to z 45 to 70 at the right, as the dark roof over the misty pool.
10. **Orange scum left of the poles** is far stronger than in 1m07 to 1m10, where it is thin brown-yellow streaks. It is Fishing's own water: ask before changing.
11. **Gate tower** (addTower): it belongs to the Quagmire. Keep it as a far landmark. Its doorway is an **open arch right through the foot**, pale mist behind, fire glow on one inner side (0m21, 0m22), not a closed orange panel.
12. **Mist.** Low quality draws only the first 9 of the 24 BANKS, so the ones by wall and tower that exist never show there. Reorder: pond, lily pools, misty pool at the right, arch first. More banks are not needed.
13. **Spots** (places.js): "lilies", "old-tree" and "ruin" must follow what moves. "ruin" now stands in the lily pool's place. A good new view: on the bar in the log's gap, [1, 2.6, 27], yaw 0.

## Keep
Raft shape, floats, three carp poles, pale ledges at front left, ghost trees on the low far bank, hanging moss.

## Checked
Watched as stills every second, 0m16-0m22 and 0m49-1m12 every half second; one browser run of ours at low, clear.

**Changed**
- Replaced "nothing here says what the real place looks like" with the layout above; earlier notes had "behind our raft" as a guess, the video shows it.
- Dropped "bend the road to the door" as first point, "add 3 or 4 mist banks" (some stood there already, low just skips them), "give the door a sill and a dim gradient" (it is an open arch) and "own accent for each area".
- Dropped keeping the lily pool, giant trunk and road-side swamp as they are: they stand in the wrong places.
- Left out as not settled by the video: lifting the dark under the big rock, smoother boulders, the tree before the broken wall (gone if the wall moves).

**Uncertain**
- All metres; how far the ridge is from the arch; whether the road beyond the arch comes from behind left (the map suggests it, ours comes from behind right).
- Whether the pillars of ref 06 stand anywhere at this pond, and where the curved wall belongs.
- What is straight left of the bank and far right of the pond: never in view.
- Moving the wall, trunk and pillars changes three spots people know: the lead decides on points 3 and 9.
- Not looked at: medium, high, rain, phones, walking into the new water (groundAt).
