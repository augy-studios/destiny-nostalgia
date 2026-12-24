// The server's extra check for Reestablish Power runs: holds each move's own clock stamp
// against the time the log recorded it, and refuses a party's log or a short game in a ranked run
// (the rules in js/games/reestablish-power.js do the work). judge() in verify.js calls
// this after its other checks.

import { checkStampedLog, REESTABLISH_POWER_ID } from "../../js/games/reestablish-power.js";
import { HttpError } from "./http.js";

// Does nothing for any other game. Throws a 409 with a friendly message when a
// log's clock stamps do not add up or it was played by a party.
export function checkReestablishPowerRun(gameDefinition, traceResult) {
  if (gameDefinition.id !== REESTABLISH_POWER_ID) {
    return;
  }
  const problem = checkStampedLog(traceResult);
  if (problem) {
    throw new HttpError(409, problem.code, problem.message);
  }
}
