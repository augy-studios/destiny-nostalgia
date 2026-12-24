// The count of four on Iatros's screen, for the eye, the ear and the hand. It knows nothing of
// the rules: the screen tells it when the first beat falls, and it shows, clicks and buzzes.
//
//   const pulse = createPulse();
//   pulse.attach(element);            // the count's HTML, from countHtml()
//   pulse.setBeat({ startAt, milliseconds, count });   // startAt as performance.now() counts; null stops
//   pulse.setClick(true, 0.8);  pulse.setBuzz(true);
//   pulse.beatNow();                  // the number of the beat now, or null
//
// Nothing the page does may hold the beat up, so none of it hangs on a timer or on a drawn frame:
// - The clicks are planned ahead on the audio clock, to the sample. While they run, that clock
//   sets the beat: the picture is moved to where the clicks really are heard.
// - The squares, the bar and the flash are animations with a fixed start on the page's own
//   timeline. The browser runs them by itself, even while the 3D room is busy.
// The count is heard as the chimes of the real fight. Until they have loaded, or where a browser
// can't open them, short tones made here take their place.
// Without sound the page's frame clock (performance.now) sets the beat alone.

import { isInSight } from "../ui.js";

// Clicks that fall due within this time are planned, and how often that is looked at. It's long, so
// that a page that hangs for a moment while it draws can't swallow one.
const LOOK_AHEAD_SECONDS = 0.6;
const LOOK_MILLISECONDS = 25;
// A click that is later than this is left out: a late one is worse than none.
const MOST_LATE_SECONDS = 0.03;
// Readings of the audio clock wobble by a few milliseconds, and the first ones after a start can be
// far out. So it goes by the middle one of the last second.
const READING_COUNT = 40;
// When the newest readings all agree that the sound is this far out, it stumbled, and the clicks
// are planned anew.
const SLIP_READINGS = 5;
const SLIP_MILLISECONDS = 12;
// The animations are moved when they are this far off. Less can't be seen.
const MOST_DRIFT_MILLISECONDS = 8;
const SHORT_BUZZ_MILLISECONDS = 15;
const LONG_BUZZ_MILLISECONDS = 60;
// The next four buzzes are handed over this long after the last of the four before them.
const BUZZ_REST_MILLISECONDS = 120;
const FLASH_MILLISECONDS = 220;
// The chimes for one, two, three and FOUR, and how loud each is.
const CHIMES = [
  { file: "/sounds/iatros/count-one.mp3", level: 0.6 },
  { file: "/sounds/iatros/count-two.mp3", level: 0.6 },
  { file: "/sounds/iatros/count-three.mp3", level: 0.6 },
  { file: "/sounds/iatros/count-four.mp3", level: 0.9 },
];
// A chime begins where it first gets this loud, as a share of its loudest moment. Browsers leave
// more or less silence in front of an MP3, and the chime has to land on its beat.
const ONSET_SHARE = 0.12;

// The HTML of Diastole: four squares, the numeral and the bar that runs into its mark.
export function countHtml() {
  const squares = [1, 2, 3, 4].map(() => {
    return '<span class="it-square"><i data-square></i><b data-white></b></span>';
  }).join("");
  const numerals = [1, 2, 3, 4].map((number) => {
    return `<span data-numeral>${number}</span>`;
  }).join("");
  return `<div class="it-count" data-count aria-hidden="true">
    <span class="it-count-name">Diastole</span>
    <span class="it-squares">${squares}</span>
    <span class="it-numeral">${numerals}</span>
    <span class="it-track"><span class="it-runner" data-runner></span><span class="it-goal"></span></span>
  </div>`;
}

// Whether this device can buzz. iPhones can't, and a computer has nothing to buzz with.
export function canBuzz() {
  return typeof navigator.vibrate === "function" && window.matchMedia("(pointer: coarse)").matches;
}

export function createPulse() {
  let beat = null;
  let context = null;
  let output = null;
  let isClickOn = false;
  let volume = 0.8;
  let isBuzzOn = false;
  let isReduced = false;
  // performance.now() less the time of the audio that is heard at that moment, or null.
  let audioOffset = null;
  let readings = [];
  let nextClick = 0;
  let nextBuzz = 0;
  // The tones and chimes that are planned and may still be to come.
  let planned = [];
  // The opened chimes, each { buffer, onset } with the onset in seconds, or null.
  let chimes = CHIMES.map(() => {
    return null;
  });
  let parts = null;
  // The element with the count, and whether it was out of sight at the last look.
  let host = null;
  let wasOutOfSight = false;
  let animations = [];
  let shownStart = null;
  let isDestroyed = false;

  /* The audio clock. */

  function isAudioRunning() {
    return context !== null && context.state === "running" && isClickOn;
  }

  // What the audio clock says is heard now, in milliseconds. getOutputTimestamp counts in the
  // way to the ear; where a browser hasn't got it, its own guess of that way is taken off.
  function readOffset() {
    if (typeof context.getOutputTimestamp === "function") {
      const { contextTime, performanceTime } = context.getOutputTimestamp();
      if (performanceTime > 0 && contextTime > 0) {
        return performanceTime - contextTime * 1000;
      }
    }
    let delay = 0;
    if (Number.isFinite(context.outputLatency)) {
      delay = context.outputLatency;
    } else if (Number.isFinite(context.baseLatency)) {
      delay = context.baseLatency;
    }
    return performance.now() - (context.currentTime - delay) * 1000;
  }

  function followAudio() {
    if (!isAudioRunning()) {
      audioOffset = null;
      readings = [];
      return;
    }
    readings.push(readOffset());
    if (readings.length > READING_COUNT) {
      readings.shift();
    }
    const newest = readings.slice(-SLIP_READINGS);
    const hasSlipped = audioOffset !== null && (Math.min(...newest) > audioOffset + SLIP_MILLISECONDS || Math.max(...newest) < audioOffset - SLIP_MILLISECONDS);
    if (hasSlipped) {
      readings = newest;
    }
    const sorted = readings.slice().sort((first, second) => {
      return first - second;
    });
    audioOffset = sorted[Math.floor(sorted.length / 2)];
    if (hasSlipped && beat !== null) {
      dropPlannedClicks();
      nextClick = Math.max(0, Math.ceil((performance.now() - beat.startAt) / beat.milliseconds));
    }
  }

  // The time the beat goes by, on the scale of performance.now(): the audio clock while the
  // clicks run, and the page's own clock without them.
  function clockNow() {
    const now = performance.now();
    if (audioOffset === null || !isAudioRunning()) {
      return now;
    }
    // The time of the audio that is heard at this moment, carried over to the page's scale.
    const heard = now - readOffset();
    return heard + audioOffset;
  }

  // One short tone that starts exactly at `at`, on the audio clock.
  function tone(at, { from, to, seconds, level, type }) {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(from, at);
    oscillator.frequency.exponentialRampToValueAtTime(to, at + seconds);
    gain.gain.setValueAtTime(level, at);
    gain.gain.exponentialRampToValueAtTime(0.0008, at + seconds);
    oscillator.connect(gain);
    gain.connect(output);
    oscillator.start(at);
    oscillator.stop(at + seconds + 0.01);
    remember(oscillator, at);
  }

  // Keeps a sound that is planned in the list until it has been heard.
  function remember(source, at) {
    planned.push({ source, at });
    source.addEventListener("ended", () => {
      planned = planned.filter((other) => {
        return other.source !== source;
      });
    });
  }

  // How far into a sound it first gets properly loud, in seconds.
  function onsetOf(buffer) {
    const samples = buffer.getChannelData(0);
    let peak = 0;
    for (const sample of samples) {
      peak = Math.max(peak, Math.abs(sample));
    }
    const first = samples.findIndex((sample) => {
      return Math.abs(sample) >= peak * ONSET_SHARE;
    });
    return Math.max(0, first) / buffer.sampleRate;
  }

  // Loads and opens the chimes. One that fails stays null, and its tone is heard instead.
  function loadChimes() {
    CHIMES.forEach(async ({ file }, index) => {
      try {
        const response = await fetch(file);
        if (!response.ok) {
          return;
        }
        const buffer = await context.decodeAudioData(await response.arrayBuffer());
        chimes[index] = { buffer, onset: onsetOf(buffer) };
      } catch {
        chimes[index] = null;
      }
    });
  }

  // One chime whose front lands exactly at `at`, on the audio clock.
  function chime({ buffer, onset }, level, at) {
    const source = context.createBufferSource();
    const gain = context.createGain();
    source.buffer = buffer;
    gain.gain.value = level;
    source.connect(gain);
    gain.connect(output);
    source.start(at, onset);
    remember(source, at);
  }

  // Takes back the clicks that aren't heard yet.
  function dropPlannedClicks() {
    for (const { source, at } of planned) {
      if (at > context.currentTime) {
        source.stop();
      }
    }
    planned = [];
  }

  // Takes back everything that was planned, for a count that stops or moves.
  function dropPlanned() {
    dropPlannedClicks();
    if (isBuzzOn && canBuzz()) {
      navigator.vibrate(0);
    }
  }

  // The chime of the beat. Without it: three soft ticks, and a deep thud with a hard front on the four.
  function planClick(number, at) {
    const place = number % beat.count;
    if (chimes[place]) {
      chime(chimes[place], CHIMES[place].level, at);
      return;
    }
    if (number % beat.count === beat.count - 1) {
      tone(at, { from: 170, to: 52, seconds: 0.26, level: 0.95, type: "sine" });
      tone(at, { from: 1250, to: 700, seconds: 0.03, level: 0.4, type: "triangle" });
    } else {
      tone(at, { from: 1050, to: 820, seconds: 0.045, level: 0.34, type: "triangle" });
    }
  }

  function planClicks() {
    if (audioOffset === null || document.hidden) {
      return;
    }
    // When the next click has to start for it to be heard on its beat.
    function nextStart() {
      return (beat.startAt + nextClick * beat.milliseconds - audioOffset) / 1000;
    }
    while (nextStart() <= context.currentTime + LOOK_AHEAD_SECONDS) {
      if (nextStart() > context.currentTime - MOST_LATE_SECONDS) {
        planClick(nextClick, Math.max(nextStart(), context.currentTime));
      }
      nextClick += 1;
    }
  }

  // Hands the buzzes of the next four beats to the device as one pattern, which it then keeps to
  // by itself: buzz, rest, buzz, rest and so on, with a buzz of nothing in front.
  function planBuzz() {
    const now = clockNow();
    function timeOf(number) {
      return beat.startAt + number * beat.milliseconds;
    }
    if (!isBuzzOn || !canBuzz() || document.hidden || now < timeOf(nextBuzz - 1) + BUZZ_REST_MILLISECONDS) {
      return;
    }
    while (timeOf(nextBuzz) < now) {
      nextBuzz += 1;
    }
    const pattern = [0];
    let from = now;
    for (let step = 0; step < beat.count; step += 1) {
      let length = SHORT_BUZZ_MILLISECONDS;
      if (nextBuzz % beat.count === beat.count - 1) {
        length = LONG_BUZZ_MILLISECONDS;
      }
      pattern.push(Math.round(timeOf(nextBuzz) - from), length);
      from = timeOf(nextBuzz) + length;
      nextBuzz += 1;
    }
    navigator.vibrate(pattern);
  }

  /* The picture. */

  function stopAnimations() {
    for (const animation of animations) {
      animation.cancel();
    }
    animations = [];
    shownStart = null;
  }

  // An animation that repeats with every count of four and began at `startAt`.
  function cycle(element, frames, options = {}) {
    const animation = element.animate(frames, { duration: beat.milliseconds * beat.count, iterations: Infinity, ...options });
    animations.push(animation);
    return animation;
  }

  // Two pictures and nothing between them: on from one share of the count to another.
  function onBetween(from, to) {
    return [{ opacity: 0, offset: 0 }, { opacity: 0, offset: from }, { opacity: 1, offset: from }, { opacity: 1, offset: to }, { opacity: 0, offset: to }, { opacity: 0, offset: 1 }];
  }

  // Starts or moves the animations so that they run with the clock.
  function showBeat() {
    if (parts === null) {
      return;
    }
    if (beat === null) {
      stopAnimations();
      return;
    }
    // Where the first beat falls on the page's timeline, seen from the clock that leads.
    const startAt = beat.startAt + performance.now() - clockNow();
    if (animations.length > 0 && Math.abs(startAt - shownStart) < MOST_DRIFT_MILLISECONDS) {
      return;
    }
    const count = beat.count;
    if (animations.length === 0) {
      parts.squares.forEach((square, index) => {
        cycle(square, onBetween(index / count, 1));
      });
      for (const white of parts.whites) {
        cycle(white, onBetween((count - 1) / count, 1));
      }
      parts.numerals.forEach((numeral, index) => {
        cycle(numeral, onBetween(index / count, (index + 1) / count));
      });
      if (!isReduced) {
        const four = (count - 1) / count;
        const share = FLASH_MILLISECONDS / (beat.milliseconds * count);
        cycle(parts.runner, [{ transform: "translateX(-100%)", offset: 0 }, { transform: "translateX(0)", offset: 1 }]);
        for (const flash of parts.flashes) {
          cycle(flash, [{ opacity: 0, offset: 0 }, { opacity: 0, offset: four }, { opacity: 1, offset: four }, { opacity: 0, offset: four + share }, { opacity: 0, offset: 1 }]);
        }
      }
    }
    shownStart = startAt;
    for (const animation of animations) {
      animation.startTime = startAt;
      if (animation.effect.target === parts.runner) {
        // The bar is at its mark on the four, a beat before the count begins again.
        animation.startTime = startAt - beat.milliseconds;
      }
    }
  }

  function look() {
    if (isDestroyed) {
      return;
    }
    // On another page of the site the count is neither heard nor felt.
    if (host !== null && !isInSight(host)) {
      if (!wasOutOfSight) {
        wasOutOfSight = true;
        dropPlanned();
        stopAnimations();
      }
      return;
    }
    if (wasOutOfSight) {
      wasOutOfSight = false;
      if (beat !== null) {
        skipPastBeats();
      }
    }
    // Also before the count begins, so that the first click is already right.
    followAudio();
    if (beat === null) {
      return;
    }
    planClicks();
    planBuzz();
    showBeat();
  }
  const timer = window.setInterval(look, LOOK_MILLISECONDS);

  // The first beat that hasn't come yet.
  function skipPastBeats() {
    const next = Math.max(0, Math.ceil((performance.now() - beat.startAt) / beat.milliseconds));
    nextClick = next;
    nextBuzz = next;
  }

  return {
    // Takes the HTML of countHtml() inside `element`, and what flashes on the four.
    attach(element) {
      stopAnimations();
      host = element;
      function all(name) {
        return Array.from(element.querySelectorAll(`[data-${name}]`));
      }
      parts = { squares: all("square"), whites: all("white"), numerals: all("numeral"), runner: all("runner")[0], flashes: all("flash") };
      showBeat();
    },
    // The beat to count, or null for silence. Told again and again, it only listens to changes.
    setBeat(next) {
      if (next === null) {
        if (beat !== null) {
          beat = null;
          dropPlanned();
          stopAnimations();
        }
        return;
      }
      if (beat !== null && Math.abs(beat.startAt - next.startAt) < 0.01) {
        return;
      }
      const isNew = beat === null || Math.abs(beat.startAt - next.startAt) > next.milliseconds / 2;
      beat = { ...next };
      if (isNew) {
        dropPlanned();
        stopAnimations();
        skipPastBeats();
      }
      look();
    },
    // The number of the beat now (0 is the first "one"), less than 0 before it, or null.
    beatNow() {
      if (beat === null) {
        return null;
      }
      return Math.floor((clockNow() - beat.startAt) / beat.milliseconds);
    },
    // Browsers only let sound start inside a press, so the screen calls this in one.
    unlock() {
      if (!isClickOn || isDestroyed) {
        return;
      }
      if (context === null) {
        try {
          context = new AudioContext({ latencyHint: "interactive" });
        } catch {
          return;
        }
        output = context.createGain();
        output.gain.value = volume;
        output.connect(context.destination);
        loadChimes();
      }
      if (context.state === "suspended") {
        context.resume().catch(() => {});
      }
    },
    setClick(isOn, nextVolume) {
      if (isOn && !isClickOn && beat !== null) {
        skipPastBeats();
      }
      isClickOn = isOn;
      volume = nextVolume;
      if (output !== null) {
        let level = volume;
        if (!isOn) {
          level = 0;
        }
        output.gain.value = level;
      }
    },
    setBuzz(isOn) {
      if (isBuzzOn && !isOn && canBuzz()) {
        navigator.vibrate(0);
      }
      if (isOn && !isBuzzOn && beat !== null) {
        nextBuzz = Math.max(0, Math.ceil((clockNow() - beat.startAt) / beat.milliseconds));
      }
      isBuzzOn = isOn;
    },
    setMotionReduced(flag) {
      if (flag !== isReduced) {
        isReduced = flag;
        stopAnimations();
        showBeat();
      }
    },
    // For tests: whether the clicks run, and how far picture and sound are apart in milliseconds.
    clockState() {
      return { isAudio: audioOffset !== null, clicks: nextClick, drift: performance.now() - clockNow() };
    },
    destroy() {
      isDestroyed = true;
      clearInterval(timer);
      dropPlanned();
      stopAnimations();
      if (context !== null) {
        context.close().catch(() => {});
      }
    },
  };
}
