// POST /api/auth/login { username (or email), password, remember }
// The password is checked before anything about the account is revealed, so
// "pending_approval" is only ever said to someone who knows the password.
// The reply carries the session token and only the fields the page shows
// about the account (never the password hash or the email).

import bcrypt from "bcryptjs";
import { endpoint, HttpError, limit } from "../_lib/http.js";
import { rest } from "../_lib/supabase.js";
import { createSession, publicUser } from "../_lib/auth.js";

const WRONG_LOGIN_ERROR = new HttpError(401, "bad_login", "Wrong username or password.");

// Compared against when the account does not exist, so a miss takes as long
// as a hit. The hash is made once and kept.
let decoyHashPromise;

// Returns the decoy hash (as a promise), creating it the first time.
function getDecoyHash() {
  if (decoyHashPromise === null || decoyHashPromise === undefined) {
    decoyHashPromise = bcrypt.hash("decoy-password-never-used", 10);
  }
  return decoyHashPromise;
}

export default endpoint("POST", async ({ request, body }) => {
  let usernameOrEmail = body.username;
  if (usernameOrEmail === null || usernameOrEmail === undefined) {
    usernameOrEmail = "";
  }
  const loginName = String(usernameOrEmail).trim().toLowerCase();
  let password = "";
  if (typeof body.password === "string") {
    password = body.password;
  }
  if (!loginName || !password || loginName.length > 200 || password.length > 200) {
    throw WRONG_LOGIN_ERROR;
  }

  await limit(request, "login", 900, 10);
  await limit(request, "login-user", 900, 10, loginName);

  let column = "username";
  if (loginName.includes("@")) {
    column = "email";
  }
  // The password hash is read only to check the password; it is never sent
  // back (publicUser leaves it out).
  const rows = await rest(
    `destinycorridors_users?${column}=eq.${encodeURIComponent(loginName)}` +
      "&select=id,username,display_name,password_hash,is_approved,is_admin&limit=1",
  );
  let user;
  if (rows) {
    user = rows[0];
  }
  let hashToCompare;
  if (user) {
    hashToCompare = user.password_hash;
  } else {
    hashToCompare = await getDecoyHash();
  }
  const isPasswordCorrect = await bcrypt.compare(password, hashToCompare);
  if (!user || !isPasswordCorrect) {
    throw WRONG_LOGIN_ERROR;
  }
  if (!user.is_approved) {
    throw new HttpError(403, "pending_approval", "Your account is waiting for an admin to approve it.");
  }

  const now = new Date().toISOString();
  await rest(`destinycorridors_users?id=eq.${user.id}`, { method: "PATCH", body: { last_login_at: now } });
  const session = await createSession(user.id, body.remember === true);
  return { token: session.token, expires_at: session.expires_at, user: publicUser(user) };
});
