// GET /api/auth/me: the signed-in account, 401 when signed out. A pending
// account is returned too (is_approved false) so the page can say so.

import { endpoint, HttpError } from "../_lib/http.js";
import { sessionUser, publicUser } from "../_lib/auth.js";

export default endpoint("GET", async ({ req, res }) => {
  res.setHeader("Cache-Control", "no-store");
  const user = await sessionUser(req);
  if (!user) throw new HttpError(401, "signed_out", "Sign in first.");
  return { user: publicUser(user) };
});
