// The server's extra check for Verity runs: holds each move's own clock stamp
// against the time the log recorded it, and refuses co-op help in a ranked run
// (the rules in js/games/verity.js do the work). judge() in verify.js calls this
// after its other checks.

import { checkStampedLog, VERITY_IDS } from "../../js/games/verity.js";
import { HttpError } from "./http.js";

// Does nothing for any game but the four Verity games. Throws a 409 with a
// friendly message when a log's clock stamps do not add up or it has co-op help in it.
export function checkVerityRun(gameDefinition, traceResult) {
  if (!VERITY_IDS.includes(gameDefinition.id)) {
    return;
  }
  const problem = checkStampedLog(traceResult);
  if (problem) {
    throw new HttpError(409, problem.code, problem.message);
  }
}
