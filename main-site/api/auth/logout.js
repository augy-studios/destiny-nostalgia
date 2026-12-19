// POST /api/auth/logout: ends the session this request was signed in with.

import { endpoint } from "../_lib/http.js";
import { endSession } from "../_lib/auth.js";

export default endpoint("POST", async ({ req }) => {
  await endSession(req);
  return { ok: true };
});
