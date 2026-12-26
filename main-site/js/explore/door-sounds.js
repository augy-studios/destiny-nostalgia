// The sound of doors that slide open for whoever comes near: the four on the way
// down in Restricted, and the five on its way in. The recording is the one the Crypt Security game plays for
// its basement door. Pieces of it are laid out so that they fit how long the doors
// here take: a knock and the slide while one opens, the slide and the bolts while
// one shuts. They are played through the mixer of js/fishing/fishing-sounds.js, so
// the sound switch, the volume and a hidden tab reach them too.
import { DOORS, isDoorWanted } from "./rooms/crypt-security-stairs-plan.js";
import { isWayDoorWanted, WAY_DOORS } from "./rooms/crypt-security-way-plan.js";

const DOOR_FILE = "/sounds/crypt-security/door.mp3";
// Rooms with doors that are heard, by the id of their scene.
const ROOMS = { "crypt-security": { doors: { ...DOORS, ...WAY_DOORS }, isWanted: isCryptDoorWanted } };
// The pieces of the recording: from where in it and how long, when each begins, how
// loud it is, and how long it takes to come in and to die away. All in seconds.
const PIECES = {
  open: [
    { from: 0.02, long: 0.5, at: 0, level: 1, fadeIn: 0.005, fadeOut: 0.2 },
    { from: 1.02, long: 0.95, at: 0.08, level: 0.75, fadeIn: 0.12, fadeOut: 0.3 },
    { from: 2.36, long: 0.85, at: 0.8, level: 0.5, fadeIn: 0.02, fadeOut: 0.4 },
  ],
  shut: [
    { from: 1.42, long: 1.82, at: 0, level: 0.85, fadeIn: 0.1, fadeOut: 0.45 },
  ],
};
// How loud a door is right beside the ear, and how far off it is half as loud.
const DOOR_GAIN = 0.85;
const HALF_METRES = 5;
// Nothing is heard of one further off than this.
const FURTHEST = 32;
// How dull a door gets with the distance: the highest pitch at the ear and far off.
const CUTOFF = { near: 12000, far: 900 };
const FOLLOW_SECONDS = 0.12;
const FADE_SECONDS = 0.06;

// Whether one of Restricted's doors should stand open for an eye: down to the basement, or in
// from outside.
function isCryptDoorWanted(name, eye, isOpenNow) {
  if (Object.hasOwn(WAY_DOORS, name)) {
    return isWayDoorWanted(name, eye, isOpenNow);
  }
  return isDoorWanted(name, eye, isOpenNow);
}

// Whether a map (places.js) has doors that can be heard.
export function hasDoorSounds(map) {
  return map.kind === "room" && Object.hasOwn(ROOMS, map.sceneId);
}

// How a door at a place is heard from an eye { x, y, z, yaw }: { level (0 to 1),
// cutoff (Hz), pan (-1 left to 1 right) }.
export function hearDoor([x, y, z], eye) {
  const across = x - eye.x;
  const along = z - eye.z;
  const distance = Math.hypot(across, y - eye.y, along);
  if (distance > FURTHEST) {
    return { level: 0, cutoff: CUTOFF.far, pan: 0 };
  }
  const near = 1 / (1 + (distance / HALF_METRES) * (distance / HALF_METRES));
  // The last metres fade to nothing, so that no door stops short.
  const level = near * Math.min(1, (FURTHEST - distance) / 8);
  let pan = 0;
  if (distance > 0.1) {
    pan = (0.7 * (across * Math.cos(eye.yaw) - along * Math.sin(eye.yaw))) / Math.max(distance, 1.5);
  }
  return { level, cutoff: CUTOFF.far + (CUTOFF.near - CUTOFF.far) * near, pan };
}

// Makes the sounds: { listen(map, eye), stop(), forget(), getStatus() }. Call listen() some ten
// times a second. getMixer() is that of createFishingSounds: null while nothing can
// be heard. loadFile(address) gives the file's bytes (tests replace it).
export function createDoorSounds(getMixer, loadFile = fetchFile) {
  let recording = null;
  let hasAsked = false;
  // Which doors stand open, by name, or null before the first look round.
  let open = null;
  // What plays now, by the name of its door.
  const playing = new Map();

  // Loads and unpacks the recording, once. When that fails the doors stay silent.
  async function load(context) {
    hasAsked = true;
    try {
      recording = await context.decodeAudioData(await loadFile(DOOR_FILE));
    } catch (error) {
      console.warn("[explore] the doors can't be heard", error);
    }
  }

  // Lets go of a door's sound; `isCut` is true while it can still be heard.
  function release(name, isCut) {
    const voice = playing.get(name);
    if (voice === undefined) {
      return;
    }
    playing.delete(name);
    const { context, output, sources } = voice;
    if (isCut && context.state !== "closed") {
      output.gain.cancelScheduledValues(context.currentTime);
      output.gain.setTargetAtTime(0, context.currentTime, FADE_SECONDS / 3);
      for (const source of sources) {
        source.stop(context.currentTime + FADE_SECONDS * 2);
      }
    }
  }

  // One piece of the recording, into the door's filter.
  function playPiece(context, target, { from, long, at, level, fadeIn, fadeOut }, start) {
    const source = context.createBufferSource();
    const gain = context.createGain();
    const begin = start + at;
    source.buffer = recording;
    gain.gain.setValueAtTime(0, begin);
    gain.gain.linearRampToValueAtTime(level, begin + fadeIn);
    gain.gain.setValueAtTime(level, begin + long - fadeOut);
    gain.gain.linearRampToValueAtTime(0, begin + long);
    source.connect(gain);
    gain.connect(target);
    source.start(begin, from, long);
    return { source, gain };
  }

  function play(name, kind, heard) {
    const mixer = getMixer();
    release(name, true);
    if (mixer === null || recording === null || heard.level < 0.01) {
      return;
    }
    const { context, destination } = mixer;
    const filter = context.createBiquadFilter();
    const output = context.createGain();
    filter.type = "lowpass";
    filter.frequency.value = heard.cutoff;
    filter.Q.value = 0.5;
    output.gain.value = heard.level * DOOR_GAIN;
    filter.connect(output);
    const nodes = [filter, output];
    let panner = null;
    if (typeof context.createStereoPanner === "function") {
      panner = context.createStereoPanner();
      panner.pan.value = heard.pan;
      output.connect(panner);
      panner.connect(destination);
      nodes.push(panner);
    } else {
      output.connect(destination);
    }
    const pieces = PIECES[kind].map((piece) => { return playPiece(context, filter, piece, context.currentTime + 0.02); });
    const voice = { context, filter, output, panner, sources: pieces.map(({ source }) => { return source; }) };
    playing.set(name, voice);
    // The last piece ends last: then everything goes.
    pieces[pieces.length - 1].source.onended = () => {
      if (playing.get(name) === voice) {
        release(name, false);
      }
      for (const { source, gain } of pieces) {
        source.disconnect();
        gain.disconnect();
      }
      for (const node of nodes) {
        node.disconnect();
      }
    };
  }

  // Somebody who flies on while a door moves hears it get softer.
  function follow({ context, filter, output, panner }, heard) {
    const now = context.currentTime;
    output.gain.setTargetAtTime(heard.level * DOOR_GAIN, now, FOLLOW_SECONDS);
    filter.frequency.setTargetAtTime(heard.cutoff, now, FOLLOW_SECONDS);
    if (panner !== null) {
      panner.pan.setTargetAtTime(heard.pan, now, FOLLOW_SECONDS);
    }
  }

  function stop() {
    for (const name of [...playing.keys()]) {
      release(name, true);
    }
  }

  return {
    // The doors open by the same rule as those that are drawn (isDoorWanted), so
    // nothing has to be asked of the 3D view.
    listen(map, eye) {
      const { doors, isWanted } = ROOMS[map.sceneId];
      const mixer = getMixer();
      if (mixer !== null && !hasAsked) {
        load(mixer.context);
      }
      if (open === null) {
        open = Object.fromEntries(Object.keys(doors).map((name) => { return [name, false]; }));
      }
      for (const [name, door] of Object.entries(doors)) {
        const isOpen = isWanted(name, eye, open[name]);
        const heard = hearDoor(door.at, eye);
        if (isOpen !== open[name]) {
          open[name] = isOpen;
          let kind = "shut";
          if (isOpen) {
            kind = "open";
          }
          play(name, kind, heard);
        } else if (playing.has(name)) {
          follow(playing.get(name), heard);
        }
      }
    },
    // The tab is hidden.
    stop,
    // The player leaves the map: next time every door is shut again.
    forget() {
      stop();
      open = null;
    },
    // What is heard now, for the tests.
    getStatus() {
      return { isLoaded: recording !== null, playing: [...playing.keys()], open: { ...open } };
    },
  };
}

// The bytes of a file.
async function fetchFile(address) {
  const response = await fetch(address);
  if (!response.ok) {
    throw new Error(`${address}: ${response.status}`);
  }
  return response.arrayBuffer();
}
