// Plays a finished game's log back, a frame at a time. A frame is the game's
// state after one log entry, so an undo is a frame like any other: the replay
// shows the player taking a move back. No DOM in here; replay-view.js draws it.
//
//   const r = new ReplayController({ def, seed, context, log });
//   r.on((type) => ...)   type: "frame" | "play" | "speed" | "end"
//   r.play() / r.pause() / r.toggle() / r.step(+1 | -1) / r.seek(i) / r.setSpeed(2)
//
// Playback keeps the player's own pace but squeezes it: a gap between two
// entries is clamped between GAP_MIN and GAP_MAX, then divided by the speed,
// so a long think does not leave the replay staring at a still screen.

import { trace } from "./rules.js";

export const SPEEDS = [0.5, 1, 2, 4];
export const SPEED_KEY = "destinycorridors.replaySpeed";
const GAP_MIN = 450;
const GAP_MAX = 1600;

export function loadSpeed() {
  try {
    const v = Number(localStorage.getItem(SPEED_KEY));
    return SPEEDS.includes(v) ? v : 1;
  } catch {
    return 1;
  }
}

function saveSpeed(v) {
  try {
    localStorage.setItem(SPEED_KEY, String(v));
  } catch {
    // The speed is just not remembered.
  }
}

// What a frame says in words, for the caption and the generic view.
export function describeFrame(def, frames, i) {
  const frame = frames[i];
  if (i === 0) return "The game begins";
  const turnText = `Turn ${frame.turn + 1}`;
  if (frame.kind === "u") return `${turnText}: undo`;
  const prev = frames[i - 1].state;
  let what = null;
  try {
    what = typeof def.describeAction === "function" ? def.describeAction(frame.entry[2], prev) : null;
  } catch {
    what = null;
  }
  return `${turnText}: ${what ?? JSON.stringify(frame.entry[2])}`;
}

export class ReplayController {
  // Throws RulesError if the log is not a legal game.
  constructor({ def, seed, context = {}, log }) {
    this.def = def;
    const tr = trace(def, seed, context, log);
    this.frames = tr.frames;
    this.turnCount = tr.turnCount;
    this.index = 0;
    this.playing = false;
    this.speed = loadSpeed();
    this.listeners = new Set();
    this.timer = null;
  }

  get steps() {
    return this.frames.length - 1;
  }

  get frame() {
    return this.frames[this.index];
  }

  get endT() {
    return this.frames[this.frames.length - 1].t;
  }

  caption(i = this.index) {
    return describeFrame(this.def, this.frames, i);
  }

  on(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit(type) {
    for (const fn of this.listeners) fn(type);
  }

  schedule() {
    clearTimeout(this.timer);
    if (!this.playing) return;
    const gap = this.frames[this.index + 1].t - this.frame.t;
    const wait = Math.max(GAP_MIN, Math.min(GAP_MAX, gap)) / this.speed;
    this.timer = setTimeout(() => {
      this.index++;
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

  play() {
    if (this.steps === 0) return;
    if (this.index >= this.steps) {
      this.index = 0;
      this.emit("frame");
    }
    this.playing = true;
    this.emit("play");
    this.schedule();
  }

  pause() {
    if (!this.playing) return;
    this.playing = false;
    clearTimeout(this.timer);
    this.emit("play");
  }

  toggle() {
    if (this.playing) this.pause();
    else this.play();
  }

  // Steps and seeks pause playback: the viewer is taking control.
  seek(i) {
    const next = Math.max(0, Math.min(this.steps, Math.round(i)));
    this.pause();
    if (next === this.index) return;
    this.index = next;
    this.emit("frame");
  }

  step(d) {
    this.seek(this.index + d);
  }

  setSpeed(v) {
    if (!SPEEDS.includes(v)) return;
    this.speed = v;
    saveSpeed(v);
    this.emit("speed");
    this.schedule();
  }

  destroy() {
    clearTimeout(this.timer);
    this.playing = false;
    this.listeners.clear();
  }
}
