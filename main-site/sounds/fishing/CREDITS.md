# Fishing sounds

Water, splashes and water sounds adapted from uwuStack by Augy Studios
(rain recording from SoundBible.com).

uwuStack is the owner's own game (MIT licence, (c) 2026 Augy Studios). Every
file in the table comes from its `main-site/sounds/` folder. The rain and the
two thunder files are uwuStack's own MP3s, byte for byte. The laps, the splash
and the knock were made once from its lossless WAVs (ffmpeg, LAME, 192 kb/s,
44.1 kHz, the LAME info frame kept so that the times below hold), the laps with
the fizz between them turned down. `js/fishing/fishing-sounds.js` plays them the way uwuStack's
`js/audio.js` does: the loops are made seamless at runtime (an equal-power
crossfade of the end into the start), the one-shots are cut out of one splash,
and the synthesised stand-ins (splash, drops, water, rain, thunder) are ported
as code, not shipped as files. A stand-in only plays while its recording isn't
there.

| File | Made from (in uwuStack) | Cut | Size | Used for |
|---|---|---|---|---|
| `water-laps.mp3` | `haishui.wav` | 0.50 to 9.50 s, stereo, 192 kb/s. The fizz between two laps is turned down: three broad bands above 2.5 kHz sink by up to 9 dB while each is near its own quietest, and the laps stay as they were. Looped from 0.25 to 8.75 s with a 1.5 s crossfade (uwuStack's own loop) | 9.0 s, 218 KB | The water lapping at every pond, in two layers at different speeds and filters for each pond. Also the waves breaking on the near shore: single laps at 3.66 to 4.95 s, 7.46 to 8.56 s and 5.80 to 7.10 s, taken in turn (`WAVE_CUTS`), and the roar of Explore's waterfalls |
| `rain-full.mp3` | `Rain.mp3` ("rain sound effect", SoundBible.com) | the file itself, 128 kb/s. Looped from 0.1 to 15.8 s with a 2 s crossfade, a touch under uwuStack's level (0.18 against 0.21 for light rain). The recording's deep part swells at about 4.5 to 11 s; the loop has that evened out below some 800 Hz as it is made (`RAIN_EVENING`), so it doesn't rumble up in every round | 15.9 s, 254 KB | The rain, and a second, slower and deeper layer of it in a storm. A little of it is in the roar of Explore's waterfalls |
| `rain-and-thunder.mp3` | `RainAndThunder.mp3` | the file itself, 128 kb/s. Thunder rolls at 2.2 to 7.4 s and 10.3 to 15.2 s | 15.9 s, 255 KB | Thunder takes 2 and 3 |
| `thunder-roll.mp3` | `Thunder.mp3` | the file itself, 128 kb/s. The take is 0.45 to 7.10 s | 7.2 s, 115 KB | Thunder take 1 |
| `water-splash.mp3` | `waterSplash.wav` | from 0.08 s, stereo, 192 kb/s | 1.9 s, 47 KB | Every splash and drop: the lure's tiny crown, the bobber's plips, the bite, the hook, the fish leaving the water, the flops, drips, rain hitting the water nearby (cut times in `SPLASH_CUTS`), and the spray of Explore's waterfalls |
| `bank-knock.mp3` | `SoccerKick.wav` | whole, mono, 192 kb/s, played from 0.04 s, slowed and dulled | 0.65 s, 16 KB | The fish landing on the bank |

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
