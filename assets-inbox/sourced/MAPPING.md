# Destiny Corridors: original Destiny assets, ready to use (2026-12-21)

Folder: /tmp/claude-0/s/883262768916/scratchpad/destiny-assets/final/
- audio/: mono mp3, 44.1 kHz, 128 kbps, trimmed, peaks about -1.5 dBFS (limited at -1 dBFS), short fades
- images/: WebP made from the originals (alpha kept for icons)
- originals/: the untouched downloads, so any file can be re-cut

No file was played by ear. Audio was checked with ffmpeg only (duration, loudness envelope, spectrogram).
Images were checked by eye (contact sheets).

Bungie images can also be hotlinked instead of copied. Use `https://www.bungie.net` + the "Bungie path" below.
The site already does this for Close Up and Flavour Text. If the hide-images spec applies, put them through the same image route.

## 1. Audio

### 1a. Oracles game (Vault of Glass): the 7 oracle tones

Source: the Oracle1-7.mp3 files from f26/AtheonTrainer (MIT), https://github.com/f26/AtheonTrainer.
Its README says they come from a dump of the game's sound files, linked by u/GigaGamer_Gabe on r/raidsecrets (thread nk8sqt "oracle_sound_trainer").
They are uncut, 5.04 s long with the full natural decay. That makes them the cleanest of the three copies found.

Positions follow Egg's Oracle Trainer (https://oracles.cabotmc.dev/, the practice site the owner remembered).
That site's cut/L1..R3.mp3 files and lianaluxe/oracletrainer's cut/1-7.mp3 are 1.5 s cuts of the same recordings.
I matched each one to an AtheonTrainer file by its spectral fingerprint: the same peaks to 0.1 Hz.
All 7 tones use the same gain (+7.2 dB), so their in-game relative loudness is kept.
Each is trimmed to 3.4 s; the tone is down to -60 dB by about 3.0 s, and there is a 0.6 s fade-out.

| Need | Final file | Source file | Same tone on Egg's trainer | Main spectral peak |
|---|---|---|---|---|
| Oracle L1 (left 1) | audio/oracles/oracle-L1.mp3 | AtheonTrainer Oracle2.mp3 | cabotmc cut/L1.mp3 | 152 Hz |
| Oracle L2 | audio/oracles/oracle-L2.mp3 | Oracle4.mp3 | cut/L2.mp3 | 191 Hz |
| Oracle L3 | audio/oracles/oracle-L3.mp3 | Oracle6.mp3 | cut/L3.mp3 | 878 Hz |
| Oracle M (middle) | audio/oracles/oracle-M.mp3 | Oracle1.mp3 | cut/M.mp3 | 524 Hz |
| Oracle R1 | audio/oracles/oracle-R1.mp3 | Oracle3.mp3 | cut/R1.mp3 | 1241 Hz |
| Oracle R2 | audio/oracles/oracle-R2.mp3 | Oracle5.mp3 | cut/R2.mp3 | 202 Hz |
| Oracle R3 | audio/oracles/oracle-R3.mp3 | Oracle7.mp3 | cut/R3.mp3 | 241 Hz |

Direct source URLs:
- https://github.com/f26/AtheonTrainer (files Oracle1.mp3 to Oracle7.mp3)
- https://oracles.cabotmc.dev/cut/L1.mp3 and the others on the same path (the copies are in raw/cabotmc/)

Credit line suggestion: "Oracle tones: Bungie, Destiny 2 (Vault of Glass). Cut via AtheonTrainer (f26) and Egg's Oracle Trainer."

Position caveat: the L/M/R labels are the trainer's, not Bungie's. AtheonTrainer's own page instead uses 6 numbered Atheon-room positions and leaves out Oracle7.

| Need | Final file | Source (page) | What it is |
|---|---|---|---|
| Oracle song reference / demo | audio/oracles/oracle-song-reference.mp3 | https://www.myinstants.com/en/instant/oracle-song-full-87241/ (file https://www.myinstants.com/media/sounds/destiny-oracle-song.mp3, uploader jesse668) | VoG oracle "song": 7 tones played one after another, about 1.45 s apart, 9.9 s in all. A user rip at 44.1 kHz; its ambience is louder than in the AtheonTrainer files. Use it for an intro or "listen" demo, not as the tone set. Confidence: likely |

### 1b. Destinillion

| Need (current stand-in) | Final file | Source (page / direct file) | What it is in the game | Processing | Confidence |
|---|---|---|---|---|---|
| correct.mp3 (0.3 s sonar hit) | audio/destinillion/correct.mp3 | https://www.myinstants.com/en/instant/rare-engram-32318/ ; https://www.myinstants.com/media/sounds/rare-engram.mp3 (uploader throwaway0) | Rare engram drop sound (D2 loot drop) | 0.14-1.80 s, 1.70 s long, +11.6 dB, 0.5 s fade-out | likely. A clean, 48 kHz direct-rip-looking file. It is longer than the 0.3 s stand-in, so check it doesn't overlap the flight sound (`destinillion.js:2167`, `:2428`) |
| finish.mp3 (2.0 s braam) | audio/destinillion/finish.mp3 | https://www.myinstants.com/en/instant/exotic-engram-77857/ ; https://www.myinstants.com/media/sounds/exotic-engram.mp3 (throwaway0) | Exotic engram drop: the rising whine and the big hit (D2) | 0.05-4.0 s, 4.0 s long, +6.6 dB, 1 s fade-out | likely. `FINISH_SOUND_MILLISECONDS` is 1400 (`destinillion.js:120`); the main hit lands at about 0.65 s, so it fits |
| timeout.mp3 (1.75 s power-down) | audio/destinillion/timeout.mp3 | https://www.myinstants.com/en/instant/guardian-down-1-53255/ ; https://www.myinstants.com/media/sounds/guardian-down-1.mp3 (uploader cjlong96) | Ghost voice line "Guardian down" (D2 Ghost) | 0.10-0.92 s, 0.86 s long, +18.4 dB (the source was very quiet), 70 Hz high-pass | likely. Speech-shaped spectrum. Because it was quiet, the noise floor was raised too: listen once |

Alternates (audio/alternates/), the same processing:
- correct-legendary-engram.mp3: legendary engram drop, 2.4 s. https://www.myinstants.com/en/instant/legendary-engram-27983/
- finish-prime-engram.mp3: prime engram drop, 4.6 s. https://www.myinstants.com/en/instant/prime-engram-28783/
- timeout-guardian-down-2.mp3: "Guardian down", take 2, 0.86 s. https://www.myinstants.com/en/instant/guardian-down-2-82540/
- timeout-guardian-down-d1-dinklage.mp3: the D1 Ghost (Peter Dinklage) "Guardian down", 2.1 s. The source is 22 kHz, so it is dull. https://www.myinstants.com/en/instant/guardian-down-dinkle-ghost-16441/
- vog-gorgon-alert.mp3: the D1 VoG Gorgon detection wail ("weooo"), 4.1 s, uploader jesse668. https://www.myinstants.com/en/instant/gorgon-26638/ (file https://www.myinstants.com/media/sounds/gorgon-sound.mp3). It could be the Oracles game's wipe/fail sound until a real negation sound exists. Confidence: guess. It is not the Marked for Negation sound.

## 2. Images

### 2a. Oracles game (Vault of Glass)

| Need | Final file | Source (page) | Bungie path / direct file | What it is |
|---|---|---|---|---|
| VoG background | images/oracles/vog-bg.webp (1280x720), vog-bg-640.webp | D2 manifest DestinyActivityDefinition 3881495763 | /img/destiny_content/pgcr/vault_of_glass.jpg | D2 Vault of Glass activity banner (the Venus jungle entrance) |
| VoG background (D1 option) | images/oracles/vog-bg-d1.webp (1200x480) | D1 manifest Activity 2659248068 | /img/theme/destiny/bgs/pgcrs/raid_vault_of_glass.jpg | D1 Vault of Glass activity banner (the Vault door) |
| Raid badge | images/oracles/vog-badge.webp (200x200, alpha) | D2 PresentationNode 3734352323 | /common/destiny2_content/icons/7dfda29f41a56fe2a6eebc4cb7c27d19.png | Gold VoG triumph seal |
| Small UI glyph | images/oracles/vog-glyph.webp (200x200, alpha) | D2 Record 1888851130 "The Only Oracle for You" | /common/destiny2_content/icons/6d2ba4628f33a6884b5d32d62eac6a32.png | White VoG triangle glyph |
| Oracle icon | images/oracles/oracle-icon-anti-oracle.webp (96x96) | D2 InventoryItem 2725575870 | /common/destiny2_content/icons/2b89ec8078529730461e4c7e8216d228.png | "Anti-Oracle" VoG mod icon (Vex-eye glyph). The closest Bungie icon to an oracle |
| Oracle picture | images/oracles/oracle.webp (600x840) | https://www.destinypedia.com/File:Oracles.D2.jpg | https://destiny.wiki.gallery/images/a/a2/Oracles.D2.jpg | In-game D2 screenshot: a close-up of an Oracle (cyan glow) |
| Oracle picture (alt) | images/oracles/oracle-atheon-red.webp (600x840) | https://www.destinypedia.com/File:Atheon.Oracles.D2.jpg | https://destiny.wiki.gallery/images/d/dd/Atheon.Oracles.D2.jpg | D2 screenshot: an Oracle in Atheon's room (red) |
| Oracle picture (D1 alt) | images/oracles/oracle-glass-throne-d1.webp (600x600) | https://www.destinypedia.com/File:GlassThrone-Oracles-D1.jpg | https://destiny.wiki.gallery/images/5/5c/GlassThrone-Oracles-D1.jpg | D1 screenshot: Oracle in the Glass Throne. Soft, low detail |
| Flavour art | images/oracles/grimoire-vault-of-glass.webp, grimoire-the-templar.webp, grimoire-atheon.webp, grimoire-the-gorgons.webp (560x728) | D1 GrimoireCard 603020 / 603030 / 603070 / 603025 | /common/destiny_content/grimoire/hr_images/603020_48f6873d1f28fe3ff5cd4456cbfa4317.jpg, 603030_f945f79a0a5253701da91dff9db13938.jpg, 603070_55e120551c0b9d5acbe1e7defaf7af29.jpg, 603025_846a8c79e01690b25de299410b17e529.jpg | D1 Grimoire card art |
| Gallery card | images/games/oracles-card-bg.webp (960x540) | as the VoG background | /img/destiny_content/pgcr/vault_of_glass.jpg | VoG banner at gallery-card size |

### 2b. Verity game (Salvation's Edge)

| Need | Final file | Source (page) | Bungie path / direct file | What it is |
|---|---|---|---|---|
| SE background | images/verity/se-bg.webp (1280x720), se-bg-640.webp | D2 Activity 2192826039 | /img/destiny_content/pgcr/raid_splinter.jpg | Salvation's Edge activity banner (fireteam facing the Witness's Monolith) |
| SE key art (larger) | images/verity/se-keyart.webp (1920x1080) | https://www.destinypedia.com/File:Salvation%27s_Edge.png | https://destiny.wiki.gallery/images/3/36/Salvation%27s_Edge.png | The same art at 1080p |
| Raid badge | images/verity/se-badge.webp (200x200, alpha) | D2 PresentationNode 334829503 | /common/destiny2_content/icons/d5b4d5163d7b60a73ef9f98c6e73753a.png | Gold Salvation's Edge triumph seal |
| Small UI glyph | images/verity/se-glyph.webp (200x200, alpha) | D2 Record 1843442132 "Equal Distribution" (a Verity triumph) | /common/destiny2_content/icons/4da15a79ac0497134721eb8ce11004e3.png | White SE sun glyph |
| Statues | images/verity/verity-statues.webp (1920x1080), verity-statues-1280.webp | https://www.destinypedia.com/File:Verity.jpg | https://destiny.wiki.gallery/images/a/a7/Verity.jpg (3840x2160 original) | In-game screenshot of the Verity room with the statues |
| 2D and 3D shapes | images/verity/shapes/*.webp (256x256, alpha) | https://github.com/ChiriVulpes/verity (verity.deepsight.gg) | raw/github/verity/ | FAN ART, not Bungie. 2D: orbicular = circle, quadrate = square, trigon = triangle. 3D: spheric = sphere, cuboid = cube, pyramidic = pyramid, cylindric = cylinder, conoid = cone, trilateral = prism. The 3D ones are red textured renders made to look like the in-game shapes. Bungie has no shape icons (the full D2 manifest was searched). Credit ChiriVulpes if used, or draw the shapes yourself |
| Gallery card | images/games/verity-card-bg.webp (960x540) | as the SE background | /img/destiny_content/pgcr/raid_splinter.jpg | |

### 2c. Destinillion stop banners (images/destinillion/stops/)

Each stop has `<stop>.webp` at full size and `<stop>-640.webp`. All come from Bungie's manifest pgcrImage paths.
These are flat banners for a card or background per stop. They are NOT sphere textures, so the globes keep the NASA maps (see section 3).

| Stop id | File | Bungie path | Record |
|---|---|---|---|
| tower | tower.webp (1280x720) | /img/destiny_content/pgcr/tower.jpg | D2 Activity 3737830648 "Tower" |
| cosmodrome | cosmodrome.webp (1200x480) | /img/theme/destiny/bgs/pgcrs/patrol_cosmo.jpg | D1 "Patrol Cosmodrome" |
| moon | moon.webp | /img/destiny_content/pgcr/patrol_moon.jpg | D2 506197732 |
| venus | venus.webp (1200x480) | /img/theme/destiny/bgs/pgcrs/patrol_venus.jpg | D1 "Patrol Venus" |
| mercury | mercury.webp | /img/destiny_content/pgcr/freeroam_mercury.jpg | D2 1073289414 |
| mars | mars.webp | /img/destiny_content/pgcr/free_roam_polaris.jpg | D2 1233767907 (Hellas Basin) |
| reef | reef.webp | /img/destiny_content/pgcr/free_roam_tangled_shore.jpg | D2 1338487764 (Tangled Shore) |
| io | io.webp | /img/destiny_content/pgcr/patrol_Io.jpg | D2 4159221189 |
| europa | europa.webp | /img/destiny_content/pgcr/europa-mission-club.jpg | D2 1813752023 |
| dreadnaught | dreadnaught.webp (1200x480) | /img/theme/destiny/bgs/pgcrs/patrol_the_dreadnaught.jpg | D1 "Patrol the Dreadnaught" |
| titan | titan.webp | /img/destiny_content/pgcr/patrol_titan.jpg | D2 4166562681 |
| leviathan | leviathan.webp | /img/destiny_content/pgcr/raid_gluttony.jpg | D2 287649202 "Leviathan" raid |
| nessus | nessus.webp | /img/destiny_content/pgcr/patrol_nessus.jpg | D2 2999437600 |
| neomuna | neomuna.webp | /img/destiny_content/pgcr/neomuna_explore.jpg | D2 2992386051 |
| kepler | kepler.webp | /img/destiny_content/pgcr/kepler_freeroam.jpg | D2 4068828792 |
| sun, kuiper, heliopause | none | | Bungie has no destination art for these |

Alternates in stops/alt/:
- earth-edz.webp (/img/destiny_content/pgcr/patrol_edz.jpg)
- moon-d1.webp (/img/theme/destiny/bgs/pgcrs/patrol_moon.jpg)
- mars-d1.webp (/img/theme/destiny/bgs/pgcrs/patrol_mars.jpg)
- reef-d1.webp: D1 Reef destination image, 417x210, an interior of the Vestian Outpost (/common/destiny_content/icons/fbf4a65d5af487182dc219ee1cada1dd.jpg)
- dreaming-city.webp, throne-world.webp, pale-heart.webp

### 2d. Gallery

- Destinillion: images/games/destinillion-card-bg.webp (960x540), the D2 Tower banner (/img/destiny_content/pgcr/tower.jpg). It goes behind or instead of the current text-screen shot.

## 3. Needs with NO original found (keep the current stand-ins)

These are the exact clips the owner could record from their own game.

Recording settings for every clip:
- Music volume 0 (except for the music loop), voice chat off, dialogue on only where noted.
- Record with the game or console capture at 48 kHz.
- Stand still, so footsteps and weapon sounds stay out.

| Need (current file) | Game / where | Exact moment to record |
|---|---|---|
| flight-short.mp3 | D2 Director | From orbit, pick a nearby destination (e.g. EDZ) and launch. Record from the button press through the first jumpship engine surge into the loading tunnel. About 2 s. Music off |
| flight-medium.mp3 | D2 Director / loading | Launch from the Tower to another planet (e.g. Nessus). Record the warp-tunnel burst at the start of the loading screen. About 2-3 s |
| flight-long.mp3 | D2 loading | The same launch: the whole sequence from engine spool through the jump to the warp-tunnel hum. About 4-6 s. Any long trip works (Tower to Neomuna) |
| arrive.mp3 | D2 orbit | The thud and drop out of warp at the end of loading as the ship appears in orbit. About 1 s |
| correct.mp3 (an engram drop is supplied; optional) | D2 UI | The Director "accept" / launch-confirm blip, or a Triumph-complete ping (claim any Triumph in the Triumphs tab) |
| wrong.mp3 | D2 UI | The UI deny buzz: press to equip an item your class can't use, or select a locked Director node. Under 0.5 s |
| tick.mp3 | D2 UI | The cursor-hover tick as the cursor slides over Director nodes or inventory slots. One tick, about 0.05 s |
| tap.mp3 | D2 UI | The menu select click (open a character tab or confirm a menu). About 0.1 s |
| Music loop (new) | D2 orbit, or the soundtrack | Sit in orbit with music on and nothing else for 2-3 min, then cut a clean loop. Or buy the D2 OST (2017) and loop track 12 "View from Orbit" or "The Last City". For D1, the orbit theme or "The Traveler" |
| Oracle shatter | D2 Vault of Glass, Oracles encounter (2nd encounter) | Shoot an oracle once the song ends: the glass-shatter burst. About 1 s. Music off |
| "Marked for Negation" wipe | D2 VoG, Oracles | Let one oracle survive the song: the negation detonation that kills marked players. A plain "Marked for Negation" debuff wipe also works in a team of one. About 2-3 s. The Gorgon wail is in audio/alternates/ until then |
| Round clear / encounter clear | D2 VoG, end of Oracles | The "Objective Complete" swell when the last oracle round ends and the chest spawns. About 3 s |
| Verity sounds | D2 Salvation's Edge, Verity (4th encounter) | Pick up a shape (the solo room or the statue room), drop it on a statue, the statue shape change, the "dissection" success chime, and the fail / wipe. Each under 2 s. This needs a team, or a checkpoint |
| Planet sphere textures | D2 orbit | No Bungie equirectangular maps exist. Keep the NASA maps, or take orbit screenshots of each planet and paint maps from them |
| Sun, Kuiper, heliopause art | none | Keep the shaders |
| Brand (DCT icons, ghost.png, manifest screenshots) | none | The site's own identity, so there is nothing to replace |

## 4. Sources that refused or had nothing (from the source agents and this pass)

- **The Sounds Resource, The Models Resource, The Spriters Resource:** Cloudflare bot check (HTTP 403). Not bypassed.
- **Reddit:** HTTP 403 or a login redirect. That blocks the r/raidsecrets "dump of game sound files" link, which may also hold the shatter and negation sounds.
- **Twitch:** every Oracle, Verity and jumpship clip has a streamer or developer talking over it, so none is usable.
- **archive.org:** no Bungie SFX. Only unofficial OST album uploads (not downloaded).
- **YouTube:** blocked by a bot check. Not attempted.
- **Bungie API:** no audio, no oracle picture, no Verity shape icons.
- **myinstants (searched again here with "destiny", "destiny 2", ghost, transmat, raid, orbit, menu, triumph, loading, theme, music, vex, ship, tower, death):** no jumpship, warp, orbit, transmat, UI or Verity sounds. "Destiny - EPIC WIN!!!" (/media/sounds/the-warmind.mp3, 6.9 s) is a dense musical sting of unknown origin. It is saved in raw/ but not used.

## 5. Two broken references (from the inventory)

- browserconfig.xml points at tile.png and tile-wide.png, which do not exist.
- sounds/destinillion/CREDITS.md describes an alternates/ folder that is not in the repo. Update that CREDITS file when the stand-ins are swapped.
