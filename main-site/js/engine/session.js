// One game being played. It holds the state, the raw log (every move and every
// undo, with the time it happened) and tells the page when something changes.
// Undo is unlimited; it is never hidden, only counted by the scoring.
//
//   const s = new GameSession(def, seedText, context);
//   s.act(action)   -> true if the move was legal and taken
//   s.undo()        -> true if there was something to undo
//   s.finish()      -> locks the session and returns a copy of the log
//   s.on("change" | "turn" | "over", fn) -> off()

import { canUndoNow, evaluate, setupState, turnsDone } from "./rules.js";
import { parseSeed } from "./seed.js";

const defaultClock = () => (globalThis.performance?.now ? performance.now() : Date.now());

export class GameSession {
  constructor(def, seed, context = {}, { clock = defaultClock } = {}) {
    this.def = def;
    this.seed = typeof seed === "string" ? parseSeed(seed) : seed;
    if (!this.seed) throw new Error("That seed could not be read.");
    this.context = context ?? {};
    this.clock = clock;
    const first = setupState(def, this.seed, this.context);
    this.path = [{ state: first, t: 0 }];
    this.log = [];
    this.locked = false;
    this.listeners = { change: new Set(), turn: new Set(), over: new Set() };
    this.t0 = clock();
    this.lastT = 0;
  }

  get state() {
    return this.path[this.path.length - 1].state;
  }

  get turnCount() {
    return this.def.turnCount(this.state);
  }

  // The turn being played, or the last turn once the game is over.
  get turn() {
    return Math.max(0, Math.min(this.turnCount - 1, this.def.currentTurn(this.state)));
  }

  get over() {
    return Boolean(this.def.isOver(this.state));
  }

  get undoCount() {
    return this.log.reduce((n, e) => n + (e[1] === "u" ? 1 : 0), 0);
  }

  get canUndo() {
    return !this.locked && this.path.length > 1 && canUndoNow(this.def, this.state);
  }

  // Milliseconds since the game began, never going backwards.
  elapsed() {
    this.lastT = Math.max(this.lastT, Math.round(this.clock() - this.t0));
    return this.lastT;
  }

  // Milliseconds the current turn has been going: since the previous turn
  // was finished on the path of moves that stand, or, for a game with
  // isTurnOpen, since this turn opened (0 while it is not open).
  turnElapsed() {
    const open = (state) => typeof this.def.isTurnOpen !== "function" || Boolean(this.def.isTurnOpen(state));
    if (this.over || !open(this.state)) return 0;
    const done = turnsDone(this.def, this.state);
    let k = this.path.length - 1;
    while (k > 0 && turnsDone(this.def, this.path[k - 1].state) === done && open(this.path[k - 1].state)) k--;
    return Math.max(0, this.elapsed() - this.path[k].t);
  }

  on(type, fn) {
    this.listeners[type].add(fn);
    return () => this.listeners[type].delete(fn);
  }

  emit(type, detail) {
    for (const fn of this.listeners[type]) fn(detail);
  }

  act(action) {
    if (this.locked || this.over || !this.def.validAction(this.state, action)) return false;
    const before = turnsDone(this.def, this.state);
    const t = this.elapsed();
    const next = this.def.apply(this.state, action);
    this.path.push({ state: next, t });
    this.log.push([t, "a", JSON.parse(JSON.stringify(action))]);
    this.emit("change", { kind: "act" });
    const after = turnsDone(this.def, next);
    if (after > before) this.emit("turn", { turn: after - 1 });
    if (this.over) this.emit("over", {});
    return true;
  }

  undo() {
    if (!this.canUndo) return false;
    const t = this.elapsed();
    this.path.pop();
    this.log.push([t, "u"]);
    this.emit("change", { kind: "undo" });
    return true;
  }

  // Stops the game taking more moves and hands over its log.
  finish() {
    this.locked = true;
    return this.log.map((e) => e.slice());
  }

  // The score as the rules work it out locally, or null before the end.
  // The server computes its own; this is for the screen and for offline play.
  localResult() {
    return evaluate(this.def, this.seed, this.context, this.log).result;
  }
}
