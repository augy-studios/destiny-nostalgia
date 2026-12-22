# Destinillion sound credits

Most of these sounds are from Destiny 2 (Bungie). They were cut from videos of the game, and the site owner
picked each one by ear (`assets-inbox/picks/PICKS.md`). Two of the older CC0 sounds are still here: `finish.mp3`,
which the owner chose to keep, and `timeout.mp3`, which has no Destiny sound picked for it yet.

## From Destiny 2

| File | Plays when | Where it was cut from |
|---|---|---|
| correct.mp3, wrong.mp3, tick.mp3, tap.mp3 | an answer fits, an answer doesn't, each of the last seconds, a press | The game's menu sounds, from [Destiny 2 SFX, User Interface and Menu Sounds](https://youtu.be/llJ6Wezt6Kg) (Aegis Mind). |
| arrive.mp3 | the ship reaches a stop | The "objective complete" ping, from the same video. |
| flight-hum.mp3 | under each flight: fades in as the ship sets off and out as it arrives | The hum of a jumpship in orbit, from [1 minute straight of the sounds of a jumpship in Destiny 2](https://youtu.be/hcfXns7iJGE) (MajCorpsie). Hiss turned down, 30 s loop, mono. |
| music-pad.mp3 | quietly under the whole run | An orbit pad from a ten-year Destiny music compilation (track 7, from 22:26), 86 s loop. |
| music-view-from-orbit.mp3 | at the same time as the pad | "View from Orbit", [Destiny 2 Original Soundtrack, track 12](https://youtu.be/Rz9yfvrqNnA) (Bungie), 49 s loop. The end is blended into the start so the join can't be heard. |

The three loops hold 0.25 s of their own end before the loop and of their own start after it
(`LAYERS` in `js/play/destinillion-audio.js` has the times). They live in the service worker's long-lived cache,
so a changed loop needs a new file name.

## CC0 sounds from Freesound

CC0 1.0 (public domain dedication): https://creativecommons.org/publicdomain/zero/1.0/
Credit isn't required, but we give it anyway. Each source page was checked on 2026-12-21.

| Final file | Author | Asset page | Original title | What we changed |
|---|---|---|---|---|
| timeout.mp3 | squidge316; stewdio2003; Jofae; xkeril | https://freesound.org/people/squidge316/sounds/443465/ , https://freesound.org/people/stewdio2003/sounds/238373/ , https://freesound.org/people/Jofae/sounds/408141/ , https://freesound.org/people/xkeril/sounds/701308/ | "sci fi device powers down"; "CP_Power_Down03_mid.aif"; "Cinematic Low Pitch Impact"; "Hit reverb (dark)" | Device power-down used whole (1.52 s). Under it, the motor power-down slowed further (0.85x to 0.5x) into a groan at full level, plus the low impact (low-passed 150 Hz) 12 dB down as the breaker tripping. Light cold room reverb, high-pass 30 Hz, +6 dB around 1 kHz for phone speakers, fades (1.75 s). |
| finish.mp3 | InMotionAudio; Jofae; SoundDesignForYou | https://freesound.org/people/InMotionAudio/sounds/697057/ , https://freesound.org/people/Jofae/sounds/408141/ , https://freesound.org/people/SoundDesignForYou/sounds/697753/ | "DSGNBram_BramDistorted01_InMotionAudio_FREESampleSunday.wav"; "Cinematic Low Pitch Impact"; "METLImpt_Metal Resonant Impact With Long Tail_SDFY_Metal Resonant_02.wav" | Distorted braam (0.05-2.05 s). The low impact (low-passed 180 Hz, 3 dB down) and the resonant metal impact (at full level) both land on the braam's full-power point at 0.33 s. High-pass 45 Hz, +6 dB around 1 kHz for phone speakers, light saturation, 0.7 s fade (2.0 s). |
