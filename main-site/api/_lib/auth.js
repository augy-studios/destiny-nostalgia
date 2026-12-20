// Accounts and sessions. Accounts exist only for question writers and
// admins; playing needs none.
//
// A session is a random token the browser keeps and sends as
// "Authorization: Bearer <token>". Only its SHA-256 is stored.
//
// The signed-in account is always found from this token, never from a
// request parameter, so one person can never act as another.

import { createHash, randomBytes } from "node:crypto";
import { HttpError } from "./http.js";
import { rest } from "./supabase.js";

export const LONG_SESSION_MILLISECONDS = 30 * 24 * 60 * 60 * 1000; // "remember me"
export const SHORT_SESSION_MILLISECONDS = 12 * 60 * 60 * 1000;

// The SHA-256 of a session token, as hex. Sessions are stored by this hash.
export function hashToken(token) {
  return createHash("sha256").update(token).digest("hex");
}

// The only account columns the site ever reads for the signed-in user. No
// password hash, email, approval date or login time is ever loaded.
const SIGNED_IN_USER_FIELDS = "id,username,display_name,is_approved,is_admin";

// The fields a browser may see about its own account.
export function publicUser(user) {
  if (!user) {
    return null;
  }
  return {
    id: user.id,
    username: user.username,
    display_name: user.display_name,
    is_approved: user.is_approved,
    is_admin: user.is_admin,
  };
}

// Creates a session and returns its token, which is shown to the browser
// once and never stored.
export async function createSession(userId, shouldRemember) {
  const token = randomBytes(32).toString("base64url");
  let lifetimeMilliseconds = SHORT_SESSION_MILLISECONDS;
  if (shouldRemember) {
    lifetimeMilliseconds = LONG_SESSION_MILLISECONDS;
  }
  const expiresAt = new Date(Date.now() + lifetimeMilliseconds).toISOString();
  await rest("destinycorridors_sessions", {
    method: "POST",
    body: { user_id: userId, token_hash: hashToken(token), expires_at: expiresAt },
  });
  return { token, expires_at: expiresAt };
}

// The session token from the "Authorization: Bearer <token>" header, or
// null when it is missing or not shaped like a token.
export function bearer(request) {
  let header = request.headers.authorization;
  if (header === null || header === undefined) {
    header = "";
  }
  const token = String(header).replace(/^Bearer\s+/i, "").trim();
  if (/^[A-Za-z0-9_-]{20,100}$/.test(token)) {
    return token;
  }
  return null;
}

// The signed-in user, or null. An account waiting for approval is returned
// too; callers decide what it may do.
export async function sessionUser(request) {
  const token = bearer(request);
  if (!token) {
    return null;
  }
  const now = encodeURIComponent(new Date().toISOString());
  const rows = await rest(
    `destinycorridors_sessions?token_hash=eq.${hashToken(token)}&expires_at=gt.${now}` +
      `&select=user:destinycorridors_users(${SIGNED_IN_USER_FIELDS})&limit=1`,
  );
  if (!rows || !rows[0] || !rows[0].user) {
    return null;
  }
  return rows[0].user;
}

// Throws unless signed in, approved, and an admin if `admin` is set.
export async function requireUser(request, { admin = false } = {}) {
  const user = await sessionUser(request);
  if (!user) {
    throw new HttpError(401, "signed_out", "Sign in first.");
  }
  if (!user.is_approved) {
    throw new HttpError(403, "pending_approval", "Your account is waiting for an admin to approve it.");
  }
  if (admin && !user.is_admin) {
    throw new HttpError(403, "not_admin", "Only admins can do that.");
  }
  return user;
}

// Ends the session this request is signed in with.
export async function endSession(request) {
  const token = bearer(request);
  if (token) {
    await rest(`destinycorridors_sessions?token_hash=eq.${hashToken(token)}`, { method: "DELETE" });
  }
}
