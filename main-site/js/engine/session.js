// One game being played. It holds the state, the raw log (every move and every
// undo, with the time it happened) and tells the page when something changes.
// Undo is unlimited; it is never hidden, only counted by the scoring.
//
//   const session = new GameSession(definition, seedText, context);
//   session.act(action)   -> true if the move was legal and taken
//   session.undo()        -> true if there was something to undo
//   session.finish()      -> locks the session and returns a copy of the log
//   session.on("change" | "turn" | "over", listener) -> a function that stops listening
//
// (`definition` is the game's definition: its rules, as in games/index.js.)

import { canUndoNow, evaluate, setupState, turnsDone } from "./rules.js";
import { parseSeed } from "./seed.js";

// The clock a session uses unless it is given one: milliseconds, from the
// high resolution timer when there is one, otherwise from the date.
function defaultClock() {
  if (globalThis.performance && globalThis.performance.now) {
    return performance.now();
  }
  return Date.now();
}

export class GameSession {
  // Starts a session for a game. `definition` is the game's definition, `seed` is
  // seed text or a parsed seed, `context` is the extra setup data the game
  // needs, and `clock` (optional) gives the time in milliseconds.
  constructor(definition, seed, context = {}, { clock = defaultClock } = {}) {
    this.definition = definition;
    if (typeof seed === "string") {
      this.seed = parseSeed(seed);
    } else {
      this.seed = seed;
    }
    if (!this.seed) {
      throw new Error("We couldn't read that seed.");
    }
    if (context === null || context === undefined) {
      this.context = {};
    } else {
      this.context = context;
    }
    this.clock = clock;
    const firstState = setupState(definition, this.seed, this.context);
    this.path = [{ state: firstState, time: 0 }];
    this.log = [];
    this.locked = false;
    this.listeners = { change: new Set(), turn: new Set(), over: new Set() };
    this.startTime = clock();
    this.lastElapsed = 0;
  }

  // The game's current state (the last step on the path of moves that stand).
  get state() {
    return this.path[this.path.length - 1].state;
  }

  get turnCount() {
    return this.definition.turnCount(this.state);
  }

  // The turn being played, or the last turn once the game is over.
  get turn() {
    return Math.max(0, Math.min(this.turnCount - 1, this.definition.currentTurn(this.state)));
  }

  get over() {
    return Boolean(this.definition.isOver(this.state));
  }

  // How many undos are in the log so far.
  get undoCount() {
    return this.log.reduce((undosSoFar, entry) => {
      if (entry[1] === "u") {
        return undosSoFar + 1;
      }
      return undosSoFar;
    }, 0);
  }

  get canUndo() {
    return !this.locked && this.path.length > 1 && canUndoNow(this.definition, this.state);
  }

  // Starts the clock again from 0, for a game that had something to load
  // before the player could begin. Only before the first move: once there is a
  // log, its times must stand. Returns whether it did.
  restartClock() {
    if (this.locked || this.log.length > 0) {
      return false;
    }
    this.startTime = this.clock();
    this.lastElapsed = 0;
    return true;
  }

  // Milliseconds since the game began, never going backwards.
  elapsed() {
    this.lastElapsed = Math.max(this.lastElapsed, Math.round(this.clock() - this.startTime));
    return this.lastElapsed;
  }

  // Milliseconds the current turn has been going: since the previous turn
  // was finished on the path of moves that stand, or, for a game with
  // isTurnOpen, since this turn opened (0 while it is not open).
  turnElapsed() {
    const isOpen = (state) => {
      if (typeof this.definition.isTurnOpen !== "function") {
        return true;
      }
      return Boolean(this.definition.isTurnOpen(state));
    };
    if (this.over || !isOpen(this.state)) {
      return 0;
    }
    const finishedTurns = turnsDone(this.definition, this.state);
    let pathIndex = this.path.length - 1;
    while (pathIndex > 0 && turnsDone(this.definition, this.path[pathIndex - 1].state) === finishedTurns && isOpen(this.path[pathIndex - 1].state)) {
      pathIndex -= 1;
    }
    return Math.max(0, this.elapsed() - this.path[pathIndex].time);
  }

  // Listens for "change", "turn" or "over". Returns a function that stops
  // listening.
  on(type, listener) {
    this.listeners[type].add(listener);
    return () => {
      return this.listeners[type].delete(listener);
    };
  }

  // Tells every listener of one type that something happened.
  emit(type, detail) {
    for (const listener of this.listeners[type]) {
      listener(detail);
    }
  }

  // Takes a move if it is legal: records it in the log with its time, then
  // tells the listeners. Returns whether the move was taken.
  act(action) {
    if (this.locked || this.over || !this.definition.validAction(this.state, action)) {
      return false;
    }
    const turnsFinishedBefore = turnsDone(this.definition, this.state);
    const time = this.elapsed();
    const nextState = this.definition.apply(this.state, action);
    this.path.push({ state: nextState, time });
    this.log.push([time, "a", JSON.parse(JSON.stringify(action))]);
    this.emit("change", { kind: "act" });
    const turnsFinishedAfter = turnsDone(this.definition, nextState);
    if (turnsFinishedAfter > turnsFinishedBefore) {
      this.emit("turn", { turn: turnsFinishedAfter - 1 });
    }
    if (this.over) {
      this.emit("over", {});
    }
    return true;
  }

  // Takes back the last move that stands. The undo is kept in the log (the
  // scoring counts it). Returns whether there was something to undo.
  undo() {
    if (!this.canUndo) {
      return false;
    }
    const time = this.elapsed();
    this.path.pop();
    this.log.push([time, "u"]);
    this.emit("change", { kind: "undo" });
    return true;
  }

  // Stops the game taking more moves and hands over its log.
  finish() {
    this.locked = true;
    return this.log.map((entry) => {
      return entry.slice();
    });
  }

  // The score as the rules work it out locally, or null before the end.
  // The server computes its own; this is for the screen and for offline play.
  localResult() {
    return evaluate(this.definition, this.seed, this.context, this.log).result;
  }
}
