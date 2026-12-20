// POST /api/auth/password { current, next }
// Changes your own password and ends every other session of yours. The
// account is the signed-in session's, never one named in the request.

import bcrypt from "bcryptjs";
import { endpoint, HttpError, limit } from "../_lib/http.js";
import { rest } from "../_lib/supabase.js";
import { bearer, hashToken, requireUser } from "../_lib/auth.js";
import { checkPassword } from "../_lib/password.js";

export default endpoint("POST", async ({ request, body }) => {
  const user = await requireUser(request);
  await limit(request, "password", 900, 10, user.id);

  let currentPassword = "";
  if (typeof body.current === "string") {
    currentPassword = body.current;
  }
  const newPassword = body.next;
  checkPassword(newPassword);

  // Only the stored hash is read, to check the current password.
  const rows = await rest(`destinycorridors_users?id=eq.${user.id}&select=password_hash&limit=1`);
  if (!rows || !rows[0] || !(await bcrypt.compare(currentPassword, rows[0].password_hash))) {
    throw new HttpError(403, "bad_password", "Your current password is wrong.");
  }

  const password_hash = await bcrypt.hash(newPassword, 10);
  await rest(`destinycorridors_users?id=eq.${user.id}`, {
    method: "PATCH",
    body: { password_hash, updated_at: new Date().toISOString() },
  });
  await rest(
    `destinycorridors_sessions?user_id=eq.${user.id}&token_hash=neq.${hashToken(bearer(request))}`,
    { method: "DELETE" },
  );
  return { ok: true };
});
