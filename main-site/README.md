# Destiny Corridors Trivia, the site

The Vercel project for [corridors.uwuapps.org](https://corridors.uwuapps.org):
a vanilla JS PWA (ES modules, no bundler, no build step) and its serverless
API in `api/`. Set **Root Directory** to `main-site` in Vercel.

A non-commercial fan project. Not affiliated with or endorsed by Bungie.

## Layout

| Path | What it is |
| --- | --- |
| `index.html` | The one page. `js/app.js` shows the view the path names: `/`, `/infobase`, `/infobase/<table>/<slug>`, `/boards`, `/party`, `/account`, `/patch-notes`. |
| `js/router.js` | Paths without a `#`: history, back and forward, in-site links, and old `#view` links moved to paths. |
| `css/theme.css` | The UwU Apps theme, copied from `docs/uwuapps-theme.md` section 1. Edit the spec, then copy it again; do not edit this by hand. |
| `css/style.css` | The Destiny-style layer over the theme: retuned surface tokens (flat graphite panels, square corners), the Inter font, rarity colours (`[data-tier]` sets `--tier`), the top bar, the edge tray and the shared components. `home.css`, `engine.css`, `party.css`, `account.css`, `infobase.css`, `games.css` and `play.css` style their own views, and `oracles.css`, `verity.css`, `crypt-security.css` and `soundtrack.css` style those games' play screens (`soundtrack-admin.css` is loaded only by the upload page). |
| `css/wide-games.css` | The raid and dungeon games from 1100 px up: the page uses the whole width, the 3D view fills the height of the window (`--around` is what stands over and under it) and the panel stands beside it (`--beside`). Smaller screens keep the layout of each game's own file |
| `fonts/` | Inter (variable, Latin and Latin Extended), self-hosted under the SIL Open Font Licence in `fonts/OFL.txt`. |
| `js/theme.js` | Brand swatch, light or dark, and time based mode (light 09:00 to 18:00). A copy of its pre-paint part sits inline in `index.html`. |
| `js/tray.js`, `js/update-bar.js`, `js/settings.js` | Edge tray, update bar and settings, after the specs in `docs/`. |
| `js/infobase-perks.js` | Exotic perks and catalysts on weapon and armour pages: reads `details.perks` and `details.catalysts` (shape in `scripts/README.md`; a saved copy without them shows nothing extra), draws the blocks, and gives the names both searches find them by. |
| `js/search-suggest.js` | The top bar search box's drop-down suggestions (see Search suggestions below). |
| `js/smooth-caret.js` | Makes the text cursor slide along as somebody types, in every text box. It draws its own cursor as the focused box's background picture. Boxes must not be `type="email"` or `type="number"` (use `type="text"` with an `inputmode`), because those never say where their cursor is. Devices that ask for reduced motion keep the browser's own cursor. |
| `js/infobase.js` | The info base view. Keeps the last copy in IndexedDB so it reads offline. Its Bungie data tab reads the synced manifest a page at a time from the server, so that tab needs a connection. |
| `js/account.js` | Sign in, register, your questions, the admin queues and, for admins, the Soundtrack upload tab. |
| `js/patch-notes.js`, `patch-notes.json`, `css/patch-notes.css` | The Patch notes page, opened by the link under Settings in the edge tray and by "What's new" in the update bar. When a newer version is ready, its changes stand at the top with a Reload button. `sw.js` fetches the JSON from the network first, because whoever sees the update bar still runs the old version. `/patch-notes#v150` goes to that version, or to the nearest older one shown. |
| `js/party.js`, `js/engine/p2p.js`, `js/qr.js` | Multiplayer lobby over PeerJS, with join codes, links and QR. `/party?game=<id>` opens it with that game picked (every "Play together" link on a game does). Guests try a direct STUN route first and, when it cannot open, once more through a Cloudflare TURN relay (`docs/CFTURN-p2p-spec.md`). |
| `js/games.js` | The game gallery (`/games`): a card per game in the registry. `/games/<id>` opens that game's page. |
| `js/play/` | A game's page: `host.js` shows how to play, the start panel, the game and the score; `<id>.js` is each game's own play screen; `party-play.js` plays a game in the party view, with the party's standings. `name-combo.js` is a reusable name box with suggestions (an ARIA combobox), used by Destinillion and Soundtrack. |
| `js/leaderboard.js` | The leaderboards view. |
| `js/engine/` | The game engine: seeds, sessions, scoring rules, logs, replays, share links, the start panel. |
| `js/games/index.js` | The game registry: Flavour Text [Weapons] (`js/games/flavour-text.js`), Flavour Text [Armour] (`js/games/flavour-text-armour.js`), Soundtrack (`js/games/soundtrack.js`), Close Up (`js/games/close-up.js`), Timeline (`js/games/timeline.js`) and Destinillion (`js/games/destinillion.js`, with its prompt catalogue in `destinillion-prompts.js` and name matching in `destinillion-names.js`), Oracles (`js/games/oracles.js`), Verity (`js/games/verity.js` and its helpers) and the raid and dungeon games, each with its helpers: Macrocosm (`js/games/macrocosm.js`), The Vault (`js/games/the-vault.js`), Crypt Security (`js/games/crypt-security.js`), Solve the Riddle (`js/games/solve-the-riddle.js`), Hexahedron (`js/games/hexahedron.js`), Shuro Chi (`js/games/shuro-chi.js`), Warpriest (`js/games/warpriest.js`), Iatros [Epic] (`js/games/iatros.js`), Reestablish Power (`js/games/reestablish-power.js`). `js/games/flavour-core.js` holds what both Flavour Text games share, and `js/games/weapons.js` what the games read from the weapons and armour tables. |
| `api/` | Vercel functions. `api/_lib/` holds the shared helpers: among them `daily.js` (the 17:00 UTC day, shared by the weekly reset and the daily games), `turn-checkpoint.js` (server-timed turns) and `destinillion.js` (Destinillion's rows, daily sets and counts). |
| `js/full-screen.js` | The full screen button of Fishing and Explore. The page itself goes into full screen and the stage is stretched over it (end of `css/fishing.css`), so dialogs and messages still show. Where the browser has no full screen for a page (iPhones), the stage fills the browser window instead. |
| `js/sound.js`, `js/sound-toggle.js`, `js/offline-warm.js` | Game sound: `sound.js` plays recorded files from the folder and with the levels a game gives it (`sounds/destinillion/`, `sounds/oracles/`, `sounds/verity/`, `sounds/solve-the-riddle/`, `sounds/fishing/`; nothing is synthesised; off until switched on); `sound-toggle.js` is the switch and volume control a play screen adds with `createSoundToggle()`; `offline-warm.js` asks the service worker to keep the 3D scene's files. |
| `js/games/destinillion-route.js` | The Destinillion route (the stops, their distances) shared by the server and the browser. |
| `js/play/destinillion-loading.js`, `js/play/destinillion-hangar.js`, `js/play/destinillion-trouble.js` | Destinillion's loading screen, the keeping of one 3D view from game to game, and the notes about crashes and slow runs that make the next game lighter. |
| `js/play/destinillion-journey.js`, `js/play/destinillion-bodies.js`, `js/play/space/` | Destinillion's 3D journey scene (Three.js): the ship's flights between stops, the list of worlds, and in `space/` each world, the sky, the ship and the shaders they share. The colour mood of Destiny that lies over the real worlds is set in `space/destiny-grades.js`; its `DESTINY_TINT` turns it down everywhere at once. Falls back to a still view with no WebGL. |
| `vendor/three/` | Three.js (MIT licence, `vendor/three/LICENSE`), vendored; loaded only when a game with a 3D scene starts (Destinillion, Oracles, Verity, The Vault, Fishing or Explore). |
| `images/destinillion/space/`, `sounds/destinillion/` | Destinillion's scene textures and sound effects. Each folder has a `CREDITS.md` with every source and licence. |
| `images/oracles/`, `sounds/oracles/`, `images/verity/`, `sounds/verity/` | The Oracles and Verity backdrops, shapes, Ghost shell and helmet icons, and sounds. `sounds/oracles/`, `images/verity/` and `sounds/verity/` each have a `CREDITS.md` saying where every file came from. |
| `js/games/soundtrack-catalogue.js`, `js/games/soundtrack-tracks.js`, `js/games/soundtrack-clips.js` | Soundtrack's data: the composers and releases (every page), the full track list (the server and the upload page only), and how a 5 second clip is named and which moments are worth playing. |
| `js/play/soundtrack-audio.js` | Fetches Soundtrack's clips, and runs the small "hear it" buttons in replays and score tables. |
| `js/soundtrack/` | The admin's upload page: `mp3.js` reads an MP3's tags, frames and loudness in the browser, `match.js` works out which track a file is, `upload-view.js` is the page, `library-view.js` is the info base's Soundtracks page (a seek bar for each song, the next one follows by itself, 30 second previews for everyone, whole songs for a signed-in admin), `album-links.js` says where each album is on Spotify, YouTube Music and Amazon. Loaded only when an admin opens the tab. |
| `images/soundtrack/` | The soundtracks' cover art, shown once a track is locked in. Sources are in its `CREDITS.md`. |
| `js/fishing/`, `css/fishing.css`, `css/fishing-scene.css`, `images/fishing/`, `sounds/fishing/` | Fishing (`/games/fishing`), a casual screen that `js/games.js` opens (it is not in the game registry, so it has no score or board; the party lobby lists it by itself). `screen.js` mounts it and owns the session, journal and sounds; `pond-view.js` is the pond HUD and `journal-view.js` the journal; `trip.js` counts what was caught on the trip going on now and packs it into a short code; sharing it keeps that code behind a short link (`/s/<id>`, `/api/score/save`), and the long link that holds the whole code (`/games/fishing/trip/<code>`) is used with no connection, and `trip-view.js` shows and shares it; `weather.js` plans the rain, storms and wind (the wind slants the rain and carries the cast line sideways, and bad weather makes the waves in `scene-shore.js` taller and quicker); `session.js` is the fishing state machine, with `rules.js`, `activity.js` (the three ponds with increased activity, which move on at each 17:00 UTC reset), `focus-meter.js`, `fish-data.js` and `journal.js` as pure helpers (tested by `scripts/test-fishing.mjs`); `screenshot.js` saves a picture of the pond from the camera button or the P key (drawn again at up to 4K by `scene.js`, with a band that names the player and the pond); `scene.js`, `scene-ponds.js`, `scene-gear.js`, `fish-models.js` and `fish-thumbnails.js` draw the 3D ponds and fish with the vendored Three.js (a still view without WebGL). The fish are the 32 from Destiny 2 and 101 of our own (`OWN_FISH` in `fish-data.js`), each a real fish crossed with a Destiny 2 weapon, with that weapon's rarity (`ownFishRarity`); how hard the real fish is to catch only decides how often it bites among ours of the same rarity (`biteWeights` in `rules.js`); the bodies and colours of ours are in `js/fishing/species/` (see `index.js` there). New fish only go at the end of the list, because shared trips count on the order. The journal shows ours under their own heading, and Destiny 2's badges only count Destiny 2's fish. `fishing-music.js` plays the place's own music at a pond (see "Game sound"). Of the game's own three ponds, the Outskirts is built in `scene-ponds.js`, with its far shore in `ponds/edz-church.js`, `edz-town.js` and `edz-backdrop.js` (Trostland's church, its houses, and the hill, pylons and Shard behind them, all modelled in code; its `cameraPitch` looks up a little more so the church fits); the Cistern (`nessus`) and the Miasma (`throne-world`), which share the plank raft, floats and streamers of `ponds/fishing-set.js`, and the ponds set in other real Destiny 2 places have two files each in `js/fishing/ponds/`: `<id>-look.js` (sky, water, colour grade and sound as plain numbers) and `<id>.js` (the scenery), listed in `looks.js` and `builders.js` and sharing the helpers in `scene-parts.js`. The Sinking Docks, the Boundless Horizon, Selina Morass, the Forgotten Shore, the Sanctified Mind, Valley, Eternity, Midtown, the Simulant Past, the Sunken Lair, the Farm, the Mothyards, the Gardens of Esila, the Landing and the Dark Forest paint their far scenery on canvases laid out like a picture of the real place (`scene-paintings.js`, with the painting in each one's `<id>-parts.js`, `sanctified-mind-cliffs.js`, `midtown-city.js` and `midtown-canal.js`, the Simulant Past's `-sky.js`, `-vex.js`, `-trees.js` and `-land.js`, the Sunken Lair's `-cave.js`, `-sphere.js`, `-camp.js` and `-things.js`, the Farm's `-sky.js`, whose `-jetty.js` and `-shore.js` are solid, the Mothyards' `-far.js`, whose `-planes.js` and `-shore.js` are solid, the Gardens of Esila's `-sky.js`, `-saucer.js`, `-dome.js` and `-rocks.js`, with the trees and vines of `-plants.js`, whose `-shore.js` is solid, with its plants, paving and stone painted in `-cards.js`, the Landing's `-sky.js`, `-terraces.js`, `-house.js` and `-pillars.js`, whose `-statue.js`, `-garden.js` and `-bank.js` are solid, or the Dark Forest's `-sky.js` and `-wood.js`, whose `-islet.js` and `-bank.js` are solid; `scene-mirror.js` paints the same pictures upside down for the still water of the last nine, and `scene-meadow.js` makes the ground and the grass on the banks of the Simulant Past, the Sunken Lair, the Farm, the Landing and the Dark Forest, and the grass of the Mothyards and the Gardens of Esila; `scene-rock-paint.js` paints rock, moss and roots for these ponds, `scene-cave.js` paints a cave's layered rock and the rain through a hole in its roof, and `scene-banks.js` shapes their stones, ground and plants). Pouka Pond (`neomuna-pouka-pond`) is a room, so it has no weather (`isIndoors` in `fish-data.js`): its walls and ceiling are painted (`-room.js`), the rest is solid (`-rim.js`, `-plants.js`, `-leaves.js`, `-poukas.js`, piled up by `-shapes.js`), `-water.js` has its own water and `-waterfall.js` what falls into it, and the carp in `-fish.js` are only for show: nobody catches them. Three poukas fly rounds over the water, and now and then, by chance, one comes and hovers in front of the players for half a minute (`pouka-visits.js`, worked out from the time, so everybody sees it at once); while it is there rarer fish bite as often as they do in a thunderstorm (`POUKA_SHIFT` in `rules.js`). To add one, add those files, a row at the end of `PONDS` in `fish-data.js` (shared trips count on the order) and its id to its fish (6 to 11 of each rarity, some of each from Destiny 2; one of our own of each rarity that lives nowhere else; the Kheprian Axehead at every pond; and at most 70% of its fish shared with any one other pond), a picture in `images/fishing/` with its line in `CREDITS.md` and its focus point in `css/fishing.css`, its still-view colours in `css/fishing-scene.css`, and all of its files to `sw.js`. At the Cistern, the Well of Infinitude and the Sanctified Mind the weather is Vex (`hasVexWeather`): the rain is dripping milk (`setVexWeather` in `scene-weather.js`) and a storm is electric arcs between the machines (`scene-sparks.js`), with no bolt from the sky. The Well is underground too (`isUnderground`), so its words say "roof". The Sunken Lair is underground with ordinary weather: `setRoof` in `scene-weather.js` lets only a few drops through and hides the bolt, the pond shows the rain and the flash outside itself, and the words say that the weather is outside. Vex milk is radiolarian fluid, so `scene-water.js` gives the ponds of it with machines in them white electric arcs (`arcAmount` in `WATER_LOOKS`) that also spark from splashes. `scene-wall.js` is for ponds that stop at a straight drop (a dock, a quay, a kerb or a raft; `wall` in the pond's water look, and `ponds/raft-edge.js` for the two rafts): in rain and storms a wave rolls up to it, hits it and partly goes back, and `scene-wall-splash.js` throws up the water that falls over the edge, back into the pond and, for the biggest, on the player's view. `scene-post.js` is the post-processing (bloom, sun shafts, sharpening, a colour grade per pond in `POST_LOOKS`, vignette and dithering): the frame is drawn off screen in half floats and tone-mapped at the end, on the medium and high tiers only; the low tier, and a browser that can't, draw straight to the screen. `scene-shore.js` is the one description of the shore that the ground, the water and the rain share: the beach and the small waves that run up it (each one that breaks in front of you is heard, through the `wave-breaks` water event). The rain is uwuStack's own recording, a touch under its level there, with the swell in its deep part evened out so that the loop doesn't rumble up in every round; the water is made from uwuStack's lossless recording with the fizz between the laps turned down (`fishing-sounds.js`; Explore plays both too). Nothing lifts their top end, and a storm adds a slower, deeper layer of the same rain. Even noise is heard as hiss, so noise made in code is kept low and dull (the rumble and the body of Explore's falls, and its wind) or stands in for a file that can't load. Sound slots in `fishing-sounds.js` stay silent until the clips in `sounds/fishing/` are added (see its `CREDITS.md`). Players at the same pond see each other's rods, lines and bobbers live (`live-pond.js`, `scene-anglers.js`), up to 5 others, with no characters. The pond picker, the pond menu and the party lobby let the player choose between everyone at the pond and only their party (`options.js`); with the second, nothing is sent to anybody outside the party. Being in another tab or window keeps a player at the pond with their line out. What they do is broadcast through Supabase Realtime from the browser with the project's public key: a random id made for that visit, a place on the shore, and cast, bite, hook and catch messages. The feed at the side says who has just come ("Ana is nearby.") and what they catch, with their leaderboard name if they set one (checked on arrival with `js/display-names.js`), else "Another Guardian". Nothing is stored, and nothing is sent while nobody else is there. `pond-headcount.js` counts everybody at each pond for the picker ("3 Guardians fishing at this location"), whichever way they fish: while somebody fishes, one Realtime presence channel holds a random id and the pond, nothing else, and the service forgets it when they go. The same number brings rarer fish (`CROWD_SHIFT` in `rules.js`): each person besides the player, up to five, adds to the odds, so four at a pond are worth about a thunderstorm, on top of any weather. Bots don't count. The weather is the same for everybody at a pond at the same moment: `weather.js` works it out from the pond and the time alone, and `shared-clock.js` gets the time from `/api/now` for devices whose clock is wrong. The ponds with increased activity get more rain and storms (`BUSY_WEATHER_CHANGES`). For parties see "Fishing in a party". |
| `js/explore/`, `css/explore.css`, `images/explore/` | Explore (`/games/explore`), a casual screen like Fishing: everybody is a small glowing orb that flies wherever it likes round places from Destiny, alone, with whoever is there, or with a party. No score, no board, and nothing kept but the options on the device. `places.js` is the list of maps as plain data, and `limits.js` has the numbers that more than one file uses. See "Exploring". |
| `sw.js` | The service worker. |

## Environment variables

Listed in `.env.example`. Set them in Vercel, Project Settings, Environment
Variables:

- `SUPABASE_URL`: the Supabase Project URL.
- `SUPABASE_SERVICE_KEY`: the service_role key. Only the functions use it;
  it never reaches a browser.
- `IMAGE_TOKEN_KEY`: a secret of 32 or more characters that seals picture
  tokens (see "Hidden picture addresses") and Soundtrack's clip tokens. Make one with a password
  manager. If it is not set, the tokens are made from `SUPABASE_SERVICE_KEY`
  (and the server logs a warning once), so nothing breaks, but a separate key
  is cleaner. Changing it changes every token: saved copies of the info base
  reload by themselves, pictures kept at the edge are fetched once more, and
  stored games and replays are not affected (they keep raw paths).
- `CF_TURN_KEY_ID`, `CF_TURN_API_TOKEN`: the Cloudflare Realtime TURN key
  (Cloudflare dashboard, Realtime, TURN Server). Without them `/api/turn`
  answers 503 and the party lobby stays STUN only.
- `TURN_ALLOWED_ORIGINS` (optional): extra origins, comma separated, that may
  call `/api/turn` besides this site.
- `TURN_DISABLED` (optional): any value switches the relay off, after a
  redeploy. Faster still: delete the TURN key in Cloudflare.

`/api/turn` is also rate limited by a Vercel Firewall rule: Request Path
equals `/api/turn`, Rate Limit by IP, 30 requests per 60 seconds, Deny.

All tables start with `destinycorridors_` and have row level security on with
no policies, so only the service key can read or write them. The schema is in
`../migrations/`.

## API

| Route | Method | What it does |
| --- | --- | --- |
| `/api/infobase?bundle=1` | GET | Every info base table at once, with an ETag, except weapons and armour. `?table=<name>` for one; `?manifest=<definition>&game=d1\|d2&q=` searches the synced Bungie manifest. |
| `/api/infobase?bungie=<kind>\|all&game=all\|d1\|d2&q=&page=<n>&size=10\|25\|50\|100` | GET | Bungie data: one page of the synced manifest, searched by name and text, with the `total`. Kinds: lore (D2 lore and D1 Grimoire cards), items (every item; `&category=<type group>` narrows them), activities, destinations, places, vendors (real vendors and kiosks), bundles (packs a vendor sells), factions, species, classes, elements. `&counts=1` instead gives the count per kind and the last sync time, `&counts=types` the items per type group; `&game=d1\|d2&hash=<n>` gives one entry in full: what it points at, what a vendor or bundle offers, the screens inside a vendor, where an item is offered, the items that carry a lore entry, and the curated rows that link to it. Pictures are picture tokens (opaque text), shown through `/api/image`, never Bungie addresses. Weapons rows also carry `aims`, where Close Up zooms in. |
| `/api/infobase?table=weapons\|armor&page=<n>` | GET | Weapons and armour, 500 rows a page (`more` says if another follows). `&version=1` instead gives a version that changes with each sync; the browser refetches all pages when it does and keeps them in IndexedDB. `&names=1` gives every name and nothing else (Close Up's guess suggestions). |
| `/api/image` | GET | A picture's bytes, never its address. `?id=<question id>` is an uploaded question picture (signed in with `Authorization: Bearer`: its owner and admins may fetch an unapproved one; anyone may fetch an approved one; otherwise 404; a bad session is 401). `?token=<picture token>` is a Bungie or wiki picture, fetched on the server and kept at the edge for a year. Any other method is 405. See "Hidden picture addresses". |
| `/api/clip` | GET | `?token=<clip token>`: about 5 seconds of a soundtrack as `audio/mpeg`, kept at the edge and in the browser for a year. The token comes with a game and names one moment of one track, so a page can only play what a game handed it. 404 for any other token or a track that is gone, 502 (not cached) when storage fails. See "Soundtrack". |
| `/api/soundtrack` | GET | The info base's Soundtracks page: `{ releases, tracks }`, every track on the list with its composers, where it plays, and its length and version when it is uploaded. Kept at the edge for a minute. |
| `/api/clip?preview=` | GET | `?preview=<track id>&version=<version>`: the liveliest 30 seconds of an uploaded track, for everyone. |
| `/api/clip?jukebox=1` | GET | The liveliest 20 seconds of "Hope for the Future", for the jukebox of the Destiny 1 Tower in Explore. 404 while it isn't uploaded. |
| `/api/orbit-music` | GET | The background music of Destinillion, Fishing and Explore. Without a query: `{ tracks: [{ id, version, parts, gain }] }`, the uploaded tracks on the orbit list (`ORBIT_TRACKS` in `api/_lib/orbit-music.js`). `?place=<slug>` is the same for the tracks heard in a place that has a pond or a map in Explore (`black-garden`; `js/games/soundtrack-places.js`), 404 for any other place. Tracks that are only probably heard there (`isSure: false`) are given when no sure one is uploaded. A raid (`garden-of-salvation`) or a social space (`farm`) with nothing uploaded gives its destination's. `?track=&version=&part=` is one part (3 MB at most) of that track's MP3, kept at the edge and in the browser for a year. 404 for any track that isn't on one of those lists. These are the only tracks anyone can get whole. |
| `/api/questions` | GET | Approved questions, `?category= ?game= ?limit= ?offset=`. A question with a picture has `has_image` and `image_version`; the picture itself comes from `/api/image?id=`. |
| `/api/questions/mine` | GET POST PATCH DELETE | Your own questions. Admin questions go live at once; everyone else's wait for review. |
| `/api/questions/upload` | POST | `{ content_type, data }`: uploads a screenshot (png, jpeg or webp, up to 3 MB, `data` is base64) through the server and answers `{ upload: "<handle>" }`. The question form sends the handle as `image` when it saves the question (`"keep"` keeps the current picture in an edit, `null` removes it). The browser never talks to storage. |
| `/api/auth/register` | POST | Creates an account that waits for an admin. |
| `/api/auth/login` | POST | Signs in an approved account. `remember` gives 30 days, otherwise 12 hours. |
| `/api/auth/logout`, `/api/auth/me`, `/api/auth/password` | POST, GET, POST | Session basics. |
| `/api/admin/users` | GET PATCH DELETE | Admin: approve, revoke, make or remove admin, delete. |
| `/api/admin/questions` | GET PATCH DELETE | Admin: the review queue. |
| `/api/admin/soundtrack` | GET POST DELETE | Admin: the soundtrack uploads. GET lists them. POST `{ action: "sign", track_id }` gives an address the browser PUTs the MP3 to (straight into the private bucket, because a whole track is too big for a function), then `{ action: "save", ... }` checks the stored file and puts the track in the game. GET `?listen=<track_id>` gives an address that plays the whole track for an hour. `{ action: "set-in-game", track_id, is_in_game }` is the tick next to the bin: a new track starts unticked. An unticked track stays uploaded and still plays as background music, but new Soundtrack games don't ask about it (migration 018; without it there are no ticks). DELETE `?track_id=` takes it out. 503 `not_ready` until migration 016 has been run. |
| `/api/game/start` | POST | The start ticket for a game: the seed, the context the browser may see, the start time, and `ranked`. A daily game started with no seed gets the day's set and `day`; a second ranked daily start the same day (this browser already shown a prompt, or this address already had its ranked run) is refused with 409 `played_today` (and `next_reset`). The day is the one the stored row's start time falls in. An unranked game (Destinillion Unlimited) is never ranked. A game with an `issuedContext` hook (Destinillion Unlimited) started with no seed plays a set the server picks for that run from a seed it keeps back until the finish, and gets the redacted context. |
| `/api/game/context` | GET | `?game=<id>&seed=<seed>`: a game's context (its questions) for a seed, with no ticket and nothing stored. The party host fetches it and hands it to every player. A daily seed answers only once its day has ended (403 `daily_locked` before). Rate limited. |
| `/api/game/finish` | POST | Replays the log, checks it and stores the score the server works out. A game with server-timed turns must carry on from the turn endpoint's checkpoint (409 `turns_unchecked`), and an answer after the time limit is refused (409 `too_slow`). A turn the server locked late must have had no move but that lock (409 `too_slow`). A server-timed game is judged up to its last server-timed lock, not to when the finish arrived, so a finish sent again after a reload or a phone waking still counts. A ranked daily run must have every lock in before its day ended (409 `day_over`) and be the browser's only played row that day (409 `played_today`). An online Destinillion Unlimited run whose set the server picked also gets `seed` (the seed that set was built from) and `counting`: `counted`, or why not (`late`, `unchecked`, `unavailable`). |
| `/api/destinillion/turn` | POST | `{ game_id, client_key, log }`: Destinillion's Daily, and an online Unlimited run whose set the server picked, hand out their prompts here, one at a time, and reveal each answer's rarity once it is locked. Times each Daily prompt on the server's clock: an open reply carries `seconds` and `milliseconds` (the time left) and `isLate`; once 25 s plus 5 s slack have passed, a lock with no answer is still taken (the prompt scores 0, "Time ran out", and the run goes on) but an answer is refused (409 `too_slow`). Unlimited's are timed but never refused (the player may have chosen more time), and only count toward the percentages when in time. Each write is a compare and swap on the stored checkpoint (a racing call gets 409 `bad_turn`). After the reset nothing new is handed out or locked (409 `day_over`); the first prompt goes to one ranked run per browser and per address a day (409 `played_today`). Sends only the prompt or the reveal, never the set. |
| `/api/destinillion/stats` | POST | `{ game_id, client_key }`: for this browser's own finished, ranked Daily run only (the Daily game, not a pasted seed, same rules version, its context names a day), how many counted runs have given each of its answers so far, per prompt. The prompts and your answers are worked out from the stored game (its finished log replayed), never from the request (an `answers` list from older pages is ignored). Another browser's game is 404, an unfinished one 409 `unfinished`; Unlimited, practice and past-day sets, older rules versions and no migration 007 get `{ prompts: [] }` (their sets reach the browser whole, so live counts would give a template's rarity table away). Aggregates only. The score page calls it only for ranked Daily runs. |
| `/api/leaderboard` | GET | `?game=<id>&board=best\|total`, top 100. `&board=daily&day=YYYY-MM-DD` (today or one of the 30 days before; default today) is a daily game's board for one day: each name's first run that day. |
| `/api/leaderboard/name` | POST | Checks a display name. |
| `/api/leaderboard/submit` | POST | Puts a verified, ranked game on the board. A daily game takes one entry per name per day (409 `already_today`). |
| `/api/replay/save` | POST | Keeps a replay behind a short link, `/?r=<id>`. Today's daily set cannot be shared before the reset (403 `daily_locked`), judged by the seed, not the context sent; an earlier day's daily seed is kept with that day's stored set. |
| `/api/replay` | GET | `?id=` gets a kept replay. Its context holds picture tokens, even though the stored replay keeps raw paths. |
| `/api/score/save` | POST | Keeps a score page behind a short link, `/s/<id>`, for "Share my score". The server works the page out itself (a ticketed run is re-read from its stored game; a run with no ticket is re-judged from its seed, context and packed log) and never trusts a total from the browser. The same finished game gives the same id. A Destinillion Daily's prompts and answers are kept apart and held back until the 17:00 UTC reset (the distance, tiers and route show at once). `{ trip: <code> }` keeps a fishing trip's code the same way. Nothing about who played is kept. |
| `/api/score/picture?id=<id>` or `?trip=<code>` | GET | The picture a shared score or fishing trip shows in chats and social posts: a 1200x630 PNG drawn for that one game, with its score, its time and a chart of its own (`api/_lib/score-cards.js` says what each game puts on it, `api/_lib/score-picture.js` draws it). It never names an answer, and a Destinillion Daily's shows only what its flight log shows everyone. Drawn with `@resvg/resvg-js` and the fonts in `fonts/share`; if it can't be drawn, it redirects to the game's usual picture. Raise `SCORE_PICTURE_VERSION` in `api/page.js` when the look changes. A new game needs a card in `score-cards.js`. |
| `/api/score` | GET | `?id=` gets a kept score page. For today's Daily the reply carries no prompts or answers until the reset (the server decides, on its own clock). Link previews for `/s/<id>` come from `/api/page`. |
| `/api/now` | GET | The site's clock, `{ now }` in milliseconds since 1970. Fishing uses it so everybody sees the same weather at once. |
| `/api/turn` | POST | Short-lived Cloudflare TURN credentials for the party lobby's relay fallback. Same site only, rate limited; 503 when switched off or not set up. |

Signed-in routes take `Authorization: Bearer <token>`. Only a hash of the
token is stored. Sign in, register and the game routes are rate limited.

`vercel.json` adds `js/engine/` and `js/games/` to the game, replay, score
link and Destinillion functions with `includeFiles`, because the server runs
the same rules code as the browser.

### Link previews

Chat apps and social sites read a link's title, description and picture
without running any script. So `vercel.json` sends `/infobase/<table>/<slug>`,
`/infobase/bungie/<kind>/<entry>` and `/games/<id>` to `api/page.js`, which
returns `index.html` with its `<title>`, description, `og:` and `twitter:` tags
set for that page:

- The title is the row's name, then "| Destiny Corridors Trivia".
- The description is the row's summary. Weapons and armour get their tier and
  type first (for example "Exotic Warlock Chest Armor").
- The picture is the Bungie screenshot, shown as a large card. With no
  screenshot it falls back to the site's own `DCT-main-v2.png`. Its address is
  `https://corridors.uwuapps.org/api/image?token=<token>`, never a Bungie
  address. This is the one picture address that stays public in the page
  source, on purpose: crawlers cannot run script, so they could not fetch a
  picture the way the page does.
- Games use their title, blurb and gallery art.

A row that cannot be found, or a database error, gives the site's usual tags,
so the page always loads. `index.html` is added to the function with
`includeFiles`. Keep the tags in `index.html` in the same form
(`<meta property="og:title" content="...">` and so on), because `api/page.js`
finds them by those attributes.

## Hidden picture addresses

The page never learns where a picture is kept, and never asks for the
original address (the design is in `../docs/hide-images-spec.md`).

- **Uploaded question pictures** (Supabase Storage) are read by the server
  with its own key. Replies carry `has_image` and `image_version` and no path
  or address. `GET /api/image?id=<question id>` sends the bytes with
  `Content-Type`, `Content-Length`, `Cache-Control: private, max-age=86400`,
  `Vary: Authorization` and `X-Content-Type-Options: nosniff`. The session
  token travels in the `Authorization` header, never the query string. The
  owner and admins can fetch an unapproved question's picture; anyone can
  fetch an approved one. Someone else's and a missing question are both 404.
  Uploads go through `/api/questions/upload`, so the page never sees a signed
  storage address. The bucket no longer has to be public; making it private
  is a later step in its own new migration, after checking nothing else uses
  the old public addresses.
- **Bungie and wiki pictures** (bungie.net `/common/...` icons and
  screenshots, `/img/...` activity art, destiny.wiki.gallery and
  destinypedia `/images/...`) are named by picture tokens. A token is
  AES-256-GCM of the path under `IMAGE_TOKEN_KEY`, with a synthetic IV, so the
  same picture always has the same token (replies, saved copies and caches
  stay stable). `GET /api/image?token=` decrypts it, allows only those three
  hosts (it is not an open proxy), fetches the picture on the server and
  answers with `Cache-Control: public, max-age=31536000, s-maxage=31536000,
  immutable`, so each picture is asked of Bungie about once. A picture Bungie
  no longer has is a short cached 404 (Close Up swaps in a spare); trouble
  upstream is a 502 that is not cached.
- **Stored data keeps raw paths.** The database, game rows, Destinillion days
  and saved replays hold picture paths, and the server judges with them. Only
  what is sent to the page carries tokens (`contextForBrowser` in
  `api/_lib/picture-token.js`, used by `/api/game/start`, `/api/game/context`
  and `/api/replay`); a context coming back (`/api/replay/save`) is turned
  back into paths first, and raw paths from pages cached before this change
  are still accepted. Each game with pictures has a `mapPictures` hook for
  this. Tokens hold nothing the rules read; the rules only compare them for
  equality, so the browser and the server score the same game the same way.
- **The page** (`js/image-blob.js`) fetches each picture's bytes (with the
  `Authorization` header for uploaded ones), makes a `blob:` URL, sets it on
  the `<img>` and revokes it when the element is redrawn or removed. No
  `<img>` is given an http(s) picture address.
- The saved info base copies (weapons and armour in IndexedDB) carry a
  version ending in `t2-<key stamp>`, so copies made before tokens, or under
  another key, are loaded again.
- **The site's own picture files** (`/DCT-192-v2.png`, `/images/ghost.png`, the
  gallery art in `/images/games/`) are shown as `blob:` pictures too. Write
  `<img data-picture="/images/ghost.png" alt="" width=".." height="..">` (no
  `src`) and call `showPictures(container)`; the loader fetches the path as is
  (no sign-in header) through the service worker's normal static file route,
  so they still show offline. A path must start with one `/`, not be under
  `/api/`, hold only letters, digits, `_ - . /` (no `..`, no `//`) and end in
  png, webp, jpg, jpeg, gif, avif or svg. `app.js` preloads the logo and the
  Ghost at startup and shows the header logo; `home.js` and `games.js` call
  `showPictures` after they draw (the gallery art is lazy). The 404 page loads
  `image-blob.js` itself.
- **Safety net.** `startPictureSafetyNet()` (started once in `app.js`) watches
  `document.body` and swaps any `<img>` whose `src` is a same-origin site
  picture path (also added later, or changed later) over to a `blob:` URL
  through the same loader. It never touches `blob:`, `data:` or cross-origin
  addresses, keeps alt text, sizes and `loading="lazy"` (a lazy image loads
  as it nears the screen), and if the blob cannot be made it puts the
  original `src` back (and does not try that address again).
- Three.js textures, favicons and the manifest icons are not `<img>` tags and
  are left alone. `source_urls` on info base rows are page links, not
  pictures, and stay.
- Checks: `node scripts/test-images.mjs`, and the browser check
  `PICTURE_TEST_SERVER=<harness address> NODE_PATH=<playwright> node scripts/test-pictures-browser.mjs`
  (every `<img>` on the main pages, both sizes and colour modes, ends with a
  `blob:` address; the logo does not move; the logo and Ghost are `blob:`
  offline; the safety net).

## Adding a game

A game is one module, `js/games/<id>.js`, imported in `js/games/index.js` and
added to `GAMES`. The definition it exports is documented at the top of that
file. The short version:

- It must be pure: no DOM, no `fetch`, no `Math.random`, no `Date`. The server
  imports it to rebuild each game from its log and score it.
- `setup(seed, context, rng)` builds the state; `apply(state, action)` moves
  it on; `turnOutcome(state, i)` gives each finished turn a base of 0 to 1000.
- The engine does the rest: seeds, unlimited undo, scoring, the clock,
  replays, share links, leaderboards and the anti-cheat checks.
- Raise `rulesVersion` whenever setup or scoring changes, so old logs are not
  scored under new rules.

- A game that shows something between turns (an answer, say) defines
  `isTurnOpen(state)`: a turn's clock then runs only while it is open, so
  reading the answer is free.
- Its play screen is `js/play/<id>.js`, listed in `PLAY_MODULES` in
  `js/play/host.js`; the host does the page around it (how to play, start,
  score, leaderboard, replay and seed buttons). A play module may also
  export `mountIntro` (extra parts under the start panel) and `bindSummary`
  (wires its own parts of the score page); see the top of `host.js`.
- Optional fields, all documented in `js/games/index.js`, add more without
  changing other games: `daily` (one shared set a day, one ranked run a
  day), `unranked` (never ranked, no board tab), `serverTurns` with
  `maxTurnMilliseconds` and `lateActionAllowed` (turns handed out and timed
  by the server), `clientContext` (what the browser may see of the context),
  `contextDay`, `buildDaily`, `afterFinish`, `issuedContext`,
  `issuedSeed`, `countedTurnMilliseconds` and `afterPracticeFinish` (an
  unranked set the server picks for a run, which may count once it is
  finished in time), `boards` (which board tabs) and `party: false` (left
  out of the party lobby). A daily game's id also
  goes in `DAILY_GAMES` in `api/_lib/daily.js`, because the leaderboard
  functions do not load the registry.

- A game with timers or bots (Oracles, Verity) cannot let `apply` read the
  clock, so every logged action carries its own game time, `t`, in whole
  milliseconds since the game started. The play module reads
  `session.elapsed()` just before `session.act`, and calls the game's
  `autoAction(state, time)` every 200 ms to log what time alone causes (a
  window running out, a round timing out). `validAction` refuses a stamp that
  goes backwards or past six hours, and the game's `checkStampedLog` (called
  from `api/_lib/verify.js` through `verify-oracles.js` and
  `verify-verity.js`) holds each stamp against the log's own entry time.

Then add the new files to the `PRECACHE` list in `sw.js` and bump `VERSION`.

## Oracles

Oracles is Vault of Glass's oracle room. Seven oracles stand in a ring (`L1 L2 L3 M R1 R2 R3`).
Keys 1 to 7 count from the front of the room to the back, left before right (`SPOT_NUMBERS`: M is 1,
then L1, R1, L2, R2, L3, R3). Each of five waves (3, 4, 5, 6 and 7 oracles) flashes and sings a fresh
order twice, then the oracles appear and the player has 12 seconds to shoot them in the same order.

- Two choices, each its own game: **Ranked** (`oracles`, code `OR`, its own board; one mistake or a
  timeout ends the run) and **Practice** (`oracles-practice`, code `ORP`, unranked; a mistake "marks you
  for Negation" and the same wave comes back in the same order).
- Rules and the preview schedule: `js/games/oracles.js`. Server checks: `api/_lib/verify-oracles.js`
  (stamped actions, and shots recorded too close together).
- The screen: `js/play/oracles.js` (control panel, keys, the timers), `js/play/oracles-scene.js` (Three.js
  ring with a CSS still view when WebGL is missing), `css/oracles.css`. Test hooks: `data-act`,
  `data-spot`, `[data-status]`, `[data-timer]`.
- Sounds (`sounds/oracles/`, all from Destiny 2, see its `CREDITS.md`): the seven oracle tones,
  `shatter`, `complete` (a wave cleared), `marked-for-negation` (a wrong shot), and in Ranked
  `ritual-of-negation` when the wave's time would have run out, then `team-wipe`. Images:
  `images/oracles/` (the Templar's Well, the room where the oracles sing), shown as an
  `<img data-picture>` layer behind the ring, not a CSS background.

## Verity

Verity is Salvation's Edge's statue puzzle: three rounds (Full encounter: three cycles), 3:30 a round
(Ghosts: one minute). Shapes are circle, square and triangle; solids are made from two of them.

- Four choices, each its own game and board: **Dissect** (`verity`, `VD`: the outside team, with
  the inside team as bots), **Inside** (`verity-inside`, `VI`: one room, bots in the others),
  **Ghosts** (`verity-ghosts`, `VG`: the fake death; a coin each round makes you the survivor or one
  of the dead) and **Full encounter** (`verity-full`, `VF`).
- Outside, three knights each drop a flat shape: circle on the left, triangle in the middle, square on
  the right (`KNIGHT_SHAPES`), as in the raid. With all three down, two ogres come
  (`OGRES_PER_WAVE`), and beating both brings the next three knights. Logs from before 22 December 2026
  have one ogre that takes three hits (an `ogre` move with no `n`), and still replay that way.
- Inside, two knights at a time hold the room's oldest shapes, in the order they came. With both down,
  two ogres come, and beating both brings the knights back. One shape in the hand goes to the room of
  the statue it is put into; two go to nobody and come back with the knights. That is the only way to
  put shapes back. A knight's shape can also be left (`kill`) until the next pair. Anybody outside can dissect, half a swap each if they like.
- Once you leave your room the picture changes to the hall (`hallStatues` in the view), and the
  Ghost parts of the full encounter always show the hall with its pedestals.
- Inside, nobody can leave until all three rooms have their two shapes, and the bots keep handing
  shapes out, so no room can be left without.
- A round's `go` move says which rules it plays by (`v`, `CURRENT_RULES` in `verity-ops.js`). Logs from
  before 22 December 2026 have none and replay by the first rules: knights in a random order, rooms that
  can leave early, bots that give each shape once, and inside a knight for every shape, no ogres and a
  `drop` move.
- Since the third rules (`v` 3) the inside bots double up: they keep their own shape until they have two
  of it, however long you hold their second one (`isDoublingUp`). In `v` 2 they sent it out sooner.
- A ranked run is always solo with five bots. The rules are `js/games/verity-*.js`
  (`verity-ops.js` is the rules core, `verity-bots.js` the bots, `verity-view.js` what one guardian may
  see, `verity-looks.js` the Ghost shells and helmets from Bungie's public manifest, with their icons
  saved in `images/verity/looks/` and shown through `data-picture`). Nothing hidden
  ever reaches a screen: the play module draws only `viewFor(state, guardian, time)`.
- The screens: `js/play/verity.js` plus the Three.js scenes `verity-scene-inside.js` and
  `verity-scene-hall.js` (shared pieces in `verity-scene-common.js`), each with a still view for no
  WebGL, and `css/verity.css`. Test hooks: `data-act`, `data-n`, `data-statue`, `data-solid`,
  `data-key`, `data-hand`, `data-holding`, `data-sees`, `data-role`.
- Server checks: `api/_lib/verify-verity.js` (stamps, quick-fire moves, no co-op log, no `bot` action).
- Sounds in `sounds/verity/` are Salvation's Edge and Destiny 2 clips the owner picked (pickup,
  deposit, statue change, fuse, Ghost revive, respawn restricted, wipe, round complete, activity
  complete); `wrong`, `tick` and `leave` are still stand-ins (see its `CREDITS.md`). Shape icons are
  ChiriVulpes' fan icons (`images/verity/CREDITS.md`). Every picture on the screen is an
  `<img data-picture>` that `showPictures` turns into a `blob:` picture.

## Macrocosm

Id `macrocosm`, seed code `MC`. The third encounter of Root of Nightmares, in three rounds. Twelve planets
hang over four triangles; Light belongs on the left, Dark on the right, and each triangle has one that's wrong.

- Shoot both Centurions, then a Lieutenant twice, and only you see what the planets of both triangles on his
  side are (six planets), for 6, 4.5 then 3.5 seconds. One kill on each side shows everything, and the two
  Lieutenants left over give another look. Rules version 2: a party's context has `s: 1`, and one saved without
  it plays on with bots that learn one triangle a kill, so that old replays still come out the same.
- Swap the odd ones straight across. They move when the shift comes, or when the shard is shot.
- Pressing the planet you hold puts it back. In a party a planet also slips out of your hands after 15 seconds,
  so somebody who picks one up and walks off can't lose the round for everyone.
- Then the three middle planets are read the same way, for 5, 3.5 then 2.5 seconds, and each plate needs a side planet of the same kind. A
  wrong one is a wipe, which ends that round but keeps its points.
- With all three right the planets align, a show of about four seconds, and the round is won. The fight that
  follows in the raid is left out on purpose, and so is its boss.
- A round is worth 1000: 300 for each matching pair of triangles, 400 for the middle, 50 off for each shift gone wrong.
- Every planet turns, in the room and on the panel, as in the raid. In the room its clouds drift too. With reduced motion they stand still.
- What's from the raid and what's our own choice is at the top of `js/games/macrocosm-ops.js`. The screen draws
  only `viewFor`.
- The screen is `js/play/macrocosm.js`, its pictures are inline SVG from `js/play/macrocosm-art.js`, and its
  styles are `css/macrocosm.css`. The 3D room is `js/play/macrocosm-scene.js`
  (`createRoom(host, options)`) and its helpers; without WebGL the panel plays the whole game.
- Test hooks: `data-act`, `data-n`, `data-place`, `data-holding`, `data-status`, `data-timer`, `data-role`.
- Server check: `api/_lib/verify-macrocosm.js`. Where its
  sounds come from is in `sounds/macrocosm/CREDITS.md`.

## The Vault

Id `the-vault`, seed code `TV`. The fourth encounter of the raid Last Wish, in three rounds of 3:00.

- Three plates (Stairs, Trees, Rocks) show three symbols each. The middle one is the plate's own, and one of
  the two beside it is another plate's middle: on the left the plate needs Penumbra, on the right Antumbra.
- Eyes of Riven come to one doorway after another. Beaten, they drop Taken Essence, and only whoever picks it up
  learns which kind it is. Every pick-up sends one more Might of Riven to a plate.
- In a team, a runner who makes no move for 20 seconds drops the essence, so a friend who has walked off can't
  keep it from the others. It keeps its kind and brings no new knights when somebody else takes it.
- Three plates cleansed is a beam, three beams open the vault. The clock, or a sword held in a plate, ends the run.
- What's from the raid and what's our own choice is at the top of `js/games/the-vault-ops.js`. The screen draws
  only `viewFor`.
- The screen is `js/play/the-vault.js`, the sixteen symbols are drawn by `js/play/the-vault-art.js` (for the
  panel as SVG and for the room on its glasses), and the styles are `css/the-vault.css`. The 3D room is
  `js/play/the-vault-scene.js` (`createRoom(host, options)`) and its helpers: `-light.js` (the globe's
  light, its baked shadows and the haze), `-shapes.js` (modelling tools), `-machine.js`, `-room.js`,
  `-figures.js`, `-paint.js` and `-glow.js`. Without WebGL the panel plays the whole game.
- Test hooks: `data-act`, `data-status`, `data-timer`, `data-essence`, `data-stacks`, `data-place-now`,
  `data-lock`, `data-radar`, `data-tile`.
- How finely the room is drawn follows the graphics quality in Settings, through `js/play/room-detail.js`.
- Server check: `api/_lib/verify-the-vault.js`. Where its
  sounds come from is in `sounds/the-vault/CREDITS.md`. The clock that ticks all through it repeats without a
  gap with `js/play/sound-loop.js`.

## Crypt Security

The first encounter of the raid Deep Stone Crypt. The rooms, the figures and the words follow the raid;
everything is modelled, painted and written here.

- Three places: the dark room, the light room and the basement under both. Three cycles that shut one, two and
  then three of the six fuses.
- **Scan:** a Hacker Vandal carries Scanner. With it you see two of the five keypads on each side glow through the
  windows in the floor. **Shoot:** Operator opens the basement door, and only its holder can shoot the four
  keypads. A wrong one starts a fire that leaves 20 seconds, less for each more.
- **Fuses:** in the basement, Scanner shows a gold light under one fuse. Whoever is upstairs holds fire on
  that one. Three hits on wrong fuses, or holding on to a wrong one, end the run.
- **Out:** with the cycle's fuses shut the basement locks, and somebody upstairs opens it with Operator.
- Augments pass between people through the three terminals. A Sentinel Servitor shuts all of them until it's shot.
- A ranked run is always solo, without bots: you walk between the three places yourself. In co-op the jobs change
  each cycle and bots fill empty seats. A person who leaves something undone (25 s, or 10 s once the shields are
  down) counts as away, and a bot stands in until they make a move, so nobody can hold up an augment. The rules are `js/games/crypt-security-*.js`, and the screen draws only
  `viewFor(state, guardian, time)`.
- Our own choices, not raid facts: teams of three, three cycles, bots for people who are away, and all the times and numbers of hits.
- The screen: `js/play/crypt-security.js` (panel, keys, holding fire), the 3D rooms in
  `js/play/crypt-security-scene*.js` (every measurement is in `-scene-plan.js`), `js/play/crypt-security-map.js`
  (a still map, shown while the 3D loads or without WebGL) and `css/crypt-security.css`. Test hooks: `data-act`,
  `data-n`, `data-a`, `data-phase`, `data-place`, `data-status`, `data-hint`, `data-timer`, `data-sees`,
  `data-hand`, `data-lamp`.
- Where its sounds come from is in `sounds/crypt-security/CREDITS.md`.
- Server checks: `api/_lib/verify-crypt-security.js` (stamps, quick-fire moves, no co-op log, no `bot` action).

## Solve the Riddle

Id `solve-the-riddle`, seed code `SR`. The first encounter of Sundered Doctrine: six beams, two of them for
the second truth and three for the third.

- The great wheel shows a truth with symbols missing. The Truthspeaker in one of the four side rooms gives the
  next one away, and the light has to reach the side room whose wheel shows it.
- Lens Bearers drop spare lenses for the empty sockets. Three main lenses in the centre start the light. A wrong
  wheel breaks the lenses of that light and brings a Tormentor.
- The four side wheels are drawn once for each truth and only change when it's whole. A light that has reached its
  wheel stays on until then, and everything on its way is locked: nothing can turn, take, break or switch it. The
  next beam of the truth starts from another main lens and keeps clear of it. Which rooms can shine side by side, and
  why a truth of three asks for the left rooms first, is under LIGHTS SIDE BY SIDE at the top of the map file. A few
  long detours would shut a later wheel off, so there the light moves to the shortest way that doesn't.
- `rulesVersion` is 2 since then. A replay saved under version 1 is told to be from an older version of the game.
- What's from the dungeon and what's our own choice is at the top of `js/games/solve-the-riddle-ops.js`. The
  floor, after a plan players drew, is `js/games/solve-the-riddle-map.js`. The screen draws only `viewFor`.
- The screen is `js/play/solve-the-riddle.js` with `css/solve-the-riddle.css`. The fifteen symbols and the map are
  drawn in `js/play/solve-the-riddle-art.js`, and `js/play/solve-the-riddle-plan.js` knows the walls and which way
  the light looks.
- The 3D rooms are `js/play/solve-the-riddle-scene.js` (`createRoom(host, options)`) and its helpers, listed at its
  top. Everything in them is modelled and painted in code; without WebGL the panel plays the whole game.
- Test hooks: `data-act`, `data-n`, `data-area`, `data-node`, `data-room`, `data-symbol`, `data-status`, `data-hint`,
  `data-timer`.
- Server check: `api/_lib/verify-solve-the-riddle.js`. Where its
  sounds come from is in `sounds/solve-the-riddle/CREDITS.md`.

## Hexahedron

Id `hexahedron`, seed code `HX`. The tumbling cube room of the Prophecy dungeon: six sides, then two
Centurion Echoes, seven rounds without a break.

- An orb shows which wall to cleanse. White smoke needs five Light Motes, black smoke five Dark ones. A Knight
  Echo drops Light Motes for somebody who shoots it from a lit place, and Dark ones from the shadow.
- Cleanse the wall and step on the middle plate, and the room turns so that this wall becomes the floor. An
  orb on the ceiling needs a turn over any other wall first. From the fourth side the light moves on.
- What's from the dungeon and what's our own choice is at the top of `js/games/hexahedron-ops.js`. The screen
  draws only `viewFor`.
- The screen is `js/play/hexahedron.js`, its pictures are inline SVG from `js/play/hexahedron-art.js`, and its
  styles are `css/hexahedron.css`. The 3D room is `js/play/hexahedron-scene.js` (`createRoom(host, options)`)
  and its helpers; without WebGL the panel plays the whole game.
- Test hooks: `data-act`, `data-n`, `data-place`, `data-wall`, `data-motes`, `data-status`, `data-timer`.
- Server check: `api/_lib/verify-hexahedron.js`. Where its
  sounds come from is in `sounds/hexahedron/CREDITS.md`.

## Shuro Chi

Id `shuro-chi`, seed code `SC`. The second encounter of Last Wish, in three floors, each with Shuro Chi's
song as its timer.

- Shoot the Taken, put three Guardians on the three crystal plates and shoot a beam round the triangle, then
  hold fire on her before her attack lands. The Eye of Riven leaves a Taken Essence that interrupts it.
- After floors one and two comes the puzzle room: nine plates and three wall pictures, left, middle, right. Each
  picture has four pieces missing, and a Guardian has to stand on the plate of each one at the same time.
  Nobody can use a plate twice in a room.
- Alone you play all four Guardians. A party of up to 4 plays one each, with bots in empty seats.
- What's from the raid and what's our own choice is at the top of `js/games/shuro-chi-ops.js`. The screen draws
  only `viewFor`.
- The screen is `js/play/shuro-chi.js` with `css/shuro-chi.css`. The sixteen symbols are drawn in
  `js/play/last-wish-symbols.js`, and their names and order are in `js/games/the-vault-symbols.js` (saved logs hold the
  numbers, so the order never changes).
- The two 3D rooms are `js/play/shuro-chi-scene.js` (`createRoom(host, options)`) and its helpers, listed at its
  top. Everything in them is modelled and painted in code; without WebGL the panel plays the whole game.
- Test hooks: `data-act`, `data-n`, `data-prism`, `data-plate`, `data-guardian`, `data-status`, `data-hint`,
  `data-timer`, `data-disc`, `data-phase`, `data-floor`.
- Server check: `checkShuroChiRun` in `api/_lib/verify-shuro-chi.js`. Where its
  sounds come from is in `sounds/shuro-chi/CREDITS.md`.

## Warpriest

The encounter from the raid King's Fall. The room, the figures and the words follow the raid; everything
is modelled, painted and written here.

- Four rounds. Each goes clear (two Wizards and a Knight a side), read, damage, hide, then a 4 second break.
- **Read:** a monolith glows on its back. The middle plate sees left and right, the left one only right and the
  right one only left. The middle looks first and steps off; then the plates are held in the order the monoliths
  glow. A third wrong plate ends the run.
- **Brand:** whoever steps on last gets it, for 20 seconds. The Warpriest can only be hurt next to it.
  A Blightguard drops a Brand Claimer. Whoever picks that up takes the Brand from its holder, twice a round.
  The holder can't give it away. Bots leave the Claimer to a person who is free for as long as they could still
  fetch it themselves, even with a bot right next to the Blightguard, then come and help. They don't wait for
  one that a person has carried about for 8 seconds and let fall (`state.isBotsTurn`). A bot with the Claimer
  says so at about 7 seconds left (news `claimSoon`) and takes the Brand at about 4, from a person too. Only the
  holder's view has the time left.
- **Rules version 2:** the `go` move carries it as `n`. A log whose `go` has no `n` is from version 1, where a
  person had to press Pass the Brand (`pass`) for a bot to take it. Those still play back as they were
  (`state.rules`, `legacyValidAction`); no new run can use them.
- In a party, a bot stands in for somebody who hasn't made a move for 15 seconds, until they make one. The last
  person who is there always keeps their own guardian.
- **Hide:** each monolith works once, so the fourth round has nothing to hide behind.
- A ranked run is always solo with two bots. The rules are `js/games/warpriest-*.js`, and the screen draws only
  `viewFor(state, guardian, time)`.
- The screen: `js/play/warpriest.js` (panel, keys, holding Shoot), the 3D room in `js/play/warpriest-scene*.js`,
  `js/play/warpriest-picture.js` (the room as one SVG, shown while the 3D one loads or without WebGL) and
  `css/warpriest.css`. Test hooks: `data-act`, `data-n`, `data-phase`, `data-status`, `data-hint`, `data-timer`,
  `data-sees`, `data-side`, `data-spent`.
- Its sounds are files Verity and Fishing already have (`SOUND_LEVELS`), standing in for the raid's own.
- Server checks: `api/_lib/verify-warpriest.js` (stamps, quick-fire moves, no co-op log, no `bot` action).
- Where its sounds come from is in `sounds/warpriest/CREDITS.md`.

## Iatros [Epic]

Id `iatros`, seed code `IT`. The last fight of the Epic version of The Desert Perpetual, in three rounds, played to a count of four.

- Minotaurs drop Chronons, the ring pours them into the hourglass, and the crystal starts the count. A lit plate
  gives Absolute Temporality, three cubes shot on the four make platforms, jumps on the beat lead to a white cube,
  and three held cubes open Iatros up.
- What's from the raid and what's our own choice is at the top of `js/games/iatros-ops.js`. The length of a beat
  is `BEAT_MILLISECONDS` in `js/games/iatros-beat.js`, timed from a recording of the fight.
- The screen is `js/play/iatros.js` with `css/iatros.css`. It draws only `viewFor`. `js/play/iatros-pulse.js` runs the
  count with its four chimes (audio clock with sound on, the page's clock without), `js/play/iatros-lag.js` is the lag test,
  `js/play/iatros-jobs.js` picks the big buttons and `js/play/iatros-words.js` has the texts.
- Presses on the beat are stamped with the time the browser gave them, not the time the code ran.
- The 3D room is `js/play/iatros-scene.js` (`createRoom(host, options)`) and its helpers, listed at its top.
  Everything in it is modelled and painted in code; without WebGL the panel plays the whole game.
- Test hooks: `data-act`, `data-n`, `data-area`, `data-lane`, `data-room`, `data-status`, `data-hint`, `data-timer`,
  `data-beat`.
- Server check: `api/_lib/verify-iatros.js`. Where its
  sounds come from is in `sounds/iatros/CREDITS.md`.

## Reestablish Power

Id `reestablish-power`, seed code `RP`. The first encounter of Spire of the Watcher: four circuits of four to
six Arc nodes, in any order. Co-op for up to 4, with bots in empty seats.

- A Minotaur leaves a pool of light, which gives Arctrician for 30 seconds. Every node powered in order adds five.
  A node shot too early shuts again. What has power keeps it. There's no time limit: the clock only counts up, and
  a quick run scores more.
- What's from the dungeon and what's our own choice is at the top of `js/games/reestablish-power-ops.js`. The places,
  the nodes and the ways of the cables are in `js/games/reestablish-power-map.js`. The screen draws only `viewFor`.
- Walking is soft (`js/play/reestablish-power-scene-walk.js`): the view looks on along the way, level, and only
  turns to the new place at the end. A test follows all 272 walks, so nothing may nod or jerk.
- Walking is quick, a second or so from place to place (`WAYS` in the map file). Until rules version 3 it took more than
  twice as long. The `go` move holds the pace (`v: 3`), and logs without one play back at the old pace (`PACES` in the
  ops file), so old replays still come out the same.
- Dragging and the arrow keys look round (`MOUSE_RADIANS_PER_PIXEL`, `TOUCH_RADIANS_PER_PIXEL` and `KEY_TURN` in the scene
  file). A thumb turns further than a mouse, and up and down is gentler than across.
- The screen is `js/play/reestablish-power.js` with `css/reestablish-power.css`, and its map is drawn in
  `js/play/reestablish-power-art.js`.
- The 3D town is `js/play/reestablish-power-scene.js` (`createRoom(host, options)`) and its helpers, listed at its
  top. Everything in it is modelled and painted in code; without WebGL the panel plays the whole game.
- Test hooks: `data-act`, `data-n`, `data-spot`, `data-node`, `data-circuit`, `data-status`, `data-hint`, `data-timer`.
- Server check: `api/_lib/verify-reestablish-power.js`. Where its
  sounds come from is in `sounds/reestablish-power/CREDITS.md`.

## Co-op party games

A game with a `coop` block (the Verity games and the raid and dungeon games) can be played in the party lobby as a team: pick "Co-op:
one team, one puzzle" under Play style (it is saved in `destinycorridors.party.style`). Race stays the
default. Verity Dissect, Inside and Full take up to 3 players, Ghosts up to 6, Macrocosm up to 4, The Vault up to 3, Crypt Security up to 3, Solve the Riddle up to 3, Hexahedron up to 3, Shuro Chi up to 4, Warpriest up to 3, Iatros up to 4, Reestablish Power up to 4; the other seats are bots.

- Only the host runs the game. It keeps the real seed; guests get a decoy tag and receive only the view
  for their own guardian, over the same peer-to-peer link as a race. A guest sends its presses as
  intents (`js/play/coop-core.js` stamps them with the host's clock). A guest who leaves on purpose is
  replaced by a bot straight away. One who only drops out (a lost connection, a phone that slept) keeps
  their seat for 15 seconds (`RETURN_GRACE_MILLISECONDS`) in case they come straight back. Someone who
  comes back after a bot took their seat watches it: they get its views and the result, but their
  presses are ignored.
- Standings show one "Team" row. A co-op run is never ranked, and a guest's score page has no replay, seed
  or Share my score (a score link needs the real seed and log, which only the host has).
- Nothing about a party is stored in the database. When the host shares the replay or a score link, the
  players' names are left out (`coop.sharedContext`, applied by `js/engine/share.js` and again by
  `/api/replay/save` and `/api/score/save`), so the link shows "Guardian 1", "Guardian 2" and so on.

## Party games

When the host starts a game in the party lobby, it fetches the game's
context for the seed (`/api/game/context`, else the game's offline source)
and sends seed and context to every guest. Each device then plays the same
game on its own, at its own pace (`js/play/party-play.js`). Guests send the
host how many turns they have finished and, at the end, their score; the host
keeps the standings and sends them to everyone, shown under the game and on
the score page. Party scores are each device's own count: unverified, never
ranked. A player can step back to the lobby and return to the game.

A game marked `party: false` is left out of the lobby's list. Destinillion's
Daily set is (it is one ranked run a day, with prompts handed out by the
server); Destinillion: Unlimited is listed, and each device uses its own
Time per prompt choice. Party runs hold the whole set on each device, so
they never count toward Destinillion's answer percentages.

### Chat at a pond

There are two channels. Local chat goes with "See everyone at the pond": it
travels over the same connection as the casts (`live-pond.js`), so it reaches
the people whose rods the player sees. Party chat goes through the party's host
(`party-shore.js`). `js/fishing/chat-box.js` is the box, with a menu for the
channel, and Tab switches it. Messages are kept nowhere, not even on the device.

Whatever arrives is cleaned, cut to 160 characters and censored on the device
that shows it (`js/fishing/chat.js`), so a changed page can't get round it. A
rude word keeps its first letter and the rest become stars. The words are in
`js/word-filter.js`, which `js/display-names.js` also uses for names, and are the
ones the GFTV sites share, so keep them in step. Each player gets five messages
in ten seconds, strangers twelve together, and tapping a name mutes it. Nobody
is signed in at a pond, so a name in chat proves nothing.

### Fishing in a party

The host picks a pond and 0 to 7 bots, and can start alone with at least one
bot. The start message holds only the pond and a tag for this trip; there is no
seed, score or standing. `js/fishing/party-shore.js` keeps who is at the pond and
where each one stands: the host decides, passes on what each guest does, and runs
the bots (`fishing-bot.js`), which fish by the players' own rules and odds. People
go before bots, up to 8 in all. Friends can join halfway, and somebody whose
connection drops keeps their place for a while. The host can take everybody to
another pond from the pond menu. The messages are in `party-wire.js`; an older
version of the site may be on the other end, so only add to them.
`pond-company.js` puts the party and strangers at the same pond together: the
party's places come first, and somebody who is in both is shown once.

### Pictures of the fish

`images/fishing/fish/<id>.png` holds a small picture of every fish, for the trip
summary, the page behind a shared trip and its share picture. After adding a fish
or changing how one looks, run `node scripts/draw-fish-pictures.mjs` from the
repository's root and raise `SCORE_PICTURE_VERSION` in `api/page.js`. The journal
and the catch card draw theirs live from the 3D model.

### Vibration

`js/fishing/haptics.js` buzzes the phone for every press, a bite, a hook, a miss
and a catch (longer the rarer it is), and ticks for every other button. It needs
`navigator.vibrate`, which Android browsers have and Safari doesn't, so nothing
happens on an iPhone. The switch is in the pond menu, shown only where it works.

### Asking for a name

`js/name-prompt.js` asks for a leaderboard name before a game starts, before
hosting or joining a party, at a pond, and before a map in Explore, when none is
set. It can be skipped, and then stays away until the page is loaded again.

## Exploring

Explore (`/games/explore`, a map at `/games/explore/<map id>`) shows the ponds of
Fishing and the rooms of some raid and dungeon games as places to float round. The
maps are in `js/explore/places.js`, which has no imports because the party lobby and
`api/page.js` read it too; `isOpen` says whether players can pick one. A map from a
raid or dungeon game has the name of the place, never the name of the game.

- `screen.js` is the page (the list of maps, then a map), `world.js` picks what draws
  it: `pond-world.js` for a pond, `room-world.js` for a room, or `still-world.js`
  without WebGL. `flight.js` moves the orb: no walls and no limit to how far out it
  goes, only the ground and the water under it hold it up.
- `place-search.js` is the search over the places, above the cards and at the top of a
  map's menu. It looks through the name, the line under it and `searchWords` in
  `places.js` (raids, dungeons, bosses and short names people type; never shown, so
  only add true ones), and only through the places the list offers.
- `company.js` puts strangers (`live-map.js`, over Supabase Realtime) and the party
  (`party-walk.js`, over the party's own connection) together. A copy of a map holds 8
  people, and then the next one fills up. Messages to strangers are bundled, because
  the plan's monthly number of them is shared by every UwU app; `limits.js` has the
  dials.
- One room has changing weather outside: the snow at Restricted, which now and then
  turns into a snowstorm like those on Europa. `room-weather.js` runs Fishing's
  `weather.js` with its own seed, pace and words, `rooms/crypt-security-storm.js` draws
  it, and `wind-sounds.js` plays the wind, dull and low indoors. No snow gets into the
  building. With `localStorage` `destinycorridors.fishingWeatherDebug` set to `storm` a
  storm comes at once. The other rooms keep one look.
- At a pond the sounds follow the orb. `hearing.js` works out how far the nearest water
  is, sideways and up: waves and rain on the water get softer and duller with it, and on
  land the rain stays as a dull patter. `water-places.js` lists the waterfalls, read
  from the scenes, so when a fall moves in its scene it has to move there too.
  `fall-sounds.js` plays all falls of a map with three loops, made in the browser from
  noise and Fishing's recordings. They go through Fishing's `fishing-sounds.js`
  (`hasListener`, `setHearing`, `getMixer`), which sounds in Fishing itself as before.
- The chat box, the headcount, the music player and the screenshot are Fishing's
  (`js/fishing/`), so a change there changes Explore too.

### Exploring in a party

The host picks a place in the lobby and can start alone. There are no bots, since
there is nothing for them to do. The start message holds only the map and a tag for
this visit. Friends can join halfway, and go to the map the party is on by then. The
host can take everybody to another map from the map's menu. When the host ends the
party, the others stay on the map on their own. The messages are in
`explore-wire.js`; an older version of the site may be on the other end, so only add
to them. Whom to see is a choice of its own, apart from Fishing's.

## Flavour Text [Weapons]

`js/games/flavour-text.js`, seed code `FT`. Ten lines a game, each a weapon's
flavour text from the weapons table. For each line the player picks any of:

| Part | Choices | Points |
| --- | --- | --- |
| Name | 4 names | 350 |
| Look | 4 Destiny 2 screenshots | 250 |
| Element | 4 damage types (Kinetic, Arc, Solar, Void, Stasis, Strand) | 150 |
| Foundry | 4 foundries | 150 |
| Rarity | Legendary or Exotic | 100 |

- **Wrong answers never lose points.** A player may fill in one part or all
  five; a wrong pick simply earns nothing, and every right one adds its
  points. At least one pick is needed to lock in a line.
- A part that cannot be asked hands its points to the others, so a perfect
  line is always 1000 before speed and progress. Foundry is asked only when
  Bungie marks one (`foundry` column, migration 006; most exotics, raid
  weapons and Destiny 1 weapons have none). Look is asked only when the
  weapon has a Destiny 2 screenshot (the small icons give the rarity away by
  their background colour). Element is asked when the weapon has one
  (`element_slug`, from the Bungie sync; a few Destiny 1 weapons with more
  than one have none). A Destiny 1-only weapon is offered the four elements
  Destiny 1 had (Kinetic, Arc, Solar, Void); any other weapon, three of the
  other five.
- Games from before the element part (contexts without `p: 2`, rules
  version 1) still replay, with the points they were played for: 400, 300,
  200 and 100. The element is an extra field in the same context version, so
  a browser still on the older build can play new questions, without the
  element part, until it reloads.
- The wrong names are sound-alikes: weapons whose names share a word with the
  line, or whose own flavour text shares its rarer words. About seven lines in
  ten are chosen because such a trap exists. The pictures on offer are the
  decoy names' own where they have one.
- No time limit. The engine's speed factor is the system instead: the meter
  over the board drains from ×1.5 to ×1.0 at 20 seconds and on to ×0.5. The
  clock stops while the answer is shown (`isTurnOpen`).
- Undo is off (`canUndo` is false): answers are shown once locked in.
- The questions are built by `buildContext` from every weapon row, on the
  server at game start (`serverContext`), or offline from the info base's
  saved weapons (`localContext`; it needs the Weapons tab opened once online).
- Lines that appear on more than one weapon, or that name their own weapon,
  are never asked.

## Flavour Text [Armour]

`js/games/flavour-text-armour.js`, seed code `FA`. The same game for armour,
from the armour table. Both Flavour Text games are built by `makeFlavourGame`
in `js/games/flavour-core.js`; each gives it a config (its parts, points,
table and decoys).

| Part | Choices | Points |
| --- | --- | --- |
| Name | 4 names | 400 |
| Look | 4 Destiny 2 screenshots | 250 |
| Class | Titan, Hunter or Warlock | 150 |
| Slot | 4 of Helmet, Gauntlets, Chest Armour, Leg Armour, Class Item | 100 |
| Rarity | Legendary or Exotic | 100 |

- Armour has no element and no foundry.
- The wrong names never give the answer away. Armour names say a lot
  ("Cloak" is a Hunter's, "Bond" a Warlock's, "Boots" are leg armour), so
  the four names are always two classes by two slots: the answer, a piece of
  the answer's class in another slot, and two pieces of another class, one in
  each of those slots. Each class and each slot shows up twice, so counting
  them says nothing. In each place the piece with the strongest pull wins
  (one whose name or line shares words with this line, such as the same set
  for another class). The pictures are the decoy names' own, so they are
  balanced the same way, and the slot choices always include the decoys'
  slots.
- Everything else (no wrong-answer penalty, points handed on when a part is
  not asked, speed, undo off, offline play from the info base's saved armour)
  works as in Flavour Text [Weapons].

## Soundtrack

`js/games/soundtrack.js`, seed code `ST`. Ten tracks a game. Each plays 5
seconds of an official Destiny soundtrack, as often as the player likes, and
the player answers any of:

| Part | Choices | Points |
| --- | --- | --- |
| Song title | a typed title, picked from the suggestions | 166 |
| Game | Destiny 1 or Destiny 2 | 100 |
| Album | 4 soundtrack albums | 233 |
| Year it came out | 4 years | 133 |
| Where it plays | typed places, up to the track's real number | 166 |
| Composers | typed names, up to the track's real number | 200 |

- **Wrong answers never lose points**, and one answer is enough to lock in, as
  in Flavour Text. The composers and places are capped at the track's real
  number (the page says how many), so picking everybody is no use; each right
  one earns an equal share.
- Where it plays is asked only when a source says so (`isSure` in
  `js/games/soundtrack-places.js`), never for a guess of ours or a song an
  admin added. The places that can be picked, with their other names, are
  `PLACES` in the same file: never rename or remove one, as replays keep the
  names.
- The game part is asked only when songs of both games are uploaded. Until
  then its points go to the other parts, so a perfect track is always 1000.
- The year is left out when one of the four releases has no clear year (`year:
  null` in the catalogue, or a new release added without one). Only Music of
  the Spheres has none so far. It goes for every question such a release is
  offered in, not just its own tracks, or a missing year would give them away.
  As a wrong answer it comes up in about one question in four.
- The suggestions for the title come from the whole track list, uploaded or
  not, so they give nothing away. Songs that share a title all count as right.
  Games from before the title was asked (site version 78) have no
  title part and keep their scores: `WEIGHTS` are shares, and the four oldest
  still come to 1000. The same goes for games from before the places were asked.
- The four releases are from four different years, and the years on offer are
  exactly theirs. When the game is asked, two are from each game. The wrong
  ones come from the whole catalogue, uploaded or not. A release's
  `avoidYears` are years a player could fairly give for it, and never stand
  beside it. That goes for all four, not just the right one: two wrong ones
  that clash would give themselves away.
- At most three tracks from one release, unless there are too few others.
- The speed meter reaches ×1.0 at 2 minutes. Undo is off, and the clock
  stops while the answer is shown. It starts once the first clip has loaded,
  or after 8 seconds (`restartClock` in `js/engine/session.js`).
- The game needs a connection, and at least 10 uploaded songs. Before that it
  says the music is still being added.

**Adding music.** An admin opens Account, Admin, Soundtrack and drops in MP3s
(up to 40 MB each; single songs are fine, whole albums aren't needed). The
page reads each file, matches it to the track list by its tags, name and
length, and asks about any it isn't sure of. Run
`../migrations/016_destinycorridors_soundtrack.sql` once first. The files go
in a private Supabase bucket: **never put them in this repository**, which is
public.

**Adding to the list.** When a file's tags name a composer the list doesn't
have on that song, the upload page asks: Add or Ignore. A file that is no
song on the list can be added as a new one, in a form filled in from its tags
(title, release, year, composers). Nothing is added without a press, because
tags are often wrong. The additions are rows in
`destinycorridors_soundtrack_additions` (run
`../migrations/017_destinycorridors_soundtrack_additions.sql` once), and
`js/games/soundtrack-additions.js` puts them together with the shipped list,
which always wins. A release added this way has no cover art. The admin can
take any addition back in "What you've added to the list".

A game made while there are additions carries their names in its context
(`x`), so it plays the same after they are changed or removed. To ship an
addition with the site, put it in the catalogue files under the id it has in
the table; its row is then ignored.
A new release can't be older than its game's first soundtrack (2014, or 2017
for Destiny 2). Its year can be left empty, and then it isn't asked.

A page kept from before an update doesn't know a new release or composer, so
raise `NEWEST_POINTS_VERSION` in `js/games/soundtrack.js` when the catalogue
gets one: the old page then asks for a reload.

**Clips.** An MP3 is a row of small frames, so the upload page notes where
each second starts and how loud it is. The server picks a moment that isn't
near silent (`playableStarts`), a different one from game to game. It keeps it
as `<track id>@<second>`, and gives the page a sealed token instead (`mapClips`, `api/_lib/clip-token.js`). `/api/clip` reads only
those bytes from storage. A replay sent by a page must hold tokens, never
plain references, so nobody can ask for a whole track piece by piece. (Orbit
music is the exception: Destinillion plays those tracks whole, see "Game sound".)

**The catalogue.** Track ids, release slugs and composer ids are stored in
games and replays: never rename or remove one. Add new composers and releases
at the end (or on the upload page, see above). Each game carries its own answers, so a
later fix never changes a game already played. Where every fact came from is
in `../assets-inbox/research/soundtrack/SOURCES.md`;
`scripts/test-soundtrack-data.mjs` checks the lists.

## Close Up

`js/games/close-up.js`, seed code `CU`. Ten pictures a game, each a weapon's
Destiny 2 screenshot zoomed far in on the weapon. The player types the
weapon's name; suggestions come from every weapon name (the info base's
saved weapons, else `GET /api/infobase?table=weapons&names=1`), never from
the game's own questions. Once the names have loaded, only a real weapon
name can be guessed, so a typo never costs a try.

| Zoom | 1 | 2 | 3 | 4 | 5 | 6 (whole picture) |
| --- | --- | --- | --- | --- | --- | --- |
| Scale | ×16 | ×10 | ×6 | ×3.5 | ×2 | ×1 |
| Points for a right guess | 1000 | 800 | 600 | 450 | 300 | 150 |

- Each wrong guess zooms out one step. A sixth wrong guess ends the picture
  with no points; **Give up** ends it at any time. Then the whole picture
  and the answer show, and the clock stops until the next picture.
- A guess is right when it is the weapon's name, or the same weapon under
  another code ("Bad News XF4354" for "Bad News"). Accents do not count
  ("Jotunn" is right for "Jötunn").
- Where the zoom aims comes from `js/games/close-up-aims.js`: up to three
  aims per screenshot, found ahead of time on the weapon itself by
  `scripts/close-up-aims.mjs` (long weapons such as sniper rifles, swords and
  glaives lie on a slant, so one fixed spot often showed only the backdrop).
  The seed picks one of them with a generator of its own, so the weapons a
  seed picks are the same as before. A screenshot with no stored aims (a
  weapon added since the script last ran) is aimed the old way: a point
  from the seed between 60% and 70% across and 39% and 48% down. Rerun the
  script after a sync brings in new weapons.
- Only weapons with a Destiny 2 screenshot, one per family. Speed scoring as
  in Flavour Text, with a 30 second target. Undo is off.
- **Weapons choice.** The start panel offers All, Legendary or Exotic. Each
  is a game of its own (`close-up` `CU`, `close-up-legendary` `CUL`,
  `close-up-exotic` `CUE`, built by `makeCloseUpGame`) with its own
  leaderboard and seed code, so a shared seed always replays the same
  choice. Only the base game shows in the gallery; the others carry
  `variantOf: "close-up"`. The last choice is remembered in local storage,
  and the party host can pick any of the three.
- **Missing pictures.** At game start the server checks each picture (and
  three spares) with a quick HEAD request and swaps any that Bungie no
  longer serves for the next weapon in line. If a picture still fails to
  load on the player's device, before the first guess on it, the game
  swaps in a spare weapon by itself (a `swap` action, at most three a game,
  shown in the replay). With no spare left it says the picture did not load,
  and the player can still guess or give up.

Run `node ../scripts/test-engine.mjs` after any engine change.

### Scoring

Each turn scores `base × progress × speed × undo`:

- **progress** rises from 1× on the first turn to 2× on the last.
- **speed** is 1.5× at 0 ms, 1× at the game's `turnTargetMs`, and never below
  0.5×.
- **undo** takes 0.08 off for each undo into that turn, never below 0.6.

The game total is then multiplied by **length** (+1% per extra turn, at most
1.25×) and **pace** (0.8× to 1.2× from the summed turn times). All sums are whole
numbers, so the browser and the server always agree. The constants are in
`js/engine/rules.js`.

### What is ranked

Only games that start with `/api/game/start` and finish with
`/api/game/finish`. Pasted seeds, offline games and party games play the same
but are never ranked. The server checks the clock and the minimum turn time
(400 ms), and one name cannot have two ranked games that overlap in time.

## Timeline

`js/games/timeline.js` (rules, context, `boardHtml`) and `js/play/timeline.js`
(the screen), seed codes `TL`, `TL1`, `TL2`, `TLL` and `TLM`. The player puts
a marker on a line and locks it in; the answer is revealed with how far off it
was, and that answer stays on the line as a labelled landmark. Ten questions a
game (fewer when the pool has fewer different questions, never fewer than 3).
One implementation makes five games with their own seeds and leaderboards,
chosen on one start panel (the same `variants` pattern as Close Up):

| Game | Id | Code | Questions |
| --- | --- | --- | --- |
| Timeline: Both | `timeline` | `TL` | every dated release |
| Timeline: Destiny 1 | `timeline-d1` | `TL1` | releases that include Destiny 1 (5 dated, so a 5 question game) |
| Timeline: Destiny 2 | `timeline-d2` | `TL2` | releases that include Destiny 2 |
| Timeline: Lore | `timeline-lore` | `TLL` | the lore timeline, by story order |
| Timeline: Mixed | `timeline-mixed` | `TLM` | five release and five lore questions, shuffled |

- **Dated line** (`destinycorridors_releases`): "When did X launch?", or for
  about a quarter of the questions (only for releases with an `ended_on`)
  "When did X end?". The line runs from the first of the month three months
  before the pool's earliest date to the first of the month after its latest
  date plus three months, so Destiny 1's line is short and precise. A release
  counts only with a valid `released_on`; an `ended_on` counts only when it is
  after the launch and not later than the newest `released_on` in the table
  (never today's date, so a game is the same on every day). Dates are stored as
  day numbers (days since 1970-01-01, UTC).
- **Lore line** (`destinycorridors_lore_timeline`): "Where does X fall in the
  story?". The events have no dates, so the line has one evenly spaced slot per
  event in `sort_order`, drawn as labelled era bands. A band is a run of events
  next to each other with the same `era`; the era only labels, it never orders
  (an era can come back as a second band). The marker snaps to slots, and its
  bubble names the era it sits in. A band's name is written under it only
  where it fits inside the band (from a 640px or 900px wide board for the
  narrower ones), so names never overlap; a key under the line lists the eras
  whose names are not shown, with their positions ("4 Collapse").
- **Scoring**, before the engine's speed (20 s target), progress, length and
  pace factors. Dated: 1000 within 14 days, then `1000 * ((365 - off) / 351)^2`
  down to 0 at 365 days off (a month off is about 880, six months about 190).
  Lore: `1000 * ((6 - off) / 6)^2` for `off` slots away, so 694, 444, 250, 111
  and 28, and 0 from 6. Undo is off.
- **Picking**: tap or drag the line (pointer events, `touch-action: none`), or
  use the nudge buttons or the arrow keys when the line has the focus (a week,
  or a slot on the lore line; Shift is a month, or five slots; Home and End go
  to the ends). Lock in or Enter confirms. The line is `role="slider"` with
  `aria-valuetext` ("14 Sep 2018", or "Position 12 of 30, Dark Age"), and the
  reveal is read out through a live region.
- **Context** `{ v, r, o, q }` (keys documented at the top of
  `js/games/timeline.js`): `r` the dated range, `o` the lore slots and bands, `q`
  the questions `{ n, s, t, d, w }`. A game keeps only the parts it needs, and a
  Mixed game's is about 2 to 3 KB (the replay limit is 8000 characters). The
  server reads only `slug,name,games,kind,released_on,ended_on` and
  `slug,name,sort_order,era,when_text`; the browser reads the info base's saved
  bundle (IndexedDB `destinycorridors` / `infobase` / key `bundle`, tables
  `releases` and `lore_timeline`), so it needs the info base opened once online.
  A stored context that does not add up throws "damaged".
- Replays: `describeAction` reads like "placed 14 Sep 2018 (2 weeks late)" or
  "placed position 12 of 30, Dark Age (2 events too early)", and `boardHtml`
  draws each frame. The gallery art is `/images/games/timeline.webp`.

## Destinillion

Name anything that fits the prompt; the rarer your right answer, the more it
scores. Two games share one start panel (Mode: Daily or Unlimited) and one
gallery card, `/images/games/destinillion.webp`:

| Game | Id | Code | What it is |
| --- | --- | --- | --- |
| Destinillion (Daily) | `destinillion` | `DN` | One set for everyone, new at 17:00 UTC. One ranked run per browser a day, and one board entry per name a day. Boards: Today, Yesterday, Best (each name's best day) and Total. Not in the party lobby. Needs a connection. |
| Destinillion: Unlimited | `destinillion-unlimited` | `DNU` | Random practice sets (shares from the data guess alone, independent of today's Daily), never ranked, as many as you like. 25 s, 60 s or no limit a prompt, with a Skip button (it locks the prompt with no answer). Online with no pasted seed, the prompts come one at a time from the server and the run helps the answer percentages (see below). Also plays offline, from a pasted seed and in the party lobby, which never count. |

Files: `js/games/destinillion.js` (rules, set choice, views, server and
browser hooks; the context's short keys are documented at its top),
`js/games/destinillion-prompts.js` (the prompt catalogue),
`js/games/destinillion-names.js` (name keys, aliases, suggestions, typo
matching), `js/play/destinillion.js` and `js/play/name-combo.js` (the
screen), `api/_lib/destinillion.js` (rows, daily sets, counts, bonus
questions), `api/destinillion/turn.js` and `api/destinillion/stats.js`.

- **A set** is 7 prompts, plus sometimes an 8th bonus prompt. Each prompt
  comes from a template such as "Name an Exotic hand cannon" or "Name a Hive
  character or boss". There are 164 templates in 9 groups (weapons, armour,
  characters, bosses, activities, destinations, releases, subclasses and
  factions), covering Destiny 1 and 2 and every enemy race. A set takes at
  most one template per group and per faction, and a Daily set rotates the
  enemy races and rests recently used templates. Template ids are stored
  keys: never rename one; give a changed meaning a new id.
- **Which templates play** is worked out from the data each time a set is
  built: 8 to 60 right answers, and no more than half of the names the
  dropdown offers for that kind (so the dropdown never gives the answer
  away). Templates that need rows added by migration 008 switch themselves
  on once 008 is run; those that need 010's rows the same way (133 play on
  the live data with 008 and 009, 139 after 010).
- **Answering:** type a name and press Enter or Send; the suggestions come
  from every name of the kind (small kinds suggest from every curated name),
  with aliases ("Crow" for Uldren Sov) and typo matching. You can send again
  until time runs out or you Lock in (enabled after 1.2 s). At 0 s a clear
  match still in the box is sent. Only the chosen name is stored, never the
  raw typing.
- **Rarity:** each right answer's share of players is the data guess (more
  famous things are guessed to be named more) blended with the real counts
  from migration 007: `share = (10000 x count + 20 x guess) / (players + 20)`
  in basis points, so the guess never switches off, and the counts take over
  as players answer. The guess ranks a prompt's answers by a popularity
  weight from the data (in both games, launch content, vaulted, Exotic ...;
  `popularity` in `js/games/destinillion-prompts.js`) and gives them Zipf
  shares by rank. With migration 012 and its table filled by
  `scripts/sync-fame.mjs`, each answer's **wiki fame** (0 to 1, from how many
  Destinypedia articles link to its page; see the script) moves that weight
  too, from x0.5 for the least known to x2 for the most famous, so Gjallarhorn
  leans Common and a little-known Legendary rarer. Supers are left out (the
  wiki's Destiny 2 Super pages are stubs). An answer the table has no score
  for (added since the last sync, or with no wiki page found, which the
  script does not store) gets the median fame of its own table
  (`withMedianFame`), so it is treated as unknown rather than obscure. The server reads the table with
  the info base rows (`readFame` in `api/_lib/destinillion.js`) and only the
  shares in a set ever reach a browser. Without 012, or with the table
  empty, the guess is exactly as before; offline sets never have fame. Shares are frozen into
  the context when the set is built, so everyone that day is scored on the
  same numbers (a fame sync in the middle of a day never changes that day's
  scores); finished Daily runs, and online Unlimited runs that kept to the
  Daily's time, add to the counts for later days.

  | Tier | Share of players | Base points |
  | --- | --- | --- |
  | Exotic | under 1% | 850 to 1000 |
  | Legendary | 1% to 3% | 650 to 850 |
  | Rare | 3% to 7% | 450 to 650 |
  | Uncommon | 7% to 15% | 250 to 450 |
  | Common | 15% or more | 100 to 250 |

  A wrong or empty answer scores 0. There is no speed scoring
  (`turnTargetMilliseconds: 0`); the engine's progress and length factors
  apply. A right bonus answer is 500 base. Raise `RULES_VERSION` in
  `js/games/destinillion.js` whenever the tiers, points or the bonus change.
- **Bonus prompt:** an approved community question whose right choice is a
  short name the dropdown knows (at most 4 words, no "which of these"). Off
  while there are none.
- **Keeping the Daily fair:** the browser gets only `{ v, m, d, n }` at start.
  `/api/destinillion/turn` hands out each prompt when it opens and the
  reveal when it is locked, timing each prompt on the server's clock; the
  finish must carry on from that checkpoint. Today's seed, context and
  replays are refused until the reset. Unlimited and practice sets are built
  from public data alone (the data guess, no counts, no knowledge of
  today's set), so they give nothing away about the Daily. The daily seed
  is an HMAC of the day with a key derived from
  `SUPABASE_SERVICE_KEY` on the server, so nobody can work out a future set
  and no new environment variable is needed; the set itself is built from a
  second HMAC of that seed that never leaves the server, so the seed sent at
  start cannot rebuild it, and every random choice of the day's set (which
  templates, their order, the featured enemy race, the bonus) is drawn from
  a server-only HMAC-SHA256 stream (`dailyRandomSources`, passed to
  `buildDaily` as `randomSourceFor`), never from a 32 bit generator, so the
  rest of the set cannot be brute-forced from its first prompt. Every player
  gets the same 25 s a prompt. If the tab is hidden or the connection drops,
  the clock keeps running: the run is kept in the browser
  (`destinycorridors.dailyRun`) and carries on after a reload with the
  server's time left, and a prompt whose time ran out meanwhile scores 0
  while the run goes on (a late answer is still refused). After the reset a run of that day can hand out and
  lock nothing new (409 `day_over`). One ranked run a day per browser and per
  address (`api/_lib/daily-plays.js`): the address's run is used up when its
  first prompt is handed out, so a reload before that costs nothing; Daily
  starts are capped at 3 per address per day. Counting: once per game, once
  per browser per day and at most twice per address per day.
- **Practice runs help the percentages** (migration 011): an Unlimited run
  started online with no seed plays a set the server picks for it, built
  from a second random seed it keeps in the stored context (`s`) and only
  sends at the finish (so the ticket's seed cannot rebuild the set). The
  browser gets `{ v, m, n }` and the prompts one at a time from
  `/api/destinillion/turn`, like the Daily. At the finish the run counts,
  into the same counts as Daily runs and with the same weight, when every
  prompt was handed out and locked through the turn endpoint, every lock
  came within 25 s + 5 s of its hand-out on the server's clock and every
  answer within 25 s + 2.5 s by the log's clock; otherwise it still scores
  and the score page says why it did not count. Each game counts once
  (`destinycorridors_destinillion_counted`), with no daily cap per address
  (by choice: every finished, server-verified, server-issued game counts at
  most once, so a determined scripted player could shift counts by playing
  many real server-timed runs, which the turn endpoint's rate limit slows
  down). Party, offline and
  pasted-seed runs hold the whole set in the browser and never count. Each
  Daily set keeps the counts frozen at its first start, so practice answers
  reach later days' sets only. The counts are of runs, not people. Without
  011 those runs play the same and are not counted.
- **Without migration 012** (or with its table empty) the data guess has no
  wiki fame and every set is as before; a missing table switches off only
  the fame read.
- **Without migration 007** it still plays: the daily set is rebuilt from
  the day's seed on each server instance, rarity is the data guess alone,
  nothing is counted (the score page shows the guess), and the API checks one
  board entry per name per day itself.
- **The loading screen** (`js/play/destinillion-loading.js`) comes after Play and
  the name question, and before the ticket is asked for, so no clock runs and
  no daily go is used while it shows. It builds every planet, so nothing loads in
  flight. It is skipped when the planets are ready already, when there is
  no 3D view, when the Daily can't start (offline, or played today), and when
  a kept Daily run's clock is running or the reset is under 10 minutes away:
  then the planets load quietly during play, while the ship rests and nobody
  types. A quick load starts the game by itself; after 4 seconds, or when the
  player looked away or has a dialog open, there is a Start button. After 12
  seconds, or 6 with no progress, it offers "Start anyway". In a party every
  device loads for itself and its clock starts afterwards.
  `js/play/destinillion-hangar.js` keeps the finished view for the next
  game and the score page's route map, for 5 minutes (2 on touch, and only
  while the page is in sight there), or until the player leaves the game's page.
  A view that lost its picture or misses some maps is not kept.
- **Weak devices.** `js/play/space/device.js` puts each device in a class, which
  sets the map sizes and a memory ceiling. `js/play/destinillion-trouble.js`
  notices when the last visit crashed in the middle of a game (a marker in
  `localStorage`) or a run stayed slow, and the next game uses a lighter
  class. One class up is tried again after 30 days, and picking another
  graphics quality forgets it all.
- **Tests:** `node ../scripts/test-destinillion.mjs` (names, catalogue
  against `scripts/fixtures/destinillion/`, rarity, set choice, rules,
  judge and the server hooks against a fake database) and
  `node ../scripts/test-destinillion-api.mjs` (the start, turn, finish,
  context and replay endpoints against an in-memory fake database: the
  daily fairness rules, time running out, resuming after a reload),
  `node ../scripts/test-destinillion-security.mjs` (the stats endpoint's
  limits and the daily set's secret random stream),
  `node ../scripts/test-destinillion-practice.mjs` (which Unlimited runs
  count toward the percentages),
  `node ../scripts/test-destinillion-fame.mjs` (wiki fame in the data guess,
  and a day's set staying frozen),
  `node ../scripts/test-destinillion-loading.mjs` (device classes, map sizes and
  memory ceilings) and
  `node ../scripts/test-destinillion-start.mjs` (when the loading screen is
  skipped, crashes and slow runs, a party's clock).

## Weekly reset

Destiny 2's weekly rotation (featured raids and dungeons, the Grandmaster
strike, the PvP event, Pantheon) is read live from a public Google Sheet. It
is somebody else's work, so it is credited everywhere it shows: **"Schedule
from Llama's Sheets, made by Court"**, linking the sheet. Never remove the
credit line from the home card or the info base page.

- **Reset hour:** 17:00 UTC, `RESET_HOUR_UTC` in `api/_lib/daily.js`, shared
  with the daily games.
- **Source:** the sheet's CSV export (`WEEKLY_CSV_URL` in
  `api/_lib/weekly-sheet.js`). `api/weekly.js` fetches it (5 second timeout),
  `parseWeeklySheet` reads it, and only the fields the site uses go out:
  `{ credit, notes, current, upcoming }` (every later week in the sheet, up to 104). The raw sheet is
  never sent on, and its text is treated as untrusted (control characters are
  removed, lengths capped, and every page escapes it again).
- **Parsing:** columns are found by header words ("Raid 1", "Dungeon 2",
  "PvP Event"...), not by position, and the start date column by its
  dd/mm/yyyy cells. The current week is the latest one whose reset
  (Tuesday 17:00 UTC) has passed, so row order and the archived weeks at the
  bottom of the sheet do not matter. A `★` after a name means Master difficulty.
- **Caching:** `Cache-Control: public, s-maxage=60, stale-while-revalidate=120`,
  so a change in the sheet shows within about a minute. The browser reuses a
  reply for a minute too.
- **Failure:** if Google is slow or down, or the sheet no longer looks like
  the schedule (no date column, no weeks, none of the expected columns, or no
  row for this week), the endpoint answers `503 { error }` with `no-store`.
  The home card then hides itself, and the info base page ("Weekly reset" tab,
  `/infobase/weekly-reset`) says the schedule is unavailable and offers a retry.
  The service worker never caches `/api/`, so offline it says it needs a
  connection: a saved schedule would show last week's rotation.
- **Test:** `node scripts/test-weekly.mjs` runs the parser against
  `scripts/fixtures/weekly-sheet.csv`, a saved copy of the sheet.

## Search suggestions

As you type in the top bar's search box, a list drops down under it
(`js/search-suggest.js`, styled in `css/style.css`) with what matches, in
groups: **Pages & games** (the site's views, the info base's tabs, every
game), **Info base** (the curated tables), **Weapons & armour** and
**Bungie data**. Click or tap a row, or move with the arrow keys and press
Enter, to go straight to that page; the last row, "Search everything for
...", does what Enter alone does (the Bungie data tab, every kind; above its
results are the weapons and armour that have an exotic perk or catalyst of
that name).

- **Where it comes from:** everything but Bungie data is read from the
  device: the game registry and the info base's saved copy in IndexedDB
  (`infobaseTables` and `infobaseGearRows` in `js/infobase.js`). It is
  indexed once, the first time the box is used, and again when the info
  base fires `dct:infobase-data` (new tables or gear lists saved). So it is
  instant and works offline. Bungie data is asked of
  `/api/infobase?bungie=all&match=name` a quarter of a second after the
  typing pauses and is left out when that fails. With `match=name` the
  server searches names only (not descriptions) and puts names that start
  with the text first; an item already listed as a weapon or armour piece is
  not repeated.
- **Order:** at least 2 characters. Whole name, then start of the name, then
  start of a word, then anywhere in it (accents, case and curly apostrophes
  ignored); then shorter names first. Weapons and armour are also found by
  their exotic perks and catalysts, and the row says so ("perk: Memento
  Mori"): a perk's whole name comes right after whole names, anything less
  after every match in a name. Each group shows at most 3 or 4, and 10
  in all: past that, the group with the weakest last row gives way first.
- **Pictures:** Bungie's icon where there is one; when it cannot load, the
  site's own icon for that kind of row shows instead.
- **Accessibility:** the ARIA 1.2 combobox pattern. The box keeps the focus
  and `aria-activedescendant` names the highlighted row; Escape closes the
  list (a second Escape clears the box), Tab closes it, and a polite live
  region says how many suggestions there are once the typing pauses.

## Moving background

A faint tilted marquee of "uwuCorridors" and "Destiny Corridors" sits behind
every page. It is one fixed layer (`.watermark` in `index.html`, styled at the
end of `css/style.css`) whose rows slide with CSS `transform` only: no script
runs it, and its words are CSS content, so they are not page text. Settings
has a "Moving background" choice (Moving, Still, Off), saved as
`moving_background` in the settings and set on `<html>` as `data-motion`
(the pre-paint script in `index.html` sets it first, so nothing flashes).
`prefers-reduced-motion: reduce` keeps it still; print and forced colours hide it.

## Graphics quality

Settings has a "Graphics quality" choice (Ultra, High, Medium, Low), saved as
`graphics_quality`. Everybody starts on Ultra. `js/graphics-quality.js` hands it
to the 3D views. Fishing (`js/fishing/scene.js`) and Destinillion's flight have
their own table of details for each level, and Verity and Oracles only draw more or
less sharply. The raid rooms (Macrocosm) go through `js/play/room-detail.js`: Ultra is High with a
sharper picture, phones and tablets get the medium room at most, and a slow device draws less sharply. Destinillion puts the device in a class (see
"Weak devices" above), and the player's choice is the upper limit. Fishing and Destinillion
also measure their frames and lower their own detail when they run slowly. Fishing
remembers the level it came down to until the page is closed or another one is
picked. It changes level straight away, as Explore does, and the other games when they next open.
Ultra's ponds hold the same things as High's: its extras are a sharper picture, finer
shadows (not on phones, for their memory), clouds, water, rain and light shafts.

## Liquid glass

The top bar, the edge tray, the update bar, the sticky game bars, menus,
dialogs and toasts are liquid glass, to `docs/liquid-glass-spec.md` at the repo
root: they bend the page behind them in Chromium, and are frosted with lit
edges elsewhere. Panels and cards stay flat, and so do the controls over
Destinillion's journey, Fishing's ponds and Explore's maps: the browser would have to draw that
glass again with every frame of the moving scene, which slows the game. `js/glass-page.js` and
`css/liquid-glass.css` are copied from the spec unchanged; `js/glass.js` says
what is glass here, and `css/style.css` gives each piece its colour. Settings'
Graphics quality runs it: Low turns it off, the other levels turn it on.

## Credits

Shown in the page footer and kept here: Destinillion's planet images are from
NASA, NASA/JPL-Caltech, the Space Science Institute, USGS Astrogeology, NASA
Earth Observatory, NASA's Scientific Visualization Studio, Malin Space Science
Systems (Mars's clouds), Johns Hopkins University Applied Physics Laboratory
and the Carnegie Institution of Washington (Mercury), NASA/SDO and the AIA,
EVE, and HMI science teams (the Sun) and NASA/Aubrey Gemignani (its corona).
For Earth's clouds: "We acknowledge the use of imagery provided by services from
NASA's Global Imagery Browse Services (GIBS), part of NASA's Earth Observing
System Data and Information System (EOSDIS)." All are public domain or free to
use with credit, and adapted and colour-graded for the game (`js/play/space/destiny-grades.js`); the game is not endorsed by NASA,
and no NASA logo is used (`images/destinillion/space/CREDITS.md`). Nessus and
Kepler have no real photographs, so they are rebuilt from pictures of Destiny 2, and the
Reef is modelled after pictures of Destiny and Destiny 2, all © Bungie, Inc. The game's
sounds and music are from Destiny 2, picked by the owner, with two CC0 effects from
Freesound by squidge316, stewdio2003, Jofae, xkeril, InMotionAudio and SoundDesignForYou (`sounds/destinillion/CREDITS.md`). The 3D scene is drawn with
[Three.js](https://threejs.org), MIT licence (`vendor/three/LICENSE`). Inter is
under the SIL Open Font Licence (`fonts/OFL.txt`).

## Game sound

Settings has "Game sounds" (off by default) and a volume slider, saved as
`game_sound` and `game_volume` (0 to 1) in the settings. A play screen adds
the same control with `createSoundToggle({ onChange })` from
`js/sound-toggle.js`: a switch button ("Sound on" / "Sound off") and a volume
slider that shows while sound is on. It reads and writes the same two
settings, so the settings window and the play screen always agree.

Destinillion also has music and a jumpship hum that lasts as long as each
flight (`js/play/destinillion-audio.js`, Web Audio). The music is Destiny's own
orbit music, out of the MP3s uploaded for Soundtrack: whole tracks, one at a
time, picked at random with 3 seconds of quiet between them
(`js/play/orbit-music.js`). Each game starts with another one, and none comes
back before all have had a turn. `ORBIT_TRACKS` in `api/_lib/orbit-music.js` says
which tracks count as orbit music. One that isn't uploaded is left out, and
joins in once it is. Each track is made about as loud as the others from the
levels noted at upload. The music needs a connection. It has its own switch and
volume, `game_music` (on by default) and `music_volume`, in the settings and
on the play screen (`createSoundToggle({ isMusic: true })`), and plays only
while "Game sounds" is on. Looking at another browser tab or another page of the
site doesn't stop it (the hum and the effects do go quiet). A run left halfway
leaves its music playing until another game starts (`js/play/game-start.js`) or
it is switched off; a finished run fades it out.

During one of Destiny's yearly events, Destinillion and every pond play one of that
event's songs now and then, never two in a row (`EVENT_CHANCE` in
`js/play/orbit-music.js`). The events are Solstice (20 June to 20 July), Festival
of the Lost (13 October to 3 November) and The Dawning (1 December to 5 January).
The dates and songs are in `js/games/soundtrack-events.js`; the server picks by its own clock,
in UTC. With none of an event's songs uploaded, the usual music plays.

To take a pond out of Fishing, set its `isOpen` to `false` in `PONDS`
(`js/fishing/fish-data.js`) and bump `VERSION` in `sw.js`; `true` brings it back.
It leaves the list, the pond menu, the party lobby, the busy spots and the journal,
together with the fish that live nowhere else (unless the player has caught them).
Leave its line and the fish's `ponds` as they are, since shared trips and Explore
still use them, and keep at least one pond open. Places in Explore have the same
switch in `js/explore/places.js`; the two don't follow each other.

Fishing plays the music of the place the pond is in with the same player
(`js/fishing/fishing-music.js`), with 5 to 7 seconds between tracks and the same
switch, which is in the pond menu. `TRACK_PLACES` in
`js/games/soundtrack-places.js` says where each soundtrack track is heard in the
Destiny games, from the research in `assets-inbox/research/soundtrack/PLACES.md`.
The admin's Soundtrack page shows it as a tag at the end of each track's line.
A pond in a raid or a social space (`musicPlace` in `js/fishing/fish-data.js`) plays
that place's own music, or its destination's while none of its own is uploaded
(`NEARBY_PLACES` in the same file). A pond in a
place with nothing uploaded has no music, only the water. Leaving
the pond fades the music out; looking at another browser tab doesn't. Explore's maps
play their place's music the same way (`musicPlace` in `js/explore/places.js`, which
has to be on `POND_PLACES`, or the server says 404 and the map is silent).

A map can also have a `jukebox` in `js/explore/places.js` (`at` and `song`, played by `js/explore/jukebox.js`):
a short bit of one song that starts when an orb comes near, while the place's own music steps back. The old
Tower has one, with `/api/clip?jukebox=1`.

Clarity Control has a ride (`js/explore/ride.js`, its picture in `rooms/atraks-ride*.js`): whoever flies into one of
the pods is taken from the crypt up to the station or back down, with a Skip button, and is in an area of their own on
the way so the others don't see them. Its lower airlock is a door to another map, the Morning
Star (`js/explore/map-doors.js`): one flies through and comes out of the door on the other side. In a party the host
opens it for everybody.

From the Tower of Destiny 2 one sees the ruin of the old Tower on the City's wall (`rooms/tower-two-old.js`, its measures
in `rooms/tower-two-old-plan.js`). Whoever flies up to it goes into the Destiny 1 Tower in a flash of light
(`rooms/tower-two-old-way.js`), by hand only: glides and jumps never set it off. In a party the host takes everybody along.
The mountains round both Towers are over 10 km away, so their `backdropReach` in `js/explore/places.js` has to be the real
distance, or the camera (`js/explore/view-far.js`) cuts them off.

In Firefox that music plays through a plain `<audio>` element
(`js/play/plain-audio.js`) and not through Web Audio, and the mixer of the pond
sounds is thrown away while the tab is hidden and made anew on the way back.
Firefox mixes all of a page's audio contexts into one stream, so one that breaks
would silence everything. In every browser, sound and music are asked to run again
when the page is shown, gets the focus, or finds its audio stopped.

Soundtrack is the exception: the music is the question, so it plays whether
or not "Game sounds" is on. Its volume slider is the same `game_volume`. It
plays through a plain `<audio>` element, which an iPhone's silent switch
doesn't mute. iOS ignores an `<audio>` element's volume, so there the phone's
own buttons set how loud it is.

## Offline

`sw.js` precaches the shell (HTML, CSS, JS, icons, manifest) and the self-hosted Inter font.
Pictures (`/api/image`) are cached the first time they are seen, only when
the reply is ok. Everything else under `/api/` is never cached by the service
worker. The info base keeps its
own copy in IndexedDB, except its Bungie data tab (some 56,000 entries),
which is searched on the server and says so when offline. Destinillion's
Daily set needs a connection and says so. Destinillion's, Oracles',
Verity's and Shuro Chi's sound files are precached (they play through `<audio>` elements,
whose byte range requests the worker answers from the precache). The 3D
games' big files (the one Three.js build every scene shares, the planet maps
this device uses (its class and the chosen quality, see `js/play/space/map-plan.js`), Fishing's recordings, and Destinillion's flight
hum once it is played with sound on) are kept the first time a
game that needs them starts (Destinillion's when its loading screen is done), even on a first visit (`js/offline-warm.js`
sends the worker the `warm-destinillion` message with the list, and the
worker fetches them itself; anything on its `JOURNEY_FILES` list a scene
loads is also kept). They live in a cache that outlives updates
(`destinycorridors-journey-v1`), so the 3D games work offline after one
game, and still do after the next update (when a new Three.js build gets a new
name, the updated worker fetches it at install if the old one was kept);
Destinillion's Unlimited builds its
sets from the info base's saved copy (offline runs never count toward the
answer percentages). Soundtrack needs a connection and says so: its clips
(`/api/clip`) are never kept by the service worker, only by the browser's own
cache.

**Bump `VERSION` in `sw.js` with every change to a file it caches**, or
visitors keep the old copy. The update bar then offers the new one.

Every new version also gets an entry in `PATCHNOTES.md` in the project root,
marked `(small)` when players won't notice it. Then run
`node scripts/build-patch-notes.mjs`, which writes what the Patch notes page
shows (`patch-notes.json`). See `scripts/README.md`.

## Local storage keys

All start with `destinycorridors.`: `settings`, `trayOpen`, `session`,
`clientKey`, `party`, `replaySpeed`, `orbitMusic` (the id of the last track
Destinillion played, so the next visit starts with another), `variant.<game id>` (the last
choice picked for a game with choices, such as Close Up's weapons),
`destinillion.daily` (`{ day, score, tiers }`: the last Daily run this
browser finished, for "You played today"), `destinillion.seconds`
(Unlimited's time per prompt), `destinillion.flying` (a mark for each tab, there while its 3D
game is open and in sight, so a crash shows at the next visit),
`destinillion.lighter` (`{ steps, crashes, until, quality }`: how many classes
lighter this device plays) and `dailyRun` (an
unfinished ranked Daily run, kept by `js/engine/client.js` so a reload can
carry it on: game, ticket, seed, the redacted context, the log so far and
the prompts and reveals already shown; forgotten once the run is finished).

## Running locally

Use `vercel dev`, with a `.env` copied from `.env.example`: it runs the API and
the rewrites in `vercel.json` that send `/games`, `/infobase`, `/boards`, `/party`,
`/account`, `/patch-notes` and `/join` to the page. A plain static server (`python -m
http.server`) only serves `/`; the other paths give a 404 there.

When adding a view, add its path to the rewrites in `vercel.json` and to
`SITE_PATHS` in `sw.js`.
