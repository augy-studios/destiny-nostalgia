// The server's extra check for Warpriest runs: holds each move's own clock stamp
// against the time the log recorded it, and refuses co-op help in a ranked run
// (the rules in js/games/warpriest.js do the work). judge() in verify.js calls
// this after its other checks.

import { checkStampedLog, WARPRIEST_ID } from "../../js/games/warpriest.js";
import { HttpError } from "./http.js";

// Does nothing for any game but Warpriest. Throws a 409 with a friendly message when a
// log's clock stamps do not add up or it has co-op help in it.
export function checkWarpriestRun(gameDefinition, traceResult) {
  if (gameDefinition.id !== WARPRIEST_ID) {
    return;
  }
  const problem = checkStampedLog(traceResult);
  if (problem) {
    throw new HttpError(409, problem.code, problem.message);
  }
}
