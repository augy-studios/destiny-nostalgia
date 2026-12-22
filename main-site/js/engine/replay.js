// Plays a finished game's log back, a frame at a time. A frame is the game's
// state after one log entry, so an undo is a frame like any other: the replay
// shows the player taking a move back. No DOM in here; replay-view.js draws it.
//
//   const controller = new ReplayController({ definition, seed, context, log });
//   controller.on((type) => ...)   type: "frame" | "play" | "speed" | "end"
//   controller.play() / pause() / toggle() / step(+1 | -1) / seek(frameIndex) / setSpeed(2)
//
// Playback keeps the player's own pace but squeezes it: a gap between two
// entries is clamped between GAP_MIN and GAP_MAX, then divided by the speed,
// so a long think does not leave the replay staring at a still screen.

import { trace } from "./rules.js";

export const SPEEDS = [0.5, 1, 2, 4];
export const SPEED_KEY = "destinycorridors.replaySpeed";
const GAP_MIN = 450;
const GAP_MAX = 1600;

// The replay speed the player chose last time (1 if none was saved).
export function loadSpeed() {
  try {
    const savedSpeed = Number(localStorage.getItem(SPEED_KEY));
    if (SPEEDS.includes(savedSpeed)) {
      return savedSpeed;
    }
    return 1;
  } catch {
    return 1;
  }
}

// Remembers the chosen replay speed for next time.
function saveSpeed(speed) {
  try {
    localStorage.setItem(SPEED_KEY, String(speed));
  } catch {
    // The speed is just not remembered.
  }
}

// What a frame says in words, for the caption and the generic view:
// "Picture 2: guessed Ace of Spades". Each turn goes by the game's own word
// for it (definition.turnName, else "line", as on the score page).
// A move is named after the turn it was made in, which is the turn of the
// frame before it: a frame's own turn is the one after the move, so the move
// that finishes a turn (or ends the game) would otherwise read as the next
// turn's. An undo is named after the turn it sends the player back into, as
// the scoring counts it.
export function describeFrame(definition, frames, frameIndex) {
  const frame = frames[frameIndex];
  if (frameIndex === 0) {
    return "The game begins";
  }
  let turnName = "line";
  if (definition && typeof definition.turnName === "string" && definition.turnName !== "") {
    turnName = definition.turnName;
  }
  let turnIndex = frames[frameIndex - 1].turn;
  if (frame.kind === "u") {
    turnIndex = frame.turn;
  }
  const turnText = `${turnName.charAt(0).toUpperCase()}${turnName.slice(1)} ${turnIndex + 1}`;
  if (frame.kind === "u") {
    return `${turnText}: took back the last move`;
  }
  const previousState = frames[frameIndex - 1].state;
  let description = null;
  try {
    if (typeof definition.describeAction === "function") {
      description = definition.describeAction(frame.entry[2], previousState);
    } else {
      description = null;
    }
  } catch {
    description = null;
  }
  if (description === null || description === undefined) {
    description = JSON.stringify(frame.entry[2]);
  }
  return `${turnText}: ${description}`;
}

export class ReplayController {
  // Plays the log once to build every frame. Throws RulesError if the log is
  // not a legal game.
  constructor({ definition, seed, context = {}, log }) {
    this.definition = definition;
    const traceResult = trace(definition, seed, context, log);
    this.frames = traceResult.frames;
    this.turnCount = traceResult.turnCount;
    this.index = 0;
    this.playing = false;
    this.speed = loadSpeed();
    this.listeners = new Set();
    this.timer = null;
  }

  // How many steps there are after the start.
  get steps() {
    return this.frames.length - 1;
  }

  get frame() {
    return this.frames[this.index];
  }

  // The time of the last log entry, in milliseconds.
  get endTime() {
    return this.frames[this.frames.length - 1].time;
  }

  caption(frameIndex = this.index) {
    return describeFrame(this.definition, this.frames, frameIndex);
  }

  // Listens for "frame", "play", "speed" and "end". Returns a function that
  // stops listening.
  on(listener) {
    this.listeners.add(listener);
    return () => {
      return this.listeners.delete(listener);
    };
  }

  emit(type) {
    for (const listener of this.listeners) {
      listener(type);
    }
  }

  // Sets the timer for the next frame while playing: the player's own gap
  // between the two log entries, squeezed between GAP_MIN and GAP_MAX and
  // divided by the speed. When the last frame is reached, playing stops.
  schedule() {
    clearTimeout(this.timer);
    if (!this.playing) {
      return;
    }
    const gap = this.frames[this.index + 1].time - this.frame.time;
    const wait = Math.max(GAP_MIN, Math.min(GAP_MAX, gap)) / this.speed;
    this.timer = setTimeout(() => {
      this.index += 1;
      this.emit("frame");
      if (this.index >= this.steps) {
        this.playing = false;
        this.emit("play");
        this.emit("end");
      } else {
        this.schedule();
      }
    }, wait);
  }

  // Starts playing, from the beginning if the replay had reached its end.
  play() {
    if (this.steps === 0) {
      return;
    }
    if (this.index >= this.steps) {
      this.index = 0;
      this.emit("frame");
    }
    this.playing = true;
    this.emit("play");
    this.schedule();
  }

  pause() {
    if (!this.playing) {
      return;
    }
    this.playing = false;
    clearTimeout(this.timer);
    this.emit("play");
  }

  toggle() {
    if (this.playing) {
      this.pause();
    } else {
      this.play();
    }
  }

  // Steps and seeks pause playback: the viewer is taking control.
  seek(frameIndex) {
    const nextIndex = Math.max(0, Math.min(this.steps, Math.round(frameIndex)));
    this.pause();
    if (nextIndex === this.index) {
      return;
    }
    this.index = nextIndex;
    this.emit("frame");
  }

  // Moves forward (+1) or back (-1) by a number of frames.
  step(distance) {
    this.seek(this.index + distance);
  }

  setSpeed(speed) {
    if (!SPEEDS.includes(speed)) {
      return;
    }
    this.speed = speed;
    saveSpeed(speed);
    this.emit("speed");
    this.schedule();
  }

  // Stops the timer and forgets every listener.
  destroy() {
    clearTimeout(this.timer);
    this.playing = false;
    this.listeners.clear();
  }
}
