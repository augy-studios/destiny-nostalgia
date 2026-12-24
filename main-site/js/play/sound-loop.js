// One recorded sound that repeats without a gap for as long as it is wanted, such as the clock
// that ticks all through The Vault. An <audio> element leaves a short silence each time it goes
// round, so the file is unpacked and looped by Web Audio instead.
//
//   const clock = createSoundLoop({ file, level: 0.3, from: 0.25, to: 8.25, volume: 0.8 });
//   clock.setPlaying(true);    // fades in; saying the same again is fine, and tries again what
//                              // the browser didn't allow before
//   clock.setVolume(0.5);  clock.dispose();
//
// The loop runs from `from` to `to`, in seconds. Nothing is fetched before it is first wanted.
// Without Web Audio, or when the file won't load, it stays silent.

const FADE_SECONDS = 0.25;

// options: file (the address of the MP3), level (0 to 1, before the volume), from and to (the
// part that repeats), volume (0 to 1), and for tests createAudioContext and loadFile(file),
// which gives the bytes.
export function createSoundLoop({ file, level, from, to, volume, createAudioContext = null, loadFile = null }) {
  let context = null;
  let output = null;
  let buffer = null;
  // Whether the file is on its way, or has failed: it isn't asked for again then.
  let hasAsked = false;
  // What plays now, and the gain that fades it.
  let source = null;
  let fade = null;
  let isWanted = false;
  let isDisposed = false;
  let currentVolume = volume;

  // The browser's audio context, or null where there is none.
  function makeContext() {
    try {
      if (createAudioContext !== null) {
        return createAudioContext();
      }
      return new AudioContext();
    } catch {
      return null;
    }
  }

  async function readFile() {
    if (loadFile !== null) {
      return loadFile(file);
    }
    const response = await fetch(file);
    if (!response.ok) {
      throw new Error(`${file}: ${response.status}`);
    }
    return response.arrayBuffer();
  }

  // Loads and unpacks the file, once, and starts it if it is still wanted by then.
  async function load() {
    hasAsked = true;
    try {
      buffer = await context.decodeAudioData(await readFile());
      start();
    } catch {
      buffer = null;
    }
  }

  function start() {
    if (buffer === null || !isWanted || isDisposed || source !== null) {
      return;
    }
    source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.loopStart = from;
    source.loopEnd = to;
    fade = context.createGain();
    fade.gain.setValueAtTime(0, context.currentTime);
    fade.gain.linearRampToValueAtTime(1, context.currentTime + FADE_SECONDS);
    source.connect(fade);
    fade.connect(output);
    source.start(context.currentTime, Math.max(0, from - FADE_SECONDS));
  }

  function stop() {
    if (source === null) {
      return;
    }
    fade.gain.cancelScheduledValues(context.currentTime);
    fade.gain.setValueAtTime(fade.gain.value, context.currentTime);
    fade.gain.linearRampToValueAtTime(0, context.currentTime + FADE_SECONDS);
    source.stop(context.currentTime + FADE_SECONDS);
    source = null;
  }

  function applyVolume() {
    if (output !== null) {
      output.gain.value = level * currentVolume;
    }
  }

  return {
    setPlaying(flag) {
      if (isDisposed || (!flag && !isWanted)) {
        return;
      }
      isWanted = flag;
      if (!flag) {
        stop();
        return;
      }
      if (context === null) {
        context = makeContext();
        if (context === null) {
          isDisposed = true;
          return;
        }
        output = context.createGain();
        applyVolume();
        output.connect(context.destination);
      }
      if (context.state === "suspended") {
        context.resume().catch(() => {
          // Not allowed yet: the next call tries again.
        });
      }
      if (!hasAsked) {
        load();
      }
      start();
    },
    setVolume(zeroToOne) {
      currentVolume = zeroToOne;
      applyVolume();
    },
    dispose() {
      if (isDisposed) {
        return;
      }
      isDisposed = true;
      isWanted = false;
      stop();
      if (context !== null) {
        context.close().catch(() => {});
      }
    },
  };
}
