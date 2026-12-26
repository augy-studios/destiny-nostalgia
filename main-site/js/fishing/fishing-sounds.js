// The fishing game's sounds: the water lapping at each pond, the splashes
// and drips of every moment on the water, the rain, the storm and the
// thunder. It is a small Web Audio engine ported from uwuStack's audio.js
// ("Water, splashes and water sounds adapted from uwuStack by Augy
// Studios", MIT), so loops have no seam, a splash can be pitched lower for
// a heavier fish, sounds can overlap and pan, and the weather can fade in
// and out under the pond.
//
// The recordings live in /sounds/fishing/ (see CREDITS.md there). sw.js
// keeps them in its long-lived JOURNEY cache once Fishing has been opened
// (screen.js asks for soundFiles()); they are not precached. Nothing is
// fetched for playing until the player turns sound on.
// Until a recording has decoded, or if it can't, a synthesised stand-in
// (also ported from uwuStack) plays in its place. Without Web Audio the
// game is simply quiet, as before. Everything a sound says is also shown
// on screen.
//
// The older named slots (SOUND_SLOTS) stay for clips that aren't water: a
// slot listed in DELIVERED_SOUNDS plays its own mp3 through the site's
// sound player (js/sound.js), for example catch fanfares from the owner's
// own kit later on.
//
// How the rest of the game talks to it:
//   play(slotName)                    the session's moments (cast, plop, ...)
//   handleWaterEvent(name, details)   the scene's water moments (WATER_EVENTS)
//   startAmbience(pondId)             the pond is on screen
//   stopAmbience()                    the pond was left or hidden
//   setWeatherSound({ rainLevel, storm, gust })  storm and gust 0 to 1
//   playThunder({ near, side, afterFlash })
//   setQuality("high" or "low"), setWaterEventsFromScene(flag),
//   setEnabled, setVolume, preload, unlock, suspend, getStatus, dispose
// and, only with the option hasListener, for a player who flies about (Explore):
//   setHearing(hearing)               how the pond sounds from where they are
//   getMixer()                        lets other sounds play along

import { PLACE_LOOKS } from "./ponds/looks.js";
import { mixesPageAudio } from "../play/plain-audio.js";
import { createSoundPlayer } from "../sound.js";
import { TIMINGS } from "./rules.js";

// Every named slot and the level (0 to 1) it plays at, before the master
// volume. Only slots in DELIVERED_SOUNDS have a file of their own.
export const SOUND_SLOTS = {
  cast: 0.7,
  plop: 0.6,
  bite: 0.9,
  hook: 0.8,
  perfect: 0.9,
  "catch-uncommon": 0.7,
  "catch-rare": 0.75,
  "catch-legendary": 0.85,
  "catch-exotic": 0.9,
  miss: 0.7,
  land: 0.6,
  pickup: 0.6,
  "ambience-edz": 0.35,
  "ambience-nessus": 0.35,
  "ambience-throne": 0.35
};

// The slots whose own mp3 file (named after the slot) exists in
// main-site/sounds/fishing/. The water sounds don't need one: they're made
// from FISHING_RECORDINGS below.
export const DELIVERED_SOUNDS = ["catch-exotic"];

// The folder the sound files live in.
export const SOUND_FOLDER = "/sounds/fishing/";

// The recordings, all from uwuStack's main-site/sounds/: the rain and the thunder
// are its own files byte for byte, the rest were made from its lossless WAVs
// (192 kb/s).
// Times are in seconds of the shipped file.
//   waterLap     haishui.wav from 0.5 s: waves lapping, with the fizz between
//                two laps turned down. loop is the part made seamless, fade
//                how much of its end is crossfaded into its start
//   rain         Rain.mp3 itself: steady rain, made seamless the same way. Its
//                deep part swells once in every round; evenOutLows() steadies it
//   thunderRolls RainAndThunder.mp3 itself: two thunder rolls
//   thunderClap  Thunder.mp3 itself: the clap and its long roll
//   splash       waterSplash.wav from 0.08 s: every splash and drop is cut
//                from it (SPLASH_CUTS)
//   bankThud     SoccerKick.wav: a soft knock, slowed and dulled into a
//                fish landing on the bank
export const FISHING_RECORDINGS = {
  waterLap: { file: "water-laps.mp3", loop: [0.25, 8.75], fade: 1.5 },
  rain: { file: "rain-full.mp3", loop: [0.1, 15.8], fade: 2 },
  thunderRolls: { file: "rain-and-thunder.mp3" },
  thunderClap: { file: "thunder-roll.mp3" },
  splash: { file: "water-splash.mp3" },
  bankThud: { file: "bank-knock.mp3", from: 0.04 }
};

// The thunder takes, uwuStack's own, played in turn as it plays them:
// [recording, from, to] in seconds of the shipped file.
export const THUNDER_TAKES = [
  ["thunderClap", 0.45, 7.1],
  ["thunderRolls", 2.2, 7.4],
  ["thunderRolls", 10.3, 15.2]
];

// Every recording's site path, for the service worker to keep for offline
// play (they live in its long-lived cache, not the per-version shell, so a
// recording must get a new file name whenever it changes).
export function soundFiles() {
  const paths = [];
  for (const key of Object.keys(FISHING_RECORDINGS)) {
    paths.push(SOUND_FOLDER + FISHING_RECORDINGS[key].file);
  }
  for (const slot of DELIVERED_SOUNDS) {
    paths.push(SOUND_FOLDER + slot + ".mp3");
  }
  return paths;
}

// The pieces of water-splash.mp3, as [from, to] in seconds (to null for the end).
//   leadIn    a small plip before the splash proper
//   crown     the slap and the crown thrown up
//   bite      the crown and a little more, for the bobber pulled under
//   whole     the full splash, its slap back and its dripping tail
//   slapBack  the water slapping back down
//   wetSlap   the start of the slap back, short
//   flop      shorter still, for a fish flopping on the wet bank
//   liftOut   the first drops falling back, for a lure lifted out
//   drops     single drops falling back
export const SPLASH_CUTS = {
  leadIn: [0.04, 0.19],
  crown: [0.18, 0.42],
  bite: [0.18, 0.54],
  whole: [0.18, null],
  slapBack: [0.75, 1.1],
  wetSlap: [0.75, 0.87],
  flop: [0.75, 0.84],
  liftOut: [0.99, 1.1],
  drops: [[0.99, 1.05], [1.13, 1.17], [1.2, 1.24], [1.34, 1.39]]
};

// The single laps in water-laps.mp3 that play when a wave breaks on the near
// shore, as [from, to, level]: from and to in seconds of the shipped file
// (each starts at a lap's swell and runs through its wash back), level evens
// out how loud the three are. Taken in turn, so never the same twice running.
export const WAVE_CUTS = [
  [3.66, 4.95, 0.7],
  [7.46, 8.56, 1.15],
  [5.8, 7.1, 1.2]
];

// The water's sound at each pond. Each layer is the lapping loop at its own
// speed (rate, which lowers the pitch too), dulled by a lowpass (cutoff,
// Hz), at its own level (gain) and place (pan, -1 left to 1 right), started
// part of the way through (offset, 0 to 1 of the loop) so two layers never
// wash in together. echo is the Cistern's rock basin. drips and bubbles are
// the odd sound now and then, every minimum to maximum milliseconds.
// wave shapes the waves breaking on the near shore: rate (speed and pitch),
// cutoff (Hz) and level. The layers are kept soft so those waves lead.
// rainShelf takes some of the rain's top end away (dB, 0 or less) where the
// rain is outside. It is never above 0: lifting it only makes the rain hiss.
export const POND_AMBIENCE = {
  edz: {
    layers: [
      { rate: 1, cutoff: 2600, gain: 0.28, pan: 0, offset: 0 },
      { rate: 0.93, cutoff: 900, gain: 0.15, pan: 0.3, offset: 0.5 }
    ],
    echo: null,
    drips: null,
    bubbles: null,
    wave: { rate: 1, cutoff: 5000, level: 1 },
    rainShelf: 0
  }
};

for (const pondId of Object.keys(PLACE_LOOKS)) {
  POND_AMBIENCE[pondId] = PLACE_LOOKS[pondId].ambience;
}

// All layers above, brought closer to uwuStack's full waves: louder by levelScale.
// cutoffScale (a share of each layer's cutoff) takes the hiss down by more than
// that, so the water is fuller and yet quieter up high.
export const WATER_SOUND = { levelScale: 1.35, cutoffScale: 0.85 };

// The water's slow wander in speed: up to this share either way, eased over
// easeSeconds (a time constant), a new speed every shortest to longest
// milliseconds.
const WATER_DRIFT = { amount: 0.03, easeSeconds: 8, shortestMilliseconds: 20000, longestMilliseconds: 40000 };

// The weather's sound. The rain is uwuStack's: the same recording and filters, a
// touch softer because our ponds are softer than its waves. A storm turns it up and adds a second layer of the same recording,
// slower and deeper, so it gets heavier and not hissier.
//   rainGain, stormRainGain   the rain loop at full rain, light or storm
//                             (uwuStack's light rain is 0.26 times 0.8, 0.21)
//   heavyGain                 the second layer at full storm
//   heavyRate                 its speed, which lowers its pitch too
//   heavyHighpass, heavyLowpass   Hz: what is left of it
//   synthRainScale            the rain stand-in against the recording
//   rainHighpass, stormHighpass, gustHighpass   Hz: a storm lets more of
//                             the low swell through, a gust a little more
//   rainLowpass               Hz, the rain's top softened
//   gustBoost                 how much louder a full gust drives the rain
//   levelSeconds, stormSeconds  how gently the levels follow (time
//                             constants; the weather itself fades slowly)
//   ambienceDuck              how much the pond's water eases under full rain
//   plinksPerSecond           drops hitting the water close by, at full rain
//   plinkLevel, plinkMetres   how loud each of those drops is (before
//                             DROP_BOOST) and how far off (far()), so they
//                             stay well under the bite and the hook
//   releaseMilliseconds       how long after the rain stops its loops let go
export const WEATHER_SOUND = {
  rainGain: 0.18,
  stormRainGain: 0.3,
  heavyGain: 0.42,
  heavyRate: 0.78,
  heavyHighpass: 150,
  heavyLowpass: 3000,
  synthRainScale: 0.12 / 0.26,
  rainHighpass: 200,
  stormHighpass: 110,
  gustHighpass: 130,
  rainLowpass: 7000,
  gustBoost: 0.14,
  levelSeconds: 0.5,
  stormSeconds: 1.5,
  ambienceDuck: 0.1,
  plinksPerSecond: { high: { rain: 3, storm: 7 }, low: { rain: 1, storm: 3 } },
  plinkLevel: [0.05, 0.13],
  plinkMetres: [8, 15],
  releaseMilliseconds: 5000
};

// How the rain's deep part is kept steady, so that no round of its loop rumbles up
// and dies away again.
//   cutoff        Hz: the part below about this is evened out, the drops above it
//                 stay as they were recorded
//   blockSeconds  its level is looked at once in every stretch this long
//   calmShare     and brought down to the level that this share of the stretches
//                 stay under
const RAIN_EVENING = { cutoff: 800, blockSeconds: 0.25, calmShare: 0.3 };

// A wave breaking on the near shore.
//   level         the lap's level before WAVE_CUTS, the pond and the strength
//   weakest       the share of that level a wave of strength 0 gets
//                 (each lap runs through its own wash back, so nothing is
//                 added for the water draining away)
//   slapStrength  waves this big or bigger add a dulled slap from the splash
//   slapLevel, slapCutoff   how loud and how dull that slap is
//   rainQuieten   the share taken off under full rain, so it doesn't clutter
export const WAVE_SOUND = {
  level: 0.5,
  weakest: 0.55,
  slapStrength: 0.55,
  slapLevel: 0.22,
  slapCutoff: 1600,
  rainQuieten: 0.35,
  tallBoost: 0.45
};

// A wave hitting a wall: the thump, the water going up, and what comes down
// after it. The levels are at full power.
//   thumpLevel, thumpCutoff   a low, dull blow
//   splashLevel, splashRate   the big splash, slowed down
//   fallLevel, fallRate, fallDelaySeconds   the water pattering down: the
//                             splash's own falling water, and when it starts
//   dropPower, dropLevel      from this power on, single drops land close by
const WALL_SOUND = {
  thumpLevel: 0.26,
  thumpCutoff: 190,
  splashLevel: 0.3,
  splashRate: 0.72,
  fallLevel: 0.2,
  fallRate: 0.85,
  fallDelaySeconds: 0.75,
  dropPower: 0.5,
  dropLevel: 0.24
};

// Thunder, as uwuStack has it: the loudest a near roll gets, and how long
// after a lightning flash it arrives (more the further off the strike).
export const THUNDER_GAIN = 0.5;
export const THUNDER_DELAY_MILLISECONDS = 700;
export const THUNDER_DELAY_SPREAD_MILLISECONDS = 2800;

// The water moments handleWaterEvent plays. details (all optional):
//   pan       -1 left to 1 right
//   distance  how far off, in metres, for a quieter and duller sound
//   weight    0 to 1, the fish's weight on its scale (fish-leaves-water)
//   perfect   true for a Perfect Catch (hooked)
//   reducedMotion  true when the fish doesn't flop (fish-lands)
//   strength  0 to 1, how big the wave is (wave-breaks)
//   wallPower 0 to 1, how hard it hits a wall, if there is one (wave-breaks)
export const WATER_EVENTS = [
  "lure-lands",
  "bobber-bob",
  "bite",
  "hooked",
  "fish-leaves-water",
  "fish-lands",
  "cast",
  "miss",
  "reel-in",
  "pickup",
  "ambient-ripple",
  "distant-splash",
  "wave-breaks"
];

// The water moments scene-water.js's onWaterEvent sends. Until it's wired
// (setWaterEventsFromScene(true)), play() makes these from the session's
// events instead.
export const SCENE_WATER_EVENTS = ["lure-lands", "bobber-bob", "bite", "hooked", "fish-leaves-water", "fish-lands", "wave-breaks"];

// How gently the pond's sounds follow a player who flies about (a time constant,
// in seconds), the smallest change of a level that is worth a step, and how long
// the water may be out of hearing before its loops are let go.
const HEARING_SECONDS = 0.35;
const HEARING_STEP = 0.003;
const HEARING_REST_SECONDS = 3;

// The master level (uwuStack's), and how many one-shots may sound at once
// on each quality (quiet ones like rain drops are skipped past the limit).
const MASTER_LEVEL = 0.9;
const VOICE_LIMITS = { high: 12, low: 6 };

// The pond's water fades in over a couple of seconds and out in about 0.3.
const AMBIENCE_FADE_IN_SECONDS = 0.8;
const FADE_OUT_SECONDS = 0.1;
const FADE_OUT_RELEASE_MILLISECONDS = 600;

// The single drops in water-splash.mp3 are 15 to 20 dB under its splash, so
// they're lifted by this much before each moment's own level.
const DROP_BOOST = 8;

// How far out the bobber usually sits from the camera, in metres (the
// scene's bobber area is 7 to 11 m out): far() counts from here.
const NEAR_WATER_METRES = 7;

// Stopping everything (leaving the pond, switching ponds, Sound off): the
// one-shots fade over these time constants (seconds; thunder more slowly)
// and are let go after this long, so nothing stops with a click.
const VOICE_FADE_SECONDS = 0.03;
const THUNDER_FADE_SECONDS = 0.1;
const VOICE_RELEASE_MILLISECONDS = 450;

// A hidden tab: the sound fades over this time constant (seconds) and the
// audio rests this long after, once the fade is done.
const HIDE_FADE_SECONDS = 0.04;
const HIDE_SUSPEND_MILLISECONDS = 220;

// The pond goes quiet (leaving it): the audio rests this long after, once
// the loops have faded, so an idle context doesn't keep the phone's audio
// running.
const REST_MILLISECONDS = FADE_OUT_RELEASE_MILLISECONDS + 100;

// The rain and storm ease under the moments that matter (the lure landing,
// the bite, the hook) so they come through in a storm: down to this share,
// back up over about half a second.
const WEATHER_DUCK_LEVEL = 0.55;
const WEATHER_DUCK_SECONDS = 0.35;
const DUCKED_MOMENTS = ["lure-lands", "bite", "hooked"];

// The fish's flops on the bank, in seconds after it lands (it bounces every
// 0.52 s or so, a little lower each time).
const FLOP_SECONDS = [0.52, 1.05, 1.57, 2.09];
const FLOP_DAMPING = 0.55;

// A free-free beam's modes, as multiples of the lowest: uwuStack's wood.
const WOOD_MODES = [1, 2.756, 5.404, 8.933];

// Which ambience slot belongs to which pond.
const AMBIENCE_FOR_POND = {
  edz: "ambience-edz",
  nessus: "ambience-nessus",
  "throne-world": "ambience-throne"
};

// True for the three looping background slots.
function isAmbienceSlot(slotName) {
  return slotName.startsWith("ambience-");
}

// Picks the delivered slots (effects or ambience) out of SOUND_SLOTS and
// returns them as a name-to-level map for a sound player.
function levelsFor(isAmbience, deliveredNames) {
  const levels = {};
  for (const slotName of Object.keys(SOUND_SLOTS)) {
    if (isAmbienceSlot(slotName) === isAmbience && deliveredNames.includes(slotName)) {
      levels[slotName] = SOUND_SLOTS[slotName];
    }
  }
  return levels;
}

// Keeps a number between low and high; anything that isn't a number
// becomes fallback.
function clampNumber(value, low, high, fallback) {
  if (value === undefined || value === null) {
    return fallback;
  }
  const number = Number(value);
  if (!Number.isFinite(number)) {
    return fallback;
  }
  if (number < low) {
    return low;
  }
  if (number > high) {
    return high;
  }
  return number;
}

// A random number from low up to high.
function randomBetween(low, high) {
  return low + Math.random() * (high - low);
}

// 1, give or take half of amount: no two sounds quite the same.
function jitter(amount) {
  return 1 + (Math.random() - 0.5) * amount;
}

// A sound distance metres from the camera: quieter by about the inverse
// square, and duller, since distance takes the highs off a sound first
// (uwuStack's far()). uwuStack counts layers, not metres, so here the
// distance is counted from where the bobber usually sits
// (NEAR_WATER_METRES): the bobber, the bite and the hook sound at full
// level, and only things further out than that fade and dull.
export function far(distance) {
  const beyond = Math.max(0, distance - NEAR_WATER_METRES);
  return { gain: 1 / (1 + (beyond * beyond) / 36), cutoff: 18000 / (1 + 0.08 * beyond) };
}

// True when the details are an object to read.
function isObject(value) {
  return value !== undefined && value !== null && typeof value === "object";
}

// Calls a method that may return a promise, and ignores its failure.
function callQuietly(target, methodName) {
  if (typeof target[methodName] !== "function") {
    return;
  }
  try {
    const result = target[methodName]();
    if (isObject(result) && typeof result.catch === "function") {
      result.catch(function ignoreFailure() {});
    }
  } catch (error) {
    // Tried again next time.
  }
}

// How far a storm has built up, 0 to 1: a number is kept between 0 and 1,
// true counts as a full storm and anything else as none.
function stormAmount(value) {
  if (value === true) {
    return 1;
  }
  return clampNumber(value, 0, 1, 0);
}

// How long after a lightning flash its thunder arrives, in milliseconds:
// near 1 is close by, near 0 far off (uwuStack's weather.js).
export function thunderDelayMilliseconds(near) {
  const nearness = clampNumber(near, 0, 1, 0.3);
  return THUNDER_DELAY_MILLISECONDS + Math.round((1 - nearness) * THUNDER_DELAY_SPREAD_MILLISECONDS);
}

// Makes the fishing sounds. options (all optional):
//   enabled, volume   the site's game sound settings
//   quality           "high" (default) or "low"
//   waterEventsFromScene  true once the scene's water events reach
//                     handleWaterEvent, so play() stops making them itself
//   hasListener       true when the player flies about, so that setHearing()
//                     can soften the water and the rain with the distance.
//                     Without it nothing here differs from before
//   createAudio, deliveredNames   test hooks for the named slots
//   isRenewed           whether a hidden tab lets go of the whole mixer (default:
//                       only in Firefox)
//   createAudioContext  test hook: returns an AudioContext-like object
//   fetchBytes        test hook: url to a promise of an ArrayBuffer
//   playWhileSuspended  test hook: play into a context that isn't running
//                     (an OfflineAudioContext before it renders)
// Returns the functions listed at the top of this file.
export function createFishingSounds(options) {
  let given = options;
  if (!isObject(given)) {
    given = {};
  }
  let deliveredNames = DELIVERED_SOUNDS;
  if (Array.isArray(given.deliveredNames)) {
    deliveredNames = given.deliveredNames;
  }
  let isEnabled = given.enabled === true;
  let volume = clampNumber(given.volume, 0, 1, 1);
  let quality = "high";
  if (given.quality === "low") {
    quality = "low";
  }
  let isSceneDrivingWater = given.waterEventsFromScene === true;
  const canPlayWhileSuspended = given.playWhileSuspended === true;
  const hasListener = given.hasListener === true;

  // The player for delivered one-shot slot clips.
  const effectsPlayer = createSoundPlayer({
    baseUrl: SOUND_FOLDER,
    levels: levelsFor(false, deliveredNames),
    enabled: isEnabled,
    volume: volume,
    createAudio: given.createAudio
  });

  // Makes the audio element for a delivered ambience clip and tells it to
  // loop.
  function createLoopingAudio(url) {
    let audio = null;
    if (typeof given.createAudio === "function") {
      audio = given.createAudio(url);
    } else if (typeof Audio !== "undefined") {
      audio = new Audio(url);
    }
    if (audio !== null) {
      audio.loop = true;
    }
    return audio;
  }

  // The player for delivered looping slot clips (none yet).
  const ambiencePlayer = createSoundPlayer({
    baseUrl: SOUND_FOLDER,
    levels: levelsFor(true, deliveredNames),
    enabled: isEnabled,
    volume: volume,
    createAudio: createLoopingAudio
  });

  // Whether the mixer is made anew after every time the tab was hidden.
  let isRenewed = mixesPageAudio();
  if (given.isRenewed !== undefined) {
    isRenewed = given.isRenewed;
  }
  let isDisposed = false;
  let context = null;
  let hasTriedContext = false;
  let masterGain = null;
  let ambienceBus = null;
  let weatherBus = null;
  let effectsBus = null;
  let noiseBuffers = null;
  let hasStartedLoading = false;
  let hasGestureListeners = false;
  let thunderTakeIndex = 0;
  let waveCutIndex = 0;

  // Decoded recordings by key, the promises of those still loading, and
  // the keys that couldn't load (their stand-in plays instead).
  const decoded = {};
  const loading = {};
  const failed = {};
  // The seamless loops made from them, once each.
  const loopBuffers = {};

  // Every one-shot sounding now and every pending cue (thunder after a
  // flash, a fish landing, the next drip), so stopping can let go of all of
  // them. Loops fading out wait in pendingReleases until they're silent.
  const voices = new Set();
  const timers = new Set();
  const pendingReleases = new Map();

  // The pond whose sounds should be heard (null when away), the ambience
  // playing now, the weather wanted and the weather loops playing.
  let wantedPond = null;
  let isStopping = false;
  let restTimer = null;
  let hideTimer = null;
  let lastWeatherPond = null;
  let ambience = null;
  let wantedWeather = { rainLevel: 0, storm: 0, gust: 0 };
  let weather = null;
  let wantedDelivered = null;

  // Only with hasListener: how the pond sounds from where the player is
  // (setHearing), the nodes that make it so, and since when (in the context's
  // time) the water has been out of hearing.
  let hearing = { water: 1, waterCutoff: 18000, rain: 1, rainCutoff: 18000, thunder: 1 };
  let hearingNodes = null;
  let waterSilentSince = null;

  /* ---- timers ---- */

  // Runs callback after milliseconds, unless stopped first. Returns the
  // handle cancelTimer takes.
  function schedule(callback, milliseconds) {
    const handle = setTimeout(function runTimer() {
      timers.delete(handle);
      if (isDisposed) {
        return;
      }
      callback();
    }, milliseconds);
    timers.add(handle);
    return handle;
  }

  // Cancels one pending cue (null is fine).
  function cancelTimer(handle) {
    if (handle === null || handle === undefined) {
      return;
    }
    clearTimeout(handle);
    timers.delete(handle);
  }

  // Cancels every pending cue.
  function cancelAllTimers() {
    for (const handle of timers) {
      clearTimeout(handle);
    }
    timers.clear();
  }

  // Lets go of a set of looping nodes once they've faded out: stops the
  // sources and disconnects everything.
  function releaseLoopNodes(sources, nodes) {
    for (const source of sources) {
      try {
        source.stop();
      } catch (error) {
        // It had stopped already.
      }
    }
    for (const node of nodes) {
      try {
        node.disconnect();
      } catch (error) {
        // It was never connected.
      }
    }
    sources.length = 0;
    nodes.length = 0;
  }

  // Lets go of a fading loop's nodes a moment from now, when it's silent.
  // These aren't cues, so stopping doesn't cancel them; dispose runs them
  // at once.
  function releaseAfterFade(sources, nodes) {
    // Runs the release and forgets it.
    function release() {
      pendingReleases.delete(handle);
      releaseLoopNodes(sources, nodes);
    }
    const handle = setTimeout(release, FADE_OUT_RELEASE_MILLISECONDS);
    pendingReleases.set(handle, release);
  }

  // Runs every pending release now (on dispose).
  function releaseAllNow() {
    for (const entry of Array.from(pendingReleases.entries())) {
      clearTimeout(entry[0]);
      entry[1]();
    }
    pendingReleases.clear();
  }

  /* ---- the audio context ---- */

  // Makes the browser's audio context, or returns null without one.
  function createContext() {
    if (typeof given.createAudioContext === "function") {
      return given.createAudioContext();
    }
    if (typeof window === "undefined") {
      return null;
    }
    let ContextClass = window.AudioContext;
    if (typeof ContextClass !== "function") {
      ContextClass = window.webkitAudioContext;
    }
    if (typeof ContextClass !== "function") {
      return null;
    }
    return new ContextClass();
  }

  // The master level for the current settings.
  function masterLevel() {
    if (!isEnabled) {
      return 0;
    }
    return volume * MASTER_LEVEL;
  }

  // Makes the context, its master level, limiter and buses the first time
  // sound is on, and starts loading the recordings. Returns the context, or
  // null while sound is off or the browser has no Web Audio.
  function ensureContext() {
    if (isDisposed || !isEnabled) {
      return null;
    }
    if (hasTriedContext) {
      return context;
    }
    if (isRenewed && typeof document !== "undefined" && document.hidden === true) {
      // Nobody would hear it: the way back makes it.
      return null;
    }
    hasTriedContext = true;
    try {
      context = createContext();
    } catch (error) {
      context = null;
    }
    if (context === null) {
      return null;
    }
    masterGain = context.createGain();
    masterGain.gain.value = masterLevel();
    // uwuStack's limiter, so a big splash in a storm never clips.
    const limiter = context.createDynamicsCompressor();
    limiter.threshold.value = -10;
    limiter.ratio.value = 6;
    masterGain.connect(limiter);
    limiter.connect(context.destination);
    ambienceBus = context.createGain();
    if (hasListener) {
      makeHearingNodes();
    } else {
      ambienceBus.connect(masterGain);
    }
    weatherBus = context.createGain();
    weatherBus.connect(masterGain);
    if (hasListener) {
      hearingNodes.rainGain.connect(weatherBus);
      hearingNodes.thunderGain.connect(weatherBus);
    }
    effectsBus = context.createGain();
    effectsBus.connect(masterGain);
    noiseBuffers = makeNoise();
    if (typeof context.addEventListener === "function" && typeof document !== "undefined") {
      context.addEventListener("statechange", handleReturn);
    }
    addGestureListeners();
    startLoading();
    return context;
  }

  /* ---- a player who flies about (Explore) ---- */

  // Makes the nodes between the pond and the player: the water and the rain each
  // get softer and duller by themselves, thunder only softer.
  function makeHearingNodes() {
    hearingNodes = {
      waterFilter: context.createBiquadFilter(),
      waterGain: context.createGain(),
      rainFilter: context.createBiquadFilter(),
      rainGain: context.createGain(),
      thunderGain: context.createGain()
    };
    hearingNodes.waterFilter.type = "lowpass";
    hearingNodes.waterFilter.Q.value = 0.5;
    hearingNodes.waterFilter.frequency.value = hearing.waterCutoff;
    hearingNodes.waterGain.gain.value = hearing.water;
    hearingNodes.rainFilter.type = "lowpass";
    hearingNodes.rainFilter.Q.value = 0.5;
    hearingNodes.rainFilter.frequency.value = hearing.rainCutoff;
    hearingNodes.rainGain.gain.value = hearing.rain;
    hearingNodes.thunderGain.gain.value = hearing.thunder;
    ambienceBus.connect(hearingNodes.waterFilter);
    hearingNodes.waterFilter.connect(hearingNodes.waterGain);
    hearingNodes.waterGain.connect(masterGain);
    hearingNodes.rainFilter.connect(hearingNodes.rainGain);
  }

  // Sets how the pond sounds from where the player is: water, rain and thunder
  // (levels, 0 to 1), waterCutoff and rainCutoff (Hz, how dull). Everything
  // eases, so it can be called many times a second. While the water or the rain
  // can't be heard at all, its loops are let go. Only with the option hasListener.
  function setHearing(newHearing) {
    if (isDisposed || !hasListener || !isObject(newHearing)) {
      return;
    }
    const before = hearing;
    hearing = {
      water: clampNumber(newHearing.water, 0, 1, 1),
      waterCutoff: clampNumber(newHearing.waterCutoff, 100, 18000, 18000),
      rain: clampNumber(newHearing.rain, 0, 1, 1),
      rainCutoff: clampNumber(newHearing.rainCutoff, 100, 18000, 18000),
      thunder: clampNumber(newHearing.thunder, 0, 1, 1)
    };
    if (context === null) {
      return;
    }
    easeHearing(hearingNodes.waterGain.gain, before, "water");
    easeHearing(hearingNodes.waterFilter.frequency, before, "waterCutoff");
    easeHearing(hearingNodes.rainGain.gain, before, "rain");
    easeHearing(hearingNodes.rainFilter.frequency, before, "rainCutoff");
    easeHearing(hearingNodes.thunderGain.gain, before, "thunder");
    if ((hearing.rain > 0) !== (before.rain > 0)) {
      applyWeather();
    }
    restSilentWater();
  }

  // Eases one parameter to its new value. A change too small to hear waits until
  // it has added up: hearing keeps the old value then.
  function easeHearing(parameter, before, name) {
    let step = HEARING_STEP;
    if (name.endsWith("Cutoff")) {
      step = before[name] * 0.03;
    }
    const isEnd = hearing[name] === 0 && before[name] !== 0;
    if (Math.abs(hearing[name] - before[name]) < step && !isEnd) {
      hearing[name] = before[name];
      return;
    }
    parameter.setTargetAtTime(hearing[name], context.currentTime, HEARING_SECONDS);
  }

  // Lets the water's loops go once it has been out of hearing for a while, and
  // brings them back when it comes near again.
  function restSilentWater() {
    if (hearing.water > 0) {
      waterSilentSince = null;
      if (ambience === null && wantedPond !== null && isEnabled) {
        startPondAmbience(wantedPond);
      }
      return;
    }
    if (waterSilentSince === null) {
      waterSilentSince = context.currentTime;
    } else if (ambience !== null && context.currentTime - waterSilentSince > HEARING_REST_SECONDS) {
      stopPondAmbience();
    }
  }

  // The rain's level as far as the player is out in it.
  function audibleRain() {
    if (hearing.rain <= 0) {
      return 0;
    }
    return wantedWeather.rainLevel;
  }

  // Lets other sounds play along with the pond's, under the same volume, switch
  // and limiter, and use what is loaded here. null while nothing can be heard.
  // Only with the option hasListener. Returns:
  //   context, destination   where to play
  //   rainRecording()        the steady part of the rain: { samples, rate }, or
  //                          null while it loads
  //   isWaterSettled()       whether the lapping water has loaded, or never will
  //   waterLaps()            its single laps: { samples, rate, cuts (seconds) },
  //                          or null without it
  //   isSplashSettled()      whether the splash has loaded, or never will
  //   splashDrops()          its single drops, and its bigger pieces (splashes):
  //                          { samples, rate, cuts, splashes (seconds) }, or
  //                          null without it
  function getMixer() {
    if (!hasListener || !isReady() || wantedPond === null) {
      return null;
    }
    return {
      context: context,
      destination: masterGain,
      rainRecording: rainRecording,
      isWaterSettled: isWaterSettled,
      waterLaps: waterLaps,
      isSplashSettled: isSplashSettled,
      splashDrops: splashDrops
    };
  }

  // The rain as it was recorded, or its stand-in when that can't load. It is not
  // the loop, which takes a slow phone a tenth of a second to make.
  function rainRecording() {
    if (failed.rain === true) {
      const standIn = synthRainBuffer();
      return { samples: standIn.getChannelData(0), rate: standIn.sampleRate };
    }
    if (!hasRecording("rain")) {
      return null;
    }
    const rate = decoded.rain.sampleRate;
    const [from, to] = FISHING_RECORDINGS.rain.loop;
    return { samples: decoded.rain.getChannelData(0).subarray(Math.floor(from * rate), Math.floor(to * rate)), rate: rate };
  }

  // True once the lapping water has decoded or failed.
  function isWaterSettled() {
    return hasRecording("waterLap") || failed.waterLap === true;
  }

  // The single laps of the water, for a caller that mixes its own.
  function waterLaps() {
    if (!hasRecording("waterLap")) {
      return null;
    }
    return { samples: decoded.waterLap.getChannelData(0), rate: decoded.waterLap.sampleRate, cuts: WAVE_CUTS };
  }

  // True once the splash has decoded or failed.
  function isSplashSettled() {
    return hasRecording("splash") || failed.splash === true;
  }

  // The single drops and the bigger pieces of the splash, for a caller that
  // mixes its own.
  function splashDrops() {
    if (!hasRecording("splash")) {
      return null;
    }
    return {
      samples: decoded.splash.getChannelData(0),
      rate: decoded.splash.sampleRate,
      cuts: SPLASH_CUTS.drops,
      splashes: [SPLASH_CUTS.crown, SPLASH_CUTS.bite, SPLASH_CUTS.slapBack]
    };
  }

  // True when a sound can play now: sound on, a context, and the context
  // running (a suspended one would play everything late, all at once).
  function isReady() {
    if (isDisposed || !isEnabled || context === null) {
      return false;
    }
    if (context.state === "running") {
      return true;
    }
    if (context.state === "closed") {
      return false;
    }
    return canPlayWhileSuspended;
  }

  // Lets go of the whole mixer, with whatever may have gone wrong in it. The next
  // sound makes a new one; the recordings stay. Returns false, and keeps it, while
  // a recording is still being unpacked in it.
  function letGoOfContext() {
    if (Object.keys(loading).length > 0) {
      return false;
    }
    stopPondSounds();
    releaseAllNow();
    if (typeof context.removeEventListener === "function") {
      context.removeEventListener("statechange", handleReturn);
    }
    callQuietly(context, "close");
    context = null;
    hasTriedContext = false;
    masterGain = null;
    ambienceBus = null;
    weatherBus = null;
    effectsBus = null;
    hearingNodes = null;
    noiseBuffers = null;
    waterSilentSince = null;
    return true;
  }

  // The player looks at the page again, or the audio changed its state by itself
  // (it was still on its way to rest, or a call came in): what should be heard is
  // heard again.
  function handleReturn() {
    if (document.hidden !== true) {
      resumeContext();
    }
  }

  // Asks a suspended context to run again (browsers start it suspended
  // until a tap or a key). Not while the tab is hidden, and only while a
  // pond's sounds are wanted (or `isAsked`, for an explicit unlock): away
  // from the ponds the audio rests, so taps elsewhere on the site don't
  // wake it.
  function resumeContext(isAsked) {
    if (context === null || !isEnabled || (context.state !== "suspended" && context.state !== "interrupted")) {
      return;
    }
    if (wantedPond === null && isAsked !== true) {
      return;
    }
    if (typeof document !== "undefined" && document.hidden === true) {
      return;
    }
    callQuietly(context, "resume");
  }

  // Lets the audio rest a moment from now, once the pond's loops have faded
  // out, unless a pond is wanted again by then.
  function restSoon() {
    cancelRest();
    restTimer = setTimeout(function restNow() {
      restTimer = null;
      if (wantedPond === null && context !== null && context.state === "running") {
        callQuietly(context, "suspend");
      }
    }, REST_MILLISECONDS);
  }

  // Cancels a rest on its way.
  function cancelRest() {
    if (restTimer !== null) {
      clearTimeout(restTimer);
      restTimer = null;
    }
  }

  // Any tap or key may unlock the sound.
  function handleGesture() {
    resumeContext();
  }

  // The tab was hidden or shown: the audio rests while it's hidden, as
  // uwuStack's does.
  function handleVisibility() {
    suspend(document.hidden === true);
  }

  // Listens for the taps and keys that let a browser play sound, and for
  // the tab being hidden.
  function addGestureListeners() {
    if (hasGestureListeners || typeof document === "undefined" || typeof document.addEventListener !== "function") {
      return;
    }
    hasGestureListeners = true;
    document.addEventListener("pointerdown", handleGesture, { capture: true, passive: true });
    document.addEventListener("keydown", handleGesture, { capture: true, passive: true });
    document.addEventListener("touchend", handleGesture, { capture: true, passive: true });
    document.addEventListener("visibilitychange", handleVisibility);
    if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
      window.addEventListener("focus", handleReturn);
      window.addEventListener("pageshow", handleReturn);
    }
  }

  // Stops listening for taps, keys and the tab's visibility.
  function removeGestureListeners() {
    if (!hasGestureListeners) {
      return;
    }
    hasGestureListeners = false;
    document.removeEventListener("pointerdown", handleGesture, { capture: true });
    document.removeEventListener("keydown", handleGesture, { capture: true });
    document.removeEventListener("touchend", handleGesture, { capture: true });
    document.removeEventListener("visibilitychange", handleVisibility);
    if (typeof window !== "undefined" && typeof window.removeEventListener === "function") {
      window.removeEventListener("focus", handleReturn);
      window.removeEventListener("pageshow", handleReturn);
    }
  }

  // Two seconds of white noise and two of brown, made once, for the
  // synthesised sounds.
  function makeNoise() {
    const length = context.sampleRate * 2;
    const white = context.createBuffer(1, length, context.sampleRate);
    const brown = context.createBuffer(1, length, context.sampleRate);
    const whiteData = white.getChannelData(0);
    const brownData = brown.getChannelData(0);
    let lastBrown = 0;
    for (let index = 0; index < length; index += 1) {
      const sample = Math.random() * 2 - 1;
      whiteData[index] = sample;
      lastBrown = (lastBrown + 0.02 * sample) / 1.02;
      brownData[index] = lastBrown * 3.5;
    }
    return { white: white, brown: brown };
  }

  /* ---- loading ---- */

  // Fetches a file's bytes.
  function fetchBytes(url) {
    if (typeof given.fetchBytes === "function") {
      return given.fetchBytes(url);
    }
    return fetch(url).then(function readBytes(response) {
      if (!response.ok) {
        throw new Error("HTTP " + response.status);
      }
      return response.arrayBuffer();
    });
  }

  // Decodes bytes for this context, by promise or by the older callbacks.
  function decodeBytes(bytes) {
    return new Promise(function decodeWithEither(resolve, reject) {
      if (context === null) {
        reject(new Error("The sound was stopped"));
        return;
      }
      const result = context.decodeAudioData(bytes, resolve, reject);
      if (isObject(result) && typeof result.then === "function") {
        result.then(resolve, reject);
      }
    });
  }

  // Loads one recording by its FISHING_RECORDINGS key, once. The promise
  // resolves to the buffer; on failure the key is marked failed.
  function loadRecording(key) {
    if (Object.prototype.hasOwnProperty.call(decoded, key)) {
      return Promise.resolve(decoded[key]);
    }
    if (Object.prototype.hasOwnProperty.call(loading, key)) {
      return loading[key];
    }
    const url = SOUND_FOLDER + FISHING_RECORDINGS[key].file;
    const promise = Promise.resolve(url)
      .then(fetchBytes)
      .then(decodeBytes)
      .then(function keepBuffer(buffer) {
        decoded[key] = buffer;
        delete loading[key];
        return buffer;
      })
      .catch(function markFailed(error) {
        failed[key] = true;
        delete loading[key];
        throw error;
      });
    // Nobody may be waiting on it yet; don't report it as unhandled.
    promise.catch(function ignoreLoadError() {});
    loading[key] = promise;
    return promise;
  }

  // Starts loading every recording: the water and the splash first, then
  // the rest.
  function startLoading() {
    if (hasStartedLoading || context === null) {
      return;
    }
    hasStartedLoading = true;
    // Loads the rest once the first two have settled, either way.
    function loadTheRest() {
      if (isDisposed) {
        return;
      }
      loadRecording("bankThud");
      loadRecording("rain");
      loadRecording("thunderClap");
      loadRecording("thunderRolls");
    }
    Promise.all([loadRecording("waterLap"), loadRecording("splash")]).then(loadTheRest, loadTheRest);
  }

  // True when the recording has decoded.
  function hasRecording(key) {
    return Object.prototype.hasOwnProperty.call(decoded, key);
  }

  // The recording's end crossfaded into its start at equal power, so it
  // loops without a seam (uwuStack's seamless()). trim is [from, to] in
  // seconds, fadeSeconds how much is crossfaded.
  function seamless(buffer, trim, fadeSeconds) {
    const rate = buffer.sampleRate;
    const fromSample = Math.round(trim[0] * rate);
    const toSample = Math.min(buffer.length, Math.round(trim[1] * rate));
    const fadeSamples = Math.round(fadeSeconds * rate);
    const length = toSample - fromSample - fadeSamples;
    const result = context.createBuffer(buffer.numberOfChannels, length, rate);
    for (let channel = 0; channel < buffer.numberOfChannels; channel += 1) {
      const source = buffer.getChannelData(channel);
      const target = result.getChannelData(channel);
      target.set(source.subarray(fromSample, fromSample + length));
      for (let index = 0; index < fadeSamples; index += 1) {
        const angle = (index / fadeSamples) * (Math.PI / 2);
        target[index] = source[fromSample + index] * Math.sin(angle) + source[toSample - fadeSamples + index] * Math.cos(angle);
      }
    }
    return result;
  }

  // Brings the swells in a loop's deep part down to the level around them, in
  // place (RAIN_EVENING). The gain goes round with the loop, so it adds no seam.
  function evenOutLows(loop) {
    const share = 1 - Math.exp((-2 * Math.PI * RAIN_EVENING.cutoff) / loop.sampleRate);
    const powers = new Float64Array(Math.max(1, Math.round(loop.duration / RAIN_EVENING.blockSeconds)));
    const deepParts = [];
    for (let channel = 0; channel < loop.numberOfChannels; channel += 1) {
      const deep = deepPartOf(loop.getChannelData(channel), share);
      addBlockPowers(powers, deep);
      deepParts.push(deep);
    }
    const gains = calmingGains(powers);
    for (let channel = 0; channel < loop.numberOfChannels; channel += 1) {
      for (let block = 0; block < gains.length; block += 1) {
        calmStretch(loop.getChannelData(channel), deepParts[channel], gains, block);
      }
    }
  }

  // The deep part of a loop's samples. share is how far the filter moves with each
  // sample. It runs in on the loop's end, so it goes round without a step too.
  function deepPartOf(samples, share) {
    const deep = new Float32Array(samples.length);
    let level = 0;
    for (let index = Math.max(0, samples.length - 4000); index < samples.length; index += 1) {
      level += (samples[index] - level) * share;
    }
    for (let index = 0; index < samples.length; index += 1) {
      level += (samples[index] - level) * share;
      deep[index] = level;
    }
    return deep;
  }

  // Adds the power of each block of a deep part to powers. One sample in eight is
  // plenty for sounds this low.
  function addBlockPowers(powers, deep) {
    const blockLength = deep.length / powers.length;
    for (let block = 0; block < powers.length; block += 1) {
      const end = Math.floor((block + 1) * blockLength);
      let power = 0;
      for (let index = Math.floor(block * blockLength); index < end; index += 8) {
        power += deep[index] * deep[index];
      }
      powers[block] += power;
    }
  }

  // Turns the deep part of samples down from the middle of a block to the middle of
  // the next (the last one's is the first), while the gain glides from one to the
  // other.
  function calmStretch(samples, deep, gains, block) {
    const blockLength = samples.length / gains.length;
    const first = Math.floor((block + 0.5) * blockLength);
    const count = Math.floor((block + 1.5) * blockLength) - first;
    const step = (gains[(block + 1) % gains.length] - gains[block]) / count;
    let change = gains[block] - 1;
    for (let place = first; place < first + count; place += 1) {
      let index = place;
      if (index >= samples.length) {
        index -= samples.length;
      }
      samples[index] += deep[index] * change;
      change += step;
    }
  }

  // The gain (at most 1) that brings each block down to the calm level, from the
  // blocks' powers. Each is taken with its neighbours, so the gain moves slowly.
  function calmingGains(powers) {
    const smoothed = powers.map(function withNeighbours(power, block) {
      const before = powers[(block + powers.length - 1) % powers.length];
      const after = powers[(block + 1) % powers.length];
      // Never quite 0, so that silence doesn't divide by it.
      return (before + 2 * power + after) / 4 + 1e-9;
    });
    const calm = smoothed.slice().sort()[Math.floor((powers.length - 1) * RAIN_EVENING.calmShare)];
    return smoothed.map(function gainFor(power) {
      return Math.min(1, Math.sqrt(calm / power));
    });
  }

  // The seamless loop for "waterLap" or "rain", made once from
  // its recording. null until the recording has decoded.
  function loopBuffer(name) {
    if (Object.prototype.hasOwnProperty.call(loopBuffers, name)) {
      return loopBuffers[name];
    }
    let result = null;
    if (name === "waterLap" && hasRecording("waterLap")) {
      result = seamless(decoded.waterLap, FISHING_RECORDINGS.waterLap.loop, FISHING_RECORDINGS.waterLap.fade);
    } else if (name === "rain" && hasRecording("rain")) {
      result = seamless(decoded.rain, FISHING_RECORDINGS.rain.loop, FISHING_RECORDINGS.rain.fade);
      evenOutLows(result);
    }
    if (result !== null) {
      loopBuffers[name] = result;
    }
    return result;
  }

  /* ---- voices: one-shots and the nodes they use ---- */

  // Starts a one-shot voice. Returns null when it's quiet (a drop, a drip)
  // and too many sounds are playing already, so it's skipped.
  function startVoice(isQuiet) {
    if (isQuiet && voices.size >= VOICE_LIMITS[quality]) {
      return null;
    }
    const voice = { sources: [], nodes: [], playing: 0 };
    voices.add(voice);
    return voice;
  }

  // Lets go of a voice: stops its sources and disconnects its nodes.
  function releaseVoice(voice) {
    for (const source of voice.sources) {
      source.onended = null;
      try {
        source.stop();
      } catch (error) {
        // It had ended already.
      }
    }
    for (const node of voice.nodes) {
      try {
        node.disconnect();
      } catch (error) {
        // It was never connected.
      }
    }
    voice.sources.length = 0;
    voice.nodes.length = 0;
    voice.playing = 0;
    voices.delete(voice);
  }

  // Lets go of a voice that turned out to start nothing.
  function releaseIfSilent(voice) {
    if (voice.playing <= 0) {
      releaseVoice(voice);
    }
  }

  // Keeps a node with its voice, so it's disconnected when the voice ends.
  function keepNode(voice, node) {
    voice.nodes.push(node);
    return node;
  }

  // Keeps a source with its voice; the voice lets go once all have ended.
  function keepSource(voice, source) {
    voice.sources.push(source);
    voice.nodes.push(source);
    voice.playing = voice.playing + 1;
    source.onended = function onSourceEnded() {
      voice.playing = voice.playing - 1;
      if (voice.playing <= 0) {
        releaseVoice(voice);
      }
    };
    return source;
  }

  // A gain node at value, feeding destination.
  function makeGain(voice, value, destination) {
    const gain = keepNode(voice, context.createGain());
    gain.gain.value = value;
    gain.connect(destination);
    return gain;
  }

  // A filter of type at frequency (Hz) with resonance (its Q), feeding destination.
  function makeFilter(voice, type, frequency, resonance, destination) {
    const filter = keepNode(voice, context.createBiquadFilter());
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = resonance;
    filter.connect(destination);
    return filter;
  }

  // A stereo panner at pan (-1 to 1) feeding destination, or destination
  // itself when the browser has no panner or pan is 0.
  function makePanner(voice, pan, destination) {
    if (typeof context.createStereoPanner !== "function" || pan === 0) {
      return destination;
    }
    const panner = keepNode(voice, context.createStereoPanner());
    panner.pan.value = clampNumber(pan, -1, 1, 0);
    panner.connect(destination);
    return panner;
  }

  // The way into the effects for a sound placed by details: panned, and
  // quieter and duller the further off it is. into is the node to feed
  // instead of the effects, when given.
  function placedDestination(voice, details, into) {
    let destination = effectsBus;
    if (into !== undefined) {
      destination = into;
    }
    const distance = clampNumber(details.distance, 0, 100, 0);
    if (distance > 0) {
      const distant = far(distance);
      const level = makeGain(voice, distant.gain, destination);
      destination = makeFilter(voice, "lowpass", distant.cutoff, 0.7, level);
    }
    return makePanner(voice, clampNumber(details.pan, -1, 1, 0), destination);
  }

  // Plays a cut of a recording: cut is [from, to] in seconds (to null for
  // the end). settings: rate (pitch and speed together), level,
  // destination, delaySeconds, fadeSeconds. It eases in over 4 ms and out
  // over its last fadeSeconds, so it never clicks. Returns false when the
  // recording hasn't loaded, so the caller can play its stand-in.
  function playCut(voice, key, cut, settings) {
    if (!hasRecording(key)) {
      return false;
    }
    const buffer = decoded[key];
    let rate = 1;
    if (typeof settings.rate === "number" && settings.rate > 0) {
      rate = settings.rate;
    }
    let fadeSeconds = 0.04;
    if (typeof settings.fadeSeconds === "number") {
      fadeSeconds = settings.fadeSeconds;
    }
    let delaySeconds = 0;
    if (typeof settings.delaySeconds === "number") {
      delaySeconds = settings.delaySeconds;
    }
    const from = Math.min(cut[0], buffer.duration);
    let to = buffer.duration;
    if (cut[1] !== null && cut[1] < buffer.duration) {
      to = cut[1];
    }
    const length = to - from;
    if (length <= 0) {
      return true;
    }
    const at = context.currentTime + delaySeconds;
    const seconds = length / rate;
    const level = Math.max(0, settings.level);
    const gain = keepNode(voice, context.createGain());
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(level, at + 0.004);
    const fadeAt = Math.max(at + 0.005, at + seconds - Math.min(fadeSeconds, seconds / 2));
    gain.gain.setValueAtTime(level, fadeAt);
    gain.gain.linearRampToValueAtTime(0, at + seconds);
    gain.connect(settings.destination);
    const source = keepSource(voice, context.createBufferSource());
    source.buffer = buffer;
    source.playbackRate.value = rate;
    source.connect(gain);
    source.start(at, from, length);
    return true;
  }

  // A sine that starts at level and dies away with the given time constant,
  // its pitch rising by rise over the first part of that (uwuStack's ring).
  function ring(voice, at, frequency, level, decay, destination, rise) {
    const oscillator = keepSource(voice, context.createOscillator());
    oscillator.frequency.setValueAtTime(frequency, at);
    if (rise !== 1) {
      oscillator.frequency.exponentialRampToValueAtTime(frequency * rise, at + decay * 4);
    }
    const gain = keepNode(voice, context.createGain());
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(level, at + 0.0015);
    gain.gain.setTargetAtTime(0, at + 0.0015, decay);
    oscillator.connect(gain);
    gain.connect(destination);
    oscillator.start(at);
    oscillator.stop(at + 0.0015 + decay * 7);
  }

  // A burst of filtered noise: a click, a slap, a hiss (uwuStack's burst).
  // settings: level, decay, attack, type, frequency, q, kind ("white" or
  // "brown"), offset (seconds into the noise, random if not given),
  // destination. Returns the filter, so a caller can sweep it.
  function burst(voice, at, settings) {
    let attack = 0.0008;
    if (typeof settings.attack === "number") {
      attack = settings.attack;
    }
    let noiseKind = "white";
    if (settings.kind === "brown") {
      noiseKind = "brown";
    }
    const source = keepSource(voice, context.createBufferSource());
    source.buffer = noiseBuffers[noiseKind];
    const filter = keepNode(voice, context.createBiquadFilter());
    filter.type = settings.type;
    filter.frequency.value = settings.frequency;
    filter.Q.value = settings.q;
    const gain = keepNode(voice, context.createGain());
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(settings.level, at + attack);
    gain.gain.setTargetAtTime(0, at + attack, settings.decay);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(settings.destination);
    let offset = Math.random();
    if (typeof settings.offset === "number") {
      offset = settings.offset;
    }
    source.start(at, offset);
    source.stop(at + attack + settings.decay * 7);
    return filter;
  }

  // A bubble ringing at its own pitch, rising as it nears the surface: the
  // smaller, the higher and the shorter (Minnaert).
  function bubble(voice, at, frequency, level, destination) {
    ring(voice, at, frequency, level, Math.min(0.045, 22 / frequency), destination, 1.15 + Math.random() * 0.3);
  }

  // A wooden block struck: its modes, set off by a contact click.
  function knock(voice, at, lowest, level, ringFor, bright, destination) {
    const out = makeGain(voice, level, destination);
    const levels = [0.6, 0.3, 0.15, 0.07];
    const decays = [0.055, 0.032, 0.017, 0.009];
    for (let index = 0; index < WOOD_MODES.length; index += 1) {
      ring(voice, at, lowest * WOOD_MODES[index] * jitter(0.04), levels[index], decays[index] * ringFor, out, 1);
    }
    burst(voice, at, { level: 0.45, decay: 0.0012, type: "bandpass", frequency: bright * jitter(0.2), q: 0.7, destination: out });
  }

  /* ---- the stand-ins, until a recording has loaded ---- */

  // A splash made from scratch (uwuStack's synthSplash): the slap, the
  // crown's hiss, the plunk of the air pocket closing, smaller bubbles and
  // drops falling back. size 0 to 1.
  function synthSplash(voice, size, destination) {
    const at = context.currentTime;
    const out = makeGain(voice, 0.4, destination);
    burst(voice, at, { level: 0.5 * size, decay: 0.012, attack: 0.001, type: "highpass", frequency: 700, q: 0.5, destination: out });
    const crown = burst(voice, at + 0.004, { level: 0.32 * size, decay: 0.08 + 0.12 * size, attack: 0.012, type: "lowpass", frequency: 5200, q: 0.6, destination: out });
    crown.frequency.setValueAtTime(5200, at + 0.004);
    crown.frequency.exponentialRampToValueAtTime(700, at + 0.35 * size + 0.12);
    const plunkAt = at + 0.045 + 0.04 * size + Math.random() * 0.015;
    ring(voice, plunkAt, (170 + (1 - size) * 300) * jitter(0.15), 0.38 * size, 0.055, out, 1.5);
    const bubbleCount = 4 + Math.round(8 * size);
    for (let index = 0; index < bubbleCount; index += 1) {
      const bubbleAt = at + 0.03 + Math.pow(Math.random(), 1.6) * (0.25 + 0.2 * size);
      const frequency = 650 + Math.pow(Math.random(), 2) * 2400;
      bubble(voice, bubbleAt, frequency, (0.05 + 0.07 * Math.random()) * size * Math.sqrt(900 / frequency), out);
    }
    const dropCount = 2 + Math.round(4 * size);
    for (let index = 0; index < dropCount; index += 1) {
      const dropAt = at + 0.18 + Math.random() * 0.45 * size;
      burst(voice, dropAt, { level: 0.03 * size, decay: 0.0015, type: "highpass", frequency: 2500, q: 0.5, destination: out });
      bubble(voice, dropAt + 0.002, 1600 + Math.random() * 2600, 0.035 * size, out);
    }
  }

  // A single drop from scratch: a tick and a tiny bubble.
  function synthDrop(voice, delaySeconds, level, destination) {
    const at = context.currentTime + delaySeconds;
    burst(voice, at, { level: 0.4 * level, decay: 0.0015, type: "highpass", frequency: 2500, q: 0.5, destination: destination });
    bubble(voice, at + 0.002, 1400 + Math.random() * 2400, level, destination);
  }

  // Something landing on soft ground, from scratch (uwuStack's playLand):
  // a dull thud, a muffled knock and a little patter.
  function synthLand(voice, strength, destination) {
    const at = context.currentTime;
    const level = 0.14 + 0.22 * strength;
    burst(voice, at, { level: level, decay: 0.05, attack: 0.003, type: "lowpass", frequency: 320, q: 0.7, kind: "brown", destination: destination });
    const muffle = makeFilter(voice, "lowpass", 1400, 0.7, destination);
    knock(voice, at, 260 + Math.random() * 40, level * 0.6, 0.35, 1800, muffle);
    for (let index = 0; index < 5; index += 1) {
      const patterAt = at + 0.01 + Math.random() * 0.09;
      burst(voice, patterAt, { level: 0.05 * level * Math.random(), decay: 0.002, type: "highpass", frequency: 3500, q: 0.5, destination: destination });
    }
  }

  // The water lapping from scratch, when its recording can't load
  // (uwuStack's synthSlosh): brown noise under two slow swells. Keeps its
  // sources and nodes in state.
  function synthSlosh(state, destination) {
    const source = context.createBufferSource();
    source.buffer = noiseBuffers.brown;
    source.loop = true;
    const lowpass = context.createBiquadFilter();
    lowpass.type = "lowpass";
    lowpass.frequency.value = 520;
    lowpass.Q.value = 0.8;
    const swell = context.createGain();
    swell.gain.value = 0.4;
    const swellWave = context.createOscillator();
    swellWave.frequency.value = 0.32;
    const swellDepth = context.createGain();
    swellDepth.gain.value = 0.27;
    swellWave.connect(swellDepth);
    swellDepth.connect(swell.gain);
    const cutoffWave = context.createOscillator();
    cutoffWave.frequency.value = 0.11;
    const cutoffDepth = context.createGain();
    cutoffDepth.gain.value = 220;
    cutoffWave.connect(cutoffDepth);
    cutoffDepth.connect(lowpass.frequency);
    source.connect(lowpass);
    lowpass.connect(swell);
    swell.connect(destination);
    source.start();
    swellWave.start();
    cutoffWave.start();
    state.sources.push(source, swellWave, cutoffWave);
    state.nodes.push(source, swellWave, cutoffWave, lowpass, swell, swellDepth, cutoffDepth);
  }

  // Eight seconds of rain from scratch that loop without a seam, a side
  // each (uwuStack's rainBuffer): a bed of pink noise, ticks of the nearer
  // drops and the odd plink of a drop going into the water.
  function synthRainBuffer() {
    const rate = context.sampleRate;
    const fadeSamples = Math.round(0.5 * rate);
    const length = Math.round(8 * rate);
    const total = length + fadeSamples;
    const result = context.createBuffer(2, length, rate);
    for (let channel = 0; channel < 2; channel += 1) {
      const samples = new Float32Array(total);
      // Pink noise, Paul Kellet's economy filter.
      let slow = 0;
      let middle = 0;
      let fast = 0;
      for (let index = 0; index < total; index += 1) {
        const white = Math.random() * 2 - 1;
        slow = 0.99765 * slow + white * 0.099046;
        middle = 0.963 * middle + white * 0.2965164;
        fast = 0.57 * fast + white * 1.0526913;
        samples[index] = (slow + middle + fast + white * 0.1848) * 0.05;
      }
      const tickCount = Math.round(140 * (total / rate));
      for (let tick = 0; tick < tickCount; tick += 1) {
        const start = Math.floor(Math.random() * total);
        const level = 0.02 + 0.12 * Math.pow(Math.random(), 3);
        const decaySamples = rate * (0.0006 + 0.0016 * Math.random());
        const span = Math.min(total - start, Math.round(decaySamples * 6));
        let smoothed = 0;
        for (let index = 0; index < span; index += 1) {
          smoothed = smoothed + ((Math.random() * 2 - 1) - smoothed) * 0.5;
          samples[start + index] = samples[start + index] + smoothed * level * Math.exp(-index / decaySamples);
        }
      }
      const plinkCount = Math.round(9 * (total / rate));
      for (let plink = 0; plink < plinkCount; plink += 1) {
        const start = Math.floor(Math.random() * total);
        const lowest = 900 + 2400 * Math.pow(Math.random(), 1.5);
        const decaySamples = Math.min(0.02, 18 / lowest) * rate;
        const span = Math.min(total - start, Math.round(decaySamples * 6));
        const level = 0.015 + 0.03 * Math.random();
        let phase = 0;
        for (let index = 0; index < span; index += 1) {
          const frequency = lowest * (1 + 0.6 * (index / span));
          phase = phase + (2 * Math.PI * frequency) / rate;
          const attack = Math.min(1, index / (0.0008 * rate));
          samples[start + index] = samples[start + index] + Math.sin(phase) * level * attack * Math.exp(-index / decaySamples);
        }
      }
      const target = result.getChannelData(channel);
      target.set(samples.subarray(0, length));
      for (let index = 0; index < fadeSamples; index += 1) {
        const angle = (index / fadeSamples) * (Math.PI / 2);
        target[index] = samples[index] * Math.sin(angle) + samples[length + index] * Math.cos(angle);
      }
    }
    return result;
  }

  // Thunder from scratch, until a take has loaded (uwuStack's
  // synthThunder): brown noise under a few slow swells, and a soft crackle
  // first when it's near.
  function synthThunder(voice, near, destination) {
    const at = context.currentTime + 0.02;
    const rate = context.sampleRate;
    const seconds = 5 + 3 * (1 - near) + Math.random() * 1.5;
    const length = Math.round(seconds * rate);
    const buffer = context.createBuffer(1, length, rate);
    const samples = buffer.getChannelData(0);
    const swells = [];
    const swellCount = 3 + Math.floor(Math.random() * 3);
    for (let index = 0; index < swellCount; index += 1) {
      let startSeconds = Math.random() * seconds * 0.55;
      let level = 0.35 + 0.6 * Math.random();
      if (index === 0) {
        startSeconds = 0;
        level = 1;
      }
      swells.push({
        startSeconds: startSeconds,
        rise: (0.12 + 0.35 * (1 - near)) * (0.6 + 0.8 * Math.random()),
        fall: 0.6 + 1.1 * Math.random() + (1 - near) * 0.6,
        level: level
      });
    }
    let brown = 0;
    let peak = 0;
    for (let index = 0; index < length; index += 1) {
      const time = index / rate;
      let envelope = 0;
      for (const swell of swells) {
        const since = time - swell.startSeconds;
        if (since < 0) {
          continue;
        }
        if (since < swell.rise) {
          envelope = envelope + swell.level * Math.pow(Math.sin((since / swell.rise) * Math.PI * 0.5), 2);
        } else {
          envelope = envelope + swell.level * Math.exp(-(since - swell.rise) / swell.fall);
        }
      }
      brown = (brown + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      samples[index] = brown * envelope;
      peak = Math.max(peak, Math.abs(samples[index]));
    }
    const tail = Math.round(0.4 * rate);
    for (let index = 0; index < tail; index += 1) {
      samples[length - 1 - index] = samples[length - 1 - index] * (index / tail);
    }
    let scale = 1;
    if (peak > 0) {
      scale = 1 / peak;
    }
    const source = keepSource(voice, context.createBufferSource());
    source.buffer = buffer;
    source.playbackRate.value = 0.9 + Math.random() * 0.2;
    const level = makeGain(voice, THUNDER_GAIN * (0.45 + 0.55 * near) * scale, destination);
    const rumble = makeFilter(voice, "highpass", 28, 0.7, level);
    const lowpass = makeFilter(voice, "lowpass", 140 + 420 * near, 0.6, rumble);
    source.connect(lowpass);
    source.start(at);
    if (near > 0.55) {
      const crackle = (near - 0.55) / 0.45;
      for (let index = 0; index < 6; index += 1) {
        const crackleAt = at + Math.random() * 0.35;
        burst(voice, crackleAt, { level: 0.03 * crackle * Math.random(), decay: 0.02 + 0.04 * Math.random(), attack: 0.004, type: "bandpass", frequency: 900 + 1400 * Math.random(), q: 0.7, destination: destination });
      }
    }
  }

  /* ---- the moments on the water ---- */

  // A random one of the single drops.
  function randomDropCut() {
    const drops = SPLASH_CUTS.drops;
    return drops[Math.floor(Math.random() * drops.length)];
  }

  // Plays one drop falling into the water, after delaySeconds.
  function playDrop(voice, delaySeconds, rate, level, destination) {
    const settings = { rate: rate, level: level * DROP_BOOST, destination: destination, delaySeconds: delaySeconds, fadeSeconds: 0.02 };
    if (!playCut(voice, "splash", randomDropCut(), settings)) {
      synthDrop(voice, delaySeconds, level * 0.12, destination);
    }
  }

  // The line whooshing out on a cast, and the reel ticking. No recording
  // fits it, so it's made from noise the way uwuStack makes its hiss.
  function soundCast(voice, details) {
    const destination = placedDestination(voice, details);
    const at = context.currentTime;
    const sweep = jitter(0.1);
    const whoosh = burst(voice, at, { level: 0.25, decay: 0.14, attack: 0.03, type: "bandpass", frequency: 700 * sweep, q: 1.2, destination: destination });
    whoosh.frequency.setValueAtTime(700 * sweep, at);
    whoosh.frequency.exponentialRampToValueAtTime(2600 * sweep, at + 0.28);
    whoosh.frequency.exponentialRampToValueAtTime(1200 * sweep, at + 0.42);
    for (let index = 0; index < 6; index += 1) {
      burst(voice, at + 0.02 + index * 0.025, { level: 0.05, decay: 0.002, type: "highpass", frequency: 3000, q: 0.5, destination: destination });
    }
  }

  // The lure plopping in: a tiny crown splash, high and quick, and a drop
  // falling back.
  function soundLureLands(voice, details) {
    const destination = placedDestination(voice, details);
    if (!playCut(voice, "splash", SPLASH_CUTS.crown, { rate: 1.7 * jitter(0.08), level: 1.4, destination: destination, fadeSeconds: 0.06 })) {
      synthSplash(voice, 0.15, destination);
      return;
    }
    playDrop(voice, 0.12 + Math.random() * 0.08, randomBetween(1.8, 2.2), 0.3, destination);
  }

  // The bobber bobbing while you wait: a little plip.
  function soundBobberBob(voice, details) {
    const destination = placedDestination(voice, details);
    if (!playCut(voice, "splash", SPLASH_CUTS.leadIn, { rate: randomBetween(1.3, 1.6), level: 1.6, destination: destination, fadeSeconds: 0.03 })) {
      synthDrop(voice, 0, 0.03, destination);
    }
  }

  // The bobber pulled under: the crown and a deep gulp.
  function soundBite(voice, details) {
    const destination = placedDestination(voice, details);
    if (!playCut(voice, "splash", SPLASH_CUTS.bite, { rate: 1.35 * jitter(0.06), level: 0.9, destination: destination, fadeSeconds: 0.06 })) {
      synthSplash(voice, 0.3, destination);
    }
    ring(voice, context.currentTime + 0.04, 380 * jitter(0.1), 0.2, 0.03, destination, 1.5);
  }

  // The rod jerks and the line rips the water: the slap back, and a zip of
  // line. A Perfect Catch is a bit sharper and throws a few drops.
  function soundHooked(voice, details) {
    const destination = placedDestination(voice, details);
    const isPerfect = details.perfect === true;
    let rate = 1.15;
    let level = 1.4;
    if (isPerfect) {
      rate = 1.25;
      level = 1.6;
    }
    if (!playCut(voice, "splash", SPLASH_CUTS.slapBack, { rate: rate * jitter(0.06), level: level, destination: destination, fadeSeconds: 0.06 })) {
      synthSplash(voice, 0.35, destination);
    }
    const at = context.currentTime;
    const zip = burst(voice, at, { level: 0.12, decay: 0.05, attack: 0.01, type: "bandpass", frequency: 2000, q: 2, destination: destination });
    zip.frequency.setValueAtTime(2000, at);
    zip.frequency.exponentialRampToValueAtTime(4000, at + 0.12);
    if (isPerfect) {
      for (let index = 0; index < 3; index += 1) {
        playDrop(voice, 0.08 + Math.random() * 0.22, randomBetween(1.6, 2.2), 0.4, destination);
      }
    }
  }

  // The fish pulled out of the water: the big splash, slap back and
  // dripping tail. A heavier fish is lower and louder, as in uwuStack.
  function soundFishLeavesWater(voice, details) {
    const destination = placedDestination(voice, details);
    const weight = clampNumber(details.weight, 0, 1, 0.5);
    const rate = (1.05 - 0.15 * weight) * jitter(0.06);
    if (!playCut(voice, "splash", SPLASH_CUTS.whole, { rate: rate, level: 1.1 + 0.5 * weight, destination: destination, fadeSeconds: 0.15 })) {
      synthSplash(voice, 0.6 + 0.4 * weight, destination);
    }
  }

  // The fish landing on the bank: a soft, heavy body and a wet slap, then
  // a few flops (not with reduced motion).
  function soundFishLands(voice, details) {
    const destination = placedDestination(voice, details);
    if (hasRecording("bankThud")) {
      const dull = makeFilter(voice, "lowpass", 700, 0.7, destination);
      playCut(voice, "bankThud", [FISHING_RECORDINGS.bankThud.from, null], { rate: 0.62 * jitter(0.08), level: 0.9, destination: dull, fadeSeconds: 0.1 });
    } else {
      synthLand(voice, 0.6, destination);
    }
    const wet = makeFilter(voice, "lowpass", 3000, 0.7, destination);
    playCut(voice, "splash", SPLASH_CUTS.wetSlap, { rate: 1.5 * jitter(0.1), level: 0.7, destination: wet, fadeSeconds: 0.03 });
    if (isReducedMotion(details)) {
      return;
    }
    const flopFilter = makeFilter(voice, "lowpass", 2500, 0.7, destination);
    for (const seconds of FLOP_SECONDS) {
      const level = 0.9 * Math.exp(-FLOP_DAMPING * seconds);
      const settings = { rate: randomBetween(1.7, 2), level: level, destination: flopFilter, delaySeconds: seconds, fadeSeconds: 0.02 };
      if (!playCut(voice, "splash", SPLASH_CUTS.flop, settings)) {
        synthDrop(voice, seconds, level * 0.1, flopFilter);
      }
    }
  }

  // An Empty Hook: the bobber pops back up with a soft bloop, then the lure
  // lifts out as the line is wound in.
  function soundMiss(voice, details) {
    const destination = placedDestination(voice, details);
    if (!playCut(voice, "splash", SPLASH_CUTS.leadIn, { rate: 0.9 * jitter(0.06), level: 1.6, destination: destination, fadeSeconds: 0.04 })) {
      synthDrop(voice, 0, 0.05, destination);
    }
    if (!playCut(voice, "splash", SPLASH_CUTS.liftOut, { rate: 1.3 * jitter(0.1), level: 1.2, destination: destination, delaySeconds: 0.5, fadeSeconds: 0.03 })) {
      synthDrop(voice, 0.5, 0.04, destination);
    }
  }

  // The lure lifted out of the water when the line is wound in early.
  function soundReelIn(voice, details) {
    const destination = placedDestination(voice, details);
    if (!playCut(voice, "splash", SPLASH_CUTS.liftOut, { rate: 1.3 * jitter(0.1), level: 1.1, destination: destination, fadeSeconds: 0.03 })) {
      synthDrop(voice, 0, 0.04, destination);
    }
  }

  // Picking the fish up: water dripping off it.
  function soundPickup(voice, details) {
    const destination = placedDestination(voice, details);
    playDrop(voice, 0, randomBetween(1.8, 2.2), 0.3, destination);
    playDrop(voice, 0.07, randomBetween(1.8, 2.2), 0.25, destination);
  }

  // A fish rising somewhere on the pond: a faint plip, a few metres off
  // unless the details say otherwise.
  function soundAmbientRipple(voice, details) {
    const distance = clampNumber(details.distance, 0, 100, 4);
    const destination = placedDestination(voice, { pan: details.pan, distance: distance });
    if (!playCut(voice, "splash", SPLASH_CUTS.leadIn, { rate: randomBetween(0.8, 1.1), level: 1, destination: destination, fadeSeconds: 0.03 })) {
      synthDrop(voice, 0, 0.02, destination);
    }
  }

  // Someone else's catch across the pond: a big splash, further off.
  function soundDistantSplash(voice, details) {
    const distance = clampNumber(details.distance, 0, 100, 6);
    const destination = placedDestination(voice, { pan: details.pan, distance: distance });
    if (!playCut(voice, "splash", SPLASH_CUTS.whole, { rate: 0.95 * jitter(0.06), level: 0.5, destination: destination, fadeSeconds: 0.15 })) {
      synthSplash(voice, 0.6, destination);
    }
  }

  // A small wave breaking on the near shore: one lap from the water
  // recording, which runs on as the water drains back, and a dulled slap when
  // it's a big one. It plays through the pond's own water, so it gets the
  // Cistern's echo and the rain's easing, and stops with the pond.
  function soundWaveBreaks(voice, details) {
    const wallPower = clampNumber(details.wallPower, 0, 1, 0);
    if (wallPower > 0) {
      soundWallWave(voice, details, wallPower);
      return;
    }
    const pond = ambience.recipe.wave;
    const strength = clampNumber(details.strength, 0, 1, 0.5);
    const rain = 1 - WAVE_SOUND.rainQuieten * wantedWeather.rainLevel;
    // A storm's tall waves are louder, and slower and deeper with it.
    const extraSize = (clampNumber(details.size, 1, 6, 1) - 1) * 0.4;
    const scale = (WAVE_SOUND.weakest + (1 - WAVE_SOUND.weakest) * strength) * pond.level * rain * (1 + WAVE_SOUND.tallBoost * extraSize);
    const placed = placedDestination(voice, details, ambience.input);
    const destination = makeFilter(voice, "lowpass", pond.cutoff, 0.7, placed);
    const cut = WAVE_CUTS[waveCutIndex % WAVE_CUTS.length];
    waveCutIndex = waveCutIndex + 1;
    const rate = pond.rate * jitter(0.08) * (1 - 0.1 * extraSize);
    const at = context.currentTime;
    if (!playCut(voice, "waterLap", cut, { rate: rate, level: WAVE_SOUND.level * cut[2] * scale, destination: destination, fadeSeconds: 0.5 })) {
      burst(voice, at, { level: 0.22 * scale, decay: 0.22, attack: 0.04, type: "lowpass", frequency: 800, q: 0.6, kind: "brown", offset: 0, destination: destination });
    }
    if (strength >= WAVE_SOUND.slapStrength) {
      const dull = makeFilter(voice, "lowpass", WAVE_SOUND.slapCutoff, 0.7, destination);
      playCut(voice, "splash", SPLASH_CUTS.crown, { rate: rate, level: WAVE_SOUND.slapLevel * strength * scale, destination: dull, fadeSeconds: 0.12 });
    }
  }

  // A wave hitting a wall in rough weather: a dull thump, the water thrown up,
  // then the patter of it coming down, and near the end a few drops by the
  // player. Like the beach's waves, it plays through the pond's own water.
  function soundWallWave(voice, details, power) {
    const pond = ambience.recipe.wave;
    const at = context.currentTime;
    const loud = pond.level * (0.25 + 0.75 * power);
    const placed = placedDestination(voice, details, ambience.input);
    const destination = makeFilter(voice, "lowpass", Math.min(12000, pond.cutoff * (0.9 + power)), 0.7, placed);
    burst(voice, at, { level: WALL_SOUND.thumpLevel * loud * power, decay: 0.3, attack: 0.02, type: "lowpass", frequency: WALL_SOUND.thumpCutoff, q: 0.8, kind: "brown", offset: 0, destination: destination });
    const rate = (WALL_SOUND.splashRate + 0.25 * (1 - power)) * pond.rate * jitter(0.08);
    if (!playCut(voice, "splash", SPLASH_CUTS.whole, { rate: rate, level: WALL_SOUND.splashLevel * loud, destination: destination, fadeSeconds: 0.3 })) {
      synthSplash(voice, 0.4 + 0.5 * power, destination);
    }
    const fallDelaySeconds = WALL_SOUND.fallDelaySeconds * (0.5 + 0.5 * power);
    playCut(voice, "splash", [SPLASH_CUTS.slapBack[0], null], { rate: WALL_SOUND.fallRate * pond.rate, level: WALL_SOUND.fallLevel * loud * power, destination: destination, delaySeconds: fallDelaySeconds, fadeSeconds: 0.6 });
    if (power < WALL_SOUND.dropPower) {
      return;
    }
    const drops = 2 + Math.round((power - WALL_SOUND.dropPower) * 6);
    for (let index = 0; index < drops; index += 1) {
      playDrop(voice, 0.7 + index * 0.13 + Math.random() * 0.1, randomBetween(0.9, 1.4), WALL_SOUND.dropLevel * power, destination);
    }
  }

  // Each water moment's sound, and whether it's quiet (skipped when too
  // many sounds are playing).
  const WATER_SOUNDS = {
    "lure-lands": { play: soundLureLands, isQuiet: false },
    "bobber-bob": { play: soundBobberBob, isQuiet: true },
    bite: { play: soundBite, isQuiet: false },
    hooked: { play: soundHooked, isQuiet: false },
    "fish-leaves-water": { play: soundFishLeavesWater, isQuiet: false },
    "fish-lands": { play: soundFishLands, isQuiet: false },
    cast: { play: soundCast, isQuiet: false },
    miss: { play: soundMiss, isQuiet: false },
    "reel-in": { play: soundReelIn, isQuiet: true },
    pickup: { play: soundPickup, isQuiet: true },
    "ambient-ripple": { play: soundAmbientRipple, isQuiet: true },
    "distant-splash": { play: soundDistantSplash, isQuiet: false },
    "wave-breaks": { play: soundWaveBreaks, isQuiet: true }
  };

  // True when the fish shouldn't flop: the details say so, or the player
  // asked for reduced motion.
  function isReducedMotion(details) {
    if (details.reducedMotion === true) {
      return true;
    }
    if (details.reducedMotion === false) {
      return false;
    }
    if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
      return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    }
    return false;
  }

  // Plays the sound of one water moment (a name in WATER_EVENTS). details
  // is optional, see WATER_EVENTS. Silent while sound is off or for an
  // unknown name.
  function handleWaterEvent(eventName, details) {
    if (typeof eventName !== "string" || !Object.prototype.hasOwnProperty.call(WATER_SOUNDS, eventName)) {
      return;
    }
    ensureContext();
    if (!isReady()) {
      return;
    }
    // A wave belongs to the pond's water, so there's none away from a pond.
    if (eventName === "wave-breaks" && ambience === null) {
      return;
    }
    let eventDetails = details;
    if (!isObject(eventDetails)) {
      eventDetails = {};
    }
    const recipe = WATER_SOUNDS[eventName];
    const voice = startVoice(recipe.isQuiet);
    if (voice === null) {
      return;
    }
    if (DUCKED_MOMENTS.includes(eventName)) {
      duckWeather();
    }
    try {
      recipe.play(voice, eventDetails);
    } catch (error) {
      releaseVoice(voice);
      return;
    }
    releaseIfSilent(voice);
  }

  // Eases the rain and storm down for a moment, under a sound that matters.
  function duckWeather() {
    if (weatherBus === null || isStopping) {
      return;
    }
    const now = context.currentTime;
    weatherBus.gain.cancelScheduledValues(now);
    weatherBus.gain.setTargetAtTime(WEATHER_DUCK_LEVEL, now, 0.02);
    weatherBus.gain.setTargetAtTime(1, now + WEATHER_DUCK_SECONDS, 0.15);
  }

  /* ---- the session's moments ---- */

  // Plays the moment of a named slot: its own clip when it's delivered,
  // otherwise its water sound (the scene's water moments only while the
  // scene isn't sending them itself). catch-* and perfect have no water
  // sound.
  function play(slotName) {
    if (isDisposed) {
      return;
    }
    if (deliveredNames.includes(slotName) && !isAmbienceSlot(slotName)) {
      effectsPlayer.play(slotName);
      return;
    }
    if (slotName === "cast") {
      handleWaterEvent("cast", {});
    } else if (slotName === "miss") {
      handleWaterEvent("miss", {});
    } else if (slotName === "pickup") {
      handleWaterEvent("pickup", {});
    } else if (isSceneDrivingWater) {
      return;
    } else if (slotName === "plop") {
      handleWaterEvent("lure-lands", {});
    } else if (slotName === "bite") {
      handleWaterEvent("bite", {});
    } else if (slotName === "hook") {
      handleWaterEvent("hooked", {});
    } else if (slotName === "land") {
      playLandFromSession();
    }
  }

  // The session's "land": the fish leaves the water now and lands on the
  // bank at the end of its arc (at once with reduced motion).
  function playLandFromSession() {
    if (!isReady()) {
      return;
    }
    handleWaterEvent("fish-leaves-water", {});
    let landingMilliseconds = TIMINGS.landingMilliseconds;
    if (isReducedMotion({})) {
      landingMilliseconds = 60;
    }
    schedule(function landOnBank() {
      handleWaterEvent("fish-lands", {});
    }, landingMilliseconds);
  }

  // Plays the catch sound for a rarity ("uncommon" to "exotic"), when its
  // clip is delivered.
  function playCatch(rarityId) {
    play("catch-" + rarityId);
  }

  // Tells the sounds whether the scene's water events reach
  // handleWaterEvent, so play() doesn't make them a second time.
  function setWaterEventsFromScene(flag) {
    isSceneDrivingWater = flag === true;
  }

  /* ---- the pond's water ---- */

  // Starts one layer of lapping water into destination.
  function startWaterLayer(state, layer, buffer, destination) {
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.playbackRate.value = layer.rate;
    const lowpass = context.createBiquadFilter();
    lowpass.type = "lowpass";
    lowpass.frequency.value = layer.cutoff * WATER_SOUND.cutoffScale;
    lowpass.Q.value = 0.7;
    const gain = context.createGain();
    gain.gain.value = layer.gain * WATER_SOUND.levelScale;
    source.connect(lowpass);
    lowpass.connect(gain);
    state.sources.push(source);
    state.nodes.push(source, lowpass, gain);
    let output = gain;
    if (layer.pan !== 0 && typeof context.createStereoPanner === "function") {
      const panner = context.createStereoPanner();
      panner.pan.value = layer.pan;
      gain.connect(panner);
      output = panner;
      state.nodes.push(panner);
    }
    output.connect(destination);
    source.start(context.currentTime, layer.offset * buffer.duration);
    driftWaterLayer(state, source, layer.rate);
  }

  // Lets a water layer's speed wander a little, slowly and at random
  // (WATER_DRIFT), so the 7-second loop never repeats sample for sample
  // and the layers never line up the same way twice.
  function driftWaterLayer(state, source, baseRate) {
    // Picks the next speed and when to pick again.
    function driftAgain() {
      const handle = setTimeout(function driftNow() {
        state.driftTimers.delete(handle);
        if (ambience !== state || isDisposed || context === null) {
          return;
        }
        const wanted = baseRate * randomBetween(1 - WATER_DRIFT.amount, 1 + WATER_DRIFT.amount);
        source.playbackRate.setTargetAtTime(wanted, context.currentTime, WATER_DRIFT.easeSeconds);
        driftAgain();
      }, randomBetween(WATER_DRIFT.shortestMilliseconds, WATER_DRIFT.longestMilliseconds));
      state.driftTimers.add(handle);
    }
    driftAgain();
  }

  // Starts the water's layers once the recording is in (the stand-in if it
  // can't load). Both layers play on every quality (low only drops the
  // Cistern's echo): one layer alone was heard repeating every 7 seconds.
  function startWaterLayers(state) {
    if (ambience !== state) {
      return;
    }
    const buffer = loopBuffer("waterLap");
    if (buffer === null) {
      synthSlosh(state, state.input);
      return;
    }
    const layerCount = state.recipe.layers.length;
    for (let index = 0; index < layerCount; index += 1) {
      startWaterLayer(state, state.recipe.layers[index], buffer, state.input);
    }
  }

  // The Cistern's rock basin: a short echo, dulled, under the dry sound.
  // Returns the node to feed the ambience into.
  function makeEcho(state, echo, output) {
    const input = context.createGain();
    input.connect(output);
    const delay = context.createDelay(1);
    delay.delayTime.value = echo.delaySeconds;
    const feedback = context.createGain();
    feedback.gain.value = echo.feedback;
    const dull = context.createBiquadFilter();
    dull.type = "lowpass";
    dull.frequency.value = echo.cutoff;
    const wet = context.createGain();
    wet.gain.value = echo.wet;
    input.connect(delay);
    delay.connect(dull);
    dull.connect(feedback);
    feedback.connect(delay);
    dull.connect(wet);
    wet.connect(output);
    state.nodes.push(input, delay, feedback, dull, wet);
    return input;
  }

  // Waits a random while, then plays the pond's odd sound (a drip in the
  // Cistern, swamp bubbles in the Miasma) and waits again. Half as often on
  // low quality.
  function scheduleOddSound(state, timing, playOne) {
    let wait = randomBetween(timing.minimumMilliseconds, timing.maximumMilliseconds);
    if (quality === "low") {
      wait = wait * 2;
    }
    state.oddTimer = schedule(function playOddSound() {
      if (ambience !== state) {
        return;
      }
      if (isReady()) {
        playOne(state);
      }
      scheduleOddSound(state, timing, playOne);
    }, wait);
  }

  // A drip somewhere in the Cistern's basin, echoing.
  function playCisternDrip(state) {
    const voice = startVoice(true);
    if (voice === null) {
      return;
    }
    const destination = makePanner(voice, randomBetween(-0.8, 0.8), state.input);
    playDrop(voice, 0, randomBetween(1.6, 2), randomBetween(0.3, 0.5), destination);
    releaseIfSilent(voice);
  }

  // A few bubbles rising in the Miasma's swamp, or now and then a low
  // gloop.
  function playSwampBubbles(state) {
    const voice = startVoice(true);
    if (voice === null) {
      return;
    }
    const destination = makePanner(voice, randomBetween(-0.7, 0.7), state.input);
    if (Math.random() < 0.4 && playCut(voice, "splash", SPLASH_CUTS.leadIn, { rate: randomBetween(0.55, 0.7), level: 1.4, destination: destination, fadeSeconds: 0.04 })) {
      return;
    }
    const count = 2 + Math.floor(Math.random() * 3);
    const at = context.currentTime;
    for (let index = 0; index < count; index += 1) {
      bubble(voice, at + index * randomBetween(0.06, 0.18), randomBetween(180, 420), randomBetween(0.04, 0.08), destination);
    }
    releaseIfSilent(voice);
  }

  // Starts the water of a pond, fading in: its layers, its echo and its
  // odd sounds.
  function startPondAmbience(pondId) {
    if (ambience !== null || ensureContext() === null) {
      return;
    }
    if (!Object.prototype.hasOwnProperty.call(POND_AMBIENCE, pondId)) {
      return;
    }
    if (hearing.water <= 0) {
      // Out of hearing: setHearing starts it when the player comes nearer.
      return;
    }
    const recipe = POND_AMBIENCE[pondId];
    const output = context.createGain();
    output.gain.setValueAtTime(0, context.currentTime);
    output.gain.setTargetAtTime(1, context.currentTime, AMBIENCE_FADE_IN_SECONDS);
    output.connect(ambienceBus);
    const state = { pondId: pondId, recipe: recipe, output: output, input: output, sources: [], nodes: [output], oddTimer: null, driftTimers: new Set() };
    if (recipe.echo !== null && quality === "high") {
      state.input = makeEcho(state, recipe.echo, output);
    }
    ambience = state;
    if (hasRecording("waterLap") || failed.waterLap === true) {
      startWaterLayers(state);
    } else {
      // Starts the layers once the recording is in, or the stand-in if not.
      function startWhenSettled() {
        startWaterLayers(state);
      }
      loadRecording("waterLap").then(startWhenSettled, startWhenSettled);
    }
    if (recipe.drips !== null) {
      scheduleOddSound(state, recipe.drips, playCisternDrip);
    }
    if (recipe.bubbles !== null) {
      scheduleOddSound(state, recipe.bubbles, playSwampBubbles);
    }
  }

  // Fades the pond's water out, then lets go of its nodes.
  function stopPondAmbience() {
    if (ambience === null) {
      return;
    }
    const state = ambience;
    ambience = null;
    cancelTimer(state.oddTimer);
    for (const handle of state.driftTimers) {
      clearTimeout(handle);
    }
    state.driftTimers.clear();
    state.output.gain.cancelScheduledValues(context.currentTime);
    state.output.gain.setTargetAtTime(0, context.currentTime, FADE_OUT_SECONDS);
    releaseAfterFade(state.sources, state.nodes);
  }

  /* ---- the weather ---- */

  // Builds the weather's loops: the rain and the storm's second layer of it,
  // each through filters of its own, both silent until applyWeather sets their
  // levels.
  function startWeatherNodes() {
    const state = {
      sources: [],
      nodes: [],
      rainLevel: context.createGain(),
      heavyLevel: context.createGain(),
      heavyHighpass: context.createBiquadFilter(),
      heavyLowpass: context.createBiquadFilter(),
      highpass: context.createBiquadFilter(),
      lowpass: context.createBiquadFilter(),
      shelf: context.createBiquadFilter(),
      boost: context.createGain(),
      output: context.createGain(),
      plinkTimer: null,
      releaseTimer: null,
      hasRain: false
    };
    state.rainLevel.gain.value = 0;
    state.heavyLevel.gain.value = 0;
    state.heavyHighpass.type = "highpass";
    state.heavyHighpass.frequency.value = WEATHER_SOUND.heavyHighpass;
    state.heavyHighpass.Q.value = 0.6;
    state.heavyLowpass.type = "lowpass";
    state.heavyLowpass.frequency.value = WEATHER_SOUND.heavyLowpass;
    state.heavyLowpass.Q.value = 0.5;
    state.highpass.type = "highpass";
    state.highpass.frequency.value = WEATHER_SOUND.rainHighpass;
    state.highpass.Q.value = 0.6;
    state.lowpass.type = "lowpass";
    state.lowpass.frequency.value = WEATHER_SOUND.rainLowpass;
    state.lowpass.Q.value = 0.5;
    state.shelf.type = "highshelf";
    state.shelf.frequency.value = 5000;
    state.shelf.gain.value = 0;
    if (wantedPond !== null && Object.prototype.hasOwnProperty.call(POND_AMBIENCE, wantedPond)) {
      state.shelf.gain.value = POND_AMBIENCE[wantedPond].rainShelf;
    }
    state.boost.gain.value = 1;
    state.output.gain.value = 1;
    state.rainLevel.connect(state.highpass);
    state.highpass.connect(state.lowpass);
    state.lowpass.connect(state.shelf);
    state.shelf.connect(state.boost);
    state.heavyLevel.connect(state.heavyHighpass);
    state.heavyHighpass.connect(state.heavyLowpass);
    state.heavyLowpass.connect(state.boost);
    state.boost.connect(state.output);
    if (hasListener) {
      state.output.connect(hearingNodes.rainFilter);
    } else {
      state.output.connect(weatherBus);
    }
    state.nodes.push(state.rainLevel, state.heavyLevel, state.heavyHighpass, state.heavyLowpass, state.highpass, state.lowpass, state.shelf, state.boost, state.output);
    weather = state;
    attachWeatherLoops(state);
    // Attaches the loops once their recording settles.
    function attachWhenSettled() {
      attachWeatherLoops(state);
    }
    if (!hasRecording("rain") && failed.rain !== true) {
      loadRecording("rain").then(attachWhenSettled, attachWhenSettled);
    }
  }

  // Starts a loop into destination, at a speed (rate) and from a place in it
  // (offset, 0 to 1 of the loop).
  function startLoopInto(state, buffer, rate, offset, destination) {
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.playbackRate.value = rate;
    source.connect(destination);
    source.start(context.currentTime, offset * buffer.duration);
    state.sources.push(source);
    state.nodes.push(source);
  }

  // Starts the weather's loops once they can play: the recording twice, the
  // second time slower and half a loop further on so that the two never line up,
  // or, only if the recording can't load, its stand-in.
  function attachWeatherLoops(state) {
    if (weather !== state || state.hasRain) {
      return;
    }
    const offset = Math.random();
    const rainBuffer = loopBuffer("rain");
    if (rainBuffer !== null) {
      state.hasRain = true;
      startLoopInto(state, rainBuffer, 1, offset, state.rainLevel);
      startLoopInto(state, rainBuffer, WEATHER_SOUND.heavyRate, (offset + 0.5) % 1, state.heavyLevel);
    } else if (failed.rain === true) {
      state.hasRain = true;
      // The stand-in is quieter and duller, as in uwuStack.
      const scale = context.createGain();
      scale.gain.value = WEATHER_SOUND.synthRainScale;
      scale.connect(state.rainLevel);
      state.nodes.push(scale);
      state.lowpass.frequency.value = 4200;
      startLoopInto(state, synthRainBuffer(), 1, offset, scale);
    }
  }

  // Fades the weather's loops out and lets go of them.
  function stopWeatherNodes() {
    if (weather === null) {
      return;
    }
    const state = weather;
    weather = null;
    cancelTimer(state.plinkTimer);
    cancelTimer(state.releaseTimer);
    state.output.gain.cancelScheduledValues(context.currentTime);
    state.output.gain.setTargetAtTime(0, context.currentTime, FADE_OUT_SECONDS);
    releaseAfterFade(state.sources, state.nodes);
  }

  // Brings the weather's sound to the weather wanted: builds the loops when
  // rain starts, eases their levels, lets them go a while after it stops.
  function applyWeather() {
    if (context === null || isDisposed) {
      return;
    }
    const rainLevel = audibleRain();
    ambienceBus.gain.setTargetAtTime(1 - WEATHER_SOUND.ambienceDuck * rainLevel, context.currentTime, WEATHER_SOUND.levelSeconds);
    if (!isEnabled || wantedPond === null) {
      stopWeatherNodes();
      return;
    }
    if (rainLevel <= 0 && weather === null) {
      return;
    }
    if (weather === null) {
      startWeatherNodes();
    }
    const state = weather;
    const now = context.currentTime;
    // A storm builds up (0 to 1): the rain gets louder and fuller, and its
    // second, deeper layer fades in under it.
    const storm = wantedWeather.storm;
    const rainGain = WEATHER_SOUND.rainGain + (WEATHER_SOUND.stormRainGain - WEATHER_SOUND.rainGain) * storm;
    const heavyGain = WEATHER_SOUND.heavyGain * rainLevel * storm;
    let highpass = WEATHER_SOUND.rainHighpass + (WEATHER_SOUND.stormHighpass - WEATHER_SOUND.rainHighpass) * storm;
    const gust = wantedWeather.gust;
    if (gust > 0 && highpass > WEATHER_SOUND.gustHighpass) {
      highpass = highpass - (highpass - WEATHER_SOUND.gustHighpass) * gust;
    }
    state.rainLevel.gain.setTargetAtTime(rainGain * rainLevel, now, WEATHER_SOUND.levelSeconds);
    state.heavyLevel.gain.setTargetAtTime(heavyGain, now, WEATHER_SOUND.stormSeconds);
    state.highpass.frequency.setTargetAtTime(highpass, now, WEATHER_SOUND.stormSeconds);
    state.boost.gain.setTargetAtTime(1 + WEATHER_SOUND.gustBoost * gust, now, 0.8);
    if (rainLevel > 0) {
      cancelTimer(state.releaseTimer);
      state.releaseTimer = null;
      if (state.plinkTimer === null) {
        schedulePlinks(state);
      }
    } else if (state.releaseTimer === null) {
      // Lets the loops go once the rain has been gone a while.
      state.releaseTimer = schedule(function releaseIfStillDry() {
        state.releaseTimer = null;
        if (weather === state && audibleRain() <= 0) {
          stopWeatherNodes();
        }
      }, WEATHER_SOUND.releaseMilliseconds);
    }
  }

  // Every quarter second while it rains, a few drops hit the water close
  // by: more in a storm, fewer on low quality.
  function schedulePlinks(state) {
    state.plinkTimer = schedule(function playPlinks() {
      state.plinkTimer = null;
      if (weather !== state || audibleRain() <= 0) {
        return;
      }
      if (isReady()) {
        const plinks = WEATHER_SOUND.plinksPerSecond[quality];
        const perSecond = plinks.rain + (plinks.storm - plinks.rain) * wantedWeather.storm;
        // Away from the water there is less for them to hit.
        const expected = perSecond * wantedWeather.rainLevel * 0.25 * hearing.water;
        let count = Math.floor(expected);
        if (Math.random() < expected - count) {
          count = count + 1;
        }
        for (let index = 0; index < count; index += 1) {
          playRainPlink(state, Math.random() * 0.25);
        }
      }
      schedulePlinks(state);
    }, 250);
  }

  // One raindrop hitting the water nearby: a drop, high and short,
  // somewhere left or right, nearer or further.
  function playRainPlink(state, delaySeconds) {
    const voice = startVoice(true);
    if (voice === null) {
      return;
    }
    const panned = makePanner(voice, randomBetween(-0.8, 0.8), state.output);
    const distant = far(randomBetween(WEATHER_SOUND.plinkMetres[0], WEATHER_SOUND.plinkMetres[1]));
    const level = makeGain(voice, distant.gain, panned);
    const destination = makeFilter(voice, "lowpass", Math.min(distant.cutoff, randomBetween(3000, 8000)), 0.7, level);
    playDrop(voice, delaySeconds, randomBetween(1.5, 2.4), randomBetween(WEATHER_SOUND.plinkLevel[0], WEATHER_SOUND.plinkLevel[1]), destination);
    releaseIfSilent(voice);
  }

  // Sets the weather's sound. weatherState: rainLevel 0 (dry) to 1 (full
  // rain), storm true in a thunderstorm (a second, deeper layer of rain
  // joins in), gust 0 to 1 while the wind blows. The levels
  // ease, so it can be called every frame or only on a change. It's
  // remembered while the pond's sounds are off, and heard when they're on.
  function setWeatherSound(weatherState) {
    if (isDisposed) {
      return;
    }
    let state = weatherState;
    if (!isObject(state)) {
      state = {};
    }
    wantedWeather = {
      rainLevel: clampNumber(state.rainLevel, 0, 1, 0),
      storm: stormAmount(state.storm),
      gust: clampNumber(state.gust, 0, 1, 0)
    };
    applyWeather();
  }

  // Plays a roll of thunder now, exactly as uwuStack does: the takes in
  // turn, eased in and out, the further off the quieter, duller, lower and
  // slower, panned across the sky.
  function playThunderNow(near, side) {
    if (!isReady() || wantedPond === null) {
      return;
    }
    const voice = startVoice(false);
    let sky = weatherBus;
    if (hasListener) {
      sky = hearingNodes.thunderGain;
    }
    const destination = makePanner(voice, Math.max(-1, Math.min(1, side * 0.6)), sky);
    const loadedTakes = [];
    for (const take of THUNDER_TAKES) {
      if (hasRecording(take[0])) {
        loadedTakes.push(take);
      }
    }
    if (loadedTakes.length === 0) {
      synthThunder(voice, near, destination);
      return;
    }
    const take = loadedTakes[thunderTakeIndex % loadedTakes.length];
    thunderTakeIndex = thunderTakeIndex + 1;
    const from = take[1];
    const to = take[2];
    const at = context.currentTime + 0.02;
    const rate = (0.88 + 0.12 * near) * jitter(0.06);
    const seconds = (to - from) / rate;
    const source = keepSource(voice, context.createBufferSource());
    source.buffer = decoded[take[0]];
    source.playbackRate.value = rate;
    const gain = keepNode(voice, context.createGain());
    const peak = THUNDER_GAIN * (0.3 + 0.7 * near);
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(peak, at + 0.12 + 0.3 * (1 - near));
    gain.gain.setValueAtTime(peak, at + seconds - 1);
    gain.gain.linearRampToValueAtTime(0, at + seconds);
    gain.connect(destination);
    const dull = makeFilter(voice, "lowpass", 450 + 7500 * Math.pow(near, 1.6), 0.5, gain);
    source.connect(dull);
    source.start(at, from, to - from);
  }

  // Plays thunder. thunderRequest: near 0 (far off) to 1 (close by), side
  // -1 to 1 (where across the sky), afterFlash true to wait the time
  // uwuStack leaves between a flash and its thunder
  // (thunderDelayMilliseconds). Leaving the pond cancels thunder still on
  // its way.
  function playThunder(thunderRequest) {
    if (isDisposed) {
      return;
    }
    let request = thunderRequest;
    if (!isObject(request)) {
      request = {};
    }
    const near = clampNumber(request.near, 0, 1, 0.3);
    const side = clampNumber(request.side, -1, 1, 0);
    ensureContext();
    if (request.afterFlash === true) {
      schedule(function thunderAfterFlash() {
        playThunderNow(near, side);
      }, thunderDelayMilliseconds(near));
      return;
    }
    playThunderNow(near, side);
  }

  /* ---- starting and stopping ---- */

  // Plays the wanted delivered ambience clip, when there is one.
  function playWantedDelivered() {
    if (isDisposed || wantedDelivered === null) {
      return;
    }
    if (!deliveredNames.includes(wantedDelivered)) {
      return;
    }
    ambiencePlayer.play(wantedDelivered);
  }

  // Pauses any delivered ambience clip, then puts the player back to the
  // current sound setting (the player has no stop for a single clip).
  function pauseDelivered() {
    ambiencePlayer.setEnabled(false);
    ambiencePlayer.setEnabled(isEnabled);
  }

  // Lets go of every one-shot sounding and cancels every pending cue. The
  // one-shots fade out first (the effects and weather buses dip to
  // silence, thunder more slowly) and are let go a moment later, when
  // they're silent, so nothing stops with a click; then the buses come
  // back up for whatever plays next.
  function stopAllVoices() {
    cancelAllTimers();
    const fading = Array.from(voices);
    voices.clear();
    if (fading.length === 0) {
      return;
    }
    if (context === null || context.state !== "running" || effectsBus === null) {
      for (const voice of fading) {
        releaseVoice(voice);
      }
      return;
    }
    const now = context.currentTime;
    effectsBus.gain.cancelScheduledValues(now);
    effectsBus.gain.setTargetAtTime(0, now, VOICE_FADE_SECONDS);
    weatherBus.gain.cancelScheduledValues(now);
    weatherBus.gain.setTargetAtTime(0, now, THUNDER_FADE_SECONDS);
    isStopping = true;
    // Lets go of the faded one-shots and brings the buses back.
    function release() {
      pendingReleases.delete(handle);
      for (const voice of fading) {
        releaseVoice(voice);
      }
      isStopping = false;
      if (context !== null && context.state !== "closed") {
        const later = context.currentTime;
        effectsBus.gain.cancelScheduledValues(later);
        effectsBus.gain.setTargetAtTime(1, later, 0.01);
        weatherBus.gain.cancelScheduledValues(later);
        weatherBus.gain.setTargetAtTime(1, later, 0.01);
      }
    }
    const handle = setTimeout(release, VOICE_RELEASE_MILLISECONDS);
    pendingReleases.set(handle, release);
  }

  // Fades out and lets go of everything the pond plays: its water, its
  // weather, one-shots and pending cues.
  function stopPondSounds() {
    if (context !== null) {
      stopPondAmbience();
      stopWeatherNodes();
    }
    stopAllVoices();
  }

  // Starts the sounds of a pond: its water, and its weather once it rains.
  // A different pond starts dry. Calling it again for the same pond (after
  // the tab was hidden, say) carries on where it was.
  function startAmbience(pondId) {
    if (isDisposed) {
      return;
    }
    if (wantedPond !== null && wantedPond !== pondId) {
      stopAmbience();
    }
    wantedPond = pondId;
    cancelRest();
    resumeContext();
    if (lastWeatherPond !== pondId) {
      lastWeatherPond = pondId;
      wantedWeather = { rainLevel: 0, storm: false, gust: 0 };
    }
    if (isEnabled) {
      startPondAmbience(pondId);
      applyWeather();
    }
    pauseDelivered();
    wantedDelivered = null;
    if (Object.prototype.hasOwnProperty.call(AMBIENCE_FOR_POND, pondId)) {
      wantedDelivered = AMBIENCE_FOR_POND[pondId];
    }
    playWantedDelivered();
  }

  // Stops every sound of the pond: the water, the weather, thunder still
  // on its way after a flash, the fish's flops, the drips. Used on leaving
  // the pond, hiding the tab and switching ponds. The weather wanted is
  // kept, so coming back to the same pond picks it up again.
  function stopAmbience() {
    wantedPond = null;
    pauseDelivered();
    wantedDelivered = null;
    stopPondSounds();
    restSoon();
  }

  // Turns every fishing sound on or off. Off fades the master out and lets
  // go of the loops (the pond and weather wanted are kept); on brings them
  // back.
  function setEnabled(flag) {
    if (isDisposed) {
      return;
    }
    isEnabled = flag === true;
    effectsPlayer.setEnabled(isEnabled);
    ambiencePlayer.setEnabled(isEnabled);
    if (isEnabled) {
      ensureContext();
      resumeContext();
      if (masterGain !== null) {
        masterGain.gain.setTargetAtTime(masterLevel(), context.currentTime, 0.05);
      }
      if (wantedPond !== null) {
        startPondAmbience(wantedPond);
        applyWeather();
      }
      playWantedDelivered();
      return;
    }
    if (masterGain !== null) {
      masterGain.gain.setTargetAtTime(0, context.currentTime, 0.05);
    }
    stopPondSounds();
  }

  // Sets the master volume, 0 to 1.
  function setVolume(zeroToOne) {
    if (isDisposed) {
      return;
    }
    volume = clampNumber(zeroToOne, 0, 1, 0);
    effectsPlayer.setVolume(volume);
    ambiencePlayer.setVolume(volume);
    if (masterGain !== null) {
      masterGain.gain.setTargetAtTime(masterLevel(), context.currentTime, 0.05);
    }
  }

  // "high" or "low". Low plays no echo, half the drips and
  // bubbles, a third of the rain drops and fewer sounds at once. Restarts
  // the pond's water if it's playing, so the change is heard.
  function setQuality(qualityName) {
    let wanted = "high";
    if (qualityName === "low") {
      wanted = "low";
    }
    if (wanted === quality) {
      return;
    }
    quality = wanted;
    if (ambience !== null && wantedPond !== null) {
      stopPondAmbience();
      startPondAmbience(wantedPond);
    }
  }

  // Starts loading the sounds so the first play has no delay. Only does
  // anything while sound is on, so players who never turn it on download
  // nothing.
  function preload() {
    if (isDisposed || !isEnabled) {
      return;
    }
    ensureContext();
    effectsPlayer.preload();
    ambiencePlayer.preload();
  }

  // Lets the browser play sound: call it from a tap or a key. (Taps and
  // keys anywhere on the page already do this once sound is on.)
  function unlock() {
    ensureContext();
    resumeContext(true);
  }

  // Rests the audio while the tab is hidden (isHidden true) and wakes it
  // after.
  // The sound fades out first and the audio rests once the fade is done
  // (suspending at once would freeze it mid-sound); shown again, it fades
  // back in. In Firefox the whole mixer goes instead and a new one is made for the
  // return: it plays into the same stream as everything else on the page, so one
  // that broke would silence it all.
  function suspend(isHidden) {
    if (context === null) {
      if (isHidden !== true && wantedPond !== null && ensureContext() !== null) {
        startPondAmbience(wantedPond);
        applyWeather();
        resumeContext();
      }
      return;
    }
    if (hideTimer !== null) {
      clearTimeout(hideTimer);
      hideTimer = null;
    }
    if (isHidden === true) {
      if (context.state === "running") {
        if (masterGain !== null) {
          masterGain.gain.cancelScheduledValues(context.currentTime);
          masterGain.gain.setTargetAtTime(0, context.currentTime, HIDE_FADE_SECONDS);
        }
      }
      // One that is stuck goes too, where it is made anew.
      if (context.state === "running" || isRenewed) {
        hideTimer = setTimeout(function suspendWhenFaded() {
          hideTimer = null;
          if (context === null || (isRenewed && letGoOfContext())) {
            return;
          }
          if (context.state === "running") {
            callQuietly(context, "suspend");
          }
        }, HIDE_SUSPEND_MILLISECONDS);
      }
      return;
    }
    if (masterGain !== null && context.state !== "closed") {
      masterGain.gain.cancelScheduledValues(context.currentTime);
      masterGain.gain.setTargetAtTime(masterLevel(), context.currentTime, 0.05);
    }
    resumeContext();
  }

  // What's sounding now, for tests and checks: the context's state, the
  // counts of one-shots, pending cues, fading loops and running loops, and
  // which recordings have loaded or failed.
  function getStatus() {
    let contextState = "none";
    if (context !== null) {
      contextState = context.state;
    }
    let ambiencePond = null;
    let ambienceSources = 0;
    if (ambience !== null) {
      ambiencePond = ambience.pondId;
      ambienceSources = ambience.sources.length;
    }
    let weatherSources = 0;
    if (weather !== null) {
      weatherSources = weather.sources.length;
    }
    return {
      contextState: contextState,
      voices: voices.size,
      timers: timers.size,
      fadingLoops: pendingReleases.size,
      ambiencePond: ambiencePond,
      ambienceSources: ambienceSources,
      weatherSources: weatherSources,
      weatherStorm: wantedWeather.storm,
      loaded: Object.keys(decoded).sort(),
      failed: Object.keys(failed).sort(),
      quality: quality
    };
  }

  // Stops everything, lets go of every node and closes the context.
  function dispose() {
    if (isDisposed) {
      return;
    }
    stopPondSounds();
    releaseAllNow();
    cancelRest();
    if (hideTimer !== null) {
      clearTimeout(hideTimer);
      hideTimer = null;
    }
    isDisposed = true;
    removeGestureListeners();
    effectsPlayer.dispose();
    ambiencePlayer.dispose();
    if (context !== null) {
      callQuietly(context, "close");
    }
    context = null;
  }

  return {
    play: play,
    playCatch: playCatch,
    handleWaterEvent: handleWaterEvent,
    startAmbience: startAmbience,
    stopAmbience: stopAmbience,
    setWeatherSound: setWeatherSound,
    playThunder: playThunder,
    setHearing: setHearing,
    getMixer: getMixer,
    setQuality: setQuality,
    setWaterEventsFromScene: setWaterEventsFromScene,
    setEnabled: setEnabled,
    setVolume: setVolume,
    preload: preload,
    unlock: unlock,
    suspend: suspend,
    getStatus: getStatus,
    dispose: dispose
  };
}
