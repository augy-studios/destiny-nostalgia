# Fishing sounds

Water, splashes and water sounds adapted from uwuStack by Augy Studios
(rain recording from SoundBible.com).

uwuStack is the owner's own game (MIT licence, (c) 2026 Augy Studios). Every
file here was converted from its `main-site/sounds/` folder with ffmpeg
(LAME MP3, 44.1 kHz, all tags stripped; the LAME info frame is kept for
gapless decoding). Only the rain was changed in level, as noted below. And
`js/fishing/fishing-sounds.js` plays them the way uwuStack's `js/audio.js`
does: the loops are made seamless at runtime (an equal-power crossfade of
the end into the start), the one-shots are cut out of one splash, and the
synthesised stand-ins (splash, drops, water, rain, thunder) are ported as
code, not shipped as files.

| File | Made from (in uwuStack) | Cut | Size | Used for |
|---|---|---|---|---|
| `water-lap.mp3` | `haishui.wav` | 0.50 to 9.50 s, stereo, 64 kb/s. Looped from 0.25 to 8.75 s with a 1.5 s crossfade (uwuStack's `WaterLoop.wav`) | 9.0 s, 73 KB | The water lapping at every pond, in two layers at different speeds and filters for each pond. Also the waves breaking on the near shore: single laps at 3.66 to 4.95 s, 7.46 to 8.56 s and 5.80 to 7.10 s, taken in turn (`WAVE_CUTS`) |
| `rain.mp3` | `Rain.mp3` ("rain sound effect", SoundBible.com) | whole, 64 kb/s, with a 150 Hz highpass (the rumble below it was half the file's energy and the playback chain cuts it anyway) and the swell between about 4.5 and 11 s eased down to the level around it with a slow gain envelope, so the loop no longer surges every 14 s. Looped from 0.1 to 15.8 s with a 2 s crossfade (`RainLoop.wav`) | 15.9 s, 127 KB | The rain loop, light rain and storm |
| `storm.mp3` | `RainAndThunder.mp3` | 1.9 to 15.4 s, 64 kb/s. Thunder rolls at 0.3 to 5.5 s and 8.4 to 13.3 s (`Thunder2.wav`, `Thunder3.wav`); the heavy rain bed between them, 3.7 to 8.3 s, looped with a 1 s crossfade | 13.5 s, 108 KB | Thunder takes 2 and 3, and the storm's heavy rain |
| `thunder-clap.mp3` | `Thunder.mp3` | from 0.30 s, 80 kb/s. The take is 0.15 to 6.80 s (`Thunder1.wav`) | 6.9 s, 69 KB | Thunder take 1 |
| `splash.mp3` | `waterSplash.wav` | from 0.08 s, stereo, 96 kb/s | 1.9 s, 24 KB | Every splash and drop: the lure's tiny crown, the bobber's plips, the bite, the hook, the fish leaving the water, the flops, drips, rain hitting the water nearby (cut times in `SPLASH_CUTS`) |
| `bank-thud.mp3` | `SoccerKick.wav` | whole, mono, 64 kb/s, played from 0.04 s, slowed and dulled | 0.65 s, 5 KB | The fish landing on the bank |

Where the recordings came from before uwuStack isn't written down anywhere in
that repo (it has one squashed commit and no notes on its sounds).
`Rain.mp3`'s own tags name SoundBible.com, which gives each sound a Public
Domain or CC BY 3.0 licence, so it's credited above. `Thunder.mp3` looks like
a converted web video's audio; the rest have no tags. The owner asked for
uwuStack's water sounds to be used here, and both games are his.

`catch-exotic.mp3` is not from uwuStack. It is the Exotic engram drop from
Destiny 2 (Bungie), played when an Exotic fish is caught: 4.0 s, cut from
https://www.myinstants.com/en/instant/exotic-engram-77857/ (see
`assets-inbox/sourced/MAPPING.md`).

The cast's whoosh and reel ticks, the bite's gulp and the swamp bubbles are
synthesised in code (no file).

## Slots still waiting for clips

`js/fishing/fishing-sounds.js` also keeps 15 named slots (`SOUND_SLOTS`) for
sounds that aren't water, such as the catch fanfares (`catch-uncommon.mp3`
to `catch-legendary.mp3`) and `perfect.mp3`. A slot plays
`main-site/sounds/fishing/<slot>.mp3` once that file exists and its name is
added to `DELIVERED_SOUNDS` (and to the service worker's `JOURNEY_FILES`). Those
clips will come from the owner's own kit (`assets-inbox/youtube-kit-fishing`).
A delivered slot clip plays in place of the built-in water sound for that
moment.

## Offline

These files sit in the service worker's long-lived cache (`JOURNEY_FILES` in
`sw.js`), kept once Fishing has been opened, not in the precache every
visitor downloads. That cache outlives site updates, so a file here must get
a new name whenever its sound changes.
