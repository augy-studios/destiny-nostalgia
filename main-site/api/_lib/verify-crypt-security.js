// The server's extra check for Crypt Security runs: holds each move's own clock
// stamp against the time the log recorded it, and refuses co-op help in a ranked
// run (checkStampedLog in js/games/crypt-security.js does the work). judge() in
// verify.js calls this after its other checks.

import { checkStampedLog, CRYPT_SECURITY_ID } from "../../js/games/crypt-security.js";
import { HttpError } from "./http.js";

// Does nothing for any other game. Throws a 409 with a friendly message when a
// log's clock stamps do not add up or it has co-op help in it.
export function checkCryptSecurityRun(gameDefinition, traceResult) {
  if (gameDefinition.id !== CRYPT_SECURITY_ID) {
    return;
  }
  const problem = checkStampedLog(traceResult);
  if (problem) {
    throw new HttpError(409, problem.code, problem.message);
  }
}
