// GET /api/auth/me: the signed-in account, 401 when signed out. A pending
// account is returned too (is_approved false) so the page can say so.
// Only { id, username, display_name, is_approved, is_admin } is returned.

import { endpoint, HttpError } from "../_lib/http.js";
import { sessionUser, publicUser } from "../_lib/auth.js";

export default endpoint("GET", async ({ request, response }) => {
  response.setHeader("Cache-Control", "no-store");
  const user = await sessionUser(request);
  if (!user) {
    throw new HttpError(401, "signed_out", "Sign in first.");
  }
  return { user: publicUser(user) };
});
