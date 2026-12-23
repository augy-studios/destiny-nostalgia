// The server's extra check for runs of The Vault: holds each move's own clock stamp
// against the time the log recorded it, and refuses co-op help in a ranked run (the
// rules in js/games/the-vault.js do the work). judge() in verify.js calls this after
// its other checks.

import { checkStampedLog, THE_VAULT_ID } from "../../js/games/the-vault.js";
import { HttpError } from "./http.js";

// Does nothing for any other game. Throws a 409 with a friendly message when a log's
// clock stamps do not add up or it has co-op help in it.
export function checkTheVaultRun(gameDefinition, traceResult) {
  if (gameDefinition.id !== THE_VAULT_ID) {
    return;
  }
  const problem = checkStampedLog(traceResult);
  if (problem) {
    throw new HttpError(409, problem.code, problem.message);
  }
}
