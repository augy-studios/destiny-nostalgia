// The server's extra check for Solve the Riddle runs: holds each move's own clock stamp
// against the time the log recorded it, and refuses a party's log in a ranked run
// (the rules in js/games/solve-the-riddle.js do the work). judge() in verify.js calls
// this after its other checks.

import { checkStampedLog, SOLVE_THE_RIDDLE_ID } from "../../js/games/solve-the-riddle.js";
import { HttpError } from "./http.js";

// Does nothing for any other game. Throws a 409 with a friendly message when a
// log's clock stamps do not add up or it was played by a party.
export function checkSolveTheRiddleRun(gameDefinition, traceResult) {
  if (gameDefinition.id !== SOLVE_THE_RIDDLE_ID) {
    return;
  }
  const problem = checkStampedLog(traceResult);
  if (problem) {
    throw new HttpError(409, problem.code, problem.message);
  }
}
