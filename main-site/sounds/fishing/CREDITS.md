# Fishing sounds

No sound files are shipped yet. The fishing game has 15 named slots; each one
plays `main-site/sounds/fishing/<slot>.mp3` once the file exists and its name
is added to `DELIVERED_SOUNDS` in `js/fishing/fishing-sounds.js` (and to the
service worker precache). Until then the game is quiet and makes no requests.

The clips will be cut from the owner's own YouTube kit
(`assets-inbox/youtube-kit-fishing`). No stand-ins from other games or meme
clips.

Expected files:

| File | Plays when |
|---|---|
| `cast.mp3` | the line is cast |
| `plop.mp3` | the bobber lands on the water |
| `bite.mp3` | a fish bites |
| `hook.mp3` | the fish is hooked |
| `perfect.mp3` | a Perfect Catch (on top of `hook`) |
| `catch-uncommon.mp3` | an Uncommon fish lands |
| `catch-rare.mp3` | a Rare fish lands |
| `catch-legendary.mp3` | a Legendary fish lands |
| `catch-exotic.mp3` | an Exotic fish lands |
| `miss.mp3` | an Empty Hook |
| `land.mp3` | the fish lands on the bank |
| `pickup.mp3` | the fish is picked up |
| `ambience-edz.mp3` | loops at the Outskirts (EDZ) |
| `ambience-nessus.mp3` | loops at the Cistern (Nessus) |
| `ambience-throne.mp3` | loops at the Miasma (Throne World) |
