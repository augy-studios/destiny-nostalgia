// POST /api/auth/login { username (or email), password, remember }
// The password is checked before anything about the account is revealed, so
// "pending_approval" is only ever said to someone who knows the password.

import bcrypt from "bcryptjs";
import { endpoint, HttpError, limit } from "../_lib/http.js";
import { rest } from "../_lib/supabase.js";
import { createSession, publicUser } from "../_lib/auth.js";

const WRONG = new HttpError(401, "bad_login", "Wrong username or password.");

// Compared against when the account does not exist, so a miss takes as long
// as a hit.
let decoyHash;
const decoy = () => (decoyHash ??= bcrypt.hash("decoy-password-never-used", 10));

export default endpoint("POST", async ({ req, body }) => {
  const who = String(body.username ?? "").trim().toLowerCase();
  const password = typeof body.password === "string" ? body.password : "";
  if (!who || !password || who.length > 200 || password.length > 200) throw WRONG;

  await limit(req, "login", 900, 10);
  await limit(req, "login-user", 900, 10, who);

  const column = who.includes("@") ? "email" : "username";
  const rows = await rest(
    `destinycorridors_users?${column}=eq.${encodeURIComponent(who)}` +
      "&select=id,username,display_name,email,password_hash,is_approved,is_admin,approved_at,last_login_at,created_at&limit=1",
  );
  const user = rows?.[0];
  const ok = await bcrypt.compare(password, user ? user.password_hash : await decoy());
  if (!user || !ok) throw WRONG;
  if (!user.is_approved) {
    throw new HttpError(403, "pending_approval", "Your account is waiting for an admin to approve it.");
  }

  const now = new Date().toISOString();
  await rest(`destinycorridors_users?id=eq.${user.id}`, { method: "PATCH", body: { last_login_at: now } });
  const session = await createSession(user.id, body.remember === true);
  return { token: session.token, expires_at: session.expires_at, user: publicUser({ ...user, last_login_at: now }) };
});
