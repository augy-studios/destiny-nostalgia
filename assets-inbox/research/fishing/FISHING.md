# Fishing: design brief (Destiny 2, Season of the Deep, in the browser)

A casual, relaxing browser recreation of Destiny 2's Fishing Ponds. No leaderboard, no ranking, no currency, no Bait economy. You pick a pond, cast, wait, hit the bite, and fill a journal on your device.

Every fact below has a source. Anything marked **[design choice]** is ours, not Bungie's, because no source published the number. Research files: `fish.md` / `fish.json` (fish list), `mechanics.md`, `sounds.md`, `art.md`. The raw pages are in `raw/` and `raw-factcheck/`.

Choices the user already made (from the coordinator session): Destiny-style controls (hold to cast, tap on bite), fishing together in a party, and a fish journal stored on the device.

---

## 1. Background (what we are recreating)

- Fishing Ponds were "a type of constant Public Event added with Season of the Deep" (23 May to 22 Aug 2023). https://www.destinypedia.com/Fishing_Pond , https://www.destinypedia.com/Season_of_the_Deep
- Fishing stayed in the game after that season and was removed with The Final Shape (June 2024). Kotaku, 3 June 2024: https://kotaku.com/destiny-2-the-final-shape-fishing-removing-content-1851516335 ; Shacknews list of removed content ("Fishing spots", "Fishing Tackle"): https://www.shacknews.com/article/138202/everything-leaving-destiny-2-with-the-final-shape
- In the real game you deposited fish in the H.E.L.M. aquarium for Glimmer, reputation and gear (GamesRadar, PC Gamer). We leave rewards out (no currency) and keep only the collecting.

## 2. The three ponds

All four sources agree on exactly three ponds:

| Pond | Destination | Sources |
|---|---|---|
| The Outskirts | European Dead Zone (Earth) | Destinypedia, GamesRadar, PC Gamer, Windows Central |
| The Cistern (radiolarian fluid lake) | Nessus | same |
| The Miasma | Savathûn's Throne World | same |

- Destinypedia: "the Outskirts in the European Dead Zone, in The Cistern on Nessus, and in the Miasma in the Court of Savathûn." https://www.destinypedia.com/Fishing_Pond
- GamesRadar: "These only appear in the Outskirts in the EDZ, the Cistern on Nessus, and the Miasma in the Throne World." https://www.gamesradar.com/destiny-2-fishing-guide-focused-fishing-tackle-bait
- PC Gamer: "The Cistern's radiolaria lake on Nessus and in the Miasma on Savathun's Throne World." https://www.pcgamer.com/destiny-2-fishing
- Windows Central: "The Cistern on Nessus, the Outskirts on the EDZ, and Miasma on the Throne World." https://www.windowscentral.com/gaming/this-annoying-destiny-2-fishing-quirk-is-driving-players-mad
- A beam of light into the sky marks the pond (Shacknews: https://www.shacknews.com/article/135620/gone-fishin-how-to-fish-destiny-2). Nice touch for the scene.
- From week 6 on, one pond each week was marked "Exotic" on the map (PC Gamer: https://www.pcgamer.com/destiny-2-broken-blade-exotic-fish).

## 3. Fish by pond and rarity

32 fish in total: 4 Uncommon (green), 14 Rare (blue), 10 Legendary (purple), 4 Exotic (gold). The names and tiers come from Destinypedia and match the 32 Bungie manifest triumph records (node 1002011008) and the ProGameTalk list (https://progametalk.com/destiny-2/exotic-fish-guide/). Locations come from the GamesRadar table, checked fish by fish against Gfinity's per-pond lists (https://www.gfinityesports.com/article/destiny-2-all-fish-locations-exotic-legendary-more). They agree completely.

Each pond: **4 Uncommon + 8 Rare + 5 Legendary + 2 Exotic = 19 fish.**

### Every pond (shared)
- Uncommon (4): At Least It's a Carp, Cydonian Cichlid, Hadrian Koi, Minueting Mackerel. *(Only GamesRadar gives "Any" for these; Gfinity's pond lists skip Uncommons.)*
- Rare (1): Aachen Cichlid
- Exotic (1): Kheprian Axehead *(launch-era GamesRadar and Gfinity: EDZ only; later PC Gamer: "All destinations". We use the later state.)*

### EDZ, The Outskirts
- Rare (8): Aachen Cichlid, Agronatlantic Salmon, Azimuth Angelfish, Chiron's Carp, Golden Trevallyhoo, Hardcase Haddock, Lamian Lobster, Madrugadan Mackerel
- Legendary (5): Drangelfish (Baroque), Galliard Trevally, Salvager's Salmon, Servant Lobster, Temptation's Haddock
- Exotic (2): Aeonian Alpha-Betta (EDZ only), Kheprian Axehead

### Nessus, The Cistern
- Rare (8): Aachen Cichlid, Allegrian Jack, Cuboid Cod, Golden Trevallyhoo, Hardcase Haddock, Koi Cirrus, Madrugadan Mackerel, Traxian Toad
- Legendary (5): Cod Duello, Galliard Trevally, Ignition Toad, No Turning Jack, Temptation's Haddock
- Exotic (2): Vexing Placoderm (Nessus only), Kheprian Axehead

### Throne World, The Miasma
- Rare (8): Aachen Cichlid, Agronatlantic Salmon, Chiron's Carp, Cup Bearer Catfish, Gusevian Gar, Koi Cirrus, Lamian Lobster, Traxian Toad
- Legendary (5): Deafening Whisker, Gnawing Hun Gar, Ignition Toad, Salvager's Salmon, Servant Lobster
- Exotic (2): Whispering Mothcarp (Throne World only), Kheprian Axehead

Exotic places: PC Gamer, https://www.pcgamer.com/destiny-2-broken-blade-exotic-fish ("Whispering Mothcarp: Throne World; Vexing Placoderm: Nessus; Aeonian Alpha-Beta [sic]: EDZ; Kheprian Axehead: All destinations"). Spelling follows the manifest: "Alpha-Betta".

Weapon puns: Destinypedia confirms only Gnawing Hun Gar = Gnawing Hunger and Drangelfish = Drang. The other pun sources in `fish.md` / `fish.json` are matches against manifest weapon names, or inferences marked as such. A journal "Named after" line should show only the confirmed or manifest-matched ones.

## 4. The loop: cast, wait, bite, hook

What the sources say, step by step:

1. **Approach**: stand at the pond edge to get a prompt (Destinypedia).
2. **Cast**: "pressing and holding X (Xbox) or Square (PlayStation)" (GamesRadar); "hold the corresponding button... For PC this is E" (Shacknews). PC Gamer says "cast your line using E". So: **hold Interact to cast.**
3. **Wait**: "a fish will bite at randomized amounts of time" (Destinypedia). You watch the bobber.
4. **Bite**: "the lure gets suddenly pulled underwater and your line flashes brightly" (GamesRadar); "When your bobber gets pulled underwater" (Shacknews).
5. **Hook (tap Interact again)**:
   - Immediately = **Perfect Catch**: "will reel in rarer and larger fish" (Destinypedia); "increasing the chances of catching a high-quality fish" (Shacknews). PC Gamer: press E "as soon as a fish bites and the 'perfect catch' text appears". Gfinity: "there is a Perfect Catch timer".
   - A little late = **normal catch** (Destinypedia: "Missing the timing a little will execute a normal catch").
   - Far off = **Empty Hook** (Destinypedia: "Missing by too much will return an Empty Hook"). GamesRadar: "if you're too early or too late, you'll catch nothing."
   - A web-search summary says some guides call the slightly late result "Nice Catch". The pages (GameSkinny, GameSpot) returned 403, so this is **not confirmed**.
6. **Land**: the fish "will fly out the water" (GamesRadar) and "fall on the ground in the area, making is so players must walk over them to collect them" (Destinypedia). "Most of the time it's just in front of you, but every now and then it might land behind you" (Shacknews).
7. **Repeat**: no cooldown is mentioned anywhere.

### Timings
**No source publishes any timing in seconds or milliseconds** (not the hold length, the bite delay, or the Perfect or normal windows). These are our guesses, to tune by feel:

| Step | Value | Status |
|---|---|---|
| Hold to cast | 0.6 s hold (Destiny-style hold ring) | [design choice] |
| Line settles / bobber lands | ~1.0 s after release | [design choice] |
| Bite delay | random 4 to 14 s, uniform | [design choice]; Destinypedia only says "randomized" |
| Perfect Catch window | first 0.45 s after the bobber goes under, with "PERFECT CATCH" text shown | [design choice] |
| Normal catch window | 0.45 s to 1.2 s | [design choice] |
| Too late | over 1.2 s: fish escapes, Empty Hook | [design choice] |
| Too early | tap before the bite: Empty Hook (reel in, nothing) | matches GamesRadar's "too early... nothing" |
| Fish lands on the ground | 0.8 s arc, then walk over or click to pick up (auto-pick after 5 s in the browser) | [design choice] |

### What a miss does
- In the game: you get an Empty Hook and nothing else. "Each cast uses one Bait" whether or not you catch anything (Destinypedia, GamesRadar), and nobody mentions any other penalty or cooldown.
- In ours: there's no Bait, so a miss only shows "Empty Hook", plays the miss sound, and lets you cast again right away. Nothing is lost and no streak is broken.

### Rarity odds
- No source publishes odds. Agreed: a Perfect Catch raises the chance of higher rarity (Destinypedia, Shacknews, GamesRadar). Fishing with no Bait limits you to lower rarities (GamesRadar, PC Gamer). Filling the Focused Fishing bar raises Legendary/Exotic chances (GamesRadar).
- Suggested table **[design choice]**:

| Rarity | Normal catch | Perfect Catch |
|---|---|---|
| Uncommon | 55% | 35% |
| Rare | 37% | 45% |
| Legendary | 7.5% | 17% |
| Exotic | 0.5% | 3% |

  Pick a fish uniformly from that pond's list at that rarity. Each Focused Fishing tier moves about +1% Legendary and +0.3% Exotic out of Uncommon **[design choice]**.

### Size
- Perfect Catch reels in "larger" fish (Destinypedia).
- The manifest triumph "We're Gonna Need a Bigger Tank" (record 3702051700): "Catch large fish at any Fish Pond. Fish must be at least 18kg to be considered large." So fish had a weight in kg, and 18 kg was the line for "large". No source gives the weight range. **[design choice]**: roll 1 to 25 kg, skewed heavier on a Perfect Catch, and show a "Large" tag at 18 kg or more.

## 5. Special fish and pond features

- **Exotic fish** (4): Kheprian Axehead (all ponds), Aeonian Alpha-Betta (EDZ), Vexing Placoderm (Nessus), Whispering Mothcarp (Throne World). In the game, your first deposit of the three location-locked Exotics gave a Broken Blade (Cunning, Ambition, Strife) for a Deep Dive secret; Kheprian gave none (PC Gamer). For us, a gold "Exotic" catch moment and a journal note about the Blade make a good lore line.
- **Focused Fishing** (good for party play): a meter on the left that belongs to the whole pond, not one player. It fills a little whenever anyone at the pond catches a Legendary or Exotic. As it fills, more fish come and Legendary/Exotic odds go up. Perfect Catches don't fill it directly. It resets when the pond despawns (GamesRadar, PC Gamer, Destinypedia's "communal Focused Fishing bar"). Our version: a shared meter per party pond, in 5 sections **[design choice]**, that drains slowly or resets when the party leaves.
- **Pond despawn during Public Events** (Destinypedia, GamesRadar, Windows Central): players hated it (Windows Central's headline is "This annoying Destiny 2 fishing quirk..."). **Leave it out.**
- **Weekly "Exotic" pond** (PC Gamer): optional. Mark one pond per real-world week with an Exotic tag and slightly better Exotic odds **[design choice]**.
- **Fishing Rally scoring** (Destinypedia Fishing Rally: Nessus, https://www.destinypedia.com/Fishing_Rally:_Nessus): Exotic 20, Legendary 5, Rare 2, Uncommon 1 points; the quest steps were Participation at 100 points, Bronze at 200, Silver at 300, then Gold and Platinum This is score-like, so it's **not** a leaderboard. At most it could be a private "session haul" tally, which we can skip.

## 6. Journal / collection (based on how the game tracked fish)

The game tracked fishing as **Triumphs** under the "Fishing" node (manifest node 1002011008, 42 records; see `mechanics.md` section 11):
- One record per fish ("Catch a <fish>."): 32 records.
- Per-pond: "EDZ Angler", "Nessus Angler", "Throne World Angler": "Catch all Rare or better fish found in <place>."
- Per-rarity: "Uncommon Angler", "Rare Angler", "Legendary Angler", "Exotic Angler".
- "Gotta Hook 'Em All" (every fish), "Hook, Line, Sinker" (catch fish, 5 steps), "We're Gonna Need a Bigger Tank" (large fish of 18 kg or more, 5 steps).
- The H.E.L.M. aquarium showed each new species swimming in the tanks after its first release (GamesRadar). Exotics did not show their location in the Triumphs tab (Gfinity).

Journal design (localStorage, no account):
- A page per pond plus an "All" page, as a grid of 32 cards with a rarity colour border. Uncaught fish show as a silhouette with "???". Uncaught Exotics hide their pond too, just like the game.
- Each card shows the name, rarity, ponds, times caught, heaviest weight, and first-caught date.
- Badges named after the real triumphs: the three Anglers by pond, the four Anglers by rarity, Gotta Hook 'Em All, Hook, Line, Sinker (total-catch steps), and We're Gonna Need a Bigger Tank (count of fish at 18 kg or more). These are personal milestones only, never ranked or shared.
- An optional "Aquarium" view: a small Three.js tank where every species you've caught swims (based on the H.E.L.M. tanks).
- Party: everyone's journal is their own. Only the Focused Fishing meter and the "X caught a Legendary!" feed are shared.

## 7. Art available (all Bungie copyright; use for reference, build the scene in Three.js)

Folder: `/home/user/destiny-nostalgia-fishing/art/` (details in `art.md`):
- EDZ: `bungie_pgcr_edz_patrol.jpg`, `bungie_pgcr_edz_solo.jpg` (overcast sky, spruce, ruined stone town, the Traveler; palette in art.md).
- Nessus: `bungie_pgcr_nessus_patrol.jpg`, `bungie_pgcr_nessus_solo.jpg`, `bungie_pgcr_nessus_oracle.jpg`, `destinypedia_Nessus*.jpg` (mint haze, red flora, Vex cubes, waterfalls).
- Throne World: `bungie_pgcr_throneworld_freeroam.jpg`, `bungie_pgcr_throneworld_mission_tangle.jpg`, `destinypedia_Savathuns_Throne_World_Concept_{1,3,5,8}.jpg`, `destinypedia_WQLocation{5,7}.jpg` (green fog, moss, Hive spires: the Miasma mood).
- Season of the Deep / ocean: `bungie_season21_background.png`, `bungie_season21_preview{0,1,2}.jpg`, `bungie_season21_icon.png`, `destinypedia_season_of_the_deep_artwork.jpg`, `destinypedia_Ahsa_GOTD.png`, `destinypedia_Ahsa-intro-scene.jpeg`, salvage PGCRs.
- Items: ghost shells `bungie_ghost_{angler,kingfisher,unearthly_koi,brilliant_starfish}_shell.jpg`; emote icons `bungie_icon_fishing_emote.jpg`, `bungie_icon_thats_bait_emote.jpg`.
- **Fish icons: `/home/user/destiny-nostalgia-fishing/fish-icons/` has 64 files but only 2 distinct images** (generic white triumph glyphs). There is **no per-fish art** anywhere in the manifest. The fish must be modelled or drawn ourselves, e.g. a procedural low-poly fish per species family (carp, koi, cichlid, mackerel, salmon, jack, cod, catfish, gar, haddock, lobster, toad, trevally, angelfish, whisker or catfish) with a rarity glow.

## 8. Sounds available

Folder: `/home/user/destiny-nostalgia-fishing/sounds/myinstants/` (details in `sounds.md`). **None of these are official Destiny 2 sounds.** They're generic placeholders only:
- `fishing-rod-5553.mp3` (0.52 s): cast whoosh
- `short-fishing-reel-cast-sound-91886.mp3` (1.83 s): cast
- `fishing-reel-cast-and-quick-unwind-77474.mp3` (6.92 s): cast + unwind
- `fishing-reel-22756.mp3` (1.80 s): reel
- `fishing-sound-90003.mp3` (0.26 s): blip, can stand in for the bite
- Do not use: `exotic-catch-fisch-25013.mp3` (from the Roblox game Fisch) or `about-fishing-63875.mp3` (meme voice).

The official sounds exist only inside gameplay videos. The container can't download them, so the user or other tooling has to clip them. Leads (from `sounds.md`; timestamps not confirmed): `0ERgbyM5l9U` (The Sword Logic, 0:39), `UisvIo-bfPU` (VashyFace, 0:26), `M3iFDVniuPY` (Nessus pond, 0:59), `tVBajs_tLe0`, `s1UGYdlZ9wo`, `TIGreuwBtDY` (Dioxety guide, 4:40). Area music: Bungie OST Nessus `vu1UndnuC70`. Fan ambience loop: `0GPauuhBCuk`.

## 9. Still missing

Sounds (no official file for any of these):
1. Cast (whoosh and line release)
2. Bobber or lure plop into the water
3. Idle line / waiting ambience at the pond
4. Bite alert (bobber pulled under, line flash)
5. Perfect Catch sting
6. Normal catch / reel-in
7. Empty Hook / miss
8. Fish flying out and landing (splash and thud on the ground)
9. Fish pickup
10. Rarity reveal stings: Uncommon, Rare, Legendary, Exotic
11. Focused Fishing meter tier-up
12. Pond ambience or music for EDZ Outskirts, Nessus Cistern and Throne World Miasma

Art: per-fish pictures or models, any screenshot of the three ponds themselves (the PGCRs show the destinations generally), the Fishing Tackle item art, and the H.E.L.M. aquarium art.

Facts no source gave: every timing window, the bite-delay range, the rarity odds, the fish weight range, the number of Focused Fishing sections, how much each Legendary/Exotic adds to the meter, and the catch counts behind each triumph step (the objective hashes are stripped in the manifest). Kheprian Axehead's pond(s) changed over time (EDZ at launch, then all three).

## Owner's decisions (21 Dec 2026)
- Casual: no leaderboard, no ranking, no currency, no bait.
- Fish journal saved on the device (works offline, no account).
- Controls like D2: hold to cast, tap on the bite. Timings: hold 0.6 s; bite after 4-14 s;
  Perfect Catch within 0.45 s of the bite, normal catch up to 1.2 s, later = Empty Hook.
  Weights 1-25 kg; 18 kg or more counts as large.
- Rarity tiers as in the game: Uncommon, Rare, Legendary, Exotic.
- Fish art: one Three.js model per fish, shaped and coloured after its real-world namesake,
  with a rarity glow (green / blue / purple / gold); it flops onto the bank. The journal
  shows a rendering. Swap in the owner's screenshots if they send any.
- Party: "fish together": party members fish at the same pond and see each other's
  catches pop up (and share the Focused Fishing meter, like the game).
- Three ponds built in Three.js: EDZ Outskirts, Nessus Cistern, Throne World Miasma.
- Sounds: official Destiny 2 sounds cut from the owner's YouTube downloads
  (assets-inbox/youtube-kit-fishing); stand-ins until they arrive.
