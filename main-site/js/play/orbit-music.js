// Background music: the tracks Destiny plays in orbit (Destinillion) or in one
// place (a pond in Fishing, js/fishing/fishing-music.js), whole and one at a
// time, picked at random with a few seconds of quiet after each.
// Every game starts with another one, and none comes back before all of them
// have had a turn.
// They are the MP3s uploaded for the Soundtrack game; GET /api/orbit-music
// says which there are and sends them.
//
// A track plays through one <audio> element that is wired into Web Audio, so
// it needn't be unpacked into memory whole (a five minute track would take
// about 100 MB), and still fades smoothly on an iPhone, where an <audio>
// element's own volume does nothing.
//
// Only the track that plays is fetched, and the next one shortly before it ends.
// Without a connection, or with nothing uploaded, there is simply no music.

const MUSIC_ADDRESS = "/api/orbit-music";

// The quiet between two tracks, unless the player is made with another. It
// lasts longer when the next one takes longer than this to arrive.
export const GAP_MILLISECONDS = 3000;

// The next track is fetched when this much of the one that plays is left.
export const FETCH_AHEAD_SECONDS = 20;

// How long it waits before it tries again after a track that won't load. The
// last one goes for every try after that.
export const RETRY_MILLISECONDS = [2000, 5000, 15000, 30000, 60000];

// A request that takes longer than this is given up.
const LIST_LIMIT_MILLISECONDS = 20000;
const PART_LIMIT_MILLISECONDS = 120000;

// The tracks still to come before all of them have had a turn, as ids, and the
// one that played last. They are kept here, not in a player, so the next game
// carries on from this one. The last one is also saved in the browser, so
// opening the site again doesn't start with the same track. Each playlist (the
// orbit music is "", a place's is its slug) has its own.
const LAST_TRACK_STORAGE_KEY = "destinycorridors.orbitMusic";
const turns = new Map();

// The turns of one playlist: { storageKey, waiting, lastId }.
function turnsOf(place) {
  if (!turns.has(place)) {
    let storageKey = LAST_TRACK_STORAGE_KEY;
    if (place !== "") {
      storageKey = `${LAST_TRACK_STORAGE_KEY}.${place}`;
    }
    turns.set(place, { storageKey, waiting: [], lastId: null });
  }
  return turns.get(place);
}

// Remembers the track that has just started.
function rememberTrack(turn, id) {
  turn.lastId = id;
  try {
    localStorage.setItem(turn.storageKey, id);
  } catch {
    // Storage is blocked: kept for this visit only.
  }
}

// The track that played last, now or on an earlier visit, or null.
function lastPlayed(turn) {
  if (turn.lastId === null) {
    try {
      turn.lastId = localStorage.getItem(turn.storageKey);
    } catch {
      // Storage is blocked.
    }
  }
  return turn.lastId;
}

// Takes the next track to play out of the ones that haven't had a turn, or
// returns null when there are none at all.
function pickTrack(turn, tracks) {
  let track = undefined;
  while (track === undefined) {
    if (turn.waiting.length === 0) {
      turn.waiting = shuffled(tracks, lastPlayed(turn)).map((each) => {
        return each.id;
      });
    }
    if (turn.waiting.length === 0) {
      return null;
    }
    const id = turn.waiting.shift();
    // One that has been deleted since is passed over.
    track = tracks.find((each) => {
      return each.id === id;
    });
  }
  return track;
}

// A moment of silence. Playing it inside a press lets the same element play
// music later on without one (iPhones ask for that).
const SILENCE = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=";

// Fetches an address and reads the reply with read(response), unless signal
// stops it or it takes too long.
async function fetchWithin(address, signal, milliseconds, read) {
  const aborter = new AbortController();
  const stop = () => {
    aborter.abort();
  };
  if (signal.aborted) {
    stop();
  }
  signal.addEventListener("abort", stop);
  const timer = setTimeout(stop, milliseconds);
  try {
    const response = await fetch(address, { signal: aborter.signal });
    if (!response.ok) {
      throw new Error(`${address}: ${response.status}`);
    }
    return await read(response);
  } finally {
    clearTimeout(timer);
    signal.removeEventListener("abort", stop);
  }
}

// The list of tracks: [{ id, version, parts, gain, seconds }].
async function fetchTracks(signal, place) {
  let address = MUSIC_ADDRESS;
  if (place !== "") {
    address = `${MUSIC_ADDRESS}?place=${encodeURIComponent(place)}`;
  }
  const reply = await fetchWithin(address, signal, LIST_LIMIT_MILLISECONDS, (response) => {
    return response.json();
  });
  return reply.tracks;
}

// One whole track as a Blob, put together from its parts.
async function fetchTrack(track, signal) {
  const waitingFor = [];
  for (let part = 0; part < track.parts; part += 1) {
    const address = `${MUSIC_ADDRESS}?track=${encodeURIComponent(track.id)}&version=${encodeURIComponent(track.version)}&part=${part}`;
    waitingFor.push(fetchWithin(address, signal, PART_LIMIT_MILLISECONDS, (response) => {
      return response.blob();
    }));
  }
  return new Blob(await Promise.all(waitingFor), { type: "audio/mpeg" });
}

// A list in a random order. The one that must not come first (the track that
// has just played) is swapped away from there.
export function shuffled(tracks, notFirst) {
  const order = [...tracks];
  for (let index = order.length - 1; index > 0; index -= 1) {
    const other = Math.floor(Math.random() * (index + 1));
    const kept = order[index];
    order[index] = order[other];
    order[other] = kept;
  }
  if (order.length > 1 && order[0].id === notFirst) {
    order.push(order.shift());
  }
  return order;
}

// Makes the player. context is a Web Audio context and output the node the
// music goes to. onFirstPlay() runs as the very first track starts. testParts
// (tests only) can replace createElement, loadTracks, loadTrack and wait.
// options (may be left out) are { place, gapMilliseconds }: the slug of the
// place whose music to play instead of orbit's, and the shortest and longest
// quiet between two tracks as [from, to].
// Returns:
//   setPlaying(flag)   play, or stop where it is. The first time it is true
//                      must be inside a press. Saying the same again is fine,
//                      and tries again what the browser didn't allow before
//   finish()           lets the track that plays go on, but starts no other
//   dispose()          stops for good
export function createOrbitMusic(context, output, onFirstPlay, testParts, options = {}) {
  let place = "";
  if (options.place !== undefined) {
    place = options.place;
  }
  let shortestGap = GAP_MILLISECONDS;
  let longestGap = GAP_MILLISECONDS;
  if (options.gapMilliseconds !== undefined) {
    [shortestGap, longestGap] = options.gapMilliseconds;
  }
  const turn = turnsOf(place);
  let parts = {
    createElement: () => {
      return new Audio();
    },
    loadTracks: fetchTracks,
    loadTrack: fetchTrack,
    wait: (run, milliseconds) => {
      return window.setTimeout(run, milliseconds);
    },
  };
  if (testParts !== undefined && testParts !== null) {
    parts = { ...parts, ...testParts };
  }

  // Stops what is being fetched. A new one is made for each track.
  let aborter = new AbortController();
  let element = null;
  let level = null;
  let tracks = null;
  // What is going on: "idle", "loading", "track" (one is in the element) or
  // "gap" (the quiet after one).
  let stage = "idle";
  let isPlaying = false;
  let isDisposed = false;
  let isFinishing = false;
  let hasPlayed = false;
  let failures = 0;
  let objectUrl = null;
  // The track that is ready to play once the gap is over, and whether it is.
  let nextTrack = null;
  let isGapOver = true;
  let isLoading = false;
  let isRetrying = false;
  // How long the track in the element is, in seconds.
  let trackSeconds = 0;

  // Lets go of the track in the element.
  function releaseTrack() {
    if (objectUrl !== null) {
      URL.revokeObjectURL(objectUrl);
      objectUrl = null;
    }
  }

  // Plays what is in the element, if it may.
  function resume() {
    if (!isPlaying || isDisposed) {
      return;
    }
    const promise = element.play();
    if (promise !== undefined && promise !== null) {
      promise.catch(() => {
        // Not allowed just now, or stopped again at once: the next press or
        // setPlaying(true) tries again.
      });
    }
  }

  // Puts the next track on, once it is loaded, the gap is over and music is
  // wanted.
  function playNext() {
    if (nextTrack === null || !isGapOver || !isPlaying || isDisposed || isFinishing) {
      return;
    }
    const { track, blob } = nextTrack;
    nextTrack = null;
    stage = "track";
    isGapOver = false;
    rememberTrack(turn, track.id);
    releaseTrack();
    objectUrl = URL.createObjectURL(blob);
    level.gain.value = track.gain;
    trackSeconds = track.seconds;
    element.src = objectUrl;
    resume();
    if (!hasPlayed) {
      hasPlayed = true;
      onFirstPlay();
    }
  }

  // Fetches the next track. Does nothing while one is on its way or waiting
  // already, or while music is off. When it won't load, it tries another one a
  // little later, for as long as music is wanted.
  async function loadNext() {
    if (isLoading || nextTrack !== null || !isPlaying || isDisposed || isFinishing) {
      return;
    }
    isLoading = true;
    aborter = new AbortController();
    const { signal } = aborter;
    let track = null;
    try {
      if (tracks === null) {
        tracks = await parts.loadTracks(signal, place);
      }
      track = pickTrack(turn, tracks);
      if (track === null) {
        // Nothing is uploaded. Asked again when it is told to play.
        tracks = null;
        isLoading = false;
        if (stage !== "track") {
          stage = "idle";
        }
        return;
      }
      const blob = await parts.loadTrack(track, signal);
      if (isDisposed || isFinishing) {
        return;
      }
      nextTrack = { track, blob };
      isLoading = false;
      playNext();
    } catch {
      isLoading = false;
      if (signal.aborted) {
        // Music was switched off meanwhile. The track keeps its turn.
        if (track !== null) {
          turn.waiting.unshift(track.id);
        }
        // It may be on again already.
        loadNext();
        return;
      }
      // The list may be out of date.
      tracks = null;
      retryLater();
    }
  }

  // Tries again after a while, longer each time.
  function retryLater() {
    if (isRetrying || isDisposed) {
      return;
    }
    isRetrying = true;
    const step = Math.min(failures, RETRY_MILLISECONDS.length - 1);
    failures += 1;
    parts.wait(() => {
      isRetrying = false;
      loadNext();
    }, RETRY_MILLISECONDS[step]);
  }

  // A track is over (or wouldn't play): some quiet, then the next one, which
  // is fetched now if it wasn't already.
  function startGap() {
    if (stage !== "track" || isDisposed) {
      return;
    }
    stage = "gap";
    // Silence goes in, or the next play() would start the old track again.
    element.src = SILENCE;
    releaseTrack();
    parts.wait(() => {
      isGapOver = true;
      playNext();
    }, shortestGap + Math.random() * (longestGap - shortestGap));
    // One that wouldn't play at all is a failure too: no hurry then.
    if (failures > 0) {
      retryLater();
    } else {
      loadNext();
    }
  }

  // Makes the element and wires it up. Runs inside a press.
  function prepare() {
    element = parts.createElement();
    element.preload = "auto";
    element.addEventListener("ended", () => {
      startGap();
    });
    // It plays, so what went wrong before is over.
    element.addEventListener("playing", () => {
      if (stage === "track" && !isRetrying) {
        failures = 0;
      }
    });
    element.addEventListener("timeupdate", () => {
      if (stage === "track" && trackSeconds - element.currentTime < FETCH_AHEAD_SECONDS && !isRetrying) {
        loadNext();
      }
    });
    element.addEventListener("error", () => {
      if (stage === "track") {
        failures += 1;
        startGap();
      }
    });
    level = context.createGain();
    context.createMediaElementSource(element).connect(level);
    level.connect(output);
    element.src = SILENCE;
  }

  return {
    setPlaying(flag) {
      if (isDisposed || (!flag && !isPlaying)) {
        return;
      }
      isPlaying = flag;
      if (!isPlaying) {
        if (isLoading) {
          aborter.abort();
        }
        if (element !== null) {
          element.pause();
        }
        return;
      }
      if (element === null) {
        prepare();
      }
      if (element.paused && stage !== "gap") {
        resume();
      }
      if (stage === "idle") {
        stage = "loading";
      }
      if (stage !== "track" && !isRetrying) {
        loadNext();
      }
      playNext();
    },
    finish() {
      isFinishing = true;
      nextTrack = null;
      aborter.abort();
    },
    dispose() {
      if (isDisposed) {
        return;
      }
      isDisposed = true;
      aborter.abort();
      if (element !== null) {
        element.pause();
        element.removeAttribute("src");
      }
      releaseTrack();
      nextTrack = null;
    },
  };
}
