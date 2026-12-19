// POST /api/auth/register { username, display_name, email, password }
// Creates an account that waits for an admin. Nobody is signed in by this.

import bcrypt from "bcryptjs";
import { endpoint, HttpError, limit, maybePrune } from "../_lib/http.js";
import { rest } from "../_lib/supabase.js";
import { checkPassword } from "../_lib/password.js";

const TAKEN = new HttpError(409, "taken", "That username or email is already in use.");

export default endpoint("POST", async ({ req, body }) => {
  await limit(req, "register", 3600, 5);
  maybePrune();

  const username = String(body.username ?? "").trim().toLowerCase();
  if (!/^[a-z0-9_]{3,30}$/.test(username)) {
    throw new HttpError(400, "bad_username", "Username: 3 to 30 letters, numbers or underscores.");
  }
  const display_name = String(body.display_name ?? "").trim();
  if (display_name.length < 1 || display_name.length > 40) {
    throw new HttpError(400, "bad_display_name", "Display name: 1 to 40 characters.");
  }
  const email = String(body.email ?? "").trim().toLowerCase();
  if (email.length > 200 || !/^[^\s@,()]+@[^\s@,()]+\.[^\s@,()]+$/.test(email)) {
    throw new HttpError(400, "bad_email", "Enter a valid email address.");
  }
  checkPassword(body.password, { username });

  const clash = await rest(
    `destinycorridors_users?or=(username.eq.${encodeURIComponent(username)},email.eq.${encodeURIComponent(email)})&select=id&limit=1`,
  );
  if (clash?.length) throw TAKEN;

  const password_hash = await bcrypt.hash(body.password, 10);
  try {
    await rest("destinycorridors_users", {
      method: "POST",
      body: { username, display_name, email, password_hash },
    });
  } catch (err) {
    // Two people registering the same name at once: the unique index decides.
    if (/supabase 409/.test(String(err?.message))) throw TAKEN;
    throw err;
  }
  return { status: "pending" };
});
