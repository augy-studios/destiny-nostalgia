// POST /api/auth/password { current, next }
// Changes your own password and ends every other session of yours.

import bcrypt from "bcryptjs";
import { endpoint, HttpError, limit } from "../_lib/http.js";
import { rest } from "../_lib/supabase.js";
import { bearer, hashToken, requireUser } from "../_lib/auth.js";
import { checkPassword } from "../_lib/password.js";

export default endpoint("POST", async ({ req, body }) => {
  const user = await requireUser(req);
  await limit(req, "password", 900, 10, user.id);

  const current = typeof body.current === "string" ? body.current : "";
  const next = body.next;
  checkPassword(next, { username: user.username });

  const rows = await rest(`destinycorridors_users?id=eq.${user.id}&select=password_hash&limit=1`);
  if (!rows?.[0] || !(await bcrypt.compare(current, rows[0].password_hash))) {
    throw new HttpError(403, "bad_password", "Your current password is wrong.");
  }

  const password_hash = await bcrypt.hash(next, 10);
  await rest(`destinycorridors_users?id=eq.${user.id}`, {
    method: "PATCH",
    body: { password_hash, updated_at: new Date().toISOString() },
  });
  await rest(
    `destinycorridors_sessions?user_id=eq.${user.id}&token_hash=neq.${hashToken(bearer(req))}`,
    { method: "DELETE" },
  );
  return { ok: true };
});
