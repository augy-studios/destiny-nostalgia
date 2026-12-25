// Music through a plain <audio> element, for Firefox.
//
// Firefox mixes every Web Audio context of a page into one stream. If anything in
// one of them breaks or falls behind, all of them go silent, and so does an
// <audio> element that is wired into Web Audio. A plain element has a stream of its
// own that nothing else on the page can silence.
//
// createPlainContext() stands in for an AudioContext with just the parts that
// js/fishing/fishing-music.js and js/play/orbit-music.js use. Its gains work
// through the element's own volume, which Firefox lets a page set (an iPhone
// doesn't, so it is no use there).

// How often a fade moves on, in milliseconds.
const FADE_STEP_MILLISECONDS = 40;

// Whether this browser mixes all contexts of a page into one stream: Firefox, but
// not the one on iPhones and iPads, which is Safari inside.
export function mixesPageAudio() {
  if (typeof CSS === "undefined" || typeof CSS.supports !== "function") {
    return false;
  }
  return CSS.supports("-moz-appearance", "none");
}

// Makes the stand-in. now() gives the time in seconds, and every(run,
// milliseconds) repeats something and returns how to stop it (tests replace both).
export function createPlainContext(testParts = {}) {
  let now = () => {
    return performance.now() / 1000;
  };
  let every = (run, milliseconds) => {
    const handle = setInterval(run, milliseconds);
    return () => {
      clearInterval(handle);
    };
  };
  if (testParts.now !== undefined) {
    now = testParts.now;
  }
  if (testParts.every !== undefined) {
    every = testParts.every;
  }

  const destination = { isDestination: true };
  // The elements that play here, each with the node it goes into.
  const sources = new Set();
  // The fades under way.
  const fading = new Set();
  let stopSteps = null;

  // How loud an element is once every gain on its way out has had its say. 0 when
  // it isn't connected all the way.
  function levelOf(source) {
    let level = 1;
    let node = source.target;
    while (node !== null && node !== destination) {
      level *= node.gain.value;
      node = node.target;
    }
    if (node === null) {
      return 0;
    }
    return Math.max(0, Math.min(1, level));
  }

  // Gives every element its loudness.
  function applyLevels() {
    for (const source of sources) {
      source.element.volume = levelOf(source);
    }
  }

  // Moves the fades on, and stops once none is left.
  function step() {
    applyLevels();
    const time = now();
    for (const parameter of fading) {
      if (parameter.endsAt() <= time) {
        fading.delete(parameter);
      }
    }
    if (fading.size === 0 && stopSteps !== null) {
      stopSteps();
      stopSteps = null;
    }
  }

  // A gain's value, with the few ways to change it that are used.
  function createParameter() {
    let from = 1;
    let to = 1;
    let startAt = 0;
    let endAt = 0;
    const parameter = {
      get value() {
        const time = now();
        if (time >= endAt) {
          return to;
        }
        return from + (to - from) * Math.max(0, (time - startAt) / (endAt - startAt));
      },
      set value(level) {
        parameter.setValueAtTime(level);
      },
      // Stays at the value it has now.
      cancelScheduledValues() {
        parameter.setValueAtTime(parameter.value);
      },
      // The time isn't needed: this is always meant for now.
      setValueAtTime(level) {
        from = level;
        to = level;
        startAt = now();
        endAt = startAt;
        fading.delete(parameter);
        applyLevels();
      },
      linearRampToValueAtTime(level, time) {
        from = parameter.value;
        to = level;
        startAt = now();
        endAt = time;
        fading.add(parameter);
        if (stopSteps === null) {
          stopSteps = every(step, FADE_STEP_MILLISECONDS);
        }
      },
      endsAt() {
        return endAt;
      },
    };
    return parameter;
  }

  // A node that leads on to one other.
  function createNode(parts) {
    const node = {
      target: null,
      connect(target) {
        node.target = target;
        applyLevels();
        return target;
      },
      disconnect() {
        node.target = null;
        applyLevels();
      },
    };
    return Object.assign(node, parts);
  }

  const context = {
    state: "running",
    destination,
    get currentTime() {
      return now();
    },
    createGain() {
      return createNode({ gain: createParameter() });
    },
    createMediaElementSource(element) {
      const source = createNode({ element });
      sources.add(source);
      element.volume = 0;
      return source;
    },
    // The elements are paused and played by whoever made them.
    async resume() {
      context.state = "running";
    },
    async suspend() {
      context.state = "suspended";
    },
    async close() {
      context.state = "closed";
      if (stopSteps !== null) {
        stopSteps();
        stopSteps = null;
      }
      fading.clear();
      sources.clear();
    },
  };
  return context;
}
