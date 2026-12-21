# Destiny Corridors: sound and image inventory (main-site/)

Checked 2026-12-21 against the working tree at /home/user/destiny-nostalgia. Paths are relative to `main-site/`.
Status key: **BUNGIE** = already an original Bungie asset (hotlinked from bungie.net); **STAND-IN** = CC0, NASA,
self-made or site screenshot; **SITE** = brand/UI asset that is ours and has no Destiny original to swap in.

## 1. What the site ships or loads today

### 1a. Sounds (all Destinillion; the only audio on the site)

All 10 are CC0 Freesound mixes (sources per file in `sounds/destinillion/CREDITS.md`). Loaded by name through
`js/sound.js:127` (`baseUrl + name + ".mp3"`, levels in `js/sound.js:9-21`), folder set at
`js/play/destinillion.js:163` (`SOUND_FOLDER`), precached in `sw.js:156-165`. The CREDITS file also lists
`alternates/<slot>/` b/c takes, but that folder is NOT in the repo (only the 10 files below ship).

| Path | Size | What it is now | Played at | Status |
|---|---|---|---|---|
| sounds/destinillion/flight-short.mp3 | 15,091 B (1.2 s) | sci-fi whoosh + spaceship pass-by (KVV_Audio, Nox_Sound) | flight for common/bonus answers, `js/play/destinillion.js:100`, `:2436` | STAND-IN (CC0) |
| sounds/destinillion/flight-medium.mp3 | 24,809 B (2.0 s) | riser + hyperspace surge + warp roar + rocket rumble | uncommon/rare answers, `destinillion.js:100` | STAND-IN (CC0) |
| sounds/destinillion/flight-long.mp3 | 37,974 B (3.1 s) | spacecraft takeoff + alien ship climb + starship roar | legendary/exotic/destinillion answers, `destinillion.js:100` | STAND-IN (CC0) |
| sounds/destinillion/arrive.mp3 | 8,508 B (0.65 s) | metal sonar hit + latch (docking clamp) | arriving at a stop, `destinillion.js:2460` | STAND-IN (CC0) |
| sounds/destinillion/correct.mp3 | 4,433 B (0.3 s) | sped-up sonar hit | right answer, `destinillion.js:2167`, `:2428` | STAND-IN (CC0) |
| sounds/destinillion/wrong.mp3 | 4,433 B (0.3 s) | computer glitch + sub knock | wrong answer, `destinillion.js:2107`, `:2492` | STAND-IN (CC0) |
| sounds/destinillion/tick.mp3 | 1,715 B | one Geiger click | countdown tick, `destinillion.js:1769` | STAND-IN (CC0) |
| sounds/destinillion/tap.mp3 | 1,715 B | relay clack | UI tap, `destinillion.js:2049`, `:2076` | STAND-IN (CC0) |
| sounds/destinillion/timeout.mp3 | 21,674 B (1.75 s) | sci-fi power-down + low impact | prompt timed out, `destinillion.js:2504` | STAND-IN (CC0) |
| sounds/destinillion/finish.mp3 | 24,809 B (2.0 s) | distorted braam + metal impact | run finished, `destinillion.js:2551` | STAND-IN (CC0) |

No music of any kind ships (no orbit/director loop).

### 1b. Destinillion 3D scene textures (`images/destinillion/space/`)

All NASA / JPL / USGS public-domain maps, colour-graded (sources in `images/destinillion/space/CREDITS.md`).
Folder default `js/play/destinillion-journey.js:269` (`DEFAULT_TEXTURE_BASE`); file list built in
`js/play/destinillion-bodies.js:422-437` (warm-up list) and loaded by `loadBodyMap`/`loadFixedMap`
(`destinillion-bodies.js:1212-1223`); 2048 versions only for `LARGE_MAPS` (`destinillion-bodies.js:82`);
precached `sw.js:175-191`. They are equirectangular colour maps wrapped on spheres, so a Bungie
screenshot cannot drop straight in (see section 2b).

| Path | Size | What it is now | Used by (builder in destinillion-bodies.js) | Status |
|---|---|---|---|---|
| earth_1024.webp / earth_2048.webp | 67,070 / 211,236 B | NASA Blue Marble NG | buildEarth `:1257` (stops tower, cosmodrome) | STAND-IN (NASA) |
| earth_clouds_1024.webp | 94,572 B | NASA MODIS cloud mask | buildEarth `:1259` | STAND-IN (NASA) |
| moon_1024.webp / moon_2048.webp | 57,586 / 216,424 B | NASA SVS LROC colour mosaic | buildMoon `:1359` | STAND-IN (NASA) |
| mars_1024.webp / mars_2048.webp | 25,542 / 78,880 B | USGS Viking mosaic, recoloured | buildMars `:1598` | STAND-IN (USGS) |
| jupiter_1024.webp / jupiter_2048.webp | 38,262 / 103,778 B | Cassini PIA07782 | buildJupiter `:2079` | STAND-IN (NASA/JPL) |
| io_1024.webp | 55,334 B | USGS Galileo/Voyager mosaic | buildIo `:1924` | STAND-IN (USGS) |
| europa_1024.webp | 115,662 B | USGS Galileo/Voyager mosaic, ice ramp | buildEuropa `:2034` | STAND-IN (USGS) |
| saturn_1024.webp / saturn_2048.webp | 4,764 / 13,600 B | derived band map from PIA06193 | buildSaturn `:2198` (saturn, dreadnaught) | STAND-IN (NASA, derived) |
| saturn_ring_1024x8.webp | 2,212 B | derived ring strip from PIA06193 | buildSaturn `:2200` | STAND-IN (NASA, derived) |
| titan_1024.webp | 19,248 B | USGS Cassini ISS mosaic, amber ramp | buildTitan `:2304` | STAND-IN (USGS) |
| neptune_1024.webp / neptune_2048.webp | 5,358 / 15,802 B | derived from Voyager PIA01492 | buildNeptune `:2481` (neomuna) | STAND-IN (NASA, derived) |

Procedural, no texture file (shader only, self-made): venus `:1409`, mercury `:1457`, sun `:1520`, reef `:1816`,
nessus `:2363`, leviathan `:2554`, kuiper `:2622` (kepler stop), heliopause `:2631`, edge `:2678`.
Builder map at `destinillion-bodies.js:2746-2770`. Stop-to-parent names at `js/play/destinillion.js:146-156`.

### 1c. Game gallery art (`images/games/`, all 960x540 WebP)

These are screenshots of our own game screens (the convention in `js/games/index.js:14`: "a shot of the game").

| Path | Size | What it is now | Used at | Status |
|---|---|---|---|---|
| images/games/close-up.webp | 16,988 B | our Close Up screen; the picture inside is a crop of a Bungie weapon screenshot | `js/games/close-up.js:424`, `sw.js:152` | STAND-IN (site screenshot, contains Bungie pixels) |
| images/games/destinillion.webp | 18,872 B | our Destinillion text UI ("Name an Exotic hand cannon") | `js/games/destinillion.js:1734`, `sw.js:154` | STAND-IN (site screenshot, no Destiny art) |
| images/games/flavour-text.webp | 23,896 B | our Flavour Text [Weapons] screen | `js/games/flavour-text.js:135`, `sw.js:150` | STAND-IN (site screenshot) |
| images/games/flavour-text-armour.webp | 25,432 B | our Flavour Text [Armour] screen | `js/games/flavour-text-armour.js:248`, `sw.js:151` | STAND-IN (site screenshot) |
| images/games/timeline.webp | 18,188 B | our Timeline screen | `js/games/timeline.js:845`, `sw.js:153` | STAND-IN (site screenshot) |
| images/games/location-finder.webp | (missing) | only named in a doc comment | `js/games/index.js:14` (comment only) | n/a, file does not exist |

### 1d. Brand, icons, PWA, OG

| Path | Size | What it is now | Used at | Status |
|---|---|---|---|---|
| DCT-main.png | 102,112 B, 2250x2250 | self-made Ghost app icon | `index.html:111` (apple-touch-icon), `index.html:115-116` (twitter/og:image), `404.html:33,37,38`, `api/page.js:24` | SITE (self-made) |
| DCT-192.png | 11,820 B | same icon 192 px | `manifest.json:7`, `index.html:186`, `404.html:44`, `sw.js:147` | SITE |
| DCT-512.png | 35,702 B | same icon 512 px | `manifest.json:13`, `sw.js:148` | SITE |
| favicon.ico | 34,297 B, 6 sizes | same icon | `index.html:112-113`, `404.html:34-35`, `sw.js:146` | SITE |
| images/ghost.png | 70,311 B, 640x640 | self-made cartoon Ghost with an "ω" mouth (home hero) | `js/home.js:118`, `sw.js:149` | SITE (self-made; a deliberate cute redraw, not a Destiny render) |
| images/screenshot_1.png | 282,024 B, 1080x2340 | phone screenshot of the site | `manifest.json:21` | SITE |
| images/screenshot_2.png | 203,440 B, 1920x1080 | desktop screenshot of the site | `manifest.json:27` | SITE |
| tile.png, tile-wide.png | (missing) | referenced by browserconfig.xml | `browserconfig.xml:6-9` | broken reference (files do not exist) |
| js/icons.js | inline SVG | Lucide-style UI icons (sun, moon, etc.) | throughout UI | SITE |
| js/qr.js | inline SVG | generated QR codes | party invites | SITE |
| fonts/inter-latin*.woff2 | | Inter font (OFL) | `css/style.css:29,38` | SITE |

CSS: no image backgrounds. The only `url(...)` in `css/` are the two font files and 10 `data:` URIs (inline SVG/gradients).

### 1e. Already original Bungie assets (hotlinked at runtime, nothing in the repo)

| Where | What | Code |
|---|---|---|
| Close Up | D2 weapon screenshots `https://www.bungie.net/common/destiny2_content/screenshots/<id>.jpg` | `js/games/close-up.js:630`, aims in `js/games/close-up-aims.js:12` |
| Flavour Text (Weapons/Armour) | D2 item screenshots / icons from the synced Bungie data | `js/games/flavour-core.js:94`, `:830` |
| Info base | item icons and images from bungie.net paths stored by the sync | `js/infobase.js:14`, `:113-125` |
| Home lore card | lore icons | `js/home.js:284` |
| Search suggestions | item pictures | `js/search-suggest.js:340` |
| Question editor | uploaded question screenshots (`image_path`, user uploads, not Bungie by default) | `js/account.js:627,697,1088` |

## 2. NEEDED: the original Destiny asset for each stand-in

### 2a. Destinillion sounds

| Current file | Original Destiny asset wanted | Likely origin |
|---|---|---|
| flight-short.mp3 | D2 jumpship short travel / "launch from orbit" whoosh (ship leaves orbit for a nearby destination) | D2 in-game director travel; capture from gameplay video |
| flight-medium.mp3 | D2 jumpship warp-in / transmat travel to another planet (the warp tunnel burst) | D2 director travel / loading-screen warp |
| flight-long.mp3 | Full D2 jumpship warp sequence (engine spool, jump, warp tunnel) as heard on long-distance travel | same, longer cut |
| arrive.mp3 | Orbit arrival "drop out of warp" thud as the ship lands in orbit | D2 orbit arrival |
| correct.mp3 | Director/UI confirm chime (the menu "accept" blip) or the Triumph/objective-complete ping | D2 UI sounds |
| wrong.mp3 | UI "cannot do that" denial buzz (locked node / can't equip) | D2 UI sounds |
| tick.mp3 | UI hover/scroll tick (cursor moving over director nodes) | D2 UI sounds |
| tap.mp3 | UI select click | D2 UI sounds |
| timeout.mp3 | "Guardian down"/mission-failed stinger or the darkness-zone "Respawn restricted" tone | D2 combat UI |
| finish.mp3 | Activity complete / raid encounter complete sting ("Mission Complete" swell) | D2 activity end |
| (new) music loop | Orbit / director music (D2 orbit theme, e.g. "The Last City" orbit ambience or a D1 orbit theme such as "The Traveler") | official soundtrack |

### 2b. Destinillion planet maps

The scene needs seamless equirectangular sphere maps; Bungie publishes no planet texture maps, only flat key art
and PGCR banners. Two realistic options: (1) keep NASA maps for the globes and add Bungie PGCR art as a stop
banner/background (hotlinked like the rest of the site), or (2) the owner supplies orbit screenshots of each
in-game planet to paint maps from. Verified bungie.net banners (all returned HTTP 200 on 2026-12-21):

| Stop / body | Bungie image (prefix https://www.bungie.net) | Source record |
|---|---|---|
| Tower (Earth) | /img/destiny_content/pgcr/tower.jpg | D2 activity 3737830648 "Tower" |
| Cosmodrome (Earth) | /img/theme/destiny/bgs/pgcrs/patrol_cosmo.jpg | D1 "Patrol Cosmodrome" |
| Earth (EDZ) | /img/destiny_content/pgcr/patrol_edz.jpg | D2 2707682597 "European Dead Zone" |
| Moon | /img/destiny_content/pgcr/patrol_moon.jpg (D2), /img/theme/destiny/bgs/pgcrs/patrol_moon.jpg (D1) | D2 506197732 / D1 "Patrol the Moon" |
| Mars | /img/theme/destiny/bgs/pgcrs/patrol_mars.jpg (D1), /img/destiny_content/pgcr/free_roam_polaris.jpg (D2 Hellas Basin) | D1 "Patrol Mars" / D2 1233767907 |
| Venus | /img/theme/destiny/bgs/pgcrs/patrol_venus.jpg | D1 "Patrol Venus" |
| Mercury | /img/destiny_content/pgcr/freeroam_mercury.jpg | D2 1073289414 "Landing Zone" |
| Reef | /img/destiny_content/pgcr/free_roam_tangled_shore.jpg; D1 Reef icon /common/destiny_content/icons/fbf4a65d5af487182dc219ee1cada1dd.jpg | D2 1338487764 / D1 destination "The Reef, Asteroid Belt" |
| Io | /img/destiny_content/pgcr/patrol_Io.jpg | D2 4159221189 |
| Europa | /img/destiny_content/pgcr/europa-mission-club.jpg | D2 1813752023 |
| Dreadnaught | /img/theme/destiny/bgs/pgcrs/patrol_the_dreadnaught.jpg | D1 "Patrol the Dreadnaught" |
| Titan | /img/destiny_content/pgcr/patrol_titan.jpg | D2 4166562681 |
| Nessus | /img/destiny_content/pgcr/patrol_nessus.jpg | D2 2999437600 |
| Leviathan | /img/destiny_content/pgcr/raid_gluttony.jpg | D2 287649202 "Leviathan" |
| Neomuna (Neptune) | /img/destiny_content/pgcr/neomuna_explore.jpg | D2 2992386051 |
| Kepler (Kuiper) | /img/destiny_content/pgcr/kepler_freeroam.jpg | D2 4068828792 |
| Pale Heart (if added) | /img/destiny_content/pgcr/tfs_freeroam.jpg | D2 3312889894 |
| Dreaming City / Throne World (if added) | /img/destiny_content/pgcr/free_roam_dreaming_city.jpg, /img/destiny_content/pgcr/throneworld_freeroam.jpg | D2 2856932809 / 359399753 |
| Jupiter, Saturn, Sun, heliopause, edge | no Bungie destination art; keep NASA/procedural or use owner screenshots | |

### 2c. Gallery art

Gallery cards are 16:9 shots of our own game screens. To make them read as Destiny, a Bungie background could
sit behind the UI shot, e.g. Destinillion over the director/Tower art (/img/destiny_content/pgcr/tower.jpg),
Timeline over a D1 key-art banner, Flavour Text over a weapon screenshot already used by Close Up. Close Up's card
already contains a Bungie weapon screenshot.

### 2d. Brand / icons

DCT icons, favicon, ghost.png and the manifest screenshots are the site's own identity; no Destiny original replaces
them. Fix: browserconfig.xml points at tile.png / tile-wide.png which do not exist (use DCT-192/512 or drop the file).

## 3. New games

### 3a. Vault of Glass Oracles practice

| Need | Candidate original | Verified? |
|---|---|---|
| 7 oracle chime tones (one per position: left 1-3, middle, right 1-3) | in-game oracle "song" tones, Vault of Glass oracle encounter; capture from gameplay video or owner upload | not sourced |
| Oracle shatter | in-game oracle destroyed sound | not sourced |
| "Marked for Negation" wipe sound | in-game negation detonation / wipe | not sourced |
| Round clear, encounter clear | encounter-complete sting | not sourced |
| Oracle image | Destinypedia File:Oracle.png (1000x573) https://destiny.wiki.gallery/images/1/17/Oracle.png ; File:Oracles.D2.jpg (600x840) https://destiny.wiki.gallery/images/a/a2/Oracles.D2.jpg ; File:Templar Phase 2- Destroy the Oracles.jpg (500x500) https://destiny.wiki.gallery/images/2/2a/Templar_Phase_2-_Destroy_the_Oracles.jpg | URLs from the Destinypedia API (imageinfo); not downloaded |
| Vault of Glass background | bungie.net /img/destiny_content/pgcr/vault_of_glass.jpg (D2, 200 OK) and /img/theme/destiny/bgs/pgcrs/raid_vault_of_glass.jpg (D1, 200 OK); Destinypedia File:Destiny-VaultOfGlass-Screen.jpg (1280x720) https://destiny.wiki.gallery/images/6/6c/Destiny-VaultOfGlass-Screen.jpg | bungie.net verified |
| Raid icon | bungie.net /common/destiny2_content/icons/bd7a1fc995f87be96698263bc16698e7.png (D2 raid icon on activity 3881495763) | from manifest |

### 3b. Verity (Salvation's Edge, 4th encounter)

| Need | Candidate original | Verified? |
|---|---|---|
| Shape pickup / deposit, statue shape change, success / fail | in-game Verity sounds; capture from gameplay video or owner upload | not sourced |
| 2D shapes (circle, square, triangle) | plain geometric symbols; can be drawn as simple SVG (generic shapes) to match the in-game glyph style | n/a |
| 3D shapes (sphere, cube, pyramid, cylinder, cone, prism) | plain geometric solids; draw as SVG/three.js | n/a |
| Statues | Destinypedia File:Verity.jpg (3840x2160) https://destiny.wiki.gallery/images/a/a7/Verity.jpg (encounter screenshot) | URL from API; not downloaded |
| Salvation's Edge background | bungie.net /img/destiny_content/pgcr/raid_splinter.jpg (D2 activity 2192826039, 200 OK); Destinypedia File:Salvation's Edge.png (1920x1080) https://destiny.wiki.gallery/images/3/36/Salvation%27s_Edge.png ; File:Salvation's Edge Opening Single.jpg (1920x797) | bungie.net verified |

### 3c. Destinillion music

Orbit / director music loop and the jumpship warp: see 2a (not sourced).

## 4. Provenance of lookups made for this inventory

- D2 manifest version 245114.26.10.13.2000-1-bnet.66137, DestinyActivityDefinition (en), fetched with BUNGIE_API_KEY;
  stored in raw/bungie-manifest/ (JSON data only, used for pgcrImage lookups).
- D1 manifest world_sql_content_39adcbfdc2021172e8ccf4720ca76023 (en), stored in raw/bungie-d1/ (SQLite data only).
- Destinypedia MediaWiki API (list=search in File namespace, prop=imageinfo) for the wiki file URLs above.
- No image or audio files were downloaded; bungie.net image URLs were checked with GET for HTTP 200 only.
