// POST /api/auth/register { username, display_name, email, password }
// Creates an account that waits for an admin. Nobody is signed in by this.

import bcrypt from "bcryptjs";
import { endpoint, HttpError, limit, maybePrune } from "../_lib/http.js";
import { rest } from "../_lib/supabase.js";
import { checkPassword } from "../_lib/password.js";

const TAKEN_ERROR = new HttpError(409, "taken", "Someone's already using that username or email.");

// Returns a request field as text ("" when it is missing).
function textField(value) {
  if (value === null || value === undefined) {
    return "";
  }
  return String(value);
}

export default endpoint("POST", async ({ request, body }) => {
  await limit(request, "register", 3600, 5);
  maybePrune();

  const username = textField(body.username).trim().toLowerCase();
  if (!/^[a-z0-9_]{3,30}$/.test(username)) {
    throw new HttpError(400, "bad_username", "Usernames need 3 to 30 letters, numbers or underscores.");
  }
  const display_name = textField(body.display_name).trim();
  if (display_name.length < 1 || display_name.length > 40) {
    throw new HttpError(400, "bad_display_name", "Display names need 1 to 40 characters.");
  }
  const email = textField(body.email).trim().toLowerCase();
  if (email.length > 200 || !/^[^\s@,()]+@[^\s@,().]+(\.[^\s@,().]+)+$/.test(email)) {
    throw new HttpError(400, "bad_email", "That email address doesn't look right.");
  }
  checkPassword(body.password);

  // Only the id is read: this just asks whether the username or email is taken.
  const clashingAccounts = await rest(
    `destinycorridors_users?or=(username.eq.${encodeURIComponent(username)},email.eq.${encodeURIComponent(email)})&select=id&limit=1`,
  );
  if (clashingAccounts && clashingAccounts.length) {
    throw TAKEN_ERROR;
  }

  const password_hash = await bcrypt.hash(body.password, 10);
  try {
    await rest("destinycorridors_users", {
      method: "POST",
      body: { username, display_name, email, password_hash },
    });
  } catch (error) {
    // Two people registering the same name at once: the unique index decides.
    let errorMessage = "";
    if (error) {
      errorMessage = String(error.message);
    }
    if (/supabase 409/.test(errorMessage)) {
      throw TAKEN_ERROR;
    }
    throw error;
  }
  return { status: "pending" };
});
