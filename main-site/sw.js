// Service worker for Destiny Corridors Trivia.
//
// BUMP VERSION ON EVERY CHANGE TO THIS SITE. Not only when this file
// changes: any edit under main-site/ is a new build, and the browser only
// sees an update when this file differs byte for byte.
//
// What happens to each request:
//
//   navigation              the shell this worker owns, network if absent;
//                           /join and /r paths (and ?r= / ?watch= on /) are
//                           the site page too
//   /api/image              pictures the page asks for by token or question id
//                           (js/image-blob.js): kept for offline, only ok
//                           answers
//   /api/ (anything else)   not intercepted: rounds need the network
//   /patch-notes.json       network first, for the notes of a version this
//                           worker does not have yet; its own copy when
//                           offline or slow
//   same origin assets      cache first (this includes the site's own pictures,
//                           which the page fetches and shows as blob: URLs)
//   /sounds/ range requests answered from the cache when the file is there
//                           (an <audio> element asks for byte ranges)
//   Google Fonts            cache first, in a cache that outlives versions
//   other cross origin      not intercepted (analytics)
//   anything but GET        not intercepted
//
// Rules that are easy to break here:
//
// 1. skipWaiting and clients.claim happen only when a person presses Reload
//    on the update bar, which posts 'skip-waiting'. Neither appears in
//    install or activate.
//
// 2. Navigations are answered from this worker's own shell, not the network.
//    The shell's modules are cache first, so a network page would pair a new
//    index.html with the previous build's JavaScript. New versions arrive
//    through the update bar, all at once.
//
// 3. Precache entries are fetched one at a time with cache: 'reload'. addAll
//    fails the whole install on one bad path, and without 'reload' a bumped
//    worker can fill its new cache from the HTTP cache's old files.
//
// 4. Nothing under /api/ is ever cached, except /api/image, and only answers
//    that are ok. A cached round or leaderboard is a wrong answer, not a
//    stale one; a picture never changes under its address. A picture's
//    address is the only cache key (cache.match ignores request headers), so
//    uploaded pictures live in their own cache that the page empties on sign
//    out (forgetPrivatePictures in js/image-blob.js).
//
// 5. The 3D games' big files (Three.js, about 600 KB, which Destinillion,
//    Oracles, Verity, the raid and dungeon games and Fishing all share; Destinillion's planet maps; and
//    the recordings Fishing and Destinillion fetch whole) are not precached for everybody. The first game
//    asks the worker for the files its device uses (the 'warm-destinillion'
//    message, with the list, from js/offline-warm.js; the worker fetches them
//    itself, so this works on a first visit the worker does not control
//    yet), and anything on JOURNEY_FILES a game fetches is kept too. They go
//    in the JOURNEY cache, which outlives versions (its files change name
//    when they change), so the games keep working offline after an update.
//    When the Three.js build is renamed, install (and activate) fetch the new
//    one if the old one was kept (carryOverThree), so that still holds.
//    Destinillion's, Oracles', Verity's and Shuro Chi's sound files are precached: those
//    games play them through js/sound.js, whose <audio> elements ask for byte
//    ranges, and soundRange answers ranges from the shell cache only. Fishing's
//    recordings and Destinillion's flight hum are fetched whole for Web Audio,
//    so they can live here.

const VERSION = "destinycorridors-v202";

const SHELL = `destinycorridors-shell-${VERSION}`;

// Google Fonts, which only the 404 page still asks for (the site's own Inter
// is self-hosted and precached). Not versioned: a font file does not change.
const FONTS = "destinycorridors-fonts-v1";

// Pictures the site's own /api/image sends. Not versioned, and capped so a
// long browsing session cannot grow either cache without limit.
//   IMAGES          Bungie and wiki pictures (?token=...): the same for
//                   everybody, so cache first
//   PRIVATE_IMAGES  uploaded question pictures (?id=...): only for whoever
//                   may see them, so network first. The same name as
//                   PRIVATE_IMAGE_CACHE in js/image-blob.js.
// The old "destinycorridors-images" cache (Supabase addresses) is not kept,
// so activate drops it.
const IMAGES = "destinycorridors-images-v2";
const IMAGE_LIMIT = 400;
const PRIVATE_IMAGES = "destinycorridors-uploads";
const PRIVATE_IMAGE_LIMIT = 100;

// The 3D games' big files (JOURNEY_FILES). Not versioned: they outlive
// updates, and activate drops any file no longer on the list.
const JOURNEY = "destinycorridors-journey-v1";

// What the Patch notes page shows, and how long the network gets to send it
// before this worker's own copy is used.
const PATCH_NOTES_FILE = "/patch-notes.json";
const PATCH_NOTES_WAIT_MILLISECONDS = 3000;

// Everything else is deleted on activate, including the template's old
// bare "destinycorridors-v142" cache (the shell cache is named differently).
const KEEP = new Set([SHELL, FONTS, IMAGES, PRIVATE_IMAGES, JOURNEY]);

// Addresses the browser asks for. "/index.html" is absent because cleanUrls
// redirects it to "/", and a redirected response cannot answer a
// navigation. 404.html is absent: offline, an unknown path gets the shell.
// The og:image is absent because only crawlers fetch it.
const PRECACHE = [
  "/",
  "/css/theme.css",
  "/css/liquid-glass.css",
  "/css/style.css",
  "/css/engine.css",
  "/css/party.css",
  "/css/account.css",
  "/css/infobase.css",
  "/css/home.css",
  "/css/games.css",
  "/css/play.css",
  "/css/sound.css",
  "/css/soundtrack.css",
  "/css/oracles.css",
  "/css/verity.css",
  "/css/macrocosm.css",
  "/css/the-vault.css",
  "/css/crypt-security.css",
  "/css/solve-the-riddle.css",
  "/css/hexahedron.css",
  "/css/shuro-chi.css",
  "/css/warpriest.css",
  "/css/iatros.css",
  "/css/reestablish-power.css",
  "/css/wide-games.css",
  "/css/fishing.css",
  "/css/fishing-scene.css",
  "/css/explore.css",
  "/css/patch-notes.css",
  "/patch-notes.json",

  "/js/app.js",
  "/js/api.js",
  "/js/ui.js",
  "/js/smooth-caret.js",
  "/js/icons.js",
  "/js/full-screen.js",
  "/js/theme.js",
  "/js/graphics-quality.js",
  "/js/glass.js",
  "/js/glass-page.js",
  "/js/settings.js",
  "/js/sound.js",
  "/js/sound-toggle.js",
  "/js/offline-warm.js",
  "/js/image-blob.js",
  "/js/tray.js",
  "/js/router.js",
  "/js/search-suggest.js",
  "/js/update-bar.js",
  "/js/home.js",
  "/js/games.js",
  "/js/infobase.js",
  "/js/infobase-perks.js",
  "/js/infobase-picker.js",
  "/js/weekly.js",
  "/js/soundtrack/library-view.js",
  "/js/leaderboard.js",
  "/js/name-prompt.js",
  "/js/display-names.js",
  "/js/word-filter.js",
  "/js/party.js",
  "/js/account.js",
  "/js/patch-notes.js",
  "/js/qr.js",
  "/js/engine/seed.js",
  "/js/engine/session.js",
  "/js/engine/rules.js",
  "/js/engine/record.js",
  "/js/engine/replay.js",
  "/js/engine/replay-view.js",
  "/js/engine/share.js",
  "/js/engine/score-message.js",
  "/js/engine/score-view.js",
  "/js/engine/start-panel.js",
  "/js/engine/client.js",
  "/js/engine/p2p.js",
  "/js/games/index.js",
  "/js/games/weapons.js",
  "/js/games/flavour-core.js",
  "/js/games/flavour-text.js",
  "/js/games/flavour-text-armour.js",
  "/js/games/soundtrack.js",
  "/js/games/soundtrack-catalogue.js",
  "/js/games/soundtrack-clips.js",
  "/js/games/soundtrack-places.js",
  "/js/games/soundtrack-tracks.js",
  "/js/games/close-up.js",
  "/js/games/close-up-aims.js",
  "/js/games/timeline.js",
  "/js/games/destinillion.js",
  "/js/games/destinillion-names.js",
  "/js/games/destinillion-prompts.js",
  "/js/games/destinillion-route.js",
  "/js/play/game-start.js",
  "/js/play/host.js",
  "/js/play/flavour-text.js",
  "/js/play/flavour-text-armour.js",
  "/js/play/soundtrack.js",
  "/js/play/soundtrack-audio.js",
  "/js/play/close-up.js",
  "/js/play/timeline.js",
  "/js/play/destinillion.js",
  "/js/play/destinillion-audio.js",
  "/js/play/orbit-music.js",
  "/js/play/plain-audio.js",
  "/js/play/sound-loop.js",
  "/js/play/destinillion-bodies.js",
  "/js/play/destinillion-hangar.js",
  "/js/play/destinillion-journey.js",
  "/js/play/destinillion-loading.js",
  "/js/play/destinillion-trouble.js",
  "/js/play/name-combo.js",
  "/js/play/rules-html.js",
  "/js/play/party-play.js",
  "/js/play/space/atmosphere.js",
  "/js/play/space/context.js",
  "/js/play/space/destiny-grades.js",
  "/js/play/space/device.js",
  "/js/play/space/dreadnaught-ship.js",
  "/js/play/space/earth.js",
  "/js/play/space/glare.js",
  "/js/play/space/jupiter.js",
  "/js/play/space/kepler.js",
  "/js/play/space/leviathan-shape.js",
  "/js/play/space/leviathan-ship.js",
  "/js/play/space/levels.js",
  "/js/play/space/map-plan.js",
  "/js/play/space/maps.js",
  "/js/play/space/mars.js",
  "/js/play/space/memory.js",
  "/js/play/space/neptune.js",
  "/js/play/space/nessus-globe.js",
  "/js/play/space/noise.js",
  "/js/play/space/particles.js",
  "/js/play/space/rock-worlds.js",
  "/js/play/space/rocks.js",
  "/js/play/space/saturn.js",
  "/js/play/space/sky.js",
  "/js/play/space/shaped-rocks.js",
  "/js/play/space/ship.js",
  "/js/play/space/reef.js",
  "/js/play/space/small-bodies.js",
  "/js/play/space/star-catalogue.js",
  "/js/play/space/sun.js",
  "/js/play/space/surface.js",
  "/js/play/space/venus.js",
  "/js/play/space/waiting.js",
  "/js/games/oracles.js",
  "/js/games/verity-bots.js",
  "/js/games/verity-looks.js",
  "/js/games/verity-ops.js",
  "/js/games/verity-rules.js",
  "/js/games/verity-shapes.js",
  "/js/games/verity-view.js",
  "/js/games/verity.js",
  "/js/games/the-vault.js",
  "/js/games/the-vault-bots.js",
  "/js/games/the-vault-ops.js",
  "/js/games/the-vault-rules.js",
  "/js/games/the-vault-symbols.js",
  "/js/games/the-vault-view.js",
  "/js/games/warpriest-bots.js",
  "/js/games/warpriest-ops.js",
  "/js/games/warpriest-rules.js",
  "/js/games/warpriest-view.js",
  "/js/games/warpriest.js",
  "/js/play/oracles-scene.js",
  "/js/play/oracles.js",
  "/js/play/verity-scene-common.js",
  "/js/play/verity-scene-hall.js",
  "/js/play/verity-scene-inside.js",
  "/js/play/verity.js",
  "/js/games/macrocosm.js",
  "/js/games/macrocosm-bots.js",
  "/js/games/macrocosm-ops.js",
  "/js/games/macrocosm-rules.js",
  "/js/games/macrocosm-view.js",
  "/js/play/macrocosm-art.js",
  "/js/play/macrocosm-scene-curtain.js",
  "/js/play/macrocosm-scene-figures.js",
  "/js/play/macrocosm-scene-growths.js",
  "/js/play/macrocosm-scene-planets.js",
  "/js/play/macrocosm-scene-paint.js",
  "/js/play/macrocosm-scene-room.js",
  "/js/play/macrocosm-scene-shapes.js",
  "/js/play/macrocosm-scene-wide.js",
  "/js/play/macrocosm-scene.js",
  "/js/play/macrocosm.js",
  "/js/play/room-detail.js",
  "/js/play/the-vault-art.js",
  "/js/play/the-vault-scene-figures.js",
  "/js/play/the-vault-scene-glow.js",
  "/js/play/the-vault-scene-light.js",
  "/js/play/the-vault-scene-machine.js",
  "/js/play/the-vault-scene-paint.js",
  "/js/play/the-vault-scene-room.js",
  "/js/play/the-vault-scene-shapes.js",
  "/js/play/the-vault-scene.js",
  "/js/play/the-vault.js",
  "/js/games/crypt-security.js",
  "/js/games/crypt-security-bots.js",
  "/js/games/crypt-security-ops.js",
  "/js/games/crypt-security-rules.js",
  "/js/games/crypt-security-view.js",
  "/js/play/crypt-security-map.js",
  "/js/play/crypt-security-scene-basement.js",
  "/js/play/crypt-security-scene-figures.js",
  "/js/play/crypt-security-scene-kit.js",
  "/js/play/crypt-security-scene-light.js",
  "/js/play/crypt-security-scene-paint.js",
  "/js/play/crypt-security-scene-plan.js",
  "/js/play/crypt-security-scene-things.js",
  "/js/play/crypt-security-scene-upstairs.js",
  "/js/play/crypt-security-scene.js",
  "/js/play/crypt-security.js",
  "/js/games/solve-the-riddle-bots.js",
  "/js/games/solve-the-riddle-map.js",
  "/js/games/solve-the-riddle-ops.js",
  "/js/games/solve-the-riddle-rules.js",
  "/js/games/solve-the-riddle-view.js",
  "/js/games/solve-the-riddle.js",
  "/js/play/solve-the-riddle-art.js",
  "/js/play/solve-the-riddle-plan.js",
  "/js/play/solve-the-riddle-scene-figures.js",
  "/js/play/solve-the-riddle-scene-glow.js",
  "/js/play/solve-the-riddle-scene-halls.js",
  "/js/play/solve-the-riddle-scene-paint.js",
  "/js/play/solve-the-riddle-scene-places.js",
  "/js/play/solve-the-riddle-scene-stone.js",
  "/js/play/solve-the-riddle-scene-things.js",
  "/js/play/solve-the-riddle-scene.js",
  "/js/play/solve-the-riddle.js",
  "/js/games/hexahedron.js",
  "/js/games/hexahedron-bots.js",
  "/js/games/hexahedron-ops.js",
  "/js/games/hexahedron-rules.js",
  "/js/games/hexahedron-view.js",
  "/js/play/hexahedron-art.js",
  "/js/play/hexahedron-scene-figures.js",
  "/js/play/hexahedron-scene-glow.js",
  "/js/play/hexahedron-scene-paint.js",
  "/js/play/hexahedron-scene-room.js",
  "/js/play/hexahedron-scene.js",
  "/js/play/hexahedron.js",
  "/js/games/shuro-chi-bots.js",
  "/js/games/shuro-chi-ops.js",
  "/js/games/shuro-chi-rules.js",
  "/js/games/shuro-chi-view.js",
  "/js/games/shuro-chi.js",
  "/js/play/last-wish-symbols.js",
  "/js/play/shuro-chi-scene-effects.js",
  "/js/play/shuro-chi-scene-figures.js",
  "/js/play/shuro-chi-scene-hall.js",
  "/js/play/shuro-chi-scene-kit.js",
  "/js/play/shuro-chi-scene-paint.js",
  "/js/play/shuro-chi-scene-pergola.js",
  "/js/play/shuro-chi-scene-plates.js",
  "/js/play/shuro-chi-scene-shapes.js",
  "/js/play/shuro-chi-scene-taken.js",
  "/js/play/shuro-chi-scene.js",
  "/js/play/shuro-chi.js",
  "/js/play/warpriest-picture.js",
  "/js/play/warpriest-scene-armour.js",
  "/js/play/warpriest-scene-boss.js",
  "/js/play/warpriest-scene-clay.js",
  "/js/play/warpriest-scene-effects.js",
  "/js/play/warpriest-scene-figures.js",
  "/js/play/warpriest-scene-guardians.js",
  "/js/play/warpriest-scene-gun.js",
  "/js/play/warpriest-scene-kit.js",
  "/js/play/warpriest-scene-hall.js",
  "/js/play/warpriest-scene-light.js",
  "/js/play/warpriest-scene-paint.js",
  "/js/play/warpriest-scene-sculpt.js",
  "/js/play/warpriest-scene-shapes.js",
  "/js/play/warpriest-scene-surfaces.js",
  "/js/play/warpriest-scene.js",
  "/js/play/warpriest.js",
  "/js/games/iatros-beat.js",
  "/js/games/iatros-bots.js",
  "/js/games/iatros-ops.js",
  "/js/games/iatros-rules.js",
  "/js/games/iatros-score.js",
  "/js/games/iatros-state.js",
  "/js/games/iatros-view.js",
  "/js/games/iatros.js",
  "/js/play/iatros-jobs.js",
  "/js/play/iatros-lag.js",
  "/js/play/iatros-pulse.js",
  "/js/play/iatros-scene-build.js",
  "/js/play/iatros-scene-cave.js",
  "/js/play/iatros-scene-figures.js",
  "/js/play/iatros-scene-glow.js",
  "/js/play/iatros-scene-light.js",
  "/js/play/iatros-scene-machine.js",
  "/js/play/iatros-scene-paint.js",
  "/js/play/iatros-scene-shade.js",
  "/js/play/iatros-scene-solids.js",
  "/js/play/iatros-scene.js",
  "/js/play/iatros-words.js",
  "/js/play/iatros.js",
  "/js/games/reestablish-power-bots.js",
  "/js/games/reestablish-power-map.js",
  "/js/games/reestablish-power-ops.js",
  "/js/games/reestablish-power-rules.js",
  "/js/games/reestablish-power-view.js",
  "/js/games/reestablish-power.js",
  "/js/play/reestablish-power-art.js",
  "/js/play/reestablish-power-scene-cables.js",
  "/js/play/reestablish-power-scene-cameras.js",
  "/js/play/reestablish-power-scene-figures.js",
  "/js/play/reestablish-power-scene-glow.js",
  "/js/play/reestablish-power-scene-paint.js",
  "/js/play/reestablish-power-scene-parts.js",
  "/js/play/reestablish-power-scene-rooms.js",
  "/js/play/reestablish-power-scene-shapes.js",
  "/js/play/reestablish-power-scene-surface.js",
  "/js/play/reestablish-power-scene-town.js",
  "/js/play/reestablish-power-scene-walk.js",
  "/js/play/reestablish-power-scene.js",
  "/js/play/reestablish-power.js",
  "/js/play/coop-core.js",
  "/js/fishing/activity.js",
  "/js/fishing/corner-noise.js",
  "/js/fishing/fish-data.js",
  "/js/fishing/fish-models.js",
  "/js/fishing/fish-thumbnails.js",
  "/js/fishing/fishing-music.js",
  "/js/fishing/fishing-sounds.js",
  "/js/fishing/focus-meter.js",
  "/js/fishing/journal-view.js",
  "/js/fishing/journal.js",
  "/js/fishing/fishing-bot.js",
  "/js/fishing/chat.js",
  "/js/fishing/chat-box.js",
  "/js/fishing/live-pond.js",
  "/js/fishing/options.js",
  "/js/fishing/haptics.js",
  "/js/fishing/species/index.js",
  "/js/fishing/species/flat.js",
  "/js/fishing/species/long.js",
  "/js/fishing/species/classic.js",
  "/js/fishing/species/swift.js",
  "/js/fishing/species/armoured.js",
  "/js/fishing/species/shell.js",
  "/js/fishing/species/deep.js",
  "/js/fishing/species/ocean.js",
  "/js/fishing/species/river.js",
  "/js/fishing/species/seabed.js",
  "/js/fishing/species/shells.js",
  "/js/fishing/species/slim.js",
  "/js/fishing/species/garden.js",
  "/js/fishing/species/pools.js",
  "/js/fishing/party-shore.js",
  "/js/fishing/party-wire.js",
  "/js/fishing/pond-company.js",
  "/js/fishing/pond-headcount.js",
  "/js/fishing/realtime-address.js",
  "/js/fishing/pond-view.js",
  "/js/fishing/screenshot.js",
  "/js/fishing/ponds/builders.js",
  "/js/fishing/ponds/looks.js",
  "/js/fishing/ponds/edz-backdrop.js",
  "/js/fishing/ponds/edz-church.js",
  "/js/fishing/ponds/edz-town.js",
  "/js/fishing/ponds/fishing-set.js",
  "/js/fishing/ponds/raft-edge.js",
  "/js/fishing/ponds/nessus.js",
  "/js/fishing/ponds/nessus-shore.js",
  "/js/fishing/ponds/nessus-plants.js",
  "/js/fishing/ponds/nessus-cut-stone.js",
  "/js/fishing/ponds/nessus-look.js",
  "/js/fishing/ponds/throne-world.js",
  "/js/fishing/ponds/throne-world-look.js",
  "/js/fishing/ponds/throne-world-parts.js",
  "/js/fishing/ponds/boundless-horizon.js",
  "/js/fishing/ponds/boundless-horizon-trees.js",
  "/js/fishing/ponds/boundless-horizon-statue.js",
  "/js/fishing/ponds/boundless-horizon-relief.js",
  "/js/fishing/ponds/boundless-horizon-falls.js",
  "/js/fishing/ponds/boundless-horizon-cliffs.js",
  "/js/fishing/ponds/boundless-horizon-banks.js",
  "/js/fishing/ponds/boundless-horizon-look.js",
  "/js/fishing/ponds/boundless-horizon-parts.js",
  "/js/fishing/ponds/drowned-wishes.js",
  "/js/fishing/ponds/drowned-wishes-look.js",
  "/js/fishing/ponds/drowned-wishes-parts.js",
  "/js/fishing/ponds/forgotten-shore.js",
  "/js/fishing/ponds/forgotten-shore-wrecks.js",
  "/js/fishing/ponds/forgotten-shore-stuff.js",
  "/js/fishing/ponds/forgotten-shore-ship.js",
  "/js/fishing/ponds/forgotten-shore-quay.js",
  "/js/fishing/ponds/forgotten-shore-look.js",
  "/js/fishing/ponds/forgotten-shore-parts.js",
  "/js/fishing/ponds/selina-morass.js",
  "/js/fishing/ponds/selina-morass-wood.js",
  "/js/fishing/ponds/selina-morass-tree.js",
  "/js/fishing/ponds/selina-morass-hut.js",
  "/js/fishing/ponds/selina-morass-far.js",
  "/js/fishing/ponds/selina-morass-look.js",
  "/js/fishing/ponds/sanctified-mind.js",
  "/js/fishing/ponds/sanctified-mind-cliffs.js",
  "/js/fishing/ponds/sanctified-mind-look.js",
  "/js/fishing/ponds/sanctified-mind-machines.js",
  "/js/fishing/ponds/valley-eternity.js",
  "/js/fishing/ponds/valley-eternity-ruins.js",
  "/js/fishing/ponds/valley-eternity-look.js",
  "/js/fishing/ponds/valley-eternity-parts.js",
  "/js/fishing/ponds/midtown.js",
  "/js/fishing/ponds/midtown-canal.js",
  "/js/fishing/ponds/midtown-city.js",
  "/js/fishing/ponds/midtown-look.js",
  "/js/fishing/ponds/simulant-past.js",
  "/js/fishing/ponds/simulant-past-stone.js",
  "/js/fishing/ponds/simulant-past-ruins.js",
  "/js/fishing/ponds/simulant-past-land.js",
  "/js/fishing/ponds/simulant-past-look.js",
  "/js/fishing/ponds/simulant-past-sky.js",
  "/js/fishing/ponds/simulant-past-trees.js",
  "/js/fishing/ponds/simulant-past-vex.js",
  "/js/fishing/ponds/sunken-lair.js",
  "/js/fishing/ponds/sunken-lair-camp.js",
  "/js/fishing/ponds/sunken-lair-cave.js",
  "/js/fishing/ponds/sunken-lair-look.js",
  "/js/fishing/ponds/sunken-lair-sphere.js",
  "/js/fishing/ponds/sunken-lair-things.js",
  "/js/fishing/ponds/the-farm.js",
  "/js/fishing/ponds/the-farm-jetty.js",
  "/js/fishing/ponds/the-farm-look.js",
  "/js/fishing/ponds/the-farm-shore.js",
  "/js/fishing/ponds/the-farm-sky.js",
  "/js/fishing/ponds/mothyards.js",
  "/js/fishing/ponds/mothyards-far.js",
  "/js/fishing/ponds/mothyards-look.js",
  "/js/fishing/ponds/mothyards-planes.js",
  "/js/fishing/ponds/mothyards-shore.js",
  "/js/fishing/ponds/neomuna-pouka-pond-fish.js",
  "/js/fishing/ponds/neomuna-pouka-pond-leaves.js",
  "/js/fishing/ponds/neomuna-pouka-pond-look.js",
  "/js/fishing/ponds/neomuna-pouka-pond-plants.js",
  "/js/fishing/ponds/neomuna-pouka-pond-poukas.js",
  "/js/fishing/ponds/neomuna-pouka-pond-rim.js",
  "/js/fishing/ponds/neomuna-pouka-pond-room.js",
  "/js/fishing/ponds/neomuna-pouka-pond-shapes.js",
  "/js/fishing/ponds/neomuna-pouka-pond-water.js",
  "/js/fishing/ponds/neomuna-pouka-pond-waterfall.js",
  "/js/fishing/ponds/neomuna-pouka-pond.js",
  "/js/fishing/ponds/gardens-of-esila-cards.js",
  "/js/fishing/ponds/gardens-of-esila-dome.js",
  "/js/fishing/ponds/gardens-of-esila-look.js",
  "/js/fishing/ponds/gardens-of-esila-plants.js",
  "/js/fishing/ponds/gardens-of-esila-rocks.js",
  "/js/fishing/ponds/gardens-of-esila-saucer.js",
  "/js/fishing/ponds/gardens-of-esila-shore.js",
  "/js/fishing/ponds/gardens-of-esila-sky.js",
  "/js/fishing/ponds/gardens-of-esila.js",
  "/js/fishing/ponds/the-landing-bank.js",
  "/js/fishing/ponds/the-landing-brush.js",
  "/js/fishing/ponds/the-landing-garden.js",
  "/js/fishing/ponds/the-landing-house.js",
  "/js/fishing/ponds/the-landing-leaves.js",
  "/js/fishing/ponds/the-landing-look.js",
  "/js/fishing/ponds/the-landing-pillars.js",
  "/js/fishing/ponds/the-landing-shapes.js",
  "/js/fishing/ponds/the-landing-sky.js",
  "/js/fishing/ponds/the-landing-statue.js",
  "/js/fishing/ponds/the-landing-terraces.js",
  "/js/fishing/ponds/the-landing.js",
  "/js/fishing/ponds/dark-forest-bank.js",
  "/js/fishing/ponds/dark-forest-islet.js",
  "/js/fishing/ponds/dark-forest-look.js",
  "/js/fishing/ponds/dark-forest-sky.js",
  "/js/fishing/ponds/dark-forest-trees.js",
  "/js/fishing/ponds/dark-forest-wood.js",
  "/js/fishing/ponds/dark-forest.js",
  "/js/fishing/ponds/selina-morass-parts.js",
  "/js/fishing/ponds/sinking-docks.js",
  "/js/fishing/ponds/sinking-docks-steel.js",
  "/js/fishing/ponds/sinking-docks-rigs.js",
  "/js/fishing/ponds/sinking-docks-kemphaan.js",
  "/js/fishing/ponds/sinking-docks-arcology.js",
  "/js/fishing/ponds/sinking-docks-look.js",
  "/js/fishing/ponds/sinking-docks-parts.js",
  "/js/fishing/ponds/well-of-infinitude.js",
  "/js/fishing/ponds/well-of-infinitude-look.js",
  "/js/fishing/pouka-visits.js",
  "/js/fishing/rules.js",
  "/js/fishing/scene-anglers.js",
  "/js/fishing/scene-gear.js",
  "/js/fishing/scene-parts.js",
  "/js/fishing/scene-banks.js",
  "/js/fishing/scene-cave.js",
  "/js/fishing/scene-meadow.js",
  "/js/fishing/scene-mirror.js",
  "/js/fishing/scene-paintings.js",
  "/js/fishing/scene-rock-paint.js",
  "/js/fishing/scene-plants.js",
  "/js/fishing/scene-ponds.js",
  "/js/fishing/scene-shore.js",
  "/js/fishing/scene-wall.js",
  "/js/fishing/scene-wall-splash.js",
  "/js/fishing/scene-sparks.js",
  "/js/fishing/scene-post.js",
  "/js/fishing/scene-sky.js",
  "/js/fishing/scene-terrain.js",
  "/js/fishing/scene-water.js",
  "/js/fishing/scene-weather.js",
  "/js/fishing/scene.js",
  "/js/fishing/screen.js",
  "/js/fishing/session.js",
  "/js/fishing/shared-clock.js",
  "/js/fishing/shore-places.js",
  "/js/fishing/steady-timer.js",
  "/js/fishing/still-weather.js",
  "/js/fishing/textures.js",
  "/js/fishing/trip-view.js",
  "/js/fishing/trip.js",
  "/js/fishing/weather.js",
  "/js/explore/colours.js",
  "/js/explore/company.js",
  "/js/explore/controls.js",
  "/js/explore/door-sounds.js",
  "/js/explore/explore-wire.js",
  "/js/explore/fall-sounds.js",
  "/js/explore/finish-looks.js",
  "/js/explore/finish.js",
  "/js/explore/flight.js",
  "/js/explore/follow.js",
  "/js/explore/hearing.js",
  "/js/explore/jukebox.js",
  "/js/explore/limits.js",
  "/js/explore/live-key.js",
  "/js/explore/live-map.js",
  "/js/explore/loading.js",
  "/js/explore/map-doors.js",
  "/js/explore/map-view.js",
  "/js/explore/mist-sea.js",
  "/js/explore/options.js",
  "/js/explore/orbs-matterspark.js",
  "/js/explore/orbs-shaders.js",
  "/js/explore/orbs-trails.js",
  "/js/explore/orbs.js",
  "/js/explore/party-walk.js",
  "/js/explore/path-teller.js",
  "/js/explore/picker.js",
  "/js/explore/place-search.js",
  "/js/explore/places.js",
  "/js/explore/pond-wake.js",
  "/js/explore/pond-world.js",
  "/js/explore/ride-sounds.js",
  "/js/explore/ride.js",
  "/js/explore/room-weather.js",
  "/js/explore/room-world.js",
  "/js/explore/screen.js",
  "/js/explore/secret-way.js",
  "/js/explore/slow-device.js",
  "/js/explore/sounds.js",
  "/js/explore/still-world.js",
  "/js/explore/view-far.js",
  "/js/explore/water-places.js",
  "/js/explore/wind-sounds.js",
  "/js/explore/world.js",
  "/js/explore/ponds/around-kit.js",
  "/js/explore/ponds/boundless-horizon-around-cliffs.js",
  "/js/explore/ponds/boundless-horizon-around-look.js",
  "/js/explore/ponds/boundless-horizon-around-plants.js",
  "/js/explore/ponds/boundless-horizon-around-terrace.js",
  "/js/explore/ponds/boundless-horizon-around.js",
  "/js/explore/ponds/dark-forest-around-dead.js",
  "/js/explore/ponds/dark-forest-around-fragment.js",
  "/js/explore/ponds/dark-forest-around-land.js",
  "/js/explore/ponds/dark-forest-around-look.js",
  "/js/explore/ponds/dark-forest-around-paint.js",
  "/js/explore/ponds/dark-forest-around-plan.js",
  "/js/explore/ponds/dark-forest-around-shard.js",
  "/js/explore/ponds/dark-forest-around-small.js",
  "/js/explore/ponds/dark-forest-around-stone.js",
  "/js/explore/ponds/dark-forest-around-tank.js",
  "/js/explore/ponds/dark-forest-around-things.js",
  "/js/explore/ponds/dark-forest-around-trees.js",
  "/js/explore/ponds/dark-forest-around-water.js",
  "/js/explore/ponds/dark-forest-around.js",
  "/js/explore/ponds/drowned-wishes-around-far.js",
  "/js/explore/ponds/drowned-wishes-around-lair.js",
  "/js/explore/ponds/drowned-wishes-around-land.js",
  "/js/explore/ponds/drowned-wishes-around-light.js",
  "/js/explore/ponds/drowned-wishes-around-look.js",
  "/js/explore/ponds/drowned-wishes-around-plan.js",
  "/js/explore/ponds/drowned-wishes-around-small.js",
  "/js/explore/ponds/drowned-wishes-around-stone.js",
  "/js/explore/ponds/drowned-wishes-around-trees.js",
  "/js/explore/ponds/drowned-wishes-around-water.js",
  "/js/explore/ponds/drowned-wishes-around.js",
  "/js/explore/ponds/edz-around-air.js",
  "/js/explore/ponds/edz-around-arcade.js",
  "/js/explore/ponds/edz-around-backs.js",
  "/js/explore/ponds/edz-around-build.js",
  "/js/explore/ponds/edz-around-crescent.js",
  "/js/explore/ponds/edz-around-dam.js",
  "/js/explore/ponds/edz-around-ground.js",
  "/js/explore/ponds/edz-around-houses.js",
  "/js/explore/ponds/edz-around-look.js",
  "/js/explore/ponds/edz-around-plan.js",
  "/js/explore/ponds/edz-around-plants.js",
  "/js/explore/ponds/edz-around-ruin.js",
  "/js/explore/ponds/edz-around-save.js",
  "/js/explore/ponds/edz-around-square.js",
  "/js/explore/ponds/edz-around-street.js",
  "/js/explore/ponds/edz-around-town.js",
  "/js/explore/ponds/edz-around-trees.js",
  "/js/explore/ponds/edz-around-west.js",
  "/js/explore/ponds/edz-around-wrecks.js",
  "/js/explore/ponds/edz-around.js",
  "/js/explore/ponds/forgotten-shore-around-hill.js",
  "/js/explore/ponds/forgotten-shore-around-hull.js",
  "/js/explore/ponds/forgotten-shore-around-land.js",
  "/js/explore/ponds/forgotten-shore-around-look.js",
  "/js/explore/ponds/forgotten-shore-around-paint.js",
  "/js/explore/ponds/forgotten-shore-around-plan.js",
  "/js/explore/ponds/forgotten-shore-around-plants.js",
  "/js/explore/ponds/forgotten-shore-around-ruin.js",
  "/js/explore/ponds/forgotten-shore-around-shade.js",
  "/js/explore/ponds/forgotten-shore-around-ship.js",
  "/js/explore/ponds/forgotten-shore-around-wall.js",
  "/js/explore/ponds/forgotten-shore-around-water.js",
  "/js/explore/ponds/forgotten-shore-around.js",
  "/js/explore/ponds/gardens-of-esila-around-dome.js",
  "/js/explore/ponds/gardens-of-esila-around-far.js",
  "/js/explore/ponds/gardens-of-esila-around-grove.js",
  "/js/explore/ponds/gardens-of-esila-around-land.js",
  "/js/explore/ponds/gardens-of-esila-around-look.js",
  "/js/explore/ponds/gardens-of-esila-around-mist.js",
  "/js/explore/ponds/gardens-of-esila-around-plan.js",
  "/js/explore/ponds/gardens-of-esila-around-plants.js",
  "/js/explore/ponds/gardens-of-esila-around-shade.js",
  "/js/explore/ponds/gardens-of-esila-around-shapes.js",
  "/js/explore/ponds/gardens-of-esila-around-sky.js",
  "/js/explore/ponds/gardens-of-esila-around-terrace.js",
  "/js/explore/ponds/gardens-of-esila-around-tree.js",
  "/js/explore/ponds/gardens-of-esila-around-water.js",
  "/js/explore/ponds/gardens-of-esila-around.js",
  "/js/explore/ponds/midtown-around-canal.js",
  "/js/explore/ponds/midtown-around-city.js",
  "/js/explore/ponds/midtown-around-houses.js",
  "/js/explore/ponds/midtown-around-look.js",
  "/js/explore/ponds/midtown-around-paint.js",
  "/js/explore/ponds/midtown-around-plan.js",
  "/js/explore/ponds/midtown-around-plants.js",
  "/js/explore/ponds/midtown-around-shapes.js",
  "/js/explore/ponds/midtown-around-streets.js",
  "/js/explore/ponds/midtown-around.js",
  "/js/explore/ponds/mothyards-around-cliffs.js",
  "/js/explore/ponds/mothyards-around-houses.js",
  "/js/explore/ponds/mothyards-around-land.js",
  "/js/explore/ponds/mothyards-around-look.js",
  "/js/explore/ponds/mothyards-around-plan.js",
  "/js/explore/ponds/mothyards-around-planes.js",
  "/js/explore/ponds/mothyards-around-plants.js",
  "/js/explore/ponds/mothyards-around-platform.js",
  "/js/explore/ponds/mothyards-around-props.js",
  "/js/explore/ponds/mothyards-around-road.js",
  "/js/explore/ponds/mothyards-around-ship.js",
  "/js/explore/ponds/mothyards-around-station.js",
  "/js/explore/ponds/mothyards-around-wall.js",
  "/js/explore/ponds/mothyards-around-yard.js",
  "/js/explore/ponds/mothyards-around.js",
  "/js/explore/ponds/neomuna-pouka-pond-around-beyond.js",
  "/js/explore/ponds/neomuna-pouka-pond-around-corners.js",
  "/js/explore/ponds/neomuna-pouka-pond-around-ground.js",
  "/js/explore/ponds/neomuna-pouka-pond-around-hall.js",
  "/js/explore/ponds/neomuna-pouka-pond-around-look.js",
  "/js/explore/ponds/neomuna-pouka-pond-around-outside.js",
  "/js/explore/ponds/neomuna-pouka-pond-around-plan.js",
  "/js/explore/ponds/neomuna-pouka-pond-around-plants.js",
  "/js/explore/ponds/neomuna-pouka-pond-around-shapes.js",
  "/js/explore/ponds/neomuna-pouka-pond-around.js",
  "/js/explore/ponds/nessus-around-clouds.js",
  "/js/explore/ponds/nessus-around-edge.js",
  "/js/explore/ponds/nessus-around-hull.js",
  "/js/explore/ponds/nessus-around-landmarks.js",
  "/js/explore/ponds/nessus-around-look.js",
  "/js/explore/ponds/nessus-around-stone.js",
  "/js/explore/ponds/nessus-around.js",
  "/js/explore/ponds/sanctified-mind-around-arena.js",
  "/js/explore/ponds/sanctified-mind-around-far.js",
  "/js/explore/ponds/sanctified-mind-around-look.js",
  "/js/explore/ponds/sanctified-mind-around-noise.js",
  "/js/explore/ponds/sanctified-mind-around-shapes.js",
  "/js/explore/ponds/sanctified-mind-around.js",
  "/js/explore/ponds/selina-morass-around-hut.js",
  "/js/explore/ponds/selina-morass-around-leaves.js",
  "/js/explore/ponds/selina-morass-around-look.js",
  "/js/explore/ponds/selina-morass-around-module.js",
  "/js/explore/ponds/selina-morass-around-paint.js",
  "/js/explore/ponds/selina-morass-around-plan.js",
  "/js/explore/ponds/selina-morass-around-plants.js",
  "/js/explore/ponds/selina-morass-around-rock.js",
  "/js/explore/ponds/selina-morass-around-shade.js",
  "/js/explore/ponds/selina-morass-around-solid.js",
  "/js/explore/ponds/selina-morass-around-water.js",
  "/js/explore/ponds/selina-morass-around-wood.js",
  "/js/explore/ponds/selina-morass-around.js",
  "/js/explore/ponds/simulant-past-around-land.js",
  "/js/explore/ponds/simulant-past-around-look.js",
  "/js/explore/ponds/simulant-past-around-paint.js",
  "/js/explore/ponds/simulant-past-around-plan.js",
  "/js/explore/ponds/simulant-past-around-plants.js",
  "/js/explore/ponds/simulant-past-around-sky.js",
  "/js/explore/ponds/simulant-past-around-trees.js",
  "/js/explore/ponds/simulant-past-around-vex.js",
  "/js/explore/ponds/simulant-past-around-yard.js",
  "/js/explore/ponds/simulant-past-around.js",
  "/js/explore/ponds/sinking-docks-around-arcology.js",
  "/js/explore/ponds/sinking-docks-around-arrival.js",
  "/js/explore/ponds/sinking-docks-around-deverloper.js",
  "/js/explore/ponds/sinking-docks-around-far.js",
  "/js/explore/ponds/sinking-docks-around-frame.js",
  "/js/explore/ponds/sinking-docks-around-kit.js",
  "/js/explore/ponds/sinking-docks-around-look.js",
  "/js/explore/ponds/sinking-docks-around-north.js",
  "/js/explore/ponds/sinking-docks-around-paint.js",
  "/js/explore/ponds/sinking-docks-around-plan.js",
  "/js/explore/ponds/sinking-docks-around-sea.js",
  "/js/explore/ponds/sinking-docks-around-south.js",
  "/js/explore/ponds/sinking-docks-around-stormvogel.js",
  "/js/explore/ponds/sinking-docks-around-underdeck.js",
  "/js/explore/ponds/sinking-docks-around-west.js",
  "/js/explore/ponds/sinking-docks-around.js",
  "/js/explore/ponds/solid-tops.js",
  "/js/explore/ponds/sunken-lair-around-camps-far.js",
  "/js/explore/ponds/sunken-lair-around-camps.js",
  "/js/explore/ponds/sunken-lair-around-cave.js",
  "/js/explore/ponds/sunken-lair-around-ground.js",
  "/js/explore/ponds/sunken-lair-around-huts.js",
  "/js/explore/ponds/sunken-lair-around-look.js",
  "/js/explore/ponds/sunken-lair-around-plan.js",
  "/js/explore/ponds/sunken-lair-around-plants.js",
  "/js/explore/ponds/sunken-lair-around-shapes.js",
  "/js/explore/ponds/sunken-lair-around-sphere.js",
  "/js/explore/ponds/sunken-lair-around-things.js",
  "/js/explore/ponds/sunken-lair-around.js",
  "/js/explore/ponds/the-farm-around-badge.js",
  "/js/explore/ponds/the-farm-around-barn.js",
  "/js/explore/ponds/the-farm-around-far.js",
  "/js/explore/ponds/the-farm-around-field.js",
  "/js/explore/ponds/the-farm-around-garden.js",
  "/js/explore/ponds/the-farm-around-grass.js",
  "/js/explore/ponds/the-farm-around-hangar.js",
  "/js/explore/ponds/the-farm-around-house.js",
  "/js/explore/ponds/the-farm-around-land.js",
  "/js/explore/ponds/the-farm-around-look.js",
  "/js/explore/ponds/the-farm-around-parts.js",
  "/js/explore/ponds/the-farm-around-porch.js",
  "/js/explore/ponds/the-farm-around-regions.js",
  "/js/explore/ponds/the-farm-around-rock.js",
  "/js/explore/ponds/the-farm-around-shack.js",
  "/js/explore/ponds/the-farm-around-shore.js",
  "/js/explore/ponds/the-farm-around-trees.js",
  "/js/explore/ponds/the-farm-around-turbines.js",
  "/js/explore/ponds/the-farm-around-turf.js",
  "/js/explore/ponds/the-farm-around-yard.js",
  "/js/explore/ponds/the-farm-around.js",
  "/js/explore/ponds/the-landing-around-far.js",
  "/js/explore/ponds/the-landing-around-garden.js",
  "/js/explore/ponds/the-landing-around-house.js",
  "/js/explore/ponds/the-landing-around-land.js",
  "/js/explore/ponds/the-landing-around-look.js",
  "/js/explore/ponds/the-landing-around-paint.js",
  "/js/explore/ponds/the-landing-around-plan.js",
  "/js/explore/ponds/the-landing-around-plants.js",
  "/js/explore/ponds/the-landing-around-shade.js",
  "/js/explore/ponds/the-landing-around-shapes.js",
  "/js/explore/ponds/the-landing-around-sky.js",
  "/js/explore/ponds/the-landing-around-south.js",
  "/js/explore/ponds/the-landing-around-terrace.js",
  "/js/explore/ponds/the-landing-around-water.js",
  "/js/explore/ponds/the-landing-around.js",
  "/js/explore/ponds/throne-world-around-far.js",
  "/js/explore/ponds/throne-world-around-look.js",
  "/js/explore/ponds/throne-world-around-mist.js",
  "/js/explore/ponds/throne-world-around-rock.js",
  "/js/explore/ponds/throne-world-around-ruin.js",
  "/js/explore/ponds/throne-world-around-trees.js",
  "/js/explore/ponds/throne-world-around-water.js",
  "/js/explore/ponds/throne-world-around.js",
  "/js/explore/ponds/valley-eternity-around-cliffs.js",
  "/js/explore/ponds/valley-eternity-around-look.js",
  "/js/explore/ponds/valley-eternity-around-plan.js",
  "/js/explore/ponds/valley-eternity-around-shapes.js",
  "/js/explore/ponds/valley-eternity-around-water.js",
  "/js/explore/ponds/valley-eternity-around-wreck.js",
  "/js/explore/ponds/valley-eternity-around.js",
  "/js/explore/ponds/well-of-infinitude-around-cavern.js",
  "/js/explore/ponds/well-of-infinitude-around-floor.js",
  "/js/explore/ponds/well-of-infinitude-around-ground.js",
  "/js/explore/ponds/well-of-infinitude-around-look.js",
  "/js/explore/ponds/well-of-infinitude-around-plan.js",
  "/js/explore/ponds/well-of-infinitude-around-prow.js",
  "/js/explore/ponds/well-of-infinitude-around-vex.js",
  "/js/explore/ponds/well-of-infinitude-around.js",
  "/js/explore/rooms/atraks-balconies.js",
  "/js/explore/rooms/atraks-builder.js",
  "/js/explore/rooms/atraks-cave.js",
  "/js/explore/rooms/atraks-entry.js",
  "/js/explore/rooms/atraks-hall.js",
  "/js/explore/rooms/atraks-heaps.js",
  "/js/explore/rooms/atraks-hull.js",
  "/js/explore/rooms/atraks-ice.js",
  "/js/explore/rooms/atraks-lab.js",
  "/js/explore/rooms/atraks-lifts.js",
  "/js/explore/rooms/atraks-locks.js",
  "/js/explore/rooms/atraks-paints.js",
  "/js/explore/rooms/atraks-pictures.js",
  "/js/explore/rooms/atraks-plan.js",
  "/js/explore/rooms/atraks-pods.js",
  "/js/explore/rooms/atraks-red.js",
  "/js/explore/rooms/atraks-ride-path.js",
  "/js/explore/rooms/atraks-ride-sky.js",
  "/js/explore/rooms/atraks-ride-tube.js",
  "/js/explore/rooms/atraks-ride.js",
  "/js/explore/rooms/atraks-ring.js",
  "/js/explore/rooms/atraks-shades.js",
  "/js/explore/rooms/atraks-shaft.js",
  "/js/explore/rooms/atraks-sides.js",
  "/js/explore/rooms/atraks-sky.js",
  "/js/explore/rooms/atraks-smoke.js",
  "/js/explore/rooms/atraks-stage.js",
  "/js/explore/rooms/atraks-station.js",
  "/js/explore/rooms/atraks-things.js",
  "/js/explore/rooms/atraks-walk.js",
  "/js/explore/rooms/atraks-wings.js",
  "/js/explore/rooms/atraks-yellow.js",
  "/js/explore/rooms/atraks-zones.js",
  "/js/explore/rooms/atraks.js",
  "/js/explore/rooms/crypt-security-below.js",
  "/js/explore/rooms/crypt-security-building.js",
  "/js/explore/rooms/crypt-security-court.js",
  "/js/explore/rooms/crypt-security-glass.js",
  "/js/explore/rooms/crypt-security-grain.js",
  "/js/explore/rooms/crypt-security-hall-decks.js",
  "/js/explore/rooms/crypt-security-hall-plan.js",
  "/js/explore/rooms/crypt-security-hall-things.js",
  "/js/explore/rooms/crypt-security-hall-walls.js",
  "/js/explore/rooms/crypt-security-hall.js",
  "/js/explore/rooms/crypt-security-land.js",
  "/js/explore/rooms/crypt-security-middle.js",
  "/js/explore/rooms/crypt-security-outside.js",
  "/js/explore/rooms/crypt-security-plan.js",
  "/js/explore/rooms/crypt-security-shades.js",
  "/js/explore/rooms/crypt-security-shaper.js",
  "/js/explore/rooms/crypt-security-stairs-doors.js",
  "/js/explore/rooms/crypt-security-stairs-lamps.js",
  "/js/explore/rooms/crypt-security-stairs-passage.js",
  "/js/explore/rooms/crypt-security-stairs-plan.js",
  "/js/explore/rooms/crypt-security-stairs-snow.js",
  "/js/explore/rooms/crypt-security-stairs-tunnel.js",
  "/js/explore/rooms/crypt-security-stairs.js",
  "/js/explore/rooms/crypt-security-storm.js",
  "/js/explore/rooms/crypt-security-way-entry.js",
  "/js/explore/rooms/crypt-security-way-halls.js",
  "/js/explore/rooms/crypt-security-way-parts.js",
  "/js/explore/rooms/crypt-security-way-plan.js",
  "/js/explore/rooms/crypt-security-way-stairs.js",
  "/js/explore/rooms/crypt-security-way.js",
  "/js/explore/rooms/crypt-security.js",
  "/js/explore/rooms/galaxy-pools-paint.js",
  "/js/explore/rooms/galaxy-pools-plan.js",
  "/js/explore/rooms/galaxy-pools-shades.js",
  "/js/explore/rooms/galaxy-pools-shape.js",
  "/js/explore/rooms/galaxy-pools-sky.js",
  "/js/explore/rooms/galaxy-pools-stone.js",
  "/js/explore/rooms/galaxy-pools-water.js",
  "/js/explore/rooms/galaxy-pools.js",
  "/js/explore/rooms/hexahedron-ground.js",
  "/js/explore/rooms/hexahedron-outside.js",
  "/js/explore/rooms/hexahedron-places.js",
  "/js/explore/rooms/hexahedron-room-plan.js",
  "/js/explore/rooms/hexahedron-room-shade.js",
  "/js/explore/rooms/hexahedron-room.js",
  "/js/explore/rooms/hexahedron-shade.js",
  "/js/explore/rooms/hexahedron-shapes.js",
  "/js/explore/rooms/hexahedron-tunnel.js",
  "/js/explore/rooms/hexahedron.js",
  "/js/explore/rooms/iatros-chest.js",
  "/js/explore/rooms/iatros-east.js",
  "/js/explore/rooms/iatros-ground.js",
  "/js/explore/rooms/iatros-high.js",
  "/js/explore/rooms/iatros-hollow.js",
  "/js/explore/rooms/iatros-hourglass.js",
  "/js/explore/rooms/iatros-inside.js",
  "/js/explore/rooms/iatros-kit.js",
  "/js/explore/rooms/iatros-middle.js",
  "/js/explore/rooms/iatros-outside.js",
  "/js/explore/rooms/iatros-pack.js",
  "/js/explore/rooms/iatros-paint.js",
  "/js/explore/rooms/iatros-sky.js",
  "/js/explore/rooms/iatros-under.js",
  "/js/explore/rooms/iatros-west.js",
  "/js/explore/rooms/iatros.js",
  "/js/explore/rooms/macrocosm-below.js",
  "/js/explore/rooms/macrocosm-floor.js",
  "/js/explore/rooms/macrocosm-gate.js",
  "/js/explore/rooms/macrocosm-ground.js",
  "/js/explore/rooms/macrocosm-growths.js",
  "/js/explore/rooms/macrocosm-haze.js",
  "/js/explore/rooms/macrocosm-kit.js",
  "/js/explore/rooms/macrocosm-look.js",
  "/js/explore/rooms/macrocosm-outside.js",
  "/js/explore/rooms/macrocosm-plan.js",
  "/js/explore/rooms/macrocosm-relief.js",
  "/js/explore/rooms/macrocosm-stones.js",
  "/js/explore/rooms/macrocosm-walls.js",
  "/js/explore/rooms/macrocosm.js",
  "/js/explore/rooms/reestablish-power-around.js",
  "/js/explore/rooms/reestablish-power-boulders.js",
  "/js/explore/rooms/reestablish-power-build.js",
  "/js/explore/rooms/reestablish-power-light.js",
  "/js/explore/rooms/reestablish-power-shaft-hall.js",
  "/js/explore/rooms/reestablish-power-shaft-light.js",
  "/js/explore/rooms/reestablish-power-shaft-plan.js",
  "/js/explore/rooms/reestablish-power-shaft-slope.js",
  "/js/explore/rooms/reestablish-power-shaft.js",
  "/js/explore/rooms/reestablish-power-spire.js",
  "/js/explore/rooms/reestablish-power-townside.js",
  "/js/explore/rooms/reestablish-power.js",
  "/js/explore/rooms/shuro-chi-look.js",
  "/js/explore/rooms/shuro-chi-paint.js",
  "/js/explore/rooms/shuro-chi-plan.js",
  "/js/explore/rooms/shuro-chi-rocks.js",
  "/js/explore/rooms/shuro-chi-shapes.js",
  "/js/explore/rooms/shuro-chi-things.js",
  "/js/explore/rooms/shuro-chi-tower.js",
  "/js/explore/rooms/shuro-chi-trees.js",
  "/js/explore/rooms/shuro-chi.js",
  "/js/explore/rooms/solve-the-riddle-beyond.js",
  "/js/explore/rooms/solve-the-riddle-fall.js",
  "/js/explore/rooms/solve-the-riddle-flooded-court.js",
  "/js/explore/rooms/solve-the-riddle-flooded-descent.js",
  "/js/explore/rooms/solve-the-riddle-flooded-grove.js",
  "/js/explore/rooms/solve-the-riddle-flooded-hall.js",
  "/js/explore/rooms/solve-the-riddle-flooded-parts.js",
  "/js/explore/rooms/solve-the-riddle-flooded-passage.js",
  "/js/explore/rooms/solve-the-riddle-flooded-plan.js",
  "/js/explore/rooms/solve-the-riddle-flooded-yard.js",
  "/js/explore/rooms/solve-the-riddle-flooded.js",
  "/js/explore/rooms/solve-the-riddle-look.js",
  "/js/explore/rooms/solve-the-riddle-outside.js",
  "/js/explore/rooms/solve-the-riddle-pictures.js",
  "/js/explore/rooms/solve-the-riddle-plants.js",
  "/js/explore/rooms/solve-the-riddle-shapes.js",
  "/js/explore/rooms/solve-the-riddle-water.js",
  "/js/explore/rooms/solve-the-riddle.js",
  "/js/explore/rooms/spacewalk-corridors.js",
  "/js/explore/rooms/spacewalk-cream.js",
  "/js/explore/rooms/spacewalk-decks.js",
  "/js/explore/rooms/spacewalk-doors.js",
  "/js/explore/rooms/spacewalk-drums.js",
  "/js/explore/rooms/spacewalk-first.js",
  "/js/explore/rooms/spacewalk-flank.js",
  "/js/explore/rooms/spacewalk-gallery.js",
  "/js/explore/rooms/spacewalk-halls.js",
  "/js/explore/rooms/spacewalk-hangar.js",
  "/js/explore/rooms/spacewalk-hull.js",
  "/js/explore/rooms/spacewalk-inside.js",
  "/js/explore/rooms/spacewalk-paint.js",
  "/js/explore/rooms/spacewalk-parts.js",
  "/js/explore/rooms/spacewalk-plan.js",
  "/js/explore/rooms/spacewalk-rapture.js",
  "/js/explore/rooms/spacewalk-ring.js",
  "/js/explore/rooms/spacewalk-rounds.js",
  "/js/explore/rooms/spacewalk-route.js",
  "/js/explore/rooms/spacewalk-shades.js",
  "/js/explore/rooms/spacewalk-sky.js",
  "/js/explore/rooms/spacewalk-start.js",
  "/js/explore/rooms/spacewalk-welder.js",
  "/js/explore/rooms/spacewalk.js",
  "/js/explore/rooms/the-vault-city.js",
  "/js/explore/rooms/the-vault-ground.js",
  "/js/explore/rooms/the-vault-hall.js",
  "/js/explore/rooms/the-vault-keep.js",
  "/js/explore/rooms/the-vault-light.js",
  "/js/explore/rooms/the-vault-look.js",
  "/js/explore/rooms/the-vault-north.js",
  "/js/explore/rooms/the-vault-outside.js",
  "/js/explore/rooms/the-vault-rocks.js",
  "/js/explore/rooms/the-vault-rooms.js",
  "/js/explore/rooms/the-vault-shields.js",
  "/js/explore/rooms/the-vault-tools.js",
  "/js/explore/rooms/the-vault-walls.js",
  "/js/explore/rooms/the-vault-wood.js",
  "/js/explore/rooms/the-vault.js",
  "/js/explore/rooms/tower-one-clutter.js",
  "/js/explore/rooms/tower-one-far.js",
  "/js/explore/rooms/tower-one-gate.js",
  "/js/explore/rooms/tower-one-hall.js",
  "/js/explore/rooms/tower-one-hangar.js",
  "/js/explore/rooms/tower-one-lounge.js",
  "/js/explore/rooms/tower-one-north.js",
  "/js/explore/rooms/tower-one-paint.js",
  "/js/explore/rooms/tower-one-parts.js",
  "/js/explore/rooms/tower-one-plan.js",
  "/js/explore/rooms/tower-one-plaza.js",
  "/js/explore/rooms/tower-one-shades.js",
  "/js/explore/rooms/tower-one-shell.js",
  "/js/explore/rooms/tower-one-spires.js",
  "/js/explore/rooms/tower-one-trees.js",
  "/js/explore/rooms/tower-one.js",
  "/js/explore/rooms/tower-two-annex-down.js",
  "/js/explore/rooms/tower-two-annex-parts.js",
  "/js/explore/rooms/tower-two-annex-passages.js",
  "/js/explore/rooms/tower-two-annex-plan.js",
  "/js/explore/rooms/tower-two-annex-road.js",
  "/js/explore/rooms/tower-two-annex-shell.js",
  "/js/explore/rooms/tower-two-annex.js",
  "/js/explore/rooms/tower-two-bazaar-gate.js",
  "/js/explore/rooms/tower-two-bazaar-parts.js",
  "/js/explore/rooms/tower-two-bazaar-shades.js",
  "/js/explore/rooms/tower-two-bazaar-side.js",
  "/js/explore/rooms/tower-two-bazaar-wall.js",
  "/js/explore/rooms/tower-two-bazaar-yard.js",
  "/js/explore/rooms/tower-two-bazaar.js",
  "/js/explore/rooms/tower-two-climb-loft.js",
  "/js/explore/rooms/tower-two-climb-parts.js",
  "/js/explore/rooms/tower-two-climb-plan.js",
  "/js/explore/rooms/tower-two-climb-rise.js",
  "/js/explore/rooms/tower-two-climb-shaft.js",
  "/js/explore/rooms/tower-two-climb-way.js",
  "/js/explore/rooms/tower-two-clutter.js",
  "/js/explore/rooms/tower-two-corner.js",
  "/js/explore/rooms/tower-two-court-deck.js",
  "/js/explore/rooms/tower-two-court-gallery.js",
  "/js/explore/rooms/tower-two-court-garden.js",
  "/js/explore/rooms/tower-two-court-monument.js",
  "/js/explore/rooms/tower-two-court-parts.js",
  "/js/explore/rooms/tower-two-court-plan.js",
  "/js/explore/rooms/tower-two-court-service.js",
  "/js/explore/rooms/tower-two-court-shades.js",
  "/js/explore/rooms/tower-two-court.js",
  "/js/explore/rooms/tower-two-crew.js",
  "/js/explore/rooms/tower-two-east.js",
  "/js/explore/rooms/tower-two-far-city.js",
  "/js/explore/rooms/tower-two-far.js",
  "/js/explore/rooms/tower-two-forge.js",
  "/js/explore/rooms/tower-two-hangar-apron.js",
  "/js/explore/rooms/tower-two-hangar-bay.js",
  "/js/explore/rooms/tower-two-hangar-east.js",
  "/js/explore/rooms/tower-two-hangar-glare.js",
  "/js/explore/rooms/tower-two-hangar-parts.js",
  "/js/explore/rooms/tower-two-hangar-roof.js",
  "/js/explore/rooms/tower-two-hangar-shades.js",
  "/js/explore/rooms/tower-two-hangar-west.js",
  "/js/explore/rooms/tower-two-hangar.js",
  "/js/explore/rooms/tower-two-houses.js",
  "/js/explore/rooms/tower-two-light.js",
  "/js/explore/rooms/tower-two-old-plan.js",
  "/js/explore/rooms/tower-two-old-way.js",
  "/js/explore/rooms/tower-two-old.js",
  "/js/explore/rooms/tower-two-paint.js",
  "/js/explore/rooms/tower-two-paints.js",
  "/js/explore/rooms/tower-two-parts.js",
  "/js/explore/rooms/tower-two-plan.js",
  "/js/explore/rooms/tower-two-shades.js",
  "/js/explore/rooms/tower-two-ships.js",
  "/js/explore/rooms/tower-two-street.js",
  "/js/explore/rooms/tower-two-things.js",
  "/js/explore/rooms/tower-two-tree.js",
  "/js/explore/rooms/tower-two-walk.js",
  "/js/explore/rooms/tower-two-wall-works.js",
  "/js/explore/rooms/tower-two-wall.js",
  "/js/explore/rooms/tower-two-welder.js",
  "/js/explore/rooms/tower-two-west.js",
  "/js/explore/rooms/tower-two-works.js",
  "/js/explore/rooms/tower-two.js",
  "/js/explore/rooms/upended-air.js",
  "/js/explore/rooms/upended-arena.js",
  "/js/explore/rooms/upended-block.js",
  "/js/explore/rooms/upended-far.js",
  "/js/explore/rooms/upended-giant.js",
  "/js/explore/rooms/upended-glow.js",
  "/js/explore/rooms/upended-light.js",
  "/js/explore/rooms/upended-paint.js",
  "/js/explore/rooms/upended-plan.js",
  "/js/explore/rooms/upended-shades.js",
  "/js/explore/rooms/upended-shape.js",
  "/js/explore/rooms/upended-solid.js",
  "/js/explore/rooms/upended.js",
  "/js/explore/rooms/warpriest-back.js",
  "/js/explore/rooms/warpriest-builder.js",
  "/js/explore/rooms/warpriest-cave.js",
  "/js/explore/rooms/warpriest-chamber.js",
  "/js/explore/rooms/warpriest-door.js",
  "/js/explore/rooms/warpriest-green.js",
  "/js/explore/rooms/warpriest-lattice.js",
  "/js/explore/rooms/warpriest-outside.js",
  "/js/explore/rooms/warpriest-plan.js",
  "/js/explore/rooms/warpriest-stone.js",
  "/js/explore/rooms/warpriest-swords.js",
  "/js/explore/rooms/warpriest-wear.js",
  "/js/explore/rooms/warpriest-yellow.js",
  "/js/explore/rooms/warpriest.js",

  "/fonts/inter-latin.woff2",
  "/fonts/inter-latin-ext.woff2",

  "/manifest.json",
  "/favicon.ico",
  "/DCT-192-v2.png",
  "/DCT-512-v2.png",
  "/images/ghost.png",
  "/images/games/flavour-text.webp",
  "/images/games/flavour-text-armour.webp",
  "/images/games/soundtrack.webp",
  "/images/games/close-up.webp",
  "/images/games/timeline.webp",
  "/images/games/destinillion.webp",
  "/images/games/oracles.webp",
  "/images/games/verity.webp",
  "/images/games/macrocosm.webp",
  "/images/games/the-vault.webp",
  "/images/games/crypt-security.webp",
  "/images/games/solve-the-riddle.webp",
  "/images/games/hexahedron.webp",
  "/images/games/shuro-chi.webp",
  "/images/games/warpriest.webp",
  "/images/games/iatros.webp",
  "/images/games/reestablish-power.webp",
  "/images/soundtrack/beyond-light.webp",
  "/images/soundtrack/curse-of-osiris-warmind.webp",
  "/images/soundtrack/destiny-2.webp",
  "/images/soundtrack/destiny.webp",
  "/images/soundtrack/forsaken-annual-pass.webp",
  "/images/soundtrack/forsaken.webp",
  "/images/soundtrack/legacy-of-the-past.webp",
  "/images/soundtrack/lightfall.webp",
  "/images/soundtrack/monument-of-triumph.webp",
  "/images/soundtrack/hope-for-the-future.webp",
  "/images/soundtrack/music-of-the-spheres.webp",
  "/images/soundtrack/prophecy-dungeon.webp",
  "/images/soundtrack/rise-of-iron.webp",
  "/images/soundtrack/season-of-plunder.webp",
  "/images/soundtrack/shadowkeep.webp",
  "/images/soundtrack/the-edge-of-fate.webp",
  "/images/soundtrack/the-final-shape.webp",
  "/images/soundtrack/the-taken-king.webp",
  "/images/soundtrack/the-witch-queen.webp",
  "/images/soundtrack/whisper-of-the-worm.webp",
  "/images/verity/shapes/circle.webp",
  "/images/verity/shapes/cone.webp",
  "/images/verity/shapes/cube.webp",
  "/images/verity/shapes/cylinder.webp",
  "/images/verity/shapes/prism.webp",
  "/images/verity/shapes/pyramid.webp",
  "/images/verity/shapes/sphere.webp",
  "/images/verity/shapes/square.webp",
  "/images/verity/shapes/triangle.webp",
  "/images/oracles/oracle.webp",
  "/images/oracles/templars-well-960.webp",
  "/images/verity/se-bg-640.webp",
  "/images/oracles/templars-well.webp",
  "/images/verity/se-bg.webp",
  "/images/verity/verity-statues-1280.webp",
  "/images/verity/looks/an-insurmountable-skullfort.webp",
  "/images/verity/looks/apotheosis-veil.webp",
  "/images/verity/looks/arc-shell.webp",
  "/images/verity/looks/assassins-cowl.webp",
  "/images/verity/looks/bankjar-shell.webp",
  "/images/verity/looks/blight-ranger.webp",
  "/images/verity/looks/cadmus-ridge-lancecap.webp",
  "/images/verity/looks/celestial-nighthawk.webp",
  "/images/verity/looks/clean-lines-shell.webp",
  "/images/verity/looks/clvs-241-shell.webp",
  "/images/verity/looks/crimson-shell.webp",
  "/images/verity/looks/crown-of-tempests.webp",
  "/images/verity/looks/cyrtarachnes-facade.webp",
  "/images/verity/looks/deimosuffusion.webp",
  "/images/verity/looks/dolphin-wave-shell.webp",
  "/images/verity/looks/eternal-warrior.webp",
  "/images/verity/looks/experimental-pattern-shell.webp",
  "/images/verity/looks/eye-of-another-world.webp",
  "/images/verity/looks/felwinters-helm.webp",
  "/images/verity/looks/foetracer.webp",
  "/images/verity/looks/freyja-shell.webp",
  "/images/verity/looks/graviton-forfeit.webp",
  "/images/verity/looks/gyro-shell.webp",
  "/images/verity/looks/hieratic-shell.webp",
  "/images/verity/looks/iron-companionship-shell.webp",
  "/images/verity/looks/khepris-horn.webp",
  "/images/verity/looks/knucklehead-radar.webp",
  "/images/verity/looks/lantern-shell.webp",
  "/images/verity/looks/m3-d1-shell.webp",
  "/images/verity/looks/mask-of-bakris.webp",
  "/images/verity/looks/mask-of-fealty.webp",
  "/images/verity/looks/mask-of-the-quiet-one.webp",
  "/images/verity/looks/nucleus-shell.webp",
  "/images/verity/looks/one-eyed-mask.webp",
  "/images/verity/looks/pelagic-shell.webp",
  "/images/verity/looks/precious-scars.webp",
  "/images/verity/looks/promised-end-shell.webp",
  "/images/verity/looks/rimed-shell.webp",
  "/images/verity/looks/seraph-shell.webp",
  "/images/verity/looks/skull-of-dire-ahamkara.webp",
  "/images/verity/looks/spectroscopic-shell.webp",
  "/images/verity/looks/sponsored-shell.webp",
  "/images/verity/looks/sweeper-shell.webp",
  "/images/verity/looks/the-stag.webp",
  "/images/verity/looks/timeswept-shell.webp",
  "/images/verity/looks/tyrian-shell.webp",
  "/images/verity/looks/veritys-brow.webp",
  "/images/verity/looks/wanderers-shell.webp",
  "/images/fishing/emote-fishing.webp",
  "/images/fishing/ghost-angler.webp",
  "/images/fishing/pond-edz.webp",
  "/images/fishing/pond-nessus.webp",
  "/images/fishing/pond-throne-world.webp",
  "/images/fishing/pond-boundless-horizon.webp",
  "/images/fishing/pond-drowned-wishes.webp",
  "/images/fishing/pond-forgotten-shore.webp",
  "/images/fishing/pond-selina-morass.webp",
  "/images/fishing/pond-sanctified-mind.webp",
  "/images/fishing/pond-valley-eternity.webp",
  "/images/fishing/pond-midtown.webp",
  "/images/fishing/pond-simulant-past.webp",
  "/images/fishing/pond-sunken-lair.webp",
  "/images/fishing/pond-the-farm.webp",
  "/images/fishing/pond-mothyards.webp",
  "/images/fishing/pond-neomuna-pouka-pond.webp",
  "/images/fishing/pond-gardens-of-esila.webp",
  "/images/fishing/pond-the-landing.webp",
  "/images/fishing/pond-dark-forest.webp",
  "/images/fishing/pond-sinking-docks.webp",
  "/images/fishing/pond-well-of-infinitude.webp",
  "/images/games/fishing.webp",
  "/images/explore/basilica.webp",
  "/images/explore/boundless-horizon.webp",
  "/images/explore/clarity-control.webp",
  "/images/explore/dark-forest.webp",
  "/images/explore/dominion.webp",
  "/images/explore/drowned-wishes.webp",
  "/images/explore/edz.webp",
  "/images/explore/flooded-inspection.webp",
  "/images/explore/forgotten-shore.webp",
  "/images/explore/galaxy-pools.webp",
  "/images/explore/gardens-of-esila.webp",
  "/images/explore/hall-of-two-souls.webp",
  "/images/explore/hexahedron.webp",
  "/images/explore/ishtar-chronoscopic-analysis.webp",
  "/images/explore/macrocosm.webp",
  "/images/explore/midtown.webp",
  "/images/explore/morning-star.webp",
  "/images/explore/mothyards.webp",
  "/images/explore/neomuna-pouka-pond.webp",
  "/images/explore/nessus.webp",
  "/images/explore/restricted.webp",
  "/images/explore/sanctified-mind.webp",
  "/images/explore/selina-morass.webp",
  "/images/explore/simulant-past.webp",
  "/images/explore/sinking-docks.webp",
  "/images/explore/sunken-lair.webp",
  "/images/explore/the-chambers.webp",
  "/images/explore/the-farm.webp",
  "/images/explore/the-first-spire.webp",
  "/images/explore/the-landing.webp",
  "/images/explore/throne-world.webp",
  "/images/explore/tower-one.webp",
  "/images/explore/tower-two.webp",
  "/images/explore/valley-eternity.webp",
  "/images/explore/well-of-infinitude.webp",
  "/images/games/explore.webp",

  "/sounds/destinillion/arrive.mp3",
  "/sounds/destinillion/correct.mp3",
  "/sounds/destinillion/wrong.mp3",
  "/sounds/destinillion/tick.mp3",
  "/sounds/destinillion/timeout.mp3",
  "/sounds/destinillion/finish.mp3",
  "/sounds/destinillion/tap.mp3",
  "/sounds/oracles/complete.mp3",
  "/sounds/oracles/marked-for-negation.mp3",
  "/sounds/oracles/oracle-L1.mp3",
  "/sounds/oracles/oracle-L2.mp3",
  "/sounds/oracles/oracle-L3.mp3",
  "/sounds/oracles/oracle-M.mp3",
  "/sounds/oracles/oracle-R1.mp3",
  "/sounds/oracles/oracle-R2.mp3",
  "/sounds/oracles/oracle-R3.mp3",
  "/sounds/oracles/ritual-of-negation.mp3",
  "/sounds/oracles/shatter.mp3",
  "/sounds/oracles/song.mp3",
  "/sounds/oracles/team-wipe.mp3",
  "/sounds/verity/activity-complete.mp3",
  "/sounds/verity/complete.mp3",
  "/sounds/verity/deposit.mp3",
  "/sounds/verity/fuse.mp3",
  "/sounds/verity/ghost.mp3",
  "/sounds/verity/leave.mp3",
  "/sounds/verity/pickup.mp3",
  "/sounds/verity/respawn-restricted.mp3",
  "/sounds/verity/statue-change.mp3",
  "/sounds/verity/tick.mp3",
  "/sounds/verity/wipe.mp3",
  "/sounds/verity/wrong.mp3",
  "/sounds/macrocosm/activity-complete.mp3",
  "/sounds/macrocosm/complete.mp3",
  "/sounds/macrocosm/deposit.mp3",
  "/sounds/macrocosm/pickup.mp3",
  "/sounds/macrocosm/reveal.mp3",
  "/sounds/macrocosm/shift.mp3",
  "/sounds/macrocosm/shot.mp3",
  "/sounds/macrocosm/tick.mp3",
  "/sounds/macrocosm/wipe.mp3",
  "/sounds/macrocosm/wrong.mp3",
  "/sounds/the-vault/barrier.mp3",
  "/sounds/the-vault/beam.mp3",
  "/sounds/the-vault/cleanse.mp3",
  "/sounds/the-vault/clock.mp3",
  "/sounds/the-vault/essence-explosion.mp3",
  "/sounds/the-vault/essence-pickup.mp3",
  "/sounds/the-vault/essence-stack.mp3",
  "/sounds/the-vault/eye-spawn.mp3",
  "/sounds/the-vault/hit.mp3",
  "/sounds/the-vault/knight-roar.mp3",
  "/sounds/the-vault/light-fades.mp3",
  "/sounds/the-vault/lock-start.mp3",
  "/sounds/the-vault/shot.mp3",
  "/sounds/the-vault/sword-hold.mp3",
  "/sounds/the-vault/sword-in.mp3",
  "/sounds/the-vault/taken-death.mp3",
  "/sounds/the-vault/vault-open.mp3",
  "/sounds/the-vault/wipe.mp3",
  "/sounds/crypt-security/activity-complete.mp3",
  "/sounds/crypt-security/complete.mp3",
  "/sounds/crypt-security/door.mp3",
  "/sounds/crypt-security/fire-loop.mp3",
  "/sounds/crypt-security/fuse-shut.mp3",
  "/sounds/crypt-security/fuse-wrong.mp3",
  "/sounds/crypt-security/keypad-wrong.mp3",
  "/sounds/crypt-security/servitor-dead.mp3",
  "/sounds/crypt-security/servitor-in.mp3",
  "/sounds/crypt-security/shields-down.mp3",
  "/sounds/crypt-security/shot.mp3",
  "/sounds/crypt-security/tick.mp3",
  "/sounds/crypt-security/vandal-dead.mp3",
  "/sounds/crypt-security/wipe.mp3",
  "/sounds/solve-the-riddle/banished.mp3",
  "/sounds/solve-the-riddle/broke.mp3",
  "/sounds/solve-the-riddle/late.mp3",
  "/sounds/solve-the-riddle/light.mp3",
  "/sounds/solve-the-riddle/place.mp3",
  "/sounds/solve-the-riddle/refused.mp3",
  "/sounds/solve-the-riddle/revealed.mp3",
  "/sounds/solve-the-riddle/right.mp3",
  "/sounds/solve-the-riddle/shot.mp3",
  "/sounds/solve-the-riddle/struck.mp3",
  "/sounds/solve-the-riddle/take.mp3",
  "/sounds/solve-the-riddle/tick.mp3",
  "/sounds/solve-the-riddle/truth.mp3",
  "/sounds/solve-the-riddle/turn.mp3",
  "/sounds/solve-the-riddle/warning.mp3",
  "/sounds/solve-the-riddle/won.mp3",
  "/sounds/solve-the-riddle/wrong.mp3",
  "/sounds/hexahedron/blast.mp3",
  "/sounds/hexahedron/cleanse.mp3",
  "/sounds/hexahedron/knight.mp3",
  "/sounds/hexahedron/late.mp3",
  "/sounds/hexahedron/lit.mp3",
  "/sounds/hexahedron/mixed.mp3",
  "/sounds/hexahedron/motes.mp3",
  "/sounds/hexahedron/shot.mp3",
  "/sounds/hexahedron/tick.mp3",
  "/sounds/hexahedron/turn.mp3",
  "/sounds/hexahedron/warning.mp3",
  "/sounds/hexahedron/won.mp3",
  "/sounds/hexahedron/wrong.mp3",
  "/sounds/shuro-chi/activity-complete.mp3",
  "/sounds/shuro-chi/beam.mp3",
  "/sounds/shuro-chi/complete.mp3",
  "/sounds/shuro-chi/picture.mp3",
  "/sounds/shuro-chi/piece.mp3",
  "/sounds/shuro-chi/shield.mp3",
  "/sounds/shuro-chi/shot.mp3",
  "/sounds/shuro-chi/stand.mp3",
  "/sounds/shuro-chi/tick.mp3",
  "/sounds/shuro-chi/wipe.mp3",
  "/sounds/shuro-chi/wrong.mp3",
  "/sounds/warpriest/activity-complete.mp3",
  "/sounds/warpriest/blast.mp3",
  "/sounds/warpriest/complete.mp3",
  "/sounds/warpriest/deposit.mp3",
  "/sounds/warpriest/fuse.mp3",
  "/sounds/warpriest/leave.mp3",
  "/sounds/warpriest/pickup.mp3",
  "/sounds/warpriest/tick.mp3",
  "/sounds/warpriest/wipe.mp3",
  "/sounds/warpriest/wrong.mp3",
  "/sounds/iatros/alarm.mp3",
  "/sounds/iatros/buff.mp3",
  "/sounds/iatros/closed.mp3",
  "/sounds/iatros/count-four.mp3",
  "/sounds/iatros/count-one.mp3",
  "/sounds/iatros/count-three.mp3",
  "/sounds/iatros/count-two.mp3",
  "/sounds/iatros/crystal.mp3",
  "/sounds/iatros/cube.mp3",
  "/sounds/iatros/formed.mp3",
  "/sounds/iatros/jump.mp3",
  "/sounds/iatros/lost.mp3",
  "/sounds/iatros/refused.mp3",
  "/sounds/iatros/shot.mp3",
  "/sounds/iatros/slam.mp3",
  "/sounds/iatros/take.mp3",
  "/sounds/iatros/tick.mp3",
  "/sounds/iatros/won.mp3",
  "/sounds/iatros/wrong.mp3",
  "/sounds/reestablish-power/blast.mp3",
  "/sounds/reestablish-power/complete.mp3",
  "/sounds/reestablish-power/hatch.mp3",
  "/sounds/reestablish-power/pool.mp3",
  "/sounds/reestablish-power/powered.mp3",
  "/sounds/reestablish-power/refused.mp3",
  "/sounds/reestablish-power/shot.mp3",
  "/sounds/reestablish-power/supplicants.mp3",
  "/sounds/reestablish-power/tick.mp3",
];

// The 3D games' files, kept in the JOURNEY cache: the Three.js build,
// Fishing's recordings and every planet map any device loads (which ones goes
// by its class and the chosen quality, see js/play/space/map-plan.js). The
// page's 'warm-destinillion' message names the ones its device needs; only
// paths on this list are fetched or kept.
const JOURNEY_FILES = new Set([
  // Three.js, one build for every 3D scene: Destinillion, Oracles, Verity,
  // Shuro Chi and the Fishing ponds.
  "/vendor/three/three.site.r187b.min.js",
  // Warpriest's rocks and bones. A device keeps the one for its own graphics quality.
  "/images/warpriest/clay-1-high.bin",
  "/images/warpriest/clay-1-medium.bin",
  "/images/warpriest/clay-1-low.bin",
  // Fishing's recordings (about 1 MB), kept once Fishing or a pond in Explore
  // has been opened (soundFiles() in js/fishing/fishing-sounds.js names them).
  // Like everything here, a changed file gets a new name.
  "/sounds/fishing/bank-knock.mp3",
  "/sounds/fishing/catch-exotic.mp3",
  "/sounds/fishing/rain-and-thunder.mp3",
  "/sounds/fishing/rain-full.mp3",
  "/sounds/fishing/thunder-roll.mp3",
  "/sounds/fishing/water-laps.mp3",
  "/sounds/fishing/water-splash.mp3",
  // Destinillion's flight hum, kept once it has been played with sound on
  // (js/play/destinillion-audio.js names it). Its music is streamed from
  // /api/orbit-music and needs a connection.
  "/sounds/destinillion/flight-hum.mp3",
  "/images/destinillion/space/earth-clouds_1024.webp",
  "/images/destinillion/space/earth-clouds_2048.webp",
  "/images/destinillion/space/earth-clouds_4096.webp",
  "/images/destinillion/space/earth-colour_1024.webp",
  "/images/destinillion/space/earth-colour_2048.webp",
  "/images/destinillion/space/earth-colour_4096.webp",
  "/images/destinillion/space/earth-lights_1024.webp",
  "/images/destinillion/space/earth-lights_2048.webp",
  "/images/destinillion/space/earth-lights_4096.webp",
  "/images/destinillion/space/earth-relief_1024.webp",
  "/images/destinillion/space/earth-relief_2048.webp",
  "/images/destinillion/space/milky-way_1024.webp",
  "/images/destinillion/space/milky-way_2048.webp",
  "/images/destinillion/space/moon-colour_1024.webp",
  "/images/destinillion/space/moon-colour_2048.webp",
  "/images/destinillion/space/moon-colour_4096.webp",
  "/images/destinillion/space/moon-height_2048.webp",
  "/images/destinillion/space/moon-normal_1024.webp",
  "/images/destinillion/space/moon-normal_2048.webp",
  "/images/destinillion/space/mercury-colour_1024.webp",
  "/images/destinillion/space/mercury-colour_2048.webp",
  "/images/destinillion/space/mercury-height_2048.webp",
  "/images/destinillion/space/mercury-normal_1024.webp",
  "/images/destinillion/space/mercury-normal_2048.webp",
  "/images/destinillion/space/mars-clouds_512.webp",
  "/images/destinillion/space/mars-clouds_1024.webp",
  "/images/destinillion/space/mars-colour_1024.webp",
  "/images/destinillion/space/mars-colour_2048.webp",
  "/images/destinillion/space/mars-colour_4096.webp",
  "/images/destinillion/space/mars-normal_1024.webp",
  "/images/destinillion/space/mars-normal_2048.webp",
  "/images/destinillion/space/phobos-colour_512.webp",
  "/images/destinillion/space/phobos-colour_1024.webp",
  "/images/destinillion/space/phobos-shape_512.webp",
  "/images/destinillion/space/jupiter-colour_1024.webp",
  "/images/destinillion/space/jupiter-colour_2048.webp",
  "/images/destinillion/space/jupiter-colour_3600.webp",
  "/images/destinillion/space/io-colour_1024.webp",
  "/images/destinillion/space/io-colour_2048.webp",
  "/images/destinillion/space/io-colour_4096.webp",
  "/images/destinillion/space/io-normal_1024.webp",
  "/images/destinillion/space/io-normal_2048.webp",
  "/images/destinillion/space/europa-colour_1024.webp",
  "/images/destinillion/space/europa-colour_2048.webp",
  "/images/destinillion/space/europa-colour_3072.webp",
  "/images/destinillion/space/europa-normal_1024.webp",
  "/images/destinillion/space/europa-normal_2048.webp",
  "/images/destinillion/space/saturn-colour_1024.webp",
  "/images/destinillion/space/saturn-colour_2048.webp",
  "/images/destinillion/space/saturn-rings-dark_1024.webp",
  "/images/destinillion/space/saturn-rings-dark_2048.webp",
  "/images/destinillion/space/saturn-rings-dark_4096.webp",
  "/images/destinillion/space/saturn-rings-lit_1024.webp",
  "/images/destinillion/space/saturn-rings-lit_2048.webp",
  "/images/destinillion/space/saturn-rings-lit_4096.webp",
  "/images/destinillion/space/saturn-rings-opacity_1024.webp",
  "/images/destinillion/space/saturn-rings-opacity_2048.webp",
  "/images/destinillion/space/saturn-rings-opacity_4096.webp",
  "/images/destinillion/space/neptune-colour_1024.webp",
  "/images/destinillion/space/neptune-colour_2048.webp",
  "/images/destinillion/space/neptune-colour_4096.webp",
  "/images/destinillion/space/sun-corona_1024.webp",
  "/images/destinillion/space/sun-edge_1024.webp",
  "/images/destinillion/space/sun-edge_2048.webp",
  "/images/destinillion/space/sun-light_1024.webp",
  "/images/destinillion/space/sun-light_2048.webp",
  "/images/destinillion/space/sun-light_4096.webp",
  "/images/destinillion/space/arrokoth-large-shape_1024.webp",
  "/images/destinillion/space/arrokoth-large-shape_512.webp",
  "/images/destinillion/space/arrokoth-small-shape_1024.webp",
  "/images/destinillion/space/arrokoth-small-shape_512.webp",
  "/images/destinillion/space/bennu-shape_1024.webp",
  "/images/destinillion/space/bennu-shape_512.webp",
  "/images/destinillion/space/eros-shape_1024.webp",
  "/images/destinillion/space/eros-shape_512.webp",
  "/images/destinillion/space/itokawa-shape_1024.webp",
  "/images/destinillion/space/itokawa-shape_512.webp",
  "/images/destinillion/space/nessus-cloud_1024.webp",
  "/images/destinillion/space/nessus-cloud_2048.webp",
  "/images/destinillion/space/nessus-ground_1024.webp",
  "/images/destinillion/space/nessus-ground_2048.webp",
  "/images/destinillion/space/nessus-relief_1024.webp",
  "/images/destinillion/space/nessus-relief_2048.webp",
  "/images/destinillion/space/reef-block-rock-shape_1024.webp",
  "/images/destinillion/space/reef-block-rock-shape_512.webp",
  "/images/destinillion/space/reef-slab-rock-shape_1024.webp",
  "/images/destinillion/space/reef-slab-rock-shape_512.webp",
  "/images/destinillion/space/vesta-shape_1024.webp",
  "/images/destinillion/space/vesta-shape_512.webp",
  "/images/destinillion/space/kepler-colour_1024.webp",
  "/images/destinillion/space/kepler-colour_2048.webp",
  "/images/destinillion/space/kepler-normal_1024.webp",
  "/images/destinillion/space/kepler-normal_2048.webp",
  "/images/destinillion/space/venus-colour_1024.webp",
  "/images/destinillion/space/venus-colour_2048.webp",
]);

self.addEventListener("install", (event) => {
  event.waitUntil(
    fillShell().then(() => {
      return carryOverThree();
    })
  );
  // No skipWaiting. The new worker waits until somebody accepts the update.
});

// Downloads every file in PRECACHE into the new shell cache, one at a time,
// so the site opens offline. A file that fails is only reported, never fatal.
async function fillShell() {
  const cache = await caches.open(SHELL);
  const failed = [];

  await Promise.all(
    PRECACHE.map(async (path) => {
      try {
        const response = await fetch(new Request(path, { cache: "reload" }));
        if (!response.ok) {
          throw new Error(`${response.status}`);
        }
        if (response.redirected) {
          throw new Error("redirected");
        }
        await cache.put(path, response);
      } catch (cause) {
        let causeText = cause;
        if (cause !== null && cause !== undefined && cause.message !== null && cause.message !== undefined) {
          causeText = cause.message;
        }
        failed.push(`${path} (${causeText})`);
      }
    })
  );

  if (failed.length) {
    console.warn(
      `[destinycorridors] ${failed.length} of ${PRECACHE.length} precache entries failed. ` +
        `Offline is degraded, not off:\n  ${failed.join("\n  ")}`
    );
  }
}

// Fetches the 3D scene's files the page named (those on JOURNEY_FILES) into
// the JOURNEY cache, one at a time, skipping any that are already there. A
// file that fails is skipped: the scene then just fetches it itself next
// time, online.
async function warmDestinillion(files) {
  const cache = await caches.open(JOURNEY);
  let paths = [];
  if (Array.isArray(files)) {
    paths = files.filter((path) => {
      return typeof path === "string" && JOURNEY_FILES.has(path);
    });
  }
  for (const path of paths) {
    try {
      const existing = await cache.match(path);
      if (existing === undefined || existing === null) {
        const response = await fetch(path);
        if (isCacheable(response)) {
          await cache.put(path, response);
        }
      }
    } catch {
      // Offline or refused: nothing to keep.
    }
  }
}

// The Three.js build every 3D scene loads. When it is renamed (a new build),
// the old one in the JOURNEY cache is no longer on JOURNEY_FILES.
const THREE_FILE = "/vendor/three/three.site.r187b.min.js";

// Keeps the 3D games playable offline across an update that renames the
// Three.js build. If the JOURNEY cache holds a Three.js file this build no
// longer uses (so a 3D game was played on an older build), and not yet the
// current one, fetches the current one into the JOURNEY cache. Activate
// drops the old file, and without this nothing would fetch the new one until
// a 3D game is opened online again. Runs at install (the browser is online
// then, having just fetched this worker) and again at activate, in case
// install could not. A failed fetch is skipped: a scene then fetches the
// file itself next time, online.
async function carryOverThree() {
  try {
    const keys = await caches.keys();
    if (!keys.includes(JOURNEY)) {
      return;
    }
    const journey = await caches.open(JOURNEY);
    const requests = await journey.keys();
    let hasOldThree = false;
    for (const request of requests) {
      const path = new URL(request.url).pathname;
      if (path.startsWith("/vendor/three/") && !JOURNEY_FILES.has(path)) {
        hasOldThree = true;
      }
    }
    if (!hasOldThree) {
      return;
    }
    const existing = await journey.match(THREE_FILE);
    if (existing !== undefined && existing !== null) {
      return;
    }
    const response = await fetch(new Request(THREE_FILE, { cache: "reload" }));
    if (isCacheable(response)) {
      await journey.put(THREE_FILE, response);
    }
  } catch {
    // Offline or refused: the scene fetches it itself next time.
  }
}

// When a new worker takes over, delete every cache that is not one of the
// current ones, so old versions' files do not pile up.
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      const oldKeys = keys.filter((key) => {
        return !KEEP.has(key);
      });
      await Promise.all(
        oldKeys.map((key) => {
          return caches.delete(key);
        })
      );
      // The current Three.js build, if an older one was kept and install
      // could not fetch it. Before the old one is dropped below.
      await carryOverThree();
      // 3D files an older build kept that this one no longer uses.
      if (keys.includes(JOURNEY)) {
        const journey = await caches.open(JOURNEY);
        const requests = await journey.keys();
        for (const request of requests) {
          if (!JOURNEY_FILES.has(new URL(request.url).pathname)) {
            await journey.delete(request);
          }
        }
      }
    })()
  );
  // No clients.claim, for the same reason there is no skipWaiting above.
});

// Everything this worker is busy with ends when the promise below does: a
// person pressed Reload, and the browser only lets the new worker in once this
// one has nothing left to finish. A stalled download would hold it up for
// minutes otherwise.
let letGo;
const hasLetGo = new Promise((resolve) => {
  letGo = resolve;
});

// Answers a request, or gives up on it once this worker is asked to let go.
function answer(event, response) {
  event.respondWith(
    Promise.race([
      response,
      hasLetGo.then(() => {
        return Response.error();
      }),
    ])
  );
}

// Keeps this worker awake for some work, until it is asked to let go.
function stayFor(event, work) {
  event.waitUntil(Promise.race([work, hasLetGo]));
}

// Messages from the page: "version" asks which build this worker is,
// "warm-destinillion" keeps the 3D scene's files for offline play, "let-go"
// tells the old worker to drop what it is still loading, and
// "skip-waiting" accepts a waiting update. The message may be a plain string
// or an object with a `type`.
self.addEventListener("message", (event) => {
  const data = event.data;
  let type;
  if (typeof data === "string") {
    type = data;
  } else if (data !== null && data !== undefined) {
    type = data.type;
  }

  if (type === "version") {
    if (event.source !== null && event.source !== undefined) {
      event.source.postMessage({ type: "version", version: VERSION });
    }
    return;
  }

  // The page asks for Destinillion's 3D files to be kept for offline play.
  if (type === "warm-destinillion") {
    let files = [];
    if (data !== null && typeof data === "object" && Array.isArray(data.files)) {
      files = data.files;
    }
    stayFor(event, warmDestinillion(files));
    return;
  }

  // The reader pressed Reload, and the new worker is waiting for this one.
  if (type === "let-go") {
    letGo();
    return;
  }

  // The only way either of these is ever called. js/update-bar.js posts it
  // when the reader presses Reload, and reloads on controllerchange.
  if (type === "skip-waiting") {
    event.waitUntil(
      self.skipWaiting().then(() => {
        return self.clients.claim();
      })
    );
  }
});

// Decides, for every request the page makes, whether this worker answers it
// (and from which cache) or leaves it to the network. See the table at the
// top of this file.
self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") {
    return;
  }
  const url = new URL(request.url);

  // An <audio> element asks for byte ranges. A sound file that is in the
  // cache is answered from it; anything else goes to the network as before.
  if (request.headers.has("range")) {
    if (url.origin === self.location.origin && url.pathname.startsWith("/sounds/")) {
      answer(event, soundRange(request, url));
    }
    return;
  }

  if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") {
    answer(event, font(request));
    return;
  }

  // Analytics goes straight to the network, and simply fails offline.
  if (url.origin !== self.location.origin) {
    return;
  }

  // Pictures: kept for offline use, so one seen once still shows with no
  // network. Only /api/image; see rule 4.
  if (url.pathname === "/api/image") {
    if (url.searchParams.has("token")) {
      answer(event, tokenPicture(request));
    } else {
      answer(event, uploadedPicture(request));
    }
    return;
  }

  // Games, scores, questions and accounts: network only, and the page says
  // so offline. Nothing else under /api/ is ever cached.
  if (url.pathname.startsWith("/api/")) {
    return;
  }

  if (request.mode === "navigate") {
    answer(event, navigation(request, url));
  } else if (url.pathname === PATCH_NOTES_FILE) {
    answer(event, patchNotes(event));
  } else if (JOURNEY_FILES.has(url.pathname)) {
    answer(event, journeyAsset(request, url));
  } else {
    answer(event, staticAsset(request, url));
  }
});

// The addresses that are all the one site page (see navigation below).
const SITE_PATHS = /^\/(?:(?:games|infobase|boards|party|account|patch-notes|join)(?:\/.*)?|r(?:\/[A-Za-z0-9]+)?\/?|s\/[A-Za-z0-9]+\/?)$/;

// Answers a page navigation from the cached shell, falling back to the
// network and finally to the shell again when offline.
async function navigation(request, url) {
  const shell = await caches.open(SHELL);

  // Every view path (/games, /infobase/..., /boards, /party, /account, /patch-notes), a join link,
  // a short replay link and a short score link (/s/<id>) open the one site page, which reads its own
  // address (a query string never changes which page is matched here).
  // PeerJS itself is left to the network (STUN-p2p-spec.md): it is cross
  // origin, so this worker never sees it.
  let page = url.pathname;
  if (SITE_PATHS.test(url.pathname)) {
    page = "/";
  }
  const ownPage = await shell.match(page);
  if (ownPage) {
    return ownPage;
  }

  try {
    return await fetch(request);
  } catch {
    // Offline and not a page this worker holds: the site is the only page.
    const shellPage = await shell.match("/");
    if (shellPage === null || shellPage === undefined) {
      return Response.error();
    }
    return shellPage;
  }
}

// Answers a byte range request for a sound from the cached whole file, as a
// 206 response. When the file is not cached, or the range is not a simple
// "bytes=start-end", the request goes to the network unchanged.
async function soundRange(request, url) {
  const shell = await caches.open(SHELL);
  const cached = await shell.match(url.pathname);
  const match = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get("range"));
  if (cached === undefined || cached === null || match === null) {
    return fetch(request);
  }
  const bytes = await cached.arrayBuffer();
  const total = bytes.byteLength;
  let start = 0;
  let end = total - 1;
  if (match[1] !== "") {
    start = Number(match[1]);
    if (match[2] !== "") {
      end = Math.min(Number(match[2]), total - 1);
    }
  } else if (match[2] !== "") {
    start = Math.max(0, total - Number(match[2]));
  }
  if (start > end || start >= total) {
    return new Response("", { status: 416, headers: { "Content-Range": `bytes */${total}` } });
  }
  return new Response(bytes.slice(start, end + 1), {
    status: 206,
    headers: {
      "Content-Type": "audio/mpeg",
      "Content-Length": String(end - start + 1),
      "Content-Range": `bytes ${start}-${end}/${total}`,
      "Accept-Ranges": "bytes"
    }
  });
}

// Answers a same origin file (script, style, image) cache first. A file that
// was not precached is fetched once and kept if it is safe to store.
async function staticAsset(request, url) {
  const shell = await caches.open(SHELL);

  const cached = await shell.match(url.pathname);
  if (cached) {
    return cached;
  }

  try {
    const response = await fetch(request);
    if (isCacheable(response)) {
      await shell.put(url.pathname, response.clone());
    }
    return response;
  } catch {
    return new Response("Offline", { status: 503 });
  }
}

// Answers the patch notes from the network, and keeps that copy for offline.
// Cache first would be wrong here: the update bar shows while this older
// worker still answers, and that's when people want to know what the new
// version brings. The kept copy is the answer when the network fails, sends
// an error or is too slow; with no copy, the network is waited for.
async function patchNotes(event) {
  const shell = await caches.open(SHELL);

  // Fetches the file and keeps it. Returns null when there is no good answer.
  const fetchNotes = async () => {
    try {
      const response = await fetch(event.request);
      if (!isCacheable(response)) {
        return null;
      }
      await shell.put(PATCH_NOTES_FILE, response.clone());
      return response;
    } catch {
      return null;
    }
  };
  const fromNetwork = fetchNotes();
  // A slow answer is still kept for next time.
  stayFor(event, fromNetwork);

  const tooSlow = new Promise((resolve) => {
    setTimeout(() => {
      resolve(null);
    }, PATCH_NOTES_WAIT_MILLISECONDS);
  });
  const quickAnswer = await Promise.race([fromNetwork, tooSlow]);
  if (quickAnswer !== null) {
    return quickAnswer;
  }
  const cached = await shell.match(PATCH_NOTES_FILE);
  if (cached) {
    return cached;
  }
  const lateAnswer = await fromNetwork;
  if (lateAnswer !== null) {
    return lateAnswer;
  }
  return new Response("Offline", { status: 503 });
}

// Answers one of the 3D games' files (JOURNEY_FILES) cache first from
// the JOURNEY cache, fetching and keeping it the first time.
async function journeyAsset(request, url) {
  const journey = await caches.open(JOURNEY);
  const cached = await journey.match(url.pathname);
  if (cached) {
    return cached;
  }
  try {
    const response = await fetch(request);
    if (isCacheable(response)) {
      await journey.put(url.pathname, response.clone());
    }
    return response;
  } catch {
    return new Response("Offline", { status: 503 });
  }
}

// Answers a Google Fonts request cache first, in the cache that outlives
// versions.
async function font(request) {
  const cache = await caches.open(FONTS);

  const cached = await cache.match(request.url);
  if (cached) {
    return cached;
  }

  try {
    const response = await fetch(request);
    // The stylesheet comes back opaque when the page asks for it without
    // CORS, and says `private`, which isCacheable would refuse. It is the
    // same public file for everyone on this browser, so it is kept anyway.
    if (response.ok || response.type === "opaque") {
      await cache.put(request.url, response.clone());
    }
    return response;
  } catch {
    return new Response("", { status: 503 });
  }
}

// Whether a same origin response may be stored. Every shell write after
// install goes through here.
function isCacheable(response) {
  if (!response || response.status !== 200) {
    return false;
  }
  if (response.type !== "basic" && response.type !== "default") {
    return false;
  }
  if (response.redirected) {
    return false;
  }

  let cacheControl = response.headers.get("Cache-Control");
  if (cacheControl === null || cacheControl === undefined) {
    cacheControl = "";
  }
  const control = cacheControl.toLowerCase();
  if (control.includes("no-store") || control.includes("private")) {
    return false;
  }

  return true;
}

// A Bungie or wiki picture, asked for by its token. The same bytes for
// everybody and for ever, so the cached copy is used when there is one;
// otherwise it comes from the network and only an ok answer is kept (a 404
// kept under the address would break the picture for good). The cache is
// looked up by address alone, so the page's Authorization header is no part
// of it (there is none on these anyway).
async function tokenPicture(request) {
  const cache = await caches.open(IMAGES);
  const cached = await cache.match(request.url, { ignoreVary: true });
  if (cached) {
    return cached;
  }
  try {
    const response = await fetch(request);
    if (response.ok) {
      await cache.put(request.url, response.clone());
      await trimPictures(cache, IMAGE_LIMIT);
    }
    return response;
  } catch {
    return Response.error();
  }
}

// An uploaded question picture, asked for by question id. Whether the
// person may see it is the server's call, so the network is asked first;
// only an ok answer is kept, for when there is no network. Not being able to
// reach the server, or being refused, never shows a kept copy to someone the
// server refused: a refusal is returned as it is. The cache is the page's to
// empty on sign out.
async function uploadedPicture(request) {
  const cache = await caches.open(PRIVATE_IMAGES);
  try {
    const response = await fetch(request);
    if (response.ok) {
      await cache.put(request.url, response.clone());
      await trimPictures(cache, PRIVATE_IMAGE_LIMIT);
    } else if (response.status === 401) {
      // The session ended or was revoked: nothing kept for it may be shown
      // to whoever is on this device next.
      await caches.delete(PRIVATE_IMAGES);
    }
    return response;
  } catch {
    const cached = await cache.match(request.url, { ignoreVary: true });
    if (cached) {
      return cached;
    }
    return Response.error();
  }
}

// Deletes the oldest cached pictures until the cache is back under its cap.
async function trimPictures(cache, limit) {
  try {
    const keys = await cache.keys();
    const extra = keys.length - limit;
    for (let index = 0; index < extra; index += 1) {
      await cache.delete(keys[index]);
    }
  } catch {
    // A failed trim only means the cache is briefly over its cap.
  }
}
