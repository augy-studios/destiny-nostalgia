// The server's extra check for Oracles runs: holds each shot's own clock stamp
// against the time the log recorded it (the rules in js/games/oracles.js do
// the work). judge() in verify.js calls this after its other checks.

import { checkStampedLog, ORACLES_ID, ORACLES_PRACTICE_ID } from "../../js/games/oracles.js";
import { HttpError } from "./http.js";

// Does nothing for any game but the two Oracles games. Throws a 409 with a
// friendly message when a log's clock stamps do not add up.
export function checkOraclesRun(gameDefinition, traceResult) {
  if (gameDefinition.id !== ORACLES_ID && gameDefinition.id !== ORACLES_PRACTICE_ID) {
    return;
  }
  const problem = checkStampedLog(traceResult);
  if (problem) {
    throw new HttpError(409, problem.code, problem.message);
  }
}
