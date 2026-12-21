// The sound slots of the fishing game, on top of the site's sound player
// (js/sound.js). Each slot is a named clip that plays from
// /sounds/fishing/<slot>.mp3. A slot plays only when it is listed in
// DELIVERED_SOUNDS, so until the clips arrive nothing is requested and the
// game is simply quiet. Everything a sound says is also shown on screen.

import { createSoundPlayer } from "../sound.js";

// Every slot and the level (0 to 1) it plays at, before the master volume.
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

// The slots whose mp3 file exists in main-site/sounds/fishing/. Empty until
// the owner's clips land; add a name here together with its file.
export const DELIVERED_SOUNDS = [];

// The folder the clips live in.
export const SOUND_FOLDER = "/sounds/fishing/";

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

// Makes the fishing sounds. options: enabled and volume (the site's game
// sound settings), createAudio (test hook, as for createSoundPlayer) and
// deliveredNames (test hook, defaults to DELIVERED_SOUNDS). Returns
// { play, playCatch, startAmbience, stopAmbience, setEnabled, setVolume,
// preload, dispose }.
export function createFishingSounds(options) {
  let given = options;
  if (given === undefined || given === null) {
    given = {};
  }
  let deliveredNames = DELIVERED_SOUNDS;
  if (Array.isArray(given.deliveredNames)) {
    deliveredNames = given.deliveredNames;
  }
  let isEnabled = given.enabled === true;
  let volume = 1;
  if (typeof given.volume === "number") {
    volume = given.volume;
  }

  // The player for one-shot effects.
  const effectsPlayer = createSoundPlayer({
    baseUrl: SOUND_FOLDER,
    levels: levelsFor(false, deliveredNames),
    enabled: isEnabled,
    volume: volume,
    createAudio: given.createAudio
  });

  // Makes the audio element for an ambience clip and tells it to loop.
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

  // The player for the looping ambience.
  const ambiencePlayer = createSoundPlayer({
    baseUrl: SOUND_FOLDER,
    levels: levelsFor(true, deliveredNames),
    enabled: isEnabled,
    volume: volume,
    createAudio: createLoopingAudio
  });

  // The ambience slot that should be playing, or null.
  let wantedAmbience = null;
  let isDisposed = false;

  // Plays one effect slot. Silent for an undelivered or unknown slot.
  function play(slotName) {
    if (isDisposed) {
      return;
    }
    if (!deliveredNames.includes(slotName) || isAmbienceSlot(slotName)) {
      return;
    }
    effectsPlayer.play(slotName);
  }

  // Plays the catch sound for a rarity ("uncommon" to "exotic").
  function playCatch(rarityId) {
    play("catch-" + rarityId);
  }

  // Plays the wanted ambience from the start, when it is delivered.
  function playWantedAmbience() {
    if (isDisposed || wantedAmbience === null) {
      return;
    }
    if (!deliveredNames.includes(wantedAmbience)) {
      return;
    }
    ambiencePlayer.play(wantedAmbience);
  }

  // Pauses whatever ambience is playing, then puts the player back to the
  // current sound setting (the player has no stop for a single clip).
  function pauseAmbience() {
    ambiencePlayer.setEnabled(false);
    ambiencePlayer.setEnabled(isEnabled);
  }

  // Starts the ambience of a pond (and remembers it, so turning sound on
  // later starts it too). Replaces any ambience already playing.
  function startAmbience(pondId) {
    pauseAmbience();
    wantedAmbience = null;
    if (Object.prototype.hasOwnProperty.call(AMBIENCE_FOR_POND, pondId)) {
      wantedAmbience = AMBIENCE_FOR_POND[pondId];
    }
    playWantedAmbience();
  }

  // Stops the ambience and forgets which one was wanted.
  function stopAmbience() {
    pauseAmbience();
    wantedAmbience = null;
  }

  // Turns every fishing sound on or off. Turning it on starts the wanted
  // ambience again; turning it off silences everything.
  function setEnabled(flag) {
    isEnabled = flag === true;
    effectsPlayer.setEnabled(isEnabled);
    ambiencePlayer.setEnabled(isEnabled);
    if (isEnabled) {
      playWantedAmbience();
    }
  }

  // Sets the master volume, 0 to 1.
  function setVolume(zeroToOne) {
    effectsPlayer.setVolume(zeroToOne);
    ambiencePlayer.setVolume(zeroToOne);
  }

  // Starts loading the delivered clips (only while sound is on).
  function preload() {
    effectsPlayer.preload();
    ambiencePlayer.preload();
  }

  // Stops everything and lets go of the audio elements.
  function dispose() {
    isDisposed = true;
    effectsPlayer.dispose();
    ambiencePlayer.dispose();
  }

  return {
    play: play,
    playCatch: playCatch,
    startAmbience: startAmbience,
    stopAmbience: stopAmbience,
    setEnabled: setEnabled,
    setVolume: setVolume,
    preload: preload,
    dispose: dispose
  };
}
